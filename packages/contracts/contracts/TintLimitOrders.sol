// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {Ownable2StepUpgradeable} from "@openzeppelin/contracts-upgradeable/access/Ownable2StepUpgradeable.sol";
import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import {UUPSUpgradeable} from "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import {PausableUpgradeable} from "@openzeppelin/contracts-upgradeable/utils/PausableUpgradeable.sol";
import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {EnumerableSet} from "@openzeppelin/contracts/utils/structs/EnumerableSet.sol";
import {ITintLimitOrders} from "./interfaces/ITintLimitOrders.sol";
import {ITintPrices} from "./interfaces/ITintPrices.sol";
import {ITintSwapPool} from "./interfaces/ITintSwapPool.sol";
import {PoolJobs} from "./libraries/PoolJobs.sol";

contract TintLimitOrders is
    ITintLimitOrders,
    Initializable,
    UUPSUpgradeable,
    Ownable2StepUpgradeable,
    PausableUpgradeable,
    ReentrancyGuardTransient
{
    using EnumerableSet for EnumerableSet.UintSet;

    struct Ratios {
        uint64 sellA;
        uint64 buyA;
        uint64 mid;
    }

    /// @custom:storage-location erc7201:tintswap.storage.TintLimitOrders
    struct TintLimitOrdersStorage {
        ITintSwapPool pool;
        uint256 nextOrderId;
        EnumerableSet.UintSet open;
        mapping(address account => uint256) openCount;
        mapping(uint256 orderId => Order) orders;
    }

    uint256 public constant MAX_OPEN_PER_ACCOUNT = 3;
    uint256 public constant MAX_OPEN_TOTAL = 30;
    uint64 public constant MAX_DURATION = 7 days;
    uint64 public constant PRICE_UNIT = 1e12;

    bytes32 private constant _TINT_LIMIT_ORDERS_STORAGE_LOCATION =
        0x575e9af08a7ac05e4d54d378321d511b802cea5a170a94652878c464478ada00;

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
        _getTintLimitOrdersStorage().pool = pool_;
    }

    function create(Terms calldata terms) external whenNotPaused nonReentrant returns (uint256 orderId) {
        TintLimitOrdersStorage storage $ = _getTintLimitOrdersStorage();
        PoolJobs.Pair memory pair = PoolJobs.Pair(terms.tokenA, terms.tokenB);
        PoolJobs.requirePair($.pool, pair);
        uint64 latest = uint64(block.timestamp) + MAX_DURATION;
        if (terms.expiresAt <= block.timestamp || terms.expiresAt > latest) {
            revert ExpiryOutOfRange(terms.expiresAt, latest);
        }
        if ($.openCount[msg.sender] >= MAX_OPEN_PER_ACCOUNT) revert TooManyActive(msg.sender, MAX_OPEN_PER_ACCOUNT);
        orderId = ++$.nextOrderId;
        if (!$.open.add(orderId) || $.open.length() > MAX_OPEN_TOTAL) revert TooManyInTotal(MAX_OPEN_TOTAL);
        ++$.openCount[msg.sender];
        Order storage order = $.orders[orderId];
        order.owner = msg.sender;
        order.tokenA = terms.tokenA;
        order.tokenB = terms.tokenB;
        order.expiresAt = terms.expiresAt;
        order.open = true;
        ebool sellsA = _keepFlag(FHE.fromExternal(terms.sellsA, terms.proof), msg.sender);
        order.sellsA = sellsA;
        order.limitPrice = _keep(FHE.fromExternal(terms.limitPrice, terms.proof), msg.sender);
        order.filled = _keepFlag(FHE.asEbool(false), msg.sender);
        euint64 amountA = FHE.fromExternal(terms.amountA, terms.proof);
        euint64 amountB = FHE.fromExternal(terms.amountB, terms.proof);
        emit OrderPlaced(orderId, msg.sender, terms.tokenA, terms.tokenB, terms.expiresAt);
        order.amount = _keep(PoolJobs.deposit(pair, msg.sender, sellsA, amountA, amountB), msg.sender);
    }

    function tryFill(uint256 orderId, bytes[] calldata priceUpdates) external payable whenNotPaused nonReentrant {
        TintLimitOrdersStorage storage $ = _getTintLimitOrdersStorage();
        Order storage order = $.orders[orderId];
        if (!order.open) revert OrderNotOpen(orderId);
        if (block.timestamp > order.expiresAt) revert OrderExpired(orderId, order.expiresAt);
        uint256 change = PoolJobs.refreshPrices($.pool, priceUpdates, msg.value);
        Ratios memory ratios = _ratios($.pool, order.tokenA, order.tokenB);
        (euint64 paidA, euint64 paidB) = _fill($.pool, order, ratios);
        emit OrderTried(orderId, msg.sender, ratios.mid, paidA, paidB);
        _refund(change);
    }

    function cancel(uint256 orderId) external nonReentrant {
        TintLimitOrdersStorage storage $ = _getTintLimitOrdersStorage();
        Order storage order = $.orders[orderId];
        if (!$.open.remove(orderId)) revert OrderNotOpen(orderId);
        address owner_ = order.owner;
        if (msg.sender != owner_ && msg.sender != owner() && block.timestamp <= order.expiresAt) {
            revert NotOrderOwner(orderId, msg.sender);
        }
        (euint64 restA, euint64 restB) = PoolJobs.split(order.sellsA, order.amount);
        order.open = false;
        order.amount = _keep(FHE.asEuint64(0), owner_);
        --$.openCount[owner_];
        PoolJobs.Pair memory pair = PoolJobs.Pair(order.tokenA, order.tokenB);
        (euint64 returnedA, euint64 returnedB) = PoolJobs.payBoth(pair, owner_, restA, restB);
        emit OrderCancelled(orderId, msg.sender, returnedA, returnedB);
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    function orderOf(uint256 orderId) external view returns (Order memory) {
        return _getTintLimitOrdersStorage().orders[orderId];
    }

    function openOrders() external view returns (uint256[] memory) {
        return _getTintLimitOrdersStorage().open.values();
    }

    function openCountOf(address account) external view returns (uint256) {
        return _getTintLimitOrdersStorage().openCount[account];
    }

    function pool() external view returns (address) {
        return address(_getTintLimitOrdersStorage().pool);
    }

    function version() external pure returns (string memory) {
        return "2.1.0";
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

    function _fill(ITintSwapPool pool_, Order storage order, Ratios memory ratios) private returns (euint64, euint64) {
        PoolJobs.Pair memory pair = PoolJobs.Pair(order.tokenA, order.tokenB);
        ebool hit = FHE.select(
            order.sellsA,
            FHE.le(order.limitPrice, ratios.sellA),
            FHE.ge(order.limitPrice, ratios.buyA)
        );
        ebool go = FHE.and(hit, FHE.not(order.filled));
        euint64 spend = FHE.select(go, order.amount, FHE.asEuint64(0));
        (euint64 back, euint64 outA, euint64 outB) = PoolJobs.swapSide(pool_, pair, order.sellsA, spend);
        order.amount = _keep(FHE.add(FHE.sub(order.amount, spend), back), order.owner);
        order.filled = _keepFlag(FHE.or(order.filled, FHE.and(go, FHE.eq(back, 0))), order.owner);
        return PoolJobs.payBoth(pair, order.owner, outA, outB);
    }

    function _ratios(ITintSwapPool pool_, address tokenA, address tokenB) private view returns (Ratios memory) {
        ITintPrices prices = ITintPrices(pool_.prices());
        uint64 maxAge = pool_.swapMaxAge();
        (uint64 priceA, uint64 confidenceA) = _quote(prices, tokenA, maxAge);
        (uint64 priceB, uint64 confidenceB) = _quote(prices, tokenB, maxAge);
        return
            Ratios({
                sellA: _capped(Math.mulDiv(priceA - confidenceA, PRICE_UNIT, priceB + confidenceB)),
                buyA: _capped(Math.mulDiv(priceA + confidenceA, PRICE_UNIT, priceB - confidenceB, Math.Rounding.Ceil)),
                mid: _capped(Math.mulDiv(priceA, PRICE_UNIT, priceB))
            });
    }

    function _quote(ITintPrices prices, address token, uint64 maxAge) private view returns (uint64, uint64) {
        (uint64 price, uint64 confidence, uint64 updatedAt) = prices.quoteOf(token);
        if (updatedAt + maxAge < block.timestamp) revert StalePrice(token, updatedAt);
        return (price, confidence);
    }

    function _capped(uint256 ratio) private pure returns (uint64) {
        return ratio > type(uint64).max ? type(uint64).max : uint64(ratio);
    }

    function _getTintLimitOrdersStorage() private pure returns (TintLimitOrdersStorage storage $) {
        assembly {
            $.slot := _TINT_LIMIT_ORDERS_STORAGE_LOCATION
        }
    }
}
