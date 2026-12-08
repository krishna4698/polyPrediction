import { prisma } from "db";
import { getAddress } from "viem";
import { mnemonicToAccount } from "viem/accounts";
import { chainConfig } from "../../config/chain.js";

export async function getOrCreateDepositAddress(userId: string) {
  const existing = await prisma.depositAddress.findUnique({
    where: { userId_chainId: { userId, chainId: chainConfig.CHAIN_ID } },
  });

  if (existing) return { ...existing, address: getAddress(existing.address) };

  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { depositIndex: true },
  });
  const account = mnemonicToAccount(chainConfig.TESTNET_MNEMONIC, {
    addressIndex: user.depositIndex,
  });

  // A concurrent first request can race this insert, so upsert on the
  // user+chain identity instead of creating blindly.
  const saved = await prisma.depositAddress.upsert({
    where: { userId_chainId: { userId, chainId: chainConfig.CHAIN_ID } },
    create: {
      userId,
      chainId: chainConfig.CHAIN_ID,
      address: account.address.toLowerCase(),
      derivationIndex: user.depositIndex,
    },
    update: {},
  });
  return { ...saved, address: getAddress(saved.address) };
}
