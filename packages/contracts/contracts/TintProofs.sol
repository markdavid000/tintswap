// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC7984} from "@openzeppelin/confidential-contracts/interfaces/IERC7984.sol";
import {Ownable2StepUpgradeable} from "@openzeppelin/contracts-upgradeable/access/Ownable2StepUpgradeable.sol";
import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import {UUPSUpgradeable} from "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import {PausableUpgradeable} from "@openzeppelin/contracts-upgradeable/utils/PausableUpgradeable.sol";
import {EnumerableSet} from "@openzeppelin/contracts/utils/structs/EnumerableSet.sol";
import {ITintProofs} from "./interfaces/ITintProofs.sol";
import {ITintSwapPool} from "./interfaces/ITintSwapPool.sol";

contract TintProofs is ITintProofs, Initializable, UUPSUpgradeable, Ownable2StepUpgradeable, PausableUpgradeable {
    using EnumerableSet for EnumerableSet.UintSet;

    /// @custom:storage-location erc7201:tintswap.storage.TintProofs
    struct TintProofsStorage {
        ITintSwapPool pool;
        uint256 nextProofId;
        EnumerableSet.UintSet pending;
        mapping(uint256 proofId => Proof) proofs;
    }

    uint256 public constant MAX_PENDING = 50;

    bytes32 private constant _TINT_PROOFS_STORAGE_LOCATION =
        0xb7c4a0fc484f9ed3371d4dae7a74bd43e2af7667ef35d6dc8c0902045d8bf000;

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(address initialOwner, ITintSwapPool pool_) external initializer {
        if (address(pool_) == address(0)) revert ZeroAddress();
        __Ownable_init(initialOwner);
        __Ownable2Step_init();
        __Pausable_init();
        FHE.setCoprocessor(ZamaConfig.getBscCoprocessorConfig());
        _getTintProofsStorage().pool = pool_;
    }

    function prove(address token, uint64 threshold) external whenNotPaused returns (uint256 proofId) {
        TintProofsStorage storage $ = _getTintProofsStorage();
        if (!$.pool.isListed(token)) revert TokenNotListed(token);
        euint64 balance = IERC7984(token).confidentialBalanceOf(msg.sender);
        if (!FHE.isInitialized(balance) || !FHE.isAllowed(balance, address(this))) {
            revert BalanceNotShared(token, msg.sender);
        }
        proofId = ++$.nextProofId;
        if (!$.pending.add(proofId) || $.pending.length() > MAX_PENDING) revert TooManyPending(MAX_PENDING);
        ebool answer = FHE.makePubliclyDecryptable(FHE.allowThis(FHE.ge(balance, threshold)));
        $.proofs[proofId] = Proof({
            holder: msg.sender,
            token: token,
            threshold: threshold,
            provenAt: uint64(block.timestamp),
            checkedAt: 0,
            finalized: false,
            result: false,
            answer: answer
        });
        emit ProofRequested(proofId, msg.sender, token, threshold, answer);
    }

    function finalize(uint256 proofId, bool result, bytes calldata decryptionProof) external {
        TintProofsStorage storage $ = _getTintProofsStorage();
        Proof storage proof = $.proofs[proofId];
        if (proof.holder == address(0)) revert UnknownProof(proofId);
        if (!$.pending.remove(proofId)) revert AlreadyFinalized(proofId);
        proof.finalized = true;
        proof.result = result;
        proof.checkedAt = uint64(block.timestamp);
        emit ProofFinalized(proofId, proof.holder, proof.token, proof.threshold, result);
        bytes32[] memory handles = new bytes32[](1);
        handles[0] = FHE.toBytes32(proof.answer);
        FHE.checkSignatures(handles, abi.encode(result), decryptionProof);
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    function proofOf(uint256 proofId) external view returns (Proof memory) {
        return _getTintProofsStorage().proofs[proofId];
    }

    function pendingProofs() external view returns (uint256[] memory) {
        return _getTintProofsStorage().pending.values();
    }

    function pool() external view returns (address) {
        return address(_getTintProofsStorage().pool);
    }

    function version() external pure returns (string memory) {
        return "1.0.0";
    }

    function _authorizeUpgrade(address newImplementation) internal view override onlyOwner {
        if (newImplementation == address(0)) revert ZeroAddress();
    }

    function _getTintProofsStorage() private pure returns (TintProofsStorage storage $) {
        assembly {
            $.slot := _TINT_PROOFS_STORAGE_LOCATION
        }
    }
}
