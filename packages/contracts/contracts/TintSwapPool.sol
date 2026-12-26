// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64, euint128, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC7984} from "@openzeppelin/confidential-contracts/interfaces/IERC7984.sol";
import {Ownable2StepUpgradeable} from "@openzeppelin/contracts-upgradeable/access/Ownable2StepUpgradeable.sol";
import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import {UUPSUpgradeable} from "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import {PausableUpgradeable} from "@openzeppelin/contracts-upgradeable/utils/PausableUpgradeable.sol";
import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import {EnumerableSet} from "@openzeppelin/contracts/utils/structs/EnumerableSet.sol";
import {ITintPrices} from "./interfaces/ITintPrices.sol";
import {ITintSwapPool} from "./interfaces/ITintSwapPool.sol";

contract TintSwapPool is
    ITintSwapPool,
    Initializable,
    UUPSUpgradeable,
    Ownable2StepUpgradeable,
    PausableUpgradeable,
    ReentrancyGuardTransient
{
    using EnumerableSet for EnumerableSet.AddressSet;

    /// @custom:storage-location erc7201:tintswap.storage.TintSwapPool
    struct TintSwapPoolStorage {
        ITintPrices prices;
        uint16 feeBps;
        EnumerableSet.AddressSet listed;
    }

    uint16 public constant MAX_FEE_BPS = 100;
    uint16 private constant _BPS = 10_000;
    uint8 private constant _CONFIDENTIAL_DECIMALS = 6;

    bytes32 private constant _TINT_SWAP_POOL_STORAGE_LOCATION =
        0x0ba532eb20b78ade20ced8f1fefb79629f6e8902ef4b5401e502cb9b9fc68d00;

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(address initialOwner, ITintPrices prices_, uint16 feeBps_) external initializer {
        if (address(prices_) == address(0)) revert ZeroAddress();
        __Ownable_init(initialOwner);
        __Ownable2Step_init();
        __Pausable_init();
        FHE.setCoprocessor(ZamaConfig.getBscCoprocessorConfig());
        _getTintSwapPoolStorage().prices = prices_;
        _setFee(feeBps_);
    }

    function swap(
        address tokenIn,
        address tokenOut,
        externalEuint64 amountIn,
        bytes calldata proof,
        uint64 quotedAt,
        bytes[] calldata priceUpdates
    ) external payable whenNotPaused nonReentrant returns (euint64 amountOut) {
        TintSwapPoolStorage storage $ = _getTintSwapPoolStorage();
        if (tokenIn == tokenOut) revert SameToken();
        if (!$.listed.contains(tokenIn)) revert TokenNotListed(tokenIn);
        if (!$.listed.contains(tokenOut)) revert TokenNotListed(tokenOut);
        uint256 change = _applyPriceUpdates($.prices, priceUpdates);
        uint64 priceIn = _freshPrice($.prices, tokenIn, quotedAt);
        uint64 priceOut = _freshPrice($.prices, tokenOut, quotedAt);
        euint64 received = _pull(tokenIn, FHE.fromExternal(amountIn, proof));
        amountOut = _settle(tokenIn, tokenOut, received, priceIn, priceOut, $.feeBps);
        emit Swapped(msg.sender, tokenIn, tokenOut);
        _refund(change);
    }

    function listToken(address token) external onlyOwner {
        if (token == address(0)) revert ZeroAddress();
        uint8 tokenDecimals = IERC7984(token).decimals();
        if (tokenDecimals != _CONFIDENTIAL_DECIMALS) revert UnsupportedDecimals(token, tokenDecimals);
        if (!_getTintSwapPoolStorage().listed.add(token)) revert TokenAlreadyListed(token);
        emit TokenListed(token);
    }

    function delistToken(address token) external onlyOwner {
        if (!_getTintSwapPoolStorage().listed.remove(token)) revert TokenNotListed(token);
        emit TokenDelisted(token);
    }

    function setFeeBps(uint16 feeBps_) external onlyOwner {
        _setFee(feeBps_);
    }

    function withdraw(
        address token,
        externalEuint64 amount,
        bytes calldata proof,
        address to
    ) external onlyOwner nonReentrant {
        if (to == address(0)) revert ZeroAddress();
        euint64 value = FHE.allowTransient(FHE.fromExternal(amount, proof), token);
        euint64 sent = IERC7984(token).confidentialTransfer(to, value);
        emit Withdrawn(token, to, sent);
    }

    function shareReserve(address token) external onlyOwner {
        euint64 shared = FHE.allow(IERC7984(token).confidentialBalanceOf(address(this)), msg.sender);
        emit ReserveShared(token, msg.sender, shared);
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    function isListed(address token) external view returns (bool) {
        return _getTintSwapPoolStorage().listed.contains(token);
    }

    function listedTokens() external view returns (address[] memory) {
        return _getTintSwapPoolStorage().listed.values();
    }

    function feeBps() external view returns (uint16) {
        return _getTintSwapPoolStorage().feeBps;
    }

    function prices() external view returns (address) {
        return address(_getTintSwapPoolStorage().prices);
    }

    function reserveOf(address token) external view returns (euint64) {
        return IERC7984(token).confidentialBalanceOf(address(this));
    }

    function version() external pure returns (string memory) {
        return "1.0.0";
    }

    function _authorizeUpgrade(address newImplementation) internal view override onlyOwner {
        if (newImplementation == address(0)) revert ZeroAddress();
    }

    function _applyPriceUpdates(ITintPrices prices_, bytes[] calldata updates) private returns (uint256 change) {
        if (updates.length == 0) return msg.value;
        uint256 fee = prices_.pythUpdateFee(updates);
        if (msg.value < fee) revert UpdateFeeTooLow(msg.value, fee);
        prices_.updatePyth{value: fee}(updates);
        return msg.value - fee;
    }

    function _pull(address tokenIn, euint64 requested) private returns (euint64) {
        euint64 allowed = FHE.allowTransient(requested, tokenIn);
        return IERC7984(tokenIn).confidentialTransferFrom(msg.sender, address(this), allowed);
    }

    function _settle(
        address tokenIn,
        address tokenOut,
        euint64 received,
        uint64 priceIn,
        uint64 priceOut,
        uint16 fee
    ) private returns (euint64 amountOut) {
        euint128 quoted = FHE.div(
            FHE.mul(FHE.asEuint128(received), uint128(priceIn) * (_BPS - fee)),
            uint128(priceOut) * _BPS
        );
        euint64 reserve = IERC7984(tokenOut).confidentialBalanceOf(address(this));
        ebool covered = FHE.le(quoted, FHE.asEuint128(reserve));
        euint64 payout = FHE.asEuint64(FHE.select(covered, quoted, FHE.asEuint128(0)));
        euint64 returned = FHE.select(covered, FHE.asEuint64(0), received);
        amountOut = _send(tokenOut, payout);
        _send(tokenIn, returned);
    }

    function _send(address token, euint64 amount) private returns (euint64) {
        euint64 allowed = FHE.allowTransient(amount, token);
        return IERC7984(token).confidentialTransfer(msg.sender, allowed);
    }

    function _refund(uint256 change) private {
        if (change == 0) return;
        (bool sent, ) = payable(msg.sender).call{value: change}("");
        if (!sent) revert RefundFailed();
    }

    function _setFee(uint16 feeBps_) private {
        if (feeBps_ > MAX_FEE_BPS) revert FeeTooHigh(feeBps_);
        _getTintSwapPoolStorage().feeBps = feeBps_;
        emit FeeSet(feeBps_);
    }

    function _freshPrice(ITintPrices prices_, address token, uint64 quotedAt) private view returns (uint64) {
        (uint64 price, uint64 updatedAt) = prices_.priceOf(token);
        if (updatedAt < quotedAt) revert PriceOlderThanQuote(token, updatedAt, quotedAt);
        return price;
    }

    function _getTintSwapPoolStorage() private pure returns (TintSwapPoolStorage storage $) {
        assembly {
            $.slot := _TINT_SWAP_POOL_STORAGE_LOCATION
        }
    }
}
