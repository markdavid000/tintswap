// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {FheType} from "@fhevm/solidity/lib/FheType.sol";
import {Impl, IFHEVMExecutor} from "@fhevm/solidity/lib/Impl.sol";
import {IERC7984} from "@openzeppelin/confidential-contracts/interfaces/IERC7984.sol";
import {ITintJobs} from "../interfaces/ITintJobs.sol";
import {ITintPrices} from "../interfaces/ITintPrices.sol";
import {ITintSwapPool} from "../interfaces/ITintSwapPool.sol";

library PoolJobs {
    function inputFrom(externalEuint64 input, bytes memory proof, address user) internal returns (euint64) {
        address executor = Impl.getCoprocessorConfig().CoprocessorAddress;
        bytes32 verified = IFHEVMExecutor(executor).verifyInput(
            externalEuint64.unwrap(input),
            user,
            proof,
            FheType.Uint64
        );
        return euint64.wrap(verified);
    }

    function accepted() internal returns (ebool yes) {
        yes = FHE.asEbool(true);
        FHE.allowTransient(yes, msg.sender);
    }

    function refreshPrices(
        ITintSwapPool pool,
        bytes[] calldata updates
    ) internal returns (ITintPrices prices, uint256 change) {
        prices = ITintPrices(pool.prices());
        uint256 fee = updates.length == 0 ? 0 : prices.pythUpdateFee(updates);
        if (msg.value < fee) revert ITintJobs.UpdateFeeTooLow(msg.value, fee);
        if (fee != 0) prices.updatePyth{value: fee}(updates);
        change = msg.value - fee;
    }

    function refund(uint256 change) internal {
        if (change == 0) return;
        (bool sent, ) = payable(msg.sender).call{value: change}("");
        if (!sent) revert ITintJobs.RefundFailed();
    }

    function sell(
        ITintSwapPool pool,
        address tokenIn,
        address tokenOut,
        euint64 amount
    ) internal returns (euint64 back, euint64 out) {
        _approve(pool, tokenIn);
        _approve(pool, tokenOut);
        euint64 zero = FHE.asEuint64(0);
        FHE.allowTransient(zero, address(pool));
        FHE.allowTransient(amount, address(pool));
        bool inFirst = tokenIn < tokenOut;
        ITintSwapPool.SwapRequestEncrypted memory request = ITintSwapPool.SwapRequestEncrypted({
            tokenA: inFirst ? tokenIn : tokenOut,
            tokenB: inFirst ? tokenOut : tokenIn,
            deadline: uint64(block.timestamp),
            amountA: inFirst ? amount : zero,
            amountB: inFirst ? zero : amount,
            minOutA: zero,
            minOutB: zero
        });
        (euint64 outA, euint64 outB) = pool.swapEncrypted(request, new bytes[](0));
        (back, out) = inFirst ? (outA, outB) : (outB, outA);
    }

    function pay(address token, address to, euint64 amount) internal returns (euint64) {
        FHE.allowTransient(amount, token);
        return IERC7984(token).confidentialTransfer(to, amount);
    }

    function requirePair(ITintSwapPool pool, address tokenIn, address tokenOut) internal view {
        if (!pool.isListed(tokenIn)) revert ITintJobs.TokenNotListed(tokenIn);
        if (!pool.isListed(tokenOut)) revert ITintJobs.TokenNotListed(tokenOut);
        if (tokenIn == tokenOut) revert ITintJobs.SameToken(tokenIn);
    }

    function _approve(ITintSwapPool pool, address token) private {
        if (!IERC7984(token).isOperator(address(this), address(pool))) {
            IERC7984(token).setOperator(address(pool), type(uint48).max);
        }
    }
}
