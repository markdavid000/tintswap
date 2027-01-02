// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

interface ITintJobs {
    error ZeroAddress();
    error TokenNotListed(address token);
    error UnorderedPair(address tokenA, address tokenB);
    error TooManyActive(address account, uint256 limit);
    error TooManyInTotal(uint256 limit);
    error RefundFailed();
}
