// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {ebool, euint64, externalEbool, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ITintJobs} from "./ITintJobs.sol";

interface ITintPlans is ITintJobs {
    struct Terms {
        address tokenA;
        address tokenB;
        uint64 interval;
        uint64 endsAt;
        externalEuint64 amountA;
        externalEuint64 amountB;
        externalEbool sellsA;
        externalEuint64 amountPerRun;
        bytes proof;
    }

    struct Plan {
        address owner;
        address tokenA;
        address tokenB;
        uint64 interval;
        uint64 nextRunAt;
        uint64 endsAt;
        bool active;
        ebool sellsA;
        euint64 amountPerRun;
        euint64 budgetLeft;
    }

    event PlanCreated(
        uint256 indexed planId,
        address indexed owner,
        address tokenA,
        address tokenB,
        uint64 interval,
        uint64 endsAt
    );
    event PlanRan(uint256 indexed planId, address indexed caller, uint64 nextRunAt, euint64 paidA, euint64 paidB);
    event PlanCancelled(uint256 indexed planId, address indexed caller, euint64 returnedA, euint64 returnedB);

    error IntervalTooShort(uint64 interval, uint64 minimum);
    error EndInPast(uint64 endsAt);
    error EndTooFar(uint64 endsAt, uint64 latest);
    error IntervalTooLong(uint64 interval, uint64 maximum);
    error PlanNotActive(uint256 planId);
    error RunNotDue(uint256 planId, uint64 nextRunAt);
    error PlanEnded(uint256 planId, uint64 endsAt);
    error NotPlanOwner(uint256 planId, address caller);

    function create(Terms calldata terms) external returns (uint256 planId);

    function run(uint256 planId, bytes[] calldata priceUpdates) external payable;

    function cancel(uint256 planId) external;

    function planOf(uint256 planId) external view returns (Plan memory);

    function activePlans() external view returns (uint256[] memory);

    function activeCountOf(address account) external view returns (uint256);
}
