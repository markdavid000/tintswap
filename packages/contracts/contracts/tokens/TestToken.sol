// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {AccessControlUpgradeable} from "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import {ERC20Upgradeable} from "@openzeppelin/contracts-upgradeable/token/ERC20/ERC20Upgradeable.sol";
import {IMintable} from "../interfaces/IMintable.sol";

contract TestToken is IMintable, Initializable, ERC20Upgradeable, AccessControlUpgradeable {
    /// @custom:storage-location erc7201:tintswap.storage.TestToken
    struct TestTokenStorage {
        uint8 decimals;
    }

    bytes32 public constant MINTER_ROLE = keccak256("MINTER_ROLE");

    bytes32 private constant _TEST_TOKEN_STORAGE_LOCATION =
        0xae0439277e987758dc3bdab3f7877eeff9c98a1a7b045d1678ebe9ef90a64900;

    error ZeroAdmin();

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(
        string calldata name_,
        string calldata symbol_,
        uint8 decimals_,
        address admin
    ) external initializer {
        if (admin == address(0)) revert ZeroAdmin();
        __ERC20_init(name_, symbol_);
        __AccessControl_init();
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _getTestTokenStorage().decimals = decimals_;
    }

    function mint(address to, uint256 amount) external onlyRole(MINTER_ROLE) {
        _mint(to, amount);
    }

    function version() external pure returns (string memory) {
        return "1.0.0";
    }

    function decimals() public view override returns (uint8) {
        return _getTestTokenStorage().decimals;
    }

    function _getTestTokenStorage() private pure returns (TestTokenStorage storage $) {
        assembly {
            $.slot := _TEST_TOKEN_STORAGE_LOCATION
        }
    }
}
