import { getAddress } from "viem";
import { z } from "zod";

const parsed = z.object({
  NETWORK: z.literal("testnet"),
  CHAIN_ID: z.coerce.number().int().positive(),
  RPC_URL: z.string().url(),
  CONFIRMATIONS: z.coerce.number().int().positive().default(10),
  REDIS_HOST: z.string().default("localhost"),
  REDIS_PORT: z.coerce.number().int().positive().default(6379),
  TOKEN_ADDRESS: z.string(),
  TOKEN_SYMBOL: z.string().default("tUSDC"),
  TOKEN_DECIMALS: z.coerce.number().int().default(6),
  TOKEN_DEPLOYMENT_BLOCK: z.coerce.bigint().nonnegative(),
  LOG_BLOCK_BATCH_SIZE: z.coerce.number().int().min(1).max(2_000).default(10),
}).parse(process.env);

if (parsed.CHAIN_ID !== 80002) throw new Error("Chain worker currently supports Polygon Amoy only");

export const config = { ...parsed, TOKEN_ADDRESS: getAddress(parsed.TOKEN_ADDRESS) } as const;
