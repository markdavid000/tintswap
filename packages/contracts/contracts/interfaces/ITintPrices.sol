// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

interface ITintPrices {
    enum SourceKind {
        None,
        Fixed,
        Pyth,
        Signed
    }

    struct Source {
        SourceKind kind;
        uint64 maxAge;
        uint64 fixedPrice;
        /// @custom:oz-renamed-from pythId
        bytes32 feedId;
    }

    struct SignedFeed {
        uint16 spreadBps;
        uint16 maxMoveBps;
        uint32 maxSourceAge;
    }

    struct Entry {
        uint32 feedId;
        int64 price;
        uint64 sourceTime;
    }

    event FixedSourceSet(address indexed token, uint64 price);
    event SignedSourceSet(
        address indexed token,
        uint32 indexed feedId,
        uint64 maxAge,
        uint16 spreadBps,
        uint16 maxMoveBps,
        uint32 maxSourceAge
    );
    event SourceRemoved(address indexed token);
    event PriceSignerSet(address indexed signer);
    event PriceStored(uint32 indexed feedId, int64 price, int16 exponent, uint64 publishTime);

    error ZeroAddress();
    error NoSource(address token);
    error InvalidMaxAge(uint64 maxAge);
    error InvalidSpread(uint16 spreadBps);
    error InvalidMaxMove(uint16 maxMoveBps);
    error InvalidSourceAge(uint32 maxSourceAge);
    error PriceUnavailable(address token);
    error InvalidPrice(address token);
    error WrongUpdateFee(uint256 sent, uint256 required);
    error InvalidFeedId(uint32 feedId);
    error UnreadableUpdate();
    error BadPriceSigner(address recovered);
    error FuturePrice(uint64 publishTime, uint64 blockTime);
    error InvalidFeedPrice(uint32 feedId, int64 price);
    error StaleSource(uint32 feedId, uint64 sourceTime, uint64 publishTime);
    error PriceMoveTooLarge(uint32 feedId, int64 stored, int64 price);

    function updatePrices(bytes[] calldata updates) external;

    function updatePyth(bytes[] calldata updates) external payable;

    function priceOf(address token) external view returns (uint64 price, uint64 updatedAt);

    function quoteOf(address token) external view returns (uint64 price, uint64 confidence, uint64 updatedAt);

    function currentPrice(address token) external view returns (uint64);

    function pythUpdateFee(bytes[] calldata updates) external view returns (uint256);

    function sourceOf(address token) external view returns (Source memory);
}
