// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {IAggregatorV3} from "../interfaces/IAggregatorV3.sol";

contract MockChainlinkFeed is IAggregatorV3 {
    uint8 private immutable _DECIMALS;
    int256 private _answer;
    uint256 private _updatedAt;
    uint80 private _roundId = 1;
    uint80 private _answeredInRound = 1;
    bool private _unstarted;

    constructor(uint8 decimals_, int256 answer_) {
        _DECIMALS = decimals_;
        _answer = answer_;
        _updatedAt = block.timestamp;
    }

    function set(int256 answer_, uint256 updatedAt_) external {
        _answer = answer_;
        _updatedAt = updatedAt_;
    }

    function setRound(uint80 roundId_, uint80 answeredInRound_, bool unstarted_) external {
        _roundId = roundId_;
        _answeredInRound = answeredInRound_;
        _unstarted = unstarted_;
    }

    function decimals() external view returns (uint8) {
        return _DECIMALS;
    }

    function latestRoundData() external view returns (uint80, int256, uint256, uint256, uint80) {
        return (_roundId, _answer, _unstarted ? 0 : _updatedAt, _updatedAt, _answeredInRound);
    }
}
