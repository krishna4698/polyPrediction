import { getAddress } from "viem";
import { z } from "zod";

const parsed = z.object({
  NETWORK: z.enum(["testnet", "mainnet"]),
  CHAIN_ID: z.coerce.number().int().positive(),
  CHAIN_NAME: z.string().min(1),
  RPC_URL: z.string().url(),
  BLOCK_EXPLORER_URL: z.string().url(),
  CONFIRMATIONS: z.coerce.number().int().nonnegative().default(10),
  TOKEN_ADDRESS: z.string(),
  TOKEN_SYMBOL: z.string().min(1).default("tUSDC"),
  TOKEN_DECIMALS: z.coerce.number().int().nonnegative().default(6),
  TESTNET_MNEMONIC: z.string().min(12),
  FAUCET_PRIVATE_KEY: z.string().regex(/^0x[a-fA-F0-9]{64}$/),
}).parse(process.env);

if (parsed.CHAIN_ID !== 80002) {
  throw new Error("Phase-one deposits are configured only for Polygon Amoy (80002)");
}

export const chainConfig = {
  ...parsed,
  TOKEN_ADDRESS: getAddress(parsed.TOKEN_ADDRESS),
} as const;
