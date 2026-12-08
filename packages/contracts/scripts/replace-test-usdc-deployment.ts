import { readFile } from "node:fs/promises";
import { network } from "hardhat";
import { getAddress } from "viem";

const EXPECTED_DEPLOYER = getAddress(
  "0x18FFf2a5b94d6D274fFD5d3e4Baad5f5d9D3110F",
);
const REPLACEMENT_NONCE = 0;
const REPLACEMENT_GAS_PRICE = 120_000_000_000n; // 120 Gwei

const parameters = JSON.parse(
  await readFile(
    new URL("../ignition/parameters/amoy.json", import.meta.url),
    "utf8",
  ),
) as { TestUSDCModule?: { initialOwner?: string } };

const ownerValue = parameters.TestUSDCModule?.initialOwner;
if (ownerValue === undefined) {
  throw new Error(
    "Missing TestUSDCModule.initialOwner in ignition/parameters/amoy.json",
  );
}

const initialOwner = getAddress(ownerValue);
const { viem } = await network.connect();
const publicClient = await viem.getPublicClient();
const [deployer] = await viem.getWalletClients();

if (getAddress(deployer.account.address) !== EXPECTED_DEPLOYER) {
  throw new Error(
    `Refusing replacement: configured deployer is ${deployer.account.address}, expected ${EXPECTED_DEPLOYER}`,
  );
}

const confirmedNonce = await publicClient.getTransactionCount({
  address: deployer.account.address,
  blockTag: "latest",
});

if (confirmedNonce !== REPLACEMENT_NONCE) {
  throw new Error(
    `Refusing replacement: confirmed nonce is ${confirmedNonce}, expected ${REPLACEMENT_NONCE}. The original transaction may already be mined.`,
  );
}

console.log(`Replacing deployment from ${deployer.account.address}`);
console.log(`Owner: ${initialOwner}`);
console.log(`Nonce: ${REPLACEMENT_NONCE}`);
console.log("Gas price: 120 Gwei");

const contract = await viem.deployContract(
  "TestUSDC",
  [initialOwner],
  {
    nonce: REPLACEMENT_NONCE,
    gasPrice: REPLACEMENT_GAS_PRICE,
    confirmations: 2,
  },
);

console.log(`TestUSDC deployed at: ${contract.address}`);
console.log(
  `Explorer: https://amoy.polygonscan.com/address/${contract.address}`,
);
