// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Ownable2StepUpgradeable} from "@openzeppelin/contracts-upgradeable/access/Ownable2StepUpgradeable.sol";
import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import {UUPSUpgradeable} from "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import {IPyth} from "@pythnetwork/pyth-sdk-solidity/IPyth.sol";
import {PythStructs} from "@pythnetwork/pyth-sdk-solidity/PythStructs.sol";
import {ITintPrices} from "./interfaces/ITintPrices.sol";

contract TintPrices is ITintPrices, Initializable, UUPSUpgradeable, Ownable2StepUpgradeable {
    /// @custom:storage-location erc7201:tintswap.storage.TintPrices
    struct TintPricesStorage {
        IPyth pyth;
        mapping(address token => Source) sources;
    }

    uint8 public constant PRICE_DECIMALS = 8;
    uint64 public constant MAX_PRICE_AGE = 120;
    uint64 private constant _MAX_CONFIDENCE_RATIO = 100;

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

    function setFixedSource(address token, uint64 price) external onlyOwner {
        if (token == address(0)) revert ZeroAddress();
        if (price == 0) revert InvalidPrice(token);
        _getTintPricesStorage().sources[token] = Source(SourceKind.Fixed, 0, price, bytes32(0));
        emit FixedSourceSet(token, price);
    }

    function setPythSource(address token, bytes32 priceId, uint64 maxAge) external onlyOwner {
        if (token == address(0)) revert ZeroAddress();
        if (maxAge == 0 || maxAge > MAX_PRICE_AGE) revert InvalidMaxAge(maxAge);
        _getTintPricesStorage().sources[token] = Source(SourceKind.Pyth, maxAge, 0, priceId);
        emit PythSourceSet(token, priceId, maxAge);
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
        if (source.kind == SourceKind.Pyth) return _pythPrice(token, source);
        revert NoSource(token);
    }

    function _pythPrice(address token, Source memory source) private view returns (uint64, uint64) {
        try _getTintPricesStorage().pyth.getPriceUnsafe(source.pythId) returns (PythStructs.Price memory latest) {
            if (
                latest.price <= 0 ||
                latest.publishTime + source.maxAge < block.timestamp ||
                latest.conf > uint64(latest.price) / _MAX_CONFIDENCE_RATIO
            ) revert PriceUnavailable(token);
            return (_normalise(token, uint256(uint64(latest.price)), latest.expo), uint64(latest.publishTime));
        } catch {
            revert PriceUnavailable(token);
        }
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
