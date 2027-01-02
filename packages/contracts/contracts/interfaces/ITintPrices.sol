// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

interface ITintPrices {
    enum SourceKind {
        None,
        Fixed,
        Pyth
    }

    struct Source {
        SourceKind kind;
        uint64 maxAge;
        uint64 fixedPrice;
        bytes32 pythId;
    }

    event FixedSourceSet(address indexed token, uint64 price);
    event PythSourceSet(address indexed token, bytes32 priceId, uint64 maxAge);
    event SourceRemoved(address indexed token);
    event PriceStored(uint32 indexed feedId, int64 price, int16 exponent, uint64 publishTime);

    error ZeroAddress();
    error NoSource(address token);
    error InvalidMaxAge(uint64 maxAge);
    error PriceUnavailable(address token);
    error InvalidPrice(address token);
    error WrongUpdateFee(uint256 sent, uint256 required);
    error InvalidFeedId(bytes32 priceId);
    error UnreadableUpdate();
    error UnknownProperty(uint8 property);
    error IncompleteFeed(uint32 feedId);

    function updatePyth(bytes[] calldata updates) external payable;

    function priceOf(address token) external view returns (uint64 price, uint64 updatedAt);

    function quoteOf(address token) external view returns (uint64 price, uint64 confidence, uint64 updatedAt);

    function currentPrice(address token) external view returns (uint64);

    function pythUpdateFee(bytes[] calldata updates) external view returns (uint256);

    function sourceOf(address token) external view returns (Source memory);
}
