// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

contract RejectingCaller {
    error CallFailed(bytes reason);

    function forward(address target, bytes calldata data) external payable {
        (bool ok, bytes memory reason) = target.call{value: msg.value}(data);
        if (!ok) revert CallFailed(reason);
    }
}
