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
import {ITintLimitOrders} from "./interfaces/ITintLimitOrders.sol";
import {ITintPrices} from "./interfaces/ITintPrices.sol";
import {ITintSwapPool} from "./interfaces/ITintSwapPool.sol";
import {PoolJobs} from "./libraries/PoolJobs.sol";

contract TintLimitOrders is
    ITintLimitOrders,
    IERC7984Receiver,
    Initializable,
    UUPSUpgradeable,
    Ownable2StepUpgradeable,
    PausableUpgradeable,
    ReentrancyGuardTransient
{
    using EnumerableSet for EnumerableSet.UintSet;

    /// @custom:storage-location erc7201:tintswap.storage.TintLimitOrders
    struct TintLimitOrdersStorage {
        ITintSwapPool pool;
        uint256 nextOrderId;
        EnumerableSet.UintSet open;
        mapping(address account => uint256) openCount;
        mapping(uint256 orderId => Order) orders;
    }

    struct Terms {
        externalEuint64 limitPrice;
        address tokenOut;
        uint64 expiresAt;
        Side side;
        bytes proof;
    }

    uint256 public constant MAX_OPEN_PER_ACCOUNT = 3;
    uint256 public constant MAX_OPEN_TOTAL = 30;
    uint64 public constant MAX_DURATION = 7 days;
    uint64 public constant PRICE_UNIT = 1e8;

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

    function onConfidentialTransferReceived(
        address,
        address from,
        euint64 amount,
        bytes calldata data
    ) external whenNotPaused nonReentrant returns (ebool) {
        TintLimitOrdersStorage storage $ = _getTintLimitOrdersStorage();
        Terms memory terms = abi.decode(data, (Terms));
        PoolJobs.requirePair($.pool, msg.sender, terms.tokenOut);
        uint64 latest = uint64(block.timestamp) + MAX_DURATION;
        if (terms.expiresAt <= block.timestamp || terms.expiresAt > latest) {
            revert ExpiryOutOfRange(terms.expiresAt, latest);
        }
        if ($.openCount[from] >= MAX_OPEN_PER_ACCOUNT) revert TooManyActive(from, MAX_OPEN_PER_ACCOUNT);
        uint256 orderId = ++$.nextOrderId;
        if (!$.open.add(orderId) || $.open.length() > MAX_OPEN_TOTAL) revert TooManyInTotal(MAX_OPEN_TOTAL);
        Order storage order = $.orders[orderId];
        order.owner = from;
        order.tokenIn = msg.sender;
        order.tokenOut = terms.tokenOut;
        order.side = terms.side;
        order.expiresAt = terms.expiresAt;
        order.open = true;
        order.amount = _keep(amount, from);
        order.limitPrice = _keep(PoolJobs.inputFrom(terms.limitPrice, terms.proof, from), from);
        order.filled = _keepFlag(FHE.asEbool(false), from);
        ++$.openCount[from];
        emit OrderPlaced(orderId, from, msg.sender, terms.tokenOut, terms.side, terms.expiresAt);
        return PoolJobs.accepted();
    }

    function tryFill(uint256 orderId, bytes[] calldata priceUpdates) external payable whenNotPaused nonReentrant {
        TintLimitOrdersStorage storage $ = _getTintLimitOrdersStorage();
        Order storage order = $.orders[orderId];
        if (!order.open) revert OrderNotOpen(orderId);
        if (block.timestamp > order.expiresAt) revert OrderExpired(orderId, order.expiresAt);
        uint256 change = PoolJobs.refreshPrices($.pool, priceUpdates, msg.value);
        uint64 price = _price(ITintPrices($.pool.prices()), order);
        ebool hit = order.side == Side.Sell ? FHE.le(order.limitPrice, price) : FHE.ge(order.limitPrice, price);
        ebool go = FHE.and(hit, FHE.not(order.filled));
        euint64 spend = FHE.select(go, order.amount, FHE.asEuint64(0));
        (euint64 back, euint64 out) = PoolJobs.sell($.pool, order.tokenIn, order.tokenOut, spend);
        ebool done = FHE.and(go, FHE.eq(back, 0));
        order.amount = _keep(FHE.add(FHE.sub(order.amount, spend), back), order.owner);
        order.filled = _keepFlag(FHE.or(order.filled, done), order.owner);
        euint64 bought = PoolJobs.pay(order.tokenOut, order.owner, out);
        emit OrderTried(orderId, msg.sender, price, bought);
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
        euint64 rest = order.amount;
        order.open = false;
        order.amount = _keep(FHE.asEuint64(0), owner_);
        --$.openCount[owner_];
        euint64 returned = PoolJobs.pay(order.tokenIn, owner_, rest);
        emit OrderCancelled(orderId, msg.sender, returned);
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
        return "1.1.0";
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

    function _price(ITintPrices prices, Order storage order) private view returns (uint64) {
        (address base, address quote) = order.side == Side.Sell
            ? (order.tokenIn, order.tokenOut)
            : (order.tokenOut, order.tokenIn);
        uint256 ratio = (uint256(prices.currentPrice(base)) * PRICE_UNIT) / prices.currentPrice(quote);
        return ratio > type(uint64).max ? type(uint64).max : uint64(ratio);
    }

    function _getTintLimitOrdersStorage() private pure returns (TintLimitOrdersStorage storage $) {
        assembly {
            $.slot := _TINT_LIMIT_ORDERS_STORAGE_LOCATION
        }
    }
}
