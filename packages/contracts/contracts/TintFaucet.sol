// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {IERC7984ERC20Wrapper} from "@openzeppelin/confidential-contracts/interfaces/IERC7984ERC20Wrapper.sol";
import {Ownable2StepUpgradeable} from "@openzeppelin/contracts-upgradeable/access/Ownable2StepUpgradeable.sol";
import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import {UUPSUpgradeable} from "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import {PausableUpgradeable} from "@openzeppelin/contracts-upgradeable/utils/PausableUpgradeable.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import {IMintable} from "./interfaces/IMintable.sol";
import {ITintFaucet} from "./interfaces/ITintFaucet.sol";

contract TintFaucet is
    ITintFaucet,
    Initializable,
    UUPSUpgradeable,
    Ownable2StepUpgradeable,
    PausableUpgradeable,
    ReentrancyGuardTransient
{
    /// @custom:storage-location erc7201:tintswap.storage.TintFaucet
    struct TintFaucetStorage {
        uint64 cooldown;
        uint64 dripDay;
        uint256 dripAmount;
        uint256 dripDailyCap;
        uint256 dripMaxRecipientBalance;
        uint256 drippedToday;
        mapping(address token => Drop) drops;
        mapping(address user => mapping(address token => uint64)) nextClaimAt;
        mapping(address user => bool) dripUsed;
        address relayer;
    }

    uint256 public constant MAX_CLAIMS_PER_CALL = 20;

    bytes32 private constant _TINT_FAUCET_STORAGE_LOCATION =
        0x9d34f60304d9199398a1de4a7740f7da2e2e53b36643be08478c010fff04be00;

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    receive() external payable {
        emit Funded(msg.sender, msg.value);
    }

    function initialize(address initialOwner, uint64 cooldown_) external initializer {
        __Ownable_init(initialOwner);
        __Ownable2Step_init();
        __Pausable_init();
        _setCooldown(cooldown_);
    }

    function claim(address token) external whenNotPaused nonReentrant {
        _claim(token, false);
    }

    function claimConfidential(address token) external whenNotPaused nonReentrant {
        _claim(token, true);
    }

    function claimMany(address[] calldata tokens, bool confidential) external whenNotPaused nonReentrant {
        if (tokens.length == 0 || tokens.length > MAX_CLAIMS_PER_CALL) revert BadClaimCount(tokens.length);
        for (uint256 i = 0; i < tokens.length; ++i) {
            _claim(tokens[i], confidential);
        }
    }

    function claimFeeDrip() external whenNotPaused nonReentrant {
        _drip(msg.sender);
    }

    function claimFeeDripFor(address user) external whenNotPaused nonReentrant {
        if (msg.sender != _getTintFaucetStorage().relayer) revert NotRelayer();
        _drip(user);
    }

    function setDrop(address token, address wrapper, uint256 amount) external onlyOwner {
        if (token == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();
        if (wrapper != address(0) && IERC7984ERC20Wrapper(wrapper).underlying() != token) {
            revert WrapperMismatch(token, wrapper);
        }
        _getTintFaucetStorage().drops[token] = Drop(wrapper, amount);
        emit DropSet(token, wrapper, amount);
    }

    function removeDrop(address token) external onlyOwner {
        if (_getTintFaucetStorage().drops[token].amount == 0) revert TokenNotListed(token);
        delete _getTintFaucetStorage().drops[token];
        emit DropRemoved(token);
    }

    function setCooldown(uint64 cooldown_) external onlyOwner {
        _setCooldown(cooldown_);
    }

    function setFeeDrip(uint256 amount, uint256 dailyCap, uint256 maxRecipientBalance) external onlyOwner {
        TintFaucetStorage storage $ = _getTintFaucetStorage();
        $.dripAmount = amount;
        $.dripDailyCap = dailyCap;
        $.dripMaxRecipientBalance = maxRecipientBalance;
        emit FeeDripSet(amount, dailyCap, maxRecipientBalance);
    }

    function setRelayer(address newRelayer) external onlyOwner {
        TintFaucetStorage storage $ = _getTintFaucetStorage();
        emit RelayerChanged($.relayer, newRelayer);
        $.relayer = newRelayer;
    }

    function withdrawNative(address payable to, uint256 amount) external onlyOwner nonReentrant {
        if (to == address(0)) revert ZeroAddress();
        emit NativeWithdrawn(to, amount);
        (bool sent, ) = to.call{value: amount}("");
        if (!sent) revert NativeTransferFailed();
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    function nextClaimAt(address user, address token) external view returns (uint64) {
        return _getTintFaucetStorage().nextClaimAt[user][token];
    }

    function feeDripUsed(address user) external view returns (bool) {
        return _getTintFaucetStorage().dripUsed[user];
    }

    function dropOf(address token) external view returns (Drop memory) {
        return _getTintFaucetStorage().drops[token];
    }

    function relayer() external view returns (address) {
        return _getTintFaucetStorage().relayer;
    }

    function cooldown() external view returns (uint64) {
        return _getTintFaucetStorage().cooldown;
    }

    function feeDrip()
        external
        view
        returns (uint256 amount, uint256 dailyCap, uint256 maxRecipientBalance, uint256 drippedToday)
    {
        TintFaucetStorage storage $ = _getTintFaucetStorage();
        uint256 today = $.dripDay < uint64(block.timestamp / 1 days) ? 0 : $.drippedToday;
        return ($.dripAmount, $.dripDailyCap, $.dripMaxRecipientBalance, today);
    }

    function version() external pure returns (string memory) {
        return "1.1.0";
    }

    function _authorizeUpgrade(address newImplementation) internal view override onlyOwner {
        if (newImplementation == address(0)) revert ZeroAddress();
    }

    function _claim(address token, bool confidential) private {
        TintFaucetStorage storage $ = _getTintFaucetStorage();
        Drop memory drop = $.drops[token];
        if (drop.amount == 0) revert TokenNotListed(token);
        if (confidential && drop.wrapper == address(0)) revert NoConfidentialVersion(token);
        uint64 nextAt = $.nextClaimAt[msg.sender][token];
        if (block.timestamp < nextAt) revert ClaimTooSoon(token, nextAt);
        $.nextClaimAt[msg.sender][token] = uint64(block.timestamp) + $.cooldown;
        if (!confidential) {
            IMintable(token).mint(msg.sender, drop.amount);
            emit Claimed(msg.sender, token, drop.amount);
            return;
        }
        IMintable(token).mint(address(this), drop.amount);
        SafeERC20.forceApprove(IERC20(token), drop.wrapper, drop.amount);
        euint64 minted = IERC7984ERC20Wrapper(drop.wrapper).wrap(msg.sender, drop.amount);
        emit ClaimedConfidential(msg.sender, token, drop.amount, minted);
    }

    function _drip(address user) private {
        TintFaucetStorage storage $ = _getTintFaucetStorage();
        uint256 amount = $.dripAmount;
        if ($.dripUsed[user]) revert FeeDripAlreadyUsed();
        if (user.balance > $.dripMaxRecipientBalance) revert FeeDripBalanceTooHigh(user.balance);
        uint64 today = uint64(block.timestamp / 1 days);
        if ($.dripDay < today) {
            $.dripDay = today;
            $.drippedToday = 0;
        }
        if (amount == 0 || address(this).balance < amount) revert FeeDripEmpty();
        if ($.drippedToday + amount > $.dripDailyCap) revert FeeDripDailyCapReached();
        $.drippedToday += amount;
        $.dripUsed[user] = true;
        emit FeeDripped(user, amount);
        (bool sent, ) = payable(user).call{value: amount}("");
        if (!sent) revert NativeTransferFailed();
    }

    function _setCooldown(uint64 cooldown_) private {
        _getTintFaucetStorage().cooldown = cooldown_;
        emit CooldownSet(cooldown_);
    }

    function _getTintFaucetStorage() private pure returns (TintFaucetStorage storage $) {
        assembly {
            $.slot := _TINT_FAUCET_STORAGE_LOCATION
        }
    }
}
