import { createHash } from "node:crypto";
import { prisma } from "db";
import { Redis } from "ioredis";
import { createPublicClient, createWalletClient, http, parseAbi } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { polygonAmoy } from "viem/chains";
import { chainConfig } from "../../config/chain.js";
import { getOrCreateDepositAddress } from "./wallet.service.js";

export const FAUCET_AMOUNT_MICRO = 1_000n * 1_000_000n;
export const FAUCET_COOLDOWN_SECONDS = 24 * 60 * 60;

const redis = new Redis({
  host: process.env.REDIS_HOST ?? "localhost",
  port: Number(process.env.REDIS_PORT ?? "6379"),
});
const tokenAbi = parseAbi([
  "function mint(address recipient, uint256 amount)",
  "function owner() view returns (address)",
]);

const ipHash = (ip: string) => createHash("sha256").update(ip).digest("hex");

export class FaucetError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export async function requestFaucetTokens(userId: string, ip: string) {
  if (chainConfig.NETWORK !== "testnet") {
    throw new FaucetError(403, "Faucet is disabled outside testnet");
  }

  const userKey = `faucet:user:${userId}`;
  // const ipKey = `faucet:ip:${ipHash(ip)}`;
  const userLock = await redis.set(userKey, "1", "EX", FAUCET_COOLDOWN_SECONDS, "NX");
  if (!userLock) throw new FaucetError(429, "Faucet is available once every 24 hours");

  // const ipLock = await redis.set(ipKey, "1", "EX", FAUCET_COOLDOWN_SECONDS, "NX");
  // if (!ipLock) {
  //   await redis.del(userKey);
  //   throw new FaucetError(429, "Faucet limit reached for this IP");
  // }

  const request = await prisma.faucetRequest.create({
    data: { userId, amountMicro: FAUCET_AMOUNT_MICRO },
  });

  try {
    const deposit = await getOrCreateDepositAddress(userId);
    const account = privateKeyToAccount(chainConfig.FAUCET_PRIVATE_KEY as `0x${string}`);
     // this reads data from  polygonamoy via our alchemy rpc url
    const publicClient = createPublicClient({ chain: polygonAmoy, transport: http(chainConfig.RPC_URL) });
    // write/sign , uses account to sign and broadcast txc that chnage state on polygon amoy(costs gas)
    const walletClient = createWalletClient({ account, chain: polygonAmoy, transport: http(chainConfig.RPC_URL) });

    const owner = await publicClient.readContract({
      address: chainConfig.TOKEN_ADDRESS,
      abi: tokenAbi,
      functionName: "owner",
    });
    if (owner.toLowerCase() !== account.address.toLowerCase()) {
      throw new Error("Configured faucet wallet is not the TestUSDC owner");
    }

    const txHash = await walletClient.writeContract({
      address: chainConfig.TOKEN_ADDRESS,
      abi: tokenAbi,
      functionName: "mint",
      args: [deposit.address, FAUCET_AMOUNT_MICRO],
    });
    await prisma.faucetRequest.update({
      where: { id: request.id },
      data: { txHash, status: "SUBMITTED" },
    });
    return {
      requestId: request.id,
      txHash,
      amountMicro: FAUCET_AMOUNT_MICRO.toString(),
      cooldownSeconds: FAUCET_COOLDOWN_SECONDS,
    };
  } catch (error) {
    await Promise.all([
      redis.del(userKey),
      // redis.del(ipKey),
      prisma.faucetRequest.update({
        where: { id: request.id },
        data: {
          status: "FAILED",
          error: (error instanceof Error ? error.message : "Unknown faucet error").slice(0, 500),
        },
      }),
    ]);
    throw error;
  }
}
