// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {ebool, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ITintJobs} from "./ITintJobs.sol";

interface ITintLimitOrders is ITintJobs {
    enum Side {
        Sell,
        Buy
    }

    struct Order {
        address owner;
        Side side;
        bool open;
        uint64 expiresAt;
        address tokenIn;
        address tokenOut;
        euint64 amount;
        euint64 limitPrice;
        ebool filled;
    }

    event OrderPlaced(
        uint256 indexed orderId,
        address indexed owner,
        address indexed tokenIn,
        address tokenOut,
        Side side,
        uint64 expiresAt
    );
    event OrderTried(uint256 indexed orderId, address indexed caller, uint64 price, euint64 bought);
    event OrderCancelled(uint256 indexed orderId, address indexed caller, euint64 returned);

    error ExpiryOutOfRange(uint64 expiresAt, uint64 latest);
    error OrderNotOpen(uint256 orderId);
    error OrderExpired(uint256 orderId, uint64 expiresAt);
    error NotOrderOwner(uint256 orderId, address caller);

    function tryFill(uint256 orderId, bytes[] calldata priceUpdates) external payable;

    function cancel(uint256 orderId) external;

    function orderOf(uint256 orderId) external view returns (Order memory);

    function openOrders() external view returns (uint256[] memory);

    function openCountOf(address account) external view returns (uint256);
}
