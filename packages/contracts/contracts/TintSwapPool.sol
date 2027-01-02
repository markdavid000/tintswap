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
        uint64 swapMaxAge;
        EnumerableSet.AddressSet listed;
    }

    struct Leg {
        address token;
        uint64 bid;
        uint64 ask;
        euint64 received;
        euint64 minOut;
        euint64 reserve;
    }

    uint16 public constant MAX_FEE_BPS = 100;
    uint64 public constant MAX_PRICE = type(uint64).max / _BPS;
    uint64 public constant MIN_SWAP_MAX_AGE = 5;
    uint64 public constant MAX_SWAP_MAX_AGE = 60;
    uint64 public constant DEFAULT_SWAP_MAX_AGE = 15;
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
        _setSwapMaxAge(DEFAULT_SWAP_MAX_AGE);
    }

    function initializeSwapMaxAge(uint64 swapMaxAge_) external reinitializer(2) onlyOwner {
        _setSwapMaxAge(swapMaxAge_);
    }

    function swap(
        SwapRequest calldata request,
        bytes calldata proof,
        bytes[] calldata priceUpdates
    ) external payable whenNotPaused nonReentrant returns (euint64 outA, euint64 outB) {
        SwapRequestEncrypted memory converted = SwapRequestEncrypted({
            tokenA: request.tokenA,
            tokenB: request.tokenB,
            deadline: request.deadline,
            amountA: FHE.fromExternal(request.amountA, proof),
            amountB: FHE.fromExternal(request.amountB, proof),
            minOutA: FHE.fromExternal(request.minOutA, proof),
            minOutB: FHE.fromExternal(request.minOutB, proof)
        });
        return _swap(converted, priceUpdates);
    }

    function swapEncrypted(
        SwapRequestEncrypted calldata request,
        bytes[] calldata priceUpdates
    ) external payable whenNotPaused nonReentrant returns (euint64 outA, euint64 outB) {
        _requireSenderAllowed(request.amountA);
        _requireSenderAllowed(request.amountB);
        _requireSenderAllowed(request.minOutA);
        _requireSenderAllowed(request.minOutB);
        return _swap(request, priceUpdates);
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

    function setSwapMaxAge(uint64 swapMaxAge_) external onlyOwner {
        _setSwapMaxAge(swapMaxAge_);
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

    function swapMaxAge() external view returns (uint64) {
        return _getTintSwapPoolStorage().swapMaxAge;
    }

    function prices() external view returns (address) {
        return address(_getTintSwapPoolStorage().prices);
    }

    function reserveOf(address token) external view returns (euint64) {
        return IERC7984(token).confidentialBalanceOf(address(this));
    }

    function version() external pure returns (string memory) {
        return "1.3.0";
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

    function _swap(
        SwapRequestEncrypted memory request,
        bytes[] calldata priceUpdates
    ) private returns (euint64 outA, euint64 outB) {
        TintSwapPoolStorage storage $ = _getTintSwapPoolStorage();
        if (block.timestamp > request.deadline) revert Expired(request.deadline);
        if (request.tokenA >= request.tokenB) revert UnorderedPair(request.tokenA, request.tokenB);
        if (!$.listed.contains(request.tokenA)) revert TokenNotListed(request.tokenA);
        if (!$.listed.contains(request.tokenB)) revert TokenNotListed(request.tokenB);
        uint256 change = _applyPriceUpdates($.prices, priceUpdates);
        Leg memory a = _leg($, request.tokenA, request.amountA, request.minOutA);
        Leg memory b = _leg($, request.tokenB, request.amountB, request.minOutB);
        a.received = _pull(a.token, a.received);
        b.received = _pull(b.token, b.received);
        (outA, outB) = _settle(a, b, $.feeBps);
        emit Swapped(msg.sender, request.tokenA, request.tokenB);
        _refund(change);
    }

    function _settle(Leg memory a, Leg memory b, uint16 fee) private returns (euint64 outA, euint64 outB) {
        (euint64 paidB, ebool keptA) = _fill(a, b, fee);
        (euint64 paidA, ebool keptB) = _fill(b, a, fee);
        outA = _send(a.token, FHE.add(paidA, FHE.select(keptA, FHE.asEuint64(0), a.received)));
        outB = _send(b.token, FHE.add(paidB, FHE.select(keptB, FHE.asEuint64(0), b.received)));
    }

    function _fill(Leg memory from, Leg memory to, uint16 fee) private returns (euint64 paid, ebool filled) {
        euint128 quoted = FHE.div(
            FHE.mul(FHE.asEuint128(from.received), uint128(from.bid) * (_BPS - fee)),
            uint128(to.ask) * _BPS
        );
        filled = FHE.and(FHE.le(quoted, FHE.asEuint128(to.reserve)), FHE.ge(quoted, FHE.asEuint128(to.minOut)));
        paid = FHE.select(filled, FHE.asEuint64(quoted), FHE.asEuint64(0));
    }

    function _pull(address tokenIn, euint64 requested) private returns (euint64) {
        euint64 allowed = FHE.allowTransient(requested, tokenIn);
        return IERC7984(tokenIn).confidentialTransferFrom(msg.sender, address(this), allowed);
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

    function _setSwapMaxAge(uint64 swapMaxAge_) private {
        if (swapMaxAge_ < MIN_SWAP_MAX_AGE || swapMaxAge_ > MAX_SWAP_MAX_AGE) revert InvalidSwapMaxAge(swapMaxAge_);
        _getTintSwapPoolStorage().swapMaxAge = swapMaxAge_;
        emit SwapMaxAgeSet(swapMaxAge_);
    }

    function _leg(
        TintSwapPoolStorage storage $,
        address token,
        euint64 amount,
        euint64 minOut
    ) private view returns (Leg memory leg) {
        (uint64 price, uint64 confidence, uint64 updatedAt) = $.prices.quoteOf(token);
        if (updatedAt + $.swapMaxAge < block.timestamp) revert StalePrice(token, updatedAt);
        if (uint256(price) + confidence > MAX_PRICE) revert PriceOutOfRange(token, price);
        leg.bid = price - confidence;
        leg.ask = price + confidence;
        leg.token = token;
        leg.received = amount;
        leg.minOut = minOut;
        leg.reserve = IERC7984(token).confidentialBalanceOf(address(this));
    }

    function _requireSenderAllowed(euint64 handle) private view {
        if (!FHE.isSenderAllowed(handle)) revert HandleNotAllowed(handle);
    }

    function _getTintSwapPoolStorage() private pure returns (TintSwapPoolStorage storage $) {
        assembly {
            $.slot := _TINT_SWAP_POOL_STORAGE_LOCATION
        }
    }
}
