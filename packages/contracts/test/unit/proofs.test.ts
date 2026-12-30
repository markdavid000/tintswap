import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseAbi, parseUnits, toHex } from "viem";
import { decrypt } from "../fixtures.js";
import { ZERO } from "../helpers.js";
import { type Account, give, type Jobs, setupJobs, type Wrapper } from "../jobs.js";

const ACL = parseAbi(["function allow(bytes32 handle, address account)"]);

async function share(s: Jobs, wrapper: Wrapper, account: Account) {
  const { ACLAddress } = await s.env.fhevm.getCoprocessorConfig(s.proofs.address);
  const handle = await wrapper.read.confidentialBalanceOf([account.address]);
  const wallet = await s.env.viem.getWalletClient(account.address);
  await wallet.writeContract({
    address: ACLAddress,
    abi: ACL,
    functionName: "allow",
    args: [handle, s.proofs.address],
    account,
    chain: wallet.chain,
  });
  return handle;
}

async function prove(s: Jobs, wrapper: Wrapper, account: Account, threshold: bigint) {
  await s.proofs.write.prove([wrapper.address, threshold], { account });
  const [proofId] = (await s.proofs.read.pendingProofs()).slice(-1);
  return proofId;
}

async function reveal(s: Jobs, proofId: bigint) {
  const proof = await s.proofs.read.proofOf([proofId]);
  return s.env.fhevm.helpers.decryptPublicBoolWithSignatures({ ebool: proof.answer });
}

void describe("TintProofs", async () => {
  const s = await setupJobs();
  const { env, proofs, cusdt } = s;
  const { assertions } = env.viem;
  const alice = env.alice.account;
  const bob = env.bob.account;
  await give(s, s.usdt, cusdt, alice.address, parseUnits("1500", 6));

  void it("proves a balance is at least a threshold without revealing the balance", async () => {
    const balance = await share(s, cusdt, alice);
    await assertions.emit(
      proofs.write.prove([cusdt.address, parseUnits("1000", 6)], { account: alice }),
      proofs,
      "ProofRequested"
    );
    const [proofId] = await proofs.read.pendingProofs();
    const { clearValue, checkSignaturesArgs } = await reveal(s, proofId);
    assert.equal(clearValue, true);
    await assertions.emitWithArgs(
      proofs.write.finalize([proofId, clearValue, checkSignaturesArgs.decryptionProof], {
        account: bob,
      }),
      proofs,
      "ProofFinalized",
      [proofId, alice.address, cusdt.address, parseUnits("1000", 6), true]
    );
    const proof = await proofs.read.proofOf([proofId]);
    assert.equal(proof.finalized, true);
    assert.equal(proof.result, true);
    assert.equal(proof.holder.toLowerCase(), alice.address.toLowerCase());
    assert.ok(proof.checkedAt >= proof.provenAt);
    assert.equal((await proofs.read.pendingProofs()).length, 0);
    await assert.rejects(decrypt(env, balance, cusdt.address, bob.address));
    await assertions.revertWithCustomErrorWithArgs(
      proofs.write.finalize([proofId, true, checkSignaturesArgs.decryptionProof]),
      proofs,
      "AlreadyFinalized",
      [proofId]
    );
  });

  void it("records a no when the balance is below the threshold", async () => {
    await share(s, cusdt, alice);
    const proofId = await prove(s, cusdt, alice, parseUnits("2000", 6));
    const { clearValue, checkSignaturesArgs } = await reveal(s, proofId);
    assert.equal(clearValue, false);
    await proofs.write.finalize([proofId, false, checkSignaturesArgs.decryptionProof]);
    assert.equal((await proofs.read.proofOf([proofId])).result, false);
  });

  void it("finalizes only with a valid reveal", async () => {
    await share(s, cusdt, alice);
    const proofId = await prove(s, cusdt, alice, 1n);
    const { checkSignaturesArgs } = await reveal(s, proofId);
    await assert.rejects(
      proofs.write.finalize([proofId, false, checkSignaturesArgs.decryptionProof])
    );
    await assert.rejects(proofs.write.finalize([proofId, true, toHex("forged")]));
    await assertions.revertWithCustomErrorWithArgs(
      proofs.write.finalize([999n, true, checkSignaturesArgs.decryptionProof]),
      proofs,
      "UnknownProof",
      [999n]
    );
    await proofs.write.finalize([proofId, true, checkSignaturesArgs.decryptionProof]);
  });

  void it("lets only the holder prove about their own balance, once they share it", async () => {
    await assertions.revertWithCustomErrorWithArgs(
      proofs.write.prove([cusdt.address, 1n], { account: bob }),
      proofs,
      "BalanceNotShared",
      [cusdt.address, bob.address]
    );
    await give(s, s.usdt, cusdt, alice.address, 1n);
    await assertions.revertWithCustomErrorWithArgs(
      proofs.write.prove([cusdt.address, 1n], { account: alice }),
      proofs,
      "BalanceNotShared",
      [cusdt.address, alice.address]
    );
    await assertions.revertWithCustomErrorWithArgs(
      proofs.write.prove([s.ceur.address, 1n], { account: alice }),
      proofs,
      "TokenNotListed",
      [s.ceur.address]
    );
    await give(s, s.usdt, cusdt, bob.address, 5n);
    const bobBalance = await cusdt.read.confidentialBalanceOf([bob.address]);
    const { ACLAddress } = await env.fhevm.getCoprocessorConfig(proofs.address);
    const wallet = await env.viem.getWalletClient(alice.address);
    await assert.rejects(
      wallet.writeContract({
        address: ACLAddress,
        abi: ACL,
        functionName: "allow",
        args: [bobBalance, proofs.address],
        account: alice,
        chain: wallet.chain,
      })
    );
  });

  void it("caps proofs waiting to be finalized", async () => {
    await share(s, cusdt, alice);
    const waiting = (await proofs.read.pendingProofs()).length;
    for (let i = waiting; i < 50; i++) {
      await proofs.write.prove([cusdt.address, 1n], { account: alice });
    }
    assert.equal((await proofs.read.pendingProofs()).length, 50);
    await assertions.revertWithCustomErrorWithArgs(
      proofs.write.prove([cusdt.address, 1n], { account: alice }),
      proofs,
      "TooManyPending",
      [50n]
    );
    const [first] = await proofs.read.pendingProofs();
    const { clearValue, checkSignaturesArgs } = await reveal(s, first);
    await proofs.write.finalize([first, clearValue, checkSignaturesArgs.decryptionProof]);
    await proofs.write.prove([cusdt.address, 1n], { account: alice });
  });

  void it("pauses new proofs, upgrades only by the owner and reports its version", async () => {
    const asAlice = { account: alice };
    await assertions.revertWithCustomError(
      proofs.write.pause(asAlice),
      proofs,
      "OwnableUnauthorizedAccount"
    );
    await proofs.write.pause();
    await share(s, cusdt, alice);
    await assertions.revertWithCustomError(
      proofs.write.prove([cusdt.address, 1n], asAlice),
      proofs,
      "EnforcedPause"
    );
    await assertions.revertWithCustomError(
      proofs.write.unpause(asAlice),
      proofs,
      "OwnableUnauthorizedAccount"
    );
    await proofs.write.unpause();
    assert.equal((await proofs.read.pool()).toLowerCase(), s.pool.address.toLowerCase());
    assert.equal(await proofs.read.version(), "1.0.0");
    await assert.rejects(
      env.api.deployProxy("TintProofs", [env.owner.account.address, ZERO], { kind: "uups" })
    );
    const next = await env.viem.deployContract("TintProofs");
    await assertions.revertWithCustomError(
      proofs.write.upgradeToAndCall([next.address, "0x"], asAlice),
      proofs,
      "OwnableUnauthorizedAccount"
    );
    await assertions.revertWithCustomError(
      proofs.write.upgradeToAndCall([ZERO, "0x"]),
      proofs,
      "ZeroAddress"
    );
    await proofs.write.upgradeToAndCall([next.address, "0x"]);
  });
});
