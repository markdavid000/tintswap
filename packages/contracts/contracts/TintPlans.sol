// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {Ownable2StepUpgradeable} from "@openzeppelin/contracts-upgradeable/access/Ownable2StepUpgradeable.sol";
import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import {UUPSUpgradeable} from "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import {PausableUpgradeable} from "@openzeppelin/contracts-upgradeable/utils/PausableUpgradeable.sol";
import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import {EnumerableSet} from "@openzeppelin/contracts/utils/structs/EnumerableSet.sol";
import {ITintPlans} from "./interfaces/ITintPlans.sol";
import {ITintSwapPool} from "./interfaces/ITintSwapPool.sol";
import {PoolJobs} from "./libraries/PoolJobs.sol";

contract TintPlans is
    ITintPlans,
    Initializable,
    UUPSUpgradeable,
    Ownable2StepUpgradeable,
    PausableUpgradeable,
    ReentrancyGuardTransient
{
    using EnumerableSet for EnumerableSet.UintSet;

    /// @custom:storage-location erc7201:tintswap.storage.TintPlans
    struct TintPlansStorage {
        ITintSwapPool pool;
        uint256 nextPlanId;
        EnumerableSet.UintSet active;
        mapping(address account => uint256) activeCount;
        mapping(uint256 planId => Plan) plans;
    }

    uint256 public constant MAX_ACTIVE_PER_ACCOUNT = 3;
    uint256 public constant MAX_ACTIVE_TOTAL = 50;
    uint64 public constant MIN_INTERVAL = 1 hours;
    uint64 public constant MAX_DURATION = 366 days;

    bytes32 private constant _TINT_PLANS_STORAGE_LOCATION =
        0x02dcb147a9dadd01f0305eddd44d2c43bfd13a53fb03d3a285d6e60c6a1a1600;

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(address initialOwner, ITintSwapPool pool_) external initializer {
        if (address(pool_) == address(0)) revert ZeroAddress();
        __Ownable_init(initialOwner);
        __Ownable2Step_init();
        __Pausable_init();
        FHE.setCoprocessor(ZamaConfig.getBscCoprocessorConfig());
        _getTintPlansStorage().pool = pool_;
    }

    function create(Terms calldata terms) external whenNotPaused nonReentrant returns (uint256 planId) {
        TintPlansStorage storage $ = _getTintPlansStorage();
        PoolJobs.Pair memory pair = PoolJobs.Pair(terms.tokenA, terms.tokenB);
        PoolJobs.requirePair($.pool, pair);
        if (terms.interval < MIN_INTERVAL) revert IntervalTooShort(terms.interval, MIN_INTERVAL);
        if (terms.interval > MAX_DURATION) revert IntervalTooLong(terms.interval, MAX_DURATION);
        if (terms.endsAt <= block.timestamp) revert EndInPast(terms.endsAt);
        uint64 latest = uint64(block.timestamp) + MAX_DURATION;
        if (terms.endsAt > latest) revert EndTooFar(terms.endsAt, latest);
        if ($.activeCount[msg.sender] >= MAX_ACTIVE_PER_ACCOUNT) {
            revert TooManyActive(msg.sender, MAX_ACTIVE_PER_ACCOUNT);
        }
        planId = ++$.nextPlanId;
        if (!$.active.add(planId) || $.active.length() > MAX_ACTIVE_TOTAL) revert TooManyInTotal(MAX_ACTIVE_TOTAL);
        ++$.activeCount[msg.sender];
        Plan storage plan = $.plans[planId];
        plan.owner = msg.sender;
        plan.tokenA = terms.tokenA;
        plan.tokenB = terms.tokenB;
        plan.interval = terms.interval;
        plan.nextRunAt = uint64(block.timestamp);
        plan.endsAt = terms.endsAt;
        plan.active = true;
        ebool sellsA = _keepFlag(FHE.fromExternal(terms.sellsA, terms.proof), msg.sender);
        plan.sellsA = sellsA;
        plan.amountPerRun = _keep(FHE.fromExternal(terms.amountPerRun, terms.proof), msg.sender);
        euint64 amountA = FHE.fromExternal(terms.amountA, terms.proof);
        euint64 amountB = FHE.fromExternal(terms.amountB, terms.proof);
        emit PlanCreated(planId, msg.sender, terms.tokenA, terms.tokenB, terms.interval, terms.endsAt);
        plan.budgetLeft = _keep(PoolJobs.deposit(pair, msg.sender, sellsA, amountA, amountB), msg.sender);
    }

    function run(uint256 planId, bytes[] calldata priceUpdates) external payable whenNotPaused nonReentrant {
        TintPlansStorage storage $ = _getTintPlansStorage();
        Plan storage plan = $.plans[planId];
        if (!plan.active) revert PlanNotActive(planId);
        if (block.timestamp > plan.endsAt) revert PlanEnded(planId, plan.endsAt);
        if (block.timestamp < plan.nextRunAt) revert RunNotDue(planId, plan.nextRunAt);
        plan.nextRunAt = uint64(block.timestamp) + plan.interval;
        PoolJobs.Pair memory pair = PoolJobs.Pair(plan.tokenA, plan.tokenB);
        euint64 spend = FHE.min(plan.amountPerRun, plan.budgetLeft);
        euint64 left = FHE.sub(plan.budgetLeft, spend);
        uint256 change = PoolJobs.refreshPrices($.pool, priceUpdates, msg.value);
        (euint64 back, euint64 outA, euint64 outB) = PoolJobs.swapSide($.pool, pair, plan.sellsA, spend);
        plan.budgetLeft = _keep(FHE.add(left, back), plan.owner);
        (euint64 paidA, euint64 paidB) = PoolJobs.payBoth(pair, plan.owner, outA, outB);
        emit PlanRan(planId, msg.sender, plan.nextRunAt, paidA, paidB);
        _refund(change);
    }

    function cancel(uint256 planId) external nonReentrant {
        TintPlansStorage storage $ = _getTintPlansStorage();
        Plan storage plan = $.plans[planId];
        if (!$.active.remove(planId)) revert PlanNotActive(planId);
        address owner_ = plan.owner;
        if (msg.sender != owner_ && msg.sender != owner() && block.timestamp <= plan.endsAt) {
            revert NotPlanOwner(planId, msg.sender);
        }
        (euint64 restA, euint64 restB) = PoolJobs.split(plan.sellsA, plan.budgetLeft);
        plan.active = false;
        plan.budgetLeft = _keep(FHE.asEuint64(0), owner_);
        --$.activeCount[owner_];
        PoolJobs.Pair memory pair = PoolJobs.Pair(plan.tokenA, plan.tokenB);
        (euint64 returnedA, euint64 returnedB) = PoolJobs.payBoth(pair, owner_, restA, restB);
        emit PlanCancelled(planId, msg.sender, returnedA, returnedB);
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    function planOf(uint256 planId) external view returns (Plan memory) {
        return _getTintPlansStorage().plans[planId];
    }

    function activePlans() external view returns (uint256[] memory) {
        return _getTintPlansStorage().active.values();
    }

    function activeCountOf(address account) external view returns (uint256) {
        return _getTintPlansStorage().activeCount[account];
    }

    function pool() external view returns (address) {
        return address(_getTintPlansStorage().pool);
    }

    function version() external pure returns (string memory) {
        return "2.0.0";
    }

    function _authorizeUpgrade(address newImplementation) internal view override onlyOwner {
        if (newImplementation == address(0)) revert ZeroAddress();
    }

    function _keep(euint64 value, address reader) private returns (euint64) {
        return FHE.allow(FHE.allowThis(value), reader);
    }

    function _keepFlag(ebool value, address reader) private returns (ebool) {
        return FHE.allow(FHE.allowThis(value), reader);
    }

    function _refund(uint256 change) private {
        if (change == 0) return;
        (bool sent, ) = payable(msg.sender).call{value: change}("");
        if (!sent) revert RefundFailed();
    }

    function _getTintPlansStorage() private pure returns (TintPlansStorage storage $) {
        assembly {
            $.slot := _TINT_PLANS_STORAGE_LOCATION
        }
    }
}
