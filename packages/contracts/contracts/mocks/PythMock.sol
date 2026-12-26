// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {MockPyth} from "@pythnetwork/pyth-sdk-solidity/MockPyth.sol";

contract PythMock is MockPyth {
    constructor(uint256 validTimePeriod, uint256 singleUpdateFee) MockPyth(validTimePeriod, singleUpdateFee) {}
}
