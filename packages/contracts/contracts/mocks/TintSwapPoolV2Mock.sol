// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {TintSwapPool} from "../TintSwapPool.sol";

contract TintSwapPoolV2Mock is TintSwapPool {
    function newFeature() external pure returns (string memory) {
        return "v2";
    }
}
