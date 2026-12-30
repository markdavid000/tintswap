// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

interface ITintJobs {
    error ZeroAddress();
    error TokenNotListed(address token);
    error SameToken(address token);
    error TooManyActive(address account, uint256 limit);
    error TooManyInTotal(uint256 limit);
    error UpdateFeeTooLow(uint256 sent, uint256 required);
    error RefundFailed();
}
