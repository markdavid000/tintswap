// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";

interface ITintSwapPool {
    event TokenListed(address indexed token);
    event TokenDelisted(address indexed token);
    event Swapped(address indexed user, address indexed tokenIn, address indexed tokenOut);
    event Withdrawn(address indexed token, address indexed to, euint64 sent);
    event ReserveShared(address indexed token, address indexed with, euint64 reserve);
    event FeeSet(uint16 feeBps);

    error ZeroAddress();
    error TokenNotListed(address token);
    error TokenAlreadyListed(address token);
    error UnsupportedDecimals(address token, uint8 decimals);
    error SameToken();
    error PriceOlderThanQuote(address token, uint64 updatedAt, uint64 quotedAt);
    error FeeTooHigh(uint16 feeBps);
    error RefundFailed();
    error UpdateFeeTooLow(uint256 sent, uint256 required);

    function swap(
        address tokenIn,
        address tokenOut,
        externalEuint64 amountIn,
        bytes calldata proof,
        uint64 quotedAt,
        bytes[] calldata priceUpdates
    ) external payable returns (euint64 amountOut);

    function isListed(address token) external view returns (bool);

    function listedTokens() external view returns (address[] memory);

    function feeBps() external view returns (uint16);

    function reserveOf(address token) external view returns (euint64);
}
