// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Ownable2StepUpgradeable} from "@openzeppelin/contracts-upgradeable/access/Ownable2StepUpgradeable.sol";
import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import {UUPSUpgradeable} from "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import {EIP712Upgradeable} from "@openzeppelin/contracts-upgradeable/utils/cryptography/EIP712Upgradeable.sol";
import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {ITintPrices} from "./interfaces/ITintPrices.sol";

contract TintPrices is
    ITintPrices,
    Initializable,
    UUPSUpgradeable,
    Ownable2StepUpgradeable,
    EIP712Upgradeable,
    ReentrancyGuardTransient
{
    /// @custom:storage-location erc7201:tintswap.storage.TintPrices
    struct TintPricesStorage {
        address pyth;
        mapping(address token => Source) sources;
        mapping(uint32 feedId => StoredPrice) stored;
        address priceSigner;
        mapping(uint32 feedId => SignedFeed) signedFeeds;
    }

    struct StoredPrice {
        int64 price;
        int16 exponent;
        uint64 confidence;
        uint64 publishTime;
    }

    uint8 public constant PRICE_DECIMALS = 8;
    uint64 public constant MAX_PRICE_AGE = 120;
    uint64 public constant MAX_FUTURE_SKEW = 5;
    uint64 public constant MOVE_CHECK_WINDOW = 600;
    uint16 public constant MAX_SPREAD_BPS = 100;
    uint16 public constant MAX_MOVE_BPS = 5_000;
    uint32 public constant MAX_SOURCE_AGE = 172_800;
    bytes4 public constant UPDATE_MAGIC = 0x54494e54;
    bytes32 public constant ENTRY_TYPEHASH = 0xf4698f6c38bbf5e51b04543f273851bd308ea3a0dce9ae00e988187999bbb0e1;
    bytes32 public constant PRICE_BATCH_TYPEHASH = 0x116b8eb36ff30a1a69d2a427dd620521ee5c1934f739baaf041ea61736d7a5f3;
    int16 private constant _SIGNED_EXPONENT = -8;
    uint64 private constant _MAX_CONFIDENCE_RATIO = 100;
    uint256 private constant _BPS = 10_000;

    bytes32 private constant _TINT_PRICES_STORAGE_LOCATION =
        0xc36476af29b3740a1bd3743376337bb31b1a520374f0933943720fb1e8e31500;

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(address initialOwner) external initializer {
        __Ownable_init(initialOwner);
        __Ownable2Step_init();
        __EIP712_init("TintPrices", "1");
    }

    function initializeSignedPrices(address signer) external reinitializer(2) onlyOwner {
        __EIP712_init("TintPrices", "1");
        _setPriceSigner(signer);
    }

    function setPriceSigner(address signer) external onlyOwner {
        _setPriceSigner(signer);
    }

    function setFixedSource(address token, uint64 price) external onlyOwner {
        if (token == address(0)) revert ZeroAddress();
        if (price == 0) revert InvalidPrice(token);
        _getTintPricesStorage().sources[token] = Source(SourceKind.Fixed, 0, price, bytes32(0));
        emit FixedSourceSet(token, price);
    }

    function setSignedSource(
        address token,
        uint32 feedId,
        uint64 maxAge,
        uint16 spreadBps,
        uint16 maxMoveBps,
        uint32 maxSourceAge
    ) external onlyOwner {
        if (token == address(0)) revert ZeroAddress();
        if (feedId == 0) revert InvalidFeedId(feedId);
        if (maxAge == 0 || maxAge > MAX_PRICE_AGE) revert InvalidMaxAge(maxAge);
        if (spreadBps == 0 || spreadBps > MAX_SPREAD_BPS) revert InvalidSpread(spreadBps);
        if (maxMoveBps == 0 || maxMoveBps > MAX_MOVE_BPS) revert InvalidMaxMove(maxMoveBps);
        if (maxSourceAge == 0 || maxSourceAge > MAX_SOURCE_AGE) revert InvalidSourceAge(maxSourceAge);
        TintPricesStorage storage $ = _getTintPricesStorage();
        $.sources[token] = Source(SourceKind.Signed, maxAge, 0, bytes32(uint256(feedId)));
        $.signedFeeds[feedId] = SignedFeed(spreadBps, maxMoveBps, maxSourceAge);
        emit SignedSourceSet(token, feedId, maxAge, spreadBps, maxMoveBps, maxSourceAge);
    }

    function removeSource(address token) external onlyOwner {
        if (_getTintPricesStorage().sources[token].kind == SourceKind.None) revert NoSource(token);
        delete _getTintPricesStorage().sources[token];
        emit SourceRemoved(token);
    }

    function updatePrices(bytes[] calldata updates) external nonReentrant {
        _applyAll(updates);
    }

    function updatePyth(bytes[] calldata updates) external payable nonReentrant {
        if (msg.value != 0) revert WrongUpdateFee(msg.value, 0);
        _applyAll(updates);
    }

    function priceOf(address token) external view returns (uint64 price, uint64 updatedAt) {
        (price, , updatedAt) = _quoteOf(token);
    }

    function quoteOf(address token) external view returns (uint64 price, uint64 confidence, uint64 updatedAt) {
        return _quoteOf(token);
    }

    function currentPrice(address token) external view returns (uint64 price) {
        (price, , ) = _quoteOf(token);
    }

    function sourceOf(address token) external view returns (Source memory) {
        return _getTintPricesStorage().sources[token];
    }

    function signedFeedOf(uint32 feedId) external view returns (SignedFeed memory) {
        return _getTintPricesStorage().signedFeeds[feedId];
    }

    function priceSigner() external view returns (address) {
        return _getTintPricesStorage().priceSigner;
    }

    function storedPrice(uint32 feedId) external view returns (StoredPrice memory) {
        return _getTintPricesStorage().stored[feedId];
    }

    function pythUpdateFee(bytes[] calldata) external pure returns (uint256) {
        return 0;
    }

    function version() external pure returns (string memory) {
        return "1.4.0";
    }

    function _authorizeUpgrade(address newImplementation) internal view override onlyOwner {
        if (newImplementation == address(0)) revert ZeroAddress();
    }

    function _setPriceSigner(address signer) private {
        if (signer == address(0)) revert ZeroAddress();
        _getTintPricesStorage().priceSigner = signer;
        emit PriceSignerSet(signer);
    }

    function _applyAll(bytes[] calldata updates) private {
        for (uint256 i = 0; i < updates.length; ++i) {
            _apply(updates[i]);
        }
    }

    function _apply(bytes calldata update) private {
        if (update.length < 4 || bytes4(update[:4]) != UPDATE_MAGIC) revert UnreadableUpdate();
        (uint64 publishTime, Entry[] memory entries, bytes memory signature) = abi.decode(
            update[4:],
            (uint64, Entry[], bytes)
        );
        TintPricesStorage storage $ = _getTintPricesStorage();
        address recovered = ECDSA.recover(_batchDigest(publishTime, entries), signature);
        if (recovered != $.priceSigner) revert BadPriceSigner(recovered);
        if (publishTime > block.timestamp + MAX_FUTURE_SKEW) revert FuturePrice(publishTime, uint64(block.timestamp));
        for (uint256 i = 0; i < entries.length; ++i) {
            _storeEntry($, entries[i], publishTime);
        }
    }

    function _storeEntry(TintPricesStorage storage $, Entry memory entry, uint64 publishTime) private {
        SignedFeed memory feed = $.signedFeeds[entry.feedId];
        if (feed.spreadBps == 0) revert InvalidFeedId(entry.feedId);
        if (entry.price <= 0) revert InvalidFeedPrice(entry.feedId, entry.price);
        if (entry.sourceTime > publishTime || publishTime - entry.sourceTime > feed.maxSourceAge) {
            revert StaleSource(entry.feedId, entry.sourceTime, publishTime);
        }
        StoredPrice storage previous = $.stored[entry.feedId];
        if (publishTime <= previous.publishTime) return;
        if (
            previous.price > 0 &&
            previous.exponent == _SIGNED_EXPONENT &&
            previous.publishTime + MOVE_CHECK_WINDOW >= block.timestamp
        ) {
            _checkMove(entry, previous.price, feed.maxMoveBps);
        }
        uint256 price = uint256(uint64(entry.price));
        uint64 confidence = uint64((price * feed.spreadBps) / _BPS);
        $.stored[entry.feedId] = StoredPrice(entry.price, _SIGNED_EXPONENT, confidence, publishTime);
        emit PriceStored(entry.feedId, entry.price, _SIGNED_EXPONENT, publishTime);
    }

    function _batchDigest(uint64 publishTime, Entry[] memory entries) private view returns (bytes32) {
        bytes32[] memory hashes = new bytes32[](entries.length);
        for (uint256 i = 0; i < entries.length; ++i) {
            hashes[i] = keccak256(
                abi.encode(ENTRY_TYPEHASH, entries[i].feedId, entries[i].price, entries[i].sourceTime)
            );
        }
        return
            _hashTypedDataV4(
                keccak256(abi.encode(PRICE_BATCH_TYPEHASH, publishTime, keccak256(abi.encodePacked(hashes))))
            );
    }

    function _quoteOf(address token) private view returns (uint64, uint64, uint64) {
        Source memory source = _getTintPricesStorage().sources[token];
        if (source.kind == SourceKind.Fixed) return (source.fixedPrice, 0, uint64(block.timestamp));
        if (source.kind == SourceKind.Signed) return _signedQuote(token, source);
        revert NoSource(token);
    }

    function _signedQuote(address token, Source memory source) private view returns (uint64, uint64, uint64) {
        StoredPrice memory latest = _getTintPricesStorage().stored[uint32(uint256(source.feedId))];
        if (
            latest.price <= 0 ||
            latest.exponent != _SIGNED_EXPONENT ||
            latest.publishTime + source.maxAge < block.timestamp ||
            latest.confidence > uint64(latest.price) / _MAX_CONFIDENCE_RATIO
        ) revert PriceUnavailable(token);
        return (uint64(latest.price), latest.confidence, latest.publishTime);
    }

    function _checkMove(Entry memory entry, int64 stored, uint16 maxMoveBps) private pure {
        uint256 before = uint256(uint64(stored));
        uint256 next = uint256(uint64(entry.price));
        uint256 move = next > before ? next - before : before - next;
        if (move * _BPS > before * maxMoveBps) revert PriceMoveTooLarge(entry.feedId, stored, entry.price);
    }

    function _getTintPricesStorage() private pure returns (TintPricesStorage storage $) {
        assembly {
            $.slot := _TINT_PRICES_STORAGE_LOCATION
        }
    }
}
