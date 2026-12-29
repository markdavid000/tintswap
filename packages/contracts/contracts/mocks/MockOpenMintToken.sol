// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract MockOpenMintToken is ERC20 {
    uint256 public constant MAX_MINT = 1_000_000 * 10 ** 6;

    error MintAmountExceedsMax(uint256 amount, uint256 max);

    constructor() ERC20("USDC Mock", "USDCMock") {}

    function mint(address to, uint256 amount) external {
        if (amount > MAX_MINT) revert MintAmountExceedsMax(amount, MAX_MINT);
        _mint(to, amount);
    }

    function decimals() public pure override returns (uint8) {
        return 6;
    }
}
