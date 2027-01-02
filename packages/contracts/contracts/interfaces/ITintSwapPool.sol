// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";

interface ITintSwapPool {
    struct SwapRequest {
        address tokenA;
        address tokenB;
        uint64 deadline;
        externalEuint64 amountA;
        externalEuint64 amountB;
        externalEuint64 minOutA;
        externalEuint64 minOutB;
    }

    struct SwapRequestEncrypted {
        address tokenA;
        address tokenB;
        uint64 deadline;
        euint64 amountA;
        euint64 amountB;
        euint64 minOutA;
        euint64 minOutB;
    }

    event TokenListed(address indexed token);
    event TokenDelisted(address indexed token);
    event Swapped(address indexed user, address indexed tokenA, address indexed tokenB);
    event Withdrawn(address indexed token, address indexed to, euint64 sent);
    event ReserveShared(address indexed token, address indexed with, euint64 reserve);
    event FeeSet(uint16 feeBps);
    event SwapMaxAgeSet(uint64 swapMaxAge);

    error ZeroAddress();
    error TokenNotListed(address token);
    error TokenAlreadyListed(address token);
    error UnsupportedDecimals(address token, uint8 decimals);
    error UnorderedPair(address tokenA, address tokenB);
    error Expired(uint64 deadline);
    error FeeTooHigh(uint16 feeBps);
    error RefundFailed();
    error UpdateFeeTooLow(uint256 sent, uint256 required);
    error HandleNotAllowed(euint64 handle);
    error PriceOutOfRange(address token, uint64 price);
    error StalePrice(address token, uint64 updatedAt);
    error InvalidSwapMaxAge(uint64 swapMaxAge);

    function swap(
        SwapRequest calldata request,
        bytes calldata proof,
        bytes[] calldata priceUpdates
    ) external payable returns (euint64 outA, euint64 outB);

    function swapEncrypted(
        SwapRequestEncrypted calldata request,
        bytes[] calldata priceUpdates
    ) external payable returns (euint64 outA, euint64 outB);

    function isListed(address token) external view returns (bool);

    function listedTokens() external view returns (address[] memory);

    function feeBps() external view returns (uint16);

    function swapMaxAge() external view returns (uint64);

    function prices() external view returns (address);

    function reserveOf(address token) external view returns (euint64);
}
