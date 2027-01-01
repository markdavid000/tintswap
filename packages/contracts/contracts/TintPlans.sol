// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC7984Receiver} from "@openzeppelin/confidential-contracts/interfaces/IERC7984Receiver.sol";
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
    IERC7984Receiver,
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

    struct Terms {
        address tokenOut;
        uint64 interval;
        uint64 endsAt;
        externalEuint64 amountPerRun;
        bytes proof;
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

    function onConfidentialTransferReceived(
        address,
        address from,
        euint64 amount,
        bytes calldata data
    ) external whenNotPaused nonReentrant returns (ebool) {
        TintPlansStorage storage $ = _getTintPlansStorage();
        Terms memory terms = abi.decode(data, (Terms));
        PoolJobs.requirePair($.pool, msg.sender, terms.tokenOut);
        if (terms.interval < MIN_INTERVAL) revert IntervalTooShort(terms.interval, MIN_INTERVAL);
        if (terms.interval > MAX_DURATION) revert IntervalTooLong(terms.interval, MAX_DURATION);
        if (terms.endsAt <= block.timestamp) revert EndInPast(terms.endsAt);
        uint64 latest = uint64(block.timestamp) + MAX_DURATION;
        if (terms.endsAt > latest) revert EndTooFar(terms.endsAt, latest);
        if ($.activeCount[from] >= MAX_ACTIVE_PER_ACCOUNT) revert TooManyActive(from, MAX_ACTIVE_PER_ACCOUNT);
        uint256 planId = ++$.nextPlanId;
        if (!$.active.add(planId) || $.active.length() > MAX_ACTIVE_TOTAL) revert TooManyInTotal(MAX_ACTIVE_TOTAL);
        Plan storage plan = $.plans[planId];
        plan.owner = from;
        plan.tokenIn = msg.sender;
        plan.tokenOut = terms.tokenOut;
        plan.interval = terms.interval;
        plan.nextRunAt = uint64(block.timestamp);
        plan.endsAt = terms.endsAt;
        plan.active = true;
        plan.amountPerRun = _keep(PoolJobs.inputFrom(terms.amountPerRun, terms.proof, from), from);
        plan.budgetLeft = _keep(amount, from);
        ++$.activeCount[from];
        emit PlanCreated(planId, from, msg.sender, terms.tokenOut, terms.interval, terms.endsAt);
        return PoolJobs.accepted();
    }

    function run(uint256 planId, bytes[] calldata priceUpdates) external payable whenNotPaused nonReentrant {
        TintPlansStorage storage $ = _getTintPlansStorage();
        Plan storage plan = $.plans[planId];
        if (!plan.active) revert PlanNotActive(planId);
        if (block.timestamp > plan.endsAt) revert PlanEnded(planId, plan.endsAt);
        if (block.timestamp < plan.nextRunAt) revert RunNotDue(planId, plan.nextRunAt);
        plan.nextRunAt = uint64(block.timestamp) + plan.interval;
        euint64 spend = FHE.min(plan.amountPerRun, plan.budgetLeft);
        euint64 left = FHE.sub(plan.budgetLeft, spend);
        uint256 change = PoolJobs.refreshPrices($.pool, priceUpdates, msg.value);
        (euint64 back, euint64 out) = PoolJobs.sell($.pool, plan.tokenIn, plan.tokenOut, spend);
        plan.budgetLeft = _keep(FHE.add(left, back), plan.owner);
        euint64 bought = PoolJobs.pay(plan.tokenOut, plan.owner, out);
        emit PlanRan(planId, msg.sender, plan.nextRunAt, bought);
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
        euint64 rest = plan.budgetLeft;
        plan.active = false;
        plan.budgetLeft = _keep(FHE.asEuint64(0), owner_);
        --$.activeCount[owner_];
        euint64 returned = PoolJobs.pay(plan.tokenIn, owner_, rest);
        emit PlanCancelled(planId, msg.sender, returned);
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
        return "1.1.0";
    }

    function _authorizeUpgrade(address newImplementation) internal view override onlyOwner {
        if (newImplementation == address(0)) revert ZeroAddress();
    }

    function _keep(euint64 value, address reader) private returns (euint64) {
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
