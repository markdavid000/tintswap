// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {ebool} from "@fhevm/solidity/lib/FHE.sol";

interface ITintProofs {
    struct Proof {
        address holder;
        address token;
        uint64 threshold;
        uint64 provenAt;
        uint64 checkedAt;
        bool finalized;
        bool result;
        ebool answer;
    }

    event ProofRequested(
        uint256 indexed proofId,
        address indexed holder,
        address indexed token,
        uint64 threshold,
        ebool answer
    );
    event ProofFinalized(
        uint256 indexed proofId,
        address indexed holder,
        address indexed token,
        uint64 threshold,
        bool result
    );

    error ZeroAddress();
    error TokenNotListed(address token);
    error BalanceNotShared(address token, address holder);
    error UnknownProof(uint256 proofId);
    error AlreadyFinalized(uint256 proofId);
    error TooManyPending(uint256 limit);

    function prove(address token, uint64 threshold) external returns (uint256 proofId);

    function finalize(uint256 proofId, bool result, bytes calldata decryptionProof) external;

    function proofOf(uint256 proofId) external view returns (Proof memory);

    function pendingProofs() external view returns (uint256[] memory);
}
