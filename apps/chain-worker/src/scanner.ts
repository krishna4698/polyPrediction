import { prisma } from "db";
import { Redis } from "ioredis";
import { createPublicClient, getAddress, http, parseAbiItem } from "viem";
import { polygonAmoy } from "viem/chains";
import { config } from "./config.js";
import { processDepositEvent } from "./processDeposit.js";

const BATCH_SIZE = BigInt(config.LOG_BLOCK_BATCH_SIZE);
// NEW: scan up to 50 batches per pass with a 150ms gap when behind confirmedHead
const CATCHUP_BATCHES_PER_PASS = 50;
const CATCHUP_DELAY_MS = 150;
const transferEvent = parseAbiItem(
  "event Transfer(address indexed from, address indexed to, uint256 value)",
);
const client = createPublicClient({ chain: polygonAmoy, transport: http(config.RPC_URL) });
const publisher = new Redis({ host: config.REDIS_HOST, port: config.REDIS_PORT });

async function ensureConfiguredToken() {
  return prisma.allowedToken.upsert({
    where: {
      chainId_address: {
        chainId: config.CHAIN_ID,
        address: config.TOKEN_ADDRESS.toLowerCase(),
      },
    },
    create: {
      chainId: config.CHAIN_ID,
      address: config.TOKEN_ADDRESS.toLowerCase(),
      symbol: config.TOKEN_SYMBOL,
      decimals: config.TOKEN_DECIMALS,
      startBlock: config.TOKEN_DEPLOYMENT_BLOCK,
    },
    update: {
      symbol: config.TOKEN_SYMBOL,
      decimals: config.TOKEN_DECIMALS,
      enabled: true,
    },
  });
}

// OLD: export async function scanOnce() {
export async function scanOnce(): Promise<boolean> {
  await ensureConfiguredToken();
  const tokens = await prisma.allowedToken.findMany({
    where: { chainId: config.CHAIN_ID, enabled: true },
  });
  // OLD: if (tokens.length === 0) return;
  if (tokens.length === 0) return false;

  const latest = await client.getBlockNumber();
  console.log("this is latest blockNumer", latest);
  // OLD: if (latest <= BigInt(config.CONFIRMATIONS)) return;
  if (latest <= BigInt(config.CONFIRMATIONS)) return false;
  const confirmedHead = latest - BigInt(config.CONFIRMATIONS); // latest se 10 piche
  const earliest = tokens.reduce(   // if two tokens you deployed which token to scan first based on blocknumber
    (min, token) => token.startBlock < min ? token.startBlock : min,
    tokens[0]!.startBlock,
  );
  const cursor = await prisma.chainCursor.upsert({
    where: { chainId: config.CHAIN_ID },
    create: { chainId: config.CHAIN_ID, lastScannedBlock: earliest - 1n },
    update: {},
  });

  // OLD (only 1 batch per 5s poll):
  // const fromBlock = cursor.lastScannedBlock + 1n;
  // if (fromBlock > confirmedHead) return;
  // const toBlock = fromBlock + BATCH_SIZE - 1n > confirmedHead
  //   ? confirmedHead
  //   : fromBlock + BATCH_SIZE - 1n;

  // NEW: keep advancing fromBlock across up to 50 batches per pass
  let fromBlock = cursor.lastScannedBlock + 1n;
  if (fromBlock > confirmedHead) return false;

  const depositAddresses = await prisma.depositAddress.findMany({
    where: { chainId: config.CHAIN_ID },
    select: { address: true, userId: true },
  });
  const owners = new Map(depositAddresses.map((row) => [row.address.toLowerCase(), row.userId]));

  // NEW: catch-up loop (previously ran the block below only once per scanOnce call)
  for (let batch = 0; batch < CATCHUP_BATCHES_PER_PASS && fromBlock <= confirmedHead; batch++) {
    const toBlock = fromBlock + BATCH_SIZE - 1n > confirmedHead
      ? confirmedHead
      : fromBlock + BATCH_SIZE - 1n;

    for (const token of tokens) {
      const logs = await client.getLogs({
        address: getAddress(token.address),
        event: transferEvent,
        fromBlock,
        toBlock,
      });
      for (const log of logs) {
        const to = log.args.to;
        if (!to || log.args.value === undefined || !log.transactionHash ||
            log.logIndex === null || log.blockNumber === null) continue;
        const userId = owners.get(to.toLowerCase());
        if (!userId) continue;

        const result = await processDepositEvent({
          userId,
          chainId: config.CHAIN_ID,
          txHash: log.transactionHash,
          logIndex: log.logIndex,
          amountMicro: log.args.value,
          blockNumber: log.blockNumber,
          asset: token.symbol,
        });
        console.log("deposited completed for ", userId);
        if (result.credited) {
          await publisher.publish(`user:${userId}`, JSON.stringify({
            type: "balance",
            asset: token.symbol,
            availableMicro: result.balanceAfter!.toString(),
            txHash: log.transactionHash,
          }));
        }
      }
    }

    // Cursor advancement is intentionally last. A crash before this line causes
    // a safe replay, and deposit uniqueness prevents a second credit.
    await prisma.chainCursor.update({
      where: { chainId: config.CHAIN_ID },
      data: { lastScannedBlock: toBlock },
    });

    // NEW: move to next 10-block chunk; brief pause avoids Alchemy 429 rate limits
    fromBlock = toBlock + 1n;
    if (fromBlock <= confirmedHead && batch + 1 < CATCHUP_BATCHES_PER_PASS) {
      await new Promise((resolve) => setTimeout(resolve, CATCHUP_DELAY_MS));
    }
  }

  // NEW: tell index.ts whether more confirmed blocks remain
  return fromBlock <= confirmedHead;
}

export async function closeScanner() {
  await publisher.quit();
}
