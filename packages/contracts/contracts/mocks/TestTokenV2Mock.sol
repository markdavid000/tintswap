// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {TestToken} from "../tokens/TestToken.sol";

contract TestTokenV2Mock is TestToken {
    function newFeature() external pure returns (string memory) {
        return "v2";
    }
}
