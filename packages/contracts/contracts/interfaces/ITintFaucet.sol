// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {euint64} from "@fhevm/solidity/lib/FHE.sol";

interface ITintFaucet {
    struct Drop {
        address wrapper;
        uint256 amount;
    }

    event Claimed(address indexed user, address indexed token, uint256 amount);
    event ClaimedConfidential(address indexed user, address indexed token, uint256 amount, euint64 minted);
    event FeeDripped(address indexed user, uint256 amount);
    event DropSet(address indexed token, address wrapper, uint256 amount);
    event DropRemoved(address indexed token);
    event CooldownSet(uint64 cooldown);
    event FeeDripSet(uint256 amount, uint256 dailyCap, uint256 maxRecipientBalance);
    event Funded(address indexed from, uint256 amount);
    event NativeWithdrawn(address indexed to, uint256 amount);
    event RelayerChanged(address indexed previousRelayer, address indexed newRelayer);

    error ZeroAddress();
    error ZeroAmount();
    error WrapperMismatch(address token, address wrapper);
    error TokenNotListed(address token);
    error NoConfidentialVersion(address token);
    error ClaimTooSoon(address token, uint64 nextAt);
    error FeeDripAlreadyUsed();
    error FeeDripBalanceTooHigh(uint256 balance);
    error FeeDripDailyCapReached();
    error FeeDripEmpty();
    error NativeTransferFailed();
    error BadClaimCount(uint256 count);
    error NotRelayer();

    function claim(address token) external;

    function claimConfidential(address token) external;

    function claimMany(address[] calldata tokens, bool confidential) external;

    function claimFeeDrip() external;

    function claimFeeDripFor(address user) external;

    function relayer() external view returns (address);

    function nextClaimAt(address user, address token) external view returns (uint64);

    function feeDripUsed(address user) external view returns (bool);

    function dropOf(address token) external view returns (Drop memory);
}
