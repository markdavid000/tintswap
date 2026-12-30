// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

interface IPythPro {
    function verifyUpdate(bytes calldata update) external payable returns (bytes memory payload, address signer);
}
