import {
  type Abi,
  type Address,
  type PublicClient,
  type WalletClient,
  keccak256,
  parseAbi,
  toHex,
  zeroAddress,
  zeroHash,
} from "viem";

const MINTER_ROLE = keccak256(toHex("MINTER_ROLE"));
const ADMIN_ROLE = zeroHash;

const OWNABLE = parseAbi([
  "function owner() view returns (address)",
  "function pendingOwner() view returns (address)",
  "function transferOwnership(address newOwner)",
  "function acceptOwnership()",
]);

const ROLES = parseAbi([
  "function hasRole(bytes32 role, address account) view returns (bool)",
  "function grantRole(bytes32 role, address account)",
  "function revokeRole(bytes32 role, address account)",
]);

export interface HandOverTargets {
  proxies: readonly Address[];
  beacon: Address;
  testTokens: readonly Address[];
}

const same = (a: Address, b: Address) => a.toLowerCase() === b.toLowerCase();

async function write(
  publicClient: PublicClient,
  wallet: WalletClient,
  address: Address,
  abi: Abi,
  functionName: string,
  args: readonly unknown[]
) {
  if (!wallet.account) throw new Error("The wallet has no account.");
  const hash = await wallet.writeContract({
    address,
    abi,
    functionName,
    args,
    account: wallet.account,
    chain: wallet.chain,
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(`${functionName} on ${address} failed.`);
  console.log(`done: ${functionName} on ${address}`);
}

const ownerOf = (publicClient: PublicClient, address: Address) =>
  publicClient.readContract({ address, abi: OWNABLE, functionName: "owner" });

const pendingOf = (publicClient: PublicClient, address: Address) =>
  publicClient.readContract({ address, abi: OWNABLE, functionName: "pendingOwner" });

const hasRole = (
  publicClient: PublicClient,
  token: Address,
  role: `0x${string}`,
  account: Address
) =>
  publicClient.readContract({
    address: token,
    abi: ROLES,
    functionName: "hasRole",
    args: [role, account],
  });

export async function startHandOver(
  publicClient: PublicClient,
  deployer: WalletClient,
  owner: Address,
  targets: HandOverTargets
): Promise<number> {
  if (!deployer.account) throw new Error("The deployer wallet has no account.");
  if (same(owner, deployer.account.address) || same(owner, zeroAddress)) {
    throw new Error("The owner must be a different wallet from the deployer.");
  }
  let sent = 0;
  for (const proxy of targets.proxies) {
    if (same(await ownerOf(publicClient, proxy), owner)) continue;
    if (same(await pendingOf(publicClient, proxy), owner)) continue;
    await write(publicClient, deployer, proxy, OWNABLE, "transferOwnership", [owner]);
    sent += 1;
  }
  if (!same(await ownerOf(publicClient, targets.beacon), owner)) {
    await write(publicClient, deployer, targets.beacon, OWNABLE, "transferOwnership", [owner]);
    sent += 1;
  }
  for (const token of targets.testTokens) {
    if (await hasRole(publicClient, token, ADMIN_ROLE, owner)) continue;
    await write(publicClient, deployer, token, ROLES, "grantRole", [ADMIN_ROLE, owner]);
    sent += 1;
  }
  return sent;
}

export async function finishHandOver(
  publicClient: PublicClient,
  owner: WalletClient,
  deployer: Address,
  targets: HandOverTargets
): Promise<number> {
  if (!owner.account) throw new Error("The owner wallet has no account.");
  const me = owner.account.address;
  let sent = 0;
  for (const proxy of targets.proxies) {
    if (same(await ownerOf(publicClient, proxy), me)) continue;
    if (!same(await pendingOf(publicClient, proxy), me)) {
      throw new Error(
        `${proxy} has not been offered to the owner yet. Run the deployer step first.`
      );
    }
    await write(publicClient, owner, proxy, OWNABLE, "acceptOwnership", []);
    sent += 1;
  }
  for (const token of targets.testTokens) {
    for (const role of [MINTER_ROLE, ADMIN_ROLE]) {
      if (!(await hasRole(publicClient, token, role, deployer))) continue;
      await write(publicClient, owner, token, ROLES, "revokeRole", [role, deployer]);
      sent += 1;
    }
  }
  return sent;
}

export async function checkHandOver(
  publicClient: PublicClient,
  owner: Address,
  deployer: Address,
  targets: HandOverTargets
): Promise<string[]> {
  const problems: string[] = [];
  for (const address of [...targets.proxies, targets.beacon]) {
    if (!same(await ownerOf(publicClient, address), owner))
      problems.push(`${address} is not owned by the owner`);
  }
  for (const token of targets.testTokens) {
    if (!(await hasRole(publicClient, token, ADMIN_ROLE, owner)))
      problems.push(`${token}: owner is not admin`);
    if (await hasRole(publicClient, token, ADMIN_ROLE, deployer))
      problems.push(`${token}: deployer is still admin`);
    if (await hasRole(publicClient, token, MINTER_ROLE, deployer))
      problems.push(`${token}: deployer can still mint`);
  }
  return problems;
}
