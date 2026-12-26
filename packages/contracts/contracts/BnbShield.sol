// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {IERC7984ERC20Wrapper} from "@openzeppelin/confidential-contracts/interfaces/IERC7984ERC20Wrapper.sol";
import {Ownable2StepUpgradeable} from "@openzeppelin/contracts-upgradeable/access/Ownable2StepUpgradeable.sol";
import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import {UUPSUpgradeable} from "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import {PausableUpgradeable} from "@openzeppelin/contracts-upgradeable/utils/PausableUpgradeable.sol";
import {euint64} from "@fhevm/solidity/lib/FHE.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import {IWBNB} from "./interfaces/IWBNB.sol";

contract BnbShield is
    Initializable,
    UUPSUpgradeable,
    Ownable2StepUpgradeable,
    PausableUpgradeable,
    ReentrancyGuardTransient
{
    /// @custom:storage-location erc7201:tintswap.storage.BnbShield
    struct BnbShieldStorage {
        IWBNB wbnb;
        IERC7984ERC20Wrapper confidentialBnb;
    }

    bytes32 private constant _BNB_SHIELD_STORAGE_LOCATION =
        0x43c5eee1ce6905b4f46b36786ae9830838b8a37f76d74eb730b9c996d31bd100;

    event Shielded(address indexed user, euint64 minted);

    error ZeroAddress();
    error WrapperMismatch();
    error NothingToShield();
    error NativeTransferFailed();

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(address initialOwner, IWBNB wbnb_, IERC7984ERC20Wrapper confidentialBnb_) external initializer {
        if (address(wbnb_) == address(0) || address(confidentialBnb_) == address(0)) revert ZeroAddress();
        if (confidentialBnb_.underlying() != address(wbnb_)) revert WrapperMismatch();
        __Ownable_init(initialOwner);
        __Ownable2Step_init();
        __Pausable_init();
        BnbShieldStorage storage $ = _getBnbShieldStorage();
        $.wbnb = wbnb_;
        $.confidentialBnb = confidentialBnb_;
    }

    function shield() external payable whenNotPaused nonReentrant {
        BnbShieldStorage storage $ = _getBnbShieldStorage();
        uint256 excess = msg.value % $.confidentialBnb.rate();
        uint256 amount = msg.value - excess;
        if (amount == 0) revert NothingToShield();
        $.wbnb.deposit{value: amount}();
        SafeERC20.forceApprove($.wbnb, address($.confidentialBnb), amount);
        euint64 minted = $.confidentialBnb.wrap(msg.sender, amount);
        if (excess > 0) {
            (bool sent, ) = payable(msg.sender).call{value: excess}("");
            if (!sent) revert NativeTransferFailed();
        }
        emit Shielded(msg.sender, minted);
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    function wbnb() external view returns (address) {
        return address(_getBnbShieldStorage().wbnb);
    }

    function confidentialBnb() external view returns (address) {
        return address(_getBnbShieldStorage().confidentialBnb);
    }

    function version() external pure returns (string memory) {
        return "1.0.0";
    }

    function _authorizeUpgrade(address newImplementation) internal view override onlyOwner {
        if (newImplementation == address(0)) revert ZeroAddress();
    }

    function _getBnbShieldStorage() private pure returns (BnbShieldStorage storage $) {
        assembly {
            $.slot := _BNB_SHIELD_STORAGE_LOCATION
        }
    }
}
