// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {IPythPro} from "../interfaces/IPythPro.sol";

contract PythProMock is IPythPro {
    address public immutable SIGNER;
    uint256 private immutable _FEE;

    error BadSignature();
    error WrongFee();

    constructor(uint256 fee, address signer) {
        _FEE = fee;
        SIGNER = signer;
    }

    fallback(bytes calldata) external returns (bytes memory) {
        return abi.encode(_FEE);
    }

    function verifyUpdate(bytes calldata update) external payable returns (bytes memory payload, address) {
        if (msg.value < _FEE) revert WrongFee();
        if (update.length < 20 || address(bytes20(update[:20])) != SIGNER) revert BadSignature();
        return (update[20:], SIGNER);
    }
}
