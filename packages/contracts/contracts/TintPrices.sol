// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Ownable2StepUpgradeable} from "@openzeppelin/contracts-upgradeable/access/Ownable2StepUpgradeable.sol";
import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import {UUPSUpgradeable} from "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import {IPyth} from "@pythnetwork/pyth-sdk-solidity/IPyth.sol";
import {PythStructs} from "@pythnetwork/pyth-sdk-solidity/PythStructs.sol";
import {IAggregatorV3} from "./interfaces/IAggregatorV3.sol";
import {ITintPrices} from "./interfaces/ITintPrices.sol";

contract TintPrices is ITintPrices, Initializable, UUPSUpgradeable, Ownable2StepUpgradeable {
    /// @custom:storage-location erc7201:tintswap.storage.TintPrices
    struct TintPricesStorage {
        IPyth pyth;
        mapping(address token => Source) sources;
    }

    uint8 public constant PRICE_DECIMALS = 8;
    uint64 private constant _MAX_CONFIDENCE_RATIO = 20;

    bytes32 private constant _TINT_PRICES_STORAGE_LOCATION =
        0xc36476af29b3740a1bd3743376337bb31b1a520374f0933943720fb1e8e31500;

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(address initialOwner, IPyth pyth_) external initializer {
        if (address(pyth_) == address(0)) revert ZeroAddress();
        __Ownable_init(initialOwner);
        __Ownable2Step_init();
        _getTintPricesStorage().pyth = pyth_;
    }

    function setChainlinkSource(address token, IAggregatorV3 feed, uint64 maxAge) external onlyOwner {
        if (token == address(0) || address(feed) == address(0)) revert ZeroAddress();
        _getTintPricesStorage().sources[token] = Source(
            SourceKind.Chainlink,
            address(feed),
            bytes32(0),
            maxAge,
            0,
            0,
            0
        );
        emit ChainlinkSourceSet(token, address(feed), maxAge);
    }

    function setFixedSource(address token, uint64 price) external onlyOwner {
        if (token == address(0)) revert ZeroAddress();
        if (price == 0) revert InvalidPrice(token);
        _getTintPricesStorage().sources[token] = Source(SourceKind.Fixed, address(0), bytes32(0), 0, price, 0, 0);
        emit FixedSourceSet(token, price);
    }

    function setPythSource(address token, bytes32 priceId, uint64 maxAge) external onlyOwner {
        if (token == address(0)) revert ZeroAddress();
        _getTintPricesStorage().sources[token] = Source(SourceKind.Pyth, address(0), priceId, maxAge, 0, 0, 0);
        emit PythSourceSet(token, priceId, maxAge);
    }

    function setPublishedPrice(address token, uint64 price) external onlyOwner {
        Source storage source = _getTintPricesStorage().sources[token];
        if (source.kind != SourceKind.Pyth) revert NotPythSource(token);
        if (price == 0) revert InvalidPrice(token);
        source.publishedPrice = price;
        source.publishedAt = uint64(block.timestamp);
        emit PricePublished(token, price);
    }

    function removeSource(address token) external onlyOwner {
        if (_getTintPricesStorage().sources[token].kind == SourceKind.None) revert NoSource(token);
        delete _getTintPricesStorage().sources[token];
        emit SourceRemoved(token);
    }

    function updatePyth(bytes[] calldata updates) external payable {
        IPyth oracle = _getTintPricesStorage().pyth;
        uint256 fee = oracle.getUpdateFee(updates);
        if (msg.value != fee) revert WrongUpdateFee(msg.value, fee);
        oracle.updatePriceFeeds{value: fee}(updates);
    }

    function priceOf(address token) external view returns (uint64 price, uint64 updatedAt) {
        return _priceOf(token);
    }

    function currentPrice(address token) external view returns (uint64 price) {
        (price, ) = _priceOf(token);
    }

    function pythUpdateFee(bytes[] calldata updates) external view returns (uint256) {
        return _getTintPricesStorage().pyth.getUpdateFee(updates);
    }

    function sourceOf(address token) external view returns (Source memory) {
        return _getTintPricesStorage().sources[token];
    }

    function pyth() external view returns (address) {
        return address(_getTintPricesStorage().pyth);
    }

    function version() external pure returns (string memory) {
        return "1.0.0";
    }

    function _authorizeUpgrade(address newImplementation) internal view override onlyOwner {
        if (newImplementation == address(0)) revert ZeroAddress();
    }

    function _priceOf(address token) private view returns (uint64, uint64) {
        Source memory source = _getTintPricesStorage().sources[token];
        if (source.kind == SourceKind.Fixed) return (source.fixedPrice, uint64(block.timestamp));
        if (source.kind == SourceKind.Chainlink) return _chainlinkPrice(token, source);
        if (source.kind == SourceKind.Pyth) return _pythPrice(token, source);
        revert NoSource(token);
    }

    function _chainlinkPrice(address token, Source memory source) private view returns (uint64, uint64) {
        IAggregatorV3 feed = IAggregatorV3(source.feed);
        (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound) = feed
            .latestRoundData();
        if (answer <= 0) revert InvalidPrice(token);
        if (startedAt == 0 || answeredInRound < roundId) revert PriceUnavailable(token);
        if (updatedAt + source.maxAge < block.timestamp) revert PriceUnavailable(token);
        int32 exponent = -int32(uint32(feed.decimals()));
        return (_normalise(token, uint256(answer), exponent), uint64(updatedAt));
    }

    function _pythPrice(address token, Source memory source) private view returns (uint64, uint64) {
        try _getTintPricesStorage().pyth.getPriceUnsafe(source.pythId) returns (PythStructs.Price memory latest) {
            if (latest.price <= 0 || latest.publishTime + source.maxAge < block.timestamp) {
                return _publishedPrice(token, source);
            }
            if (latest.conf > uint64(latest.price) / _MAX_CONFIDENCE_RATIO) {
                return _publishedPrice(token, source);
            }
            return (_normalise(token, uint256(uint64(latest.price)), latest.expo), uint64(latest.publishTime));
        } catch {
            return _publishedPrice(token, source);
        }
    }

    function _publishedPrice(address token, Source memory source) private view returns (uint64, uint64) {
        if (source.publishedPrice != 0 && source.publishedAt + source.maxAge >= block.timestamp) {
            return (source.publishedPrice, source.publishedAt);
        }
        revert PriceUnavailable(token);
    }

    function _normalise(address token, uint256 value, int32 exponent) private pure returns (uint64) {
        int32 shift = exponent + int32(uint32(PRICE_DECIMALS));
        uint256 scaled;
        if (shift >= 0) {
            if (shift > 18) revert InvalidPrice(token);
            scaled = value * 10 ** uint32(shift);
        } else {
            if (shift < -36) revert InvalidPrice(token);
            scaled = value / 10 ** uint32(-shift);
        }
        if (scaled == 0 || scaled > type(uint64).max) revert InvalidPrice(token);
        return uint64(scaled);
    }

    function _getTintPricesStorage() private pure returns (TintPricesStorage storage $) {
        assembly {
            $.slot := _TINT_PRICES_STORAGE_LOCATION
        }
    }
}
