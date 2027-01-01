// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {IERC7984} from "@openzeppelin/confidential-contracts/interfaces/IERC7984.sol";
import {ITintJobs} from "../interfaces/ITintJobs.sol";
import {ITintPrices} from "../interfaces/ITintPrices.sol";
import {ITintSwapPool} from "../interfaces/ITintSwapPool.sol";

library PoolJobs {
    struct Pair {
        address tokenA;
        address tokenB;
    }

    function refreshPrices(
        ITintSwapPool pool,
        bytes[] calldata updates,
        uint256 paid
    ) internal returns (uint256 change) {
        ITintPrices prices = ITintPrices(pool.prices());
        uint256 fee = updates.length == 0 ? 0 : prices.pythUpdateFee(updates);
        if (paid < fee) revert ITintJobs.UpdateFeeTooLow(paid, fee);
        if (fee != 0) prices.updatePyth{value: fee}(updates);
        change = paid - fee;
    }

    function deposit(
        Pair memory pair,
        address from,
        ebool sellsA,
        euint64 amountA,
        euint64 amountB
    ) internal returns (euint64 kept) {
        euint64 gotA = _pull(pair.tokenA, from, amountA);
        euint64 gotB = _pull(pair.tokenB, from, amountB);
        kept = FHE.select(sellsA, gotA, gotB);
        (euint64 backA, euint64 backB) = _others(sellsA, gotA, gotB);
        payBoth(pair, from, backA, backB);
    }

    function swapSide(
        ITintSwapPool pool,
        Pair memory pair,
        ebool sellsA,
        euint64 spend
    ) internal returns (euint64 back, euint64 outA, euint64 outB) {
        _approve(pool, pair.tokenA);
        _approve(pool, pair.tokenB);
        (euint64 amountA, euint64 amountB) = split(sellsA, spend);
        euint64 zero = FHE.allowTransient(FHE.asEuint64(0), address(pool));
        ITintSwapPool.SwapRequestEncrypted memory request = ITintSwapPool.SwapRequestEncrypted({
            tokenA: pair.tokenA,
            tokenB: pair.tokenB,
            deadline: uint64(block.timestamp),
            amountA: FHE.allowTransient(amountA, address(pool)),
            amountB: FHE.allowTransient(amountB, address(pool)),
            minOutA: zero,
            minOutB: zero
        });
        (euint64 fromA, euint64 fromB) = pool.swapEncrypted(request, new bytes[](0));
        back = FHE.select(sellsA, fromA, fromB);
        (outA, outB) = _others(sellsA, fromA, fromB);
    }

    function split(ebool toA, euint64 amount) internal returns (euint64 amountA, euint64 amountB) {
        euint64 zero = FHE.asEuint64(0);
        amountA = FHE.select(toA, amount, zero);
        amountB = FHE.select(toA, zero, amount);
    }

    function payBoth(
        Pair memory pair,
        address to,
        euint64 amountA,
        euint64 amountB
    ) internal returns (euint64 paidA, euint64 paidB) {
        paidA = IERC7984(pair.tokenA).confidentialTransfer(to, FHE.allowTransient(amountA, pair.tokenA));
        paidB = IERC7984(pair.tokenB).confidentialTransfer(to, FHE.allowTransient(amountB, pair.tokenB));
    }

    function requirePair(ITintSwapPool pool, Pair memory pair) internal view {
        if (pair.tokenA >= pair.tokenB) revert ITintJobs.UnorderedPair(pair.tokenA, pair.tokenB);
        if (!pool.isListed(pair.tokenA)) revert ITintJobs.TokenNotListed(pair.tokenA);
        if (!pool.isListed(pair.tokenB)) revert ITintJobs.TokenNotListed(pair.tokenB);
    }

    function _pull(address token, address from, euint64 amount) private returns (euint64) {
        return IERC7984(token).confidentialTransferFrom(from, address(this), FHE.allowTransient(amount, token));
    }

    function _others(ebool sellsA, euint64 amountA, euint64 amountB) private returns (euint64, euint64) {
        euint64 zero = FHE.asEuint64(0);
        return (FHE.select(sellsA, zero, amountA), FHE.select(sellsA, amountB, zero));
    }

    function _approve(ITintSwapPool pool, address token) private {
        if (!IERC7984(token).isOperator(address(this), address(pool))) {
            IERC7984(token).setOperator(address(pool), type(uint48).max);
        }
    }
}
