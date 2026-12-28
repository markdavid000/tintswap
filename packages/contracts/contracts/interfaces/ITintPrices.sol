// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

interface ITintPrices {
    enum SourceKind {
        None,
        Chainlink,
        Fixed,
        Pyth
    }

    struct Source {
        SourceKind kind;
        address feed;
        bytes32 pythId;
        uint64 maxAge;
        uint64 fixedPrice;
        uint64 publishedPrice;
        uint64 publishedAt;
    }

    event ChainlinkSourceSet(address indexed token, address feed, uint64 maxAge);
    event FixedSourceSet(address indexed token, uint64 price);
    event PythSourceSet(address indexed token, bytes32 priceId, uint64 maxAge);
    event PricePublished(address indexed token, uint64 price);
    event SourceRemoved(address indexed token);

    error ZeroAddress();
    error NoSource(address token);
    error NotPythSource(address token);
    error PriceUnavailable(address token);
    error InvalidPrice(address token);
    error WrongUpdateFee(uint256 sent, uint256 required);

    function updatePyth(bytes[] calldata updates) external payable;

    function priceOf(address token) external view returns (uint64 price, uint64 updatedAt);

    function currentPrice(address token) external view returns (uint64);

    function pythUpdateFee(bytes[] calldata updates) external view returns (uint256);

    function sourceOf(address token) external view returns (Source memory);
}
