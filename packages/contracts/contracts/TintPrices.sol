// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Ownable2StepUpgradeable} from "@openzeppelin/contracts-upgradeable/access/Ownable2StepUpgradeable.sol";
import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import {UUPSUpgradeable} from "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import {IPythPro} from "./interfaces/IPythPro.sol";
import {ITintPrices} from "./interfaces/ITintPrices.sol";

contract TintPrices is ITintPrices, Initializable, UUPSUpgradeable, Ownable2StepUpgradeable, ReentrancyGuardTransient {
    /// @custom:storage-location erc7201:tintswap.storage.TintPrices
    struct TintPricesStorage {
        address pyth;
        mapping(address token => Source) sources;
        mapping(uint32 feedId => StoredPrice) stored;
    }

    struct StoredPrice {
        int64 price;
        int16 exponent;
        uint64 confidence;
        uint64 publishTime;
    }

    uint8 public constant PRICE_DECIMALS = 8;
    uint64 public constant MAX_PRICE_AGE = 120;
    uint64 private constant _MAX_CONFIDENCE_RATIO = 100;
    uint32 private constant _PAYLOAD_MAGIC = 0x93c7d375;
    bytes4 private constant _VERIFICATION_FEE = bytes4(keccak256("verification_fee()"));
    uint8 private constant _PROPERTY_PRICE = 0;
    uint8 private constant _PROPERTY_EXPONENT = 4;
    uint8 private constant _PROPERTY_CONFIDENCE = 5;
    uint256 private constant _ALL_PROPERTIES = 7;

    bytes32 private constant _TINT_PRICES_STORAGE_LOCATION =
        0xc36476af29b3740a1bd3743376337bb31b1a520374f0933943720fb1e8e31500;

    /// @custom:oz-upgrades-unsafe-allow state-variable-immutable
    IPythPro public immutable PYTH_PRO;

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor(IPythPro pythPro_) {
        if (address(pythPro_) == address(0)) revert ZeroAddress();
        PYTH_PRO = pythPro_;
        _disableInitializers();
    }

    function initialize(address initialOwner) external initializer {
        __Ownable_init(initialOwner);
        __Ownable2Step_init();
    }

    function setFixedSource(address token, uint64 price) external onlyOwner {
        if (token == address(0)) revert ZeroAddress();
        if (price == 0) revert InvalidPrice(token);
        _getTintPricesStorage().sources[token] = Source(SourceKind.Fixed, 0, price, bytes32(0));
        emit FixedSourceSet(token, price);
    }

    function setPythSource(address token, bytes32 priceId, uint64 maxAge) external onlyOwner {
        if (token == address(0)) revert ZeroAddress();
        if (maxAge == 0 || maxAge > MAX_PRICE_AGE) revert InvalidMaxAge(maxAge);
        if (priceId == bytes32(0) || uint256(priceId) > type(uint32).max) revert InvalidFeedId(priceId);
        _getTintPricesStorage().sources[token] = Source(SourceKind.Pyth, maxAge, 0, priceId);
        emit PythSourceSet(token, priceId, maxAge);
    }

    function removeSource(address token) external onlyOwner {
        if (_getTintPricesStorage().sources[token].kind == SourceKind.None) revert NoSource(token);
        delete _getTintPricesStorage().sources[token];
        emit SourceRemoved(token);
    }

    function updatePyth(bytes[] calldata updates) external payable nonReentrant {
        uint256 each = _verificationFee();
        uint256 fee = each * updates.length;
        if (msg.value != fee) revert WrongUpdateFee(msg.value, fee);
        bytes[] memory payloads = new bytes[](updates.length);
        for (uint256 i = 0; i < updates.length; ++i) {
            address signer;
            (payloads[i], signer) = PYTH_PRO.verifyUpdate{value: each}(updates[i]);
            if (signer == address(0)) revert UnreadableUpdate();
        }
        for (uint256 i = 0; i < payloads.length; ++i) {
            _store(payloads[i]);
        }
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

    function pythUpdateFee(bytes[] calldata updates) external view returns (uint256) {
        return _verificationFee() * updates.length;
    }

    function sourceOf(address token) external view returns (Source memory) {
        return _getTintPricesStorage().sources[token];
    }

    function storedPrice(uint32 feedId) external view returns (StoredPrice memory) {
        return _getTintPricesStorage().stored[feedId];
    }

    function version() external pure returns (string memory) {
        return "1.3.0";
    }

    function _authorizeUpgrade(address newImplementation) internal view override onlyOwner {
        if (newImplementation == address(0)) revert ZeroAddress();
    }

    function _store(bytes memory payload) private {
        uint256 pos = 0;
        uint256 magic;
        (magic, pos) = _read(payload, pos, 4);
        if (magic != _PAYLOAD_MAGIC) revert UnreadableUpdate();
        uint256 timestampUs;
        (timestampUs, pos) = _read(payload, pos, 8);
        uint256 feeds;
        (feeds, pos) = _read(payload, pos + 1, 1);
        uint64 publishTime = uint64(timestampUs / 1_000_000);
        mapping(uint32 => StoredPrice) storage stored = _getTintPricesStorage().stored;
        for (uint256 f = 0; f < feeds; ++f) {
            uint32 feedId;
            StoredPrice memory next;
            (feedId, next, pos) = _readFeed(payload, pos, publishTime);
            if (publishTime > stored[feedId].publishTime) {
                stored[feedId] = next;
                emit PriceStored(feedId, next.price, next.exponent, publishTime);
            }
        }
        if (pos != payload.length) revert UnreadableUpdate();
    }

    function _quoteOf(address token) private view returns (uint64, uint64, uint64) {
        Source memory source = _getTintPricesStorage().sources[token];
        if (source.kind == SourceKind.Fixed) return (source.fixedPrice, 0, uint64(block.timestamp));
        if (source.kind == SourceKind.Pyth) return _pythQuote(token, source);
        revert NoSource(token);
    }

    function _pythQuote(address token, Source memory source) private view returns (uint64, uint64, uint64) {
        uint256 feedId = uint256(source.pythId);
        if (feedId > type(uint32).max) revert PriceUnavailable(token);
        StoredPrice memory latest = _getTintPricesStorage().stored[uint32(feedId)];
        if (
            latest.price <= 0 ||
            latest.publishTime + source.maxAge < block.timestamp ||
            latest.confidence > uint64(latest.price) / _MAX_CONFIDENCE_RATIO
        ) revert PriceUnavailable(token);
        return (
            _normalise(token, uint256(uint64(latest.price)), latest.exponent),
            uint64(_scale(token, latest.confidence, latest.exponent)),
            latest.publishTime
        );
    }

    function _verificationFee() private view returns (uint256) {
        (bool ok, bytes memory answer) = address(PYTH_PRO).staticcall(abi.encodeWithSelector(_VERIFICATION_FEE));
        if (!ok || answer.length != 32) revert UnreadableUpdate();
        return abi.decode(answer, (uint256));
    }

    function _normalise(address token, uint256 value, int16 exponent) private pure returns (uint64) {
        uint256 scaled = _scale(token, value, exponent);
        if (scaled == 0 || scaled > type(uint64).max) revert InvalidPrice(token);
        return uint64(scaled);
    }

    function _scale(address token, uint256 value, int16 exponent) private pure returns (uint256) {
        int32 shift = int32(exponent) + int32(uint32(PRICE_DECIMALS));
        if (shift >= 0) {
            if (shift > 18) revert InvalidPrice(token);
            return value * 10 ** uint32(shift);
        }
        if (shift < -36) revert InvalidPrice(token);
        return value / 10 ** uint32(-shift);
    }

    function _readFeed(
        bytes memory payload,
        uint256 start,
        uint64 publishTime
    ) private pure returns (uint32, StoredPrice memory next, uint256 pos) {
        uint256 feedId;
        uint256 properties;
        (feedId, pos) = _read(payload, start, 4);
        (properties, pos) = _read(payload, pos, 1);
        next.publishTime = publishTime;
        uint256 seen = 0;
        for (uint256 p = 0; p < properties; ++p) {
            uint256 property;
            uint256 value;
            uint256 bit = 0;
            (property, pos) = _read(payload, pos, 1);
            if (property == _PROPERTY_EXPONENT) {
                (value, pos) = _read(payload, pos, 2);
                next.exponent = int16(uint16(value));
                bit = 2;
            } else if (property == _PROPERTY_PRICE) {
                (value, pos) = _read(payload, pos, 8);
                next.price = int64(uint64(value));
                bit = 1;
            } else if (property == _PROPERTY_CONFIDENCE) {
                (value, pos) = _read(payload, pos, 8);
                next.confidence = uint64(value);
                bit = 4;
            } else {
                revert UnknownProperty(uint8(property));
            }
            if (seen & bit != 0) revert IncompleteFeed(uint32(feedId));
            seen |= bit;
        }
        if (seen != _ALL_PROPERTIES) revert IncompleteFeed(uint32(feedId));
        return (uint32(feedId), next, pos);
    }

    function _read(bytes memory data, uint256 pos, uint256 size) private pure returns (uint256 value, uint256) {
        if (pos + size > data.length) revert UnreadableUpdate();
        for (uint256 i = 0; i < size; ++i) {
            value = (value << 8) | uint8(data[pos + i]);
        }
        return (value, pos + size);
    }

    function _getTintPricesStorage() private pure returns (TintPricesStorage storage $) {
        assembly {
            $.slot := _TINT_PRICES_STORAGE_LOCATION
        }
    }
}
