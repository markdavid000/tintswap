// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {ebool, euint64, externalEbool, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ITintJobs} from "./ITintJobs.sol";

interface ITintLimitOrders is ITintJobs {
    struct Terms {
        address tokenA;
        address tokenB;
        uint64 expiresAt;
        externalEuint64 amountA;
        externalEuint64 amountB;
        externalEbool sellsA;
        externalEuint64 limitPrice;
        bytes proof;
    }

    struct Order {
        address owner;
        bool open;
        uint64 expiresAt;
        address tokenA;
        address tokenB;
        ebool sellsA;
        euint64 amount;
        euint64 limitPrice;
        ebool filled;
    }

    event OrderPlaced(uint256 indexed orderId, address indexed owner, address tokenA, address tokenB, uint64 expiresAt);
    event OrderTried(uint256 indexed orderId, address indexed caller, uint64 price, euint64 paidA, euint64 paidB);
    event OrderCancelled(uint256 indexed orderId, address indexed caller, euint64 returnedA, euint64 returnedB);

    error ExpiryOutOfRange(uint64 expiresAt, uint64 latest);
    error OrderNotOpen(uint256 orderId);
    error OrderExpired(uint256 orderId, uint64 expiresAt);
    error NotOrderOwner(uint256 orderId, address caller);
    error StalePrice(address token, uint64 updatedAt);

    function create(Terms calldata terms) external returns (uint256 orderId);

    function tryFill(uint256 orderId, bytes[] calldata priceUpdates) external payable;

    function cancel(uint256 orderId) external;

    function orderOf(uint256 orderId) external view returns (Order memory);

    function openOrders() external view returns (uint256[] memory);

    function openCountOf(address account) external view returns (uint256);
}
