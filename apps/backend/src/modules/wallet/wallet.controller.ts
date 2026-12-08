import type { Request, Response } from "express";
import { prisma } from "db";
import { chainConfig } from "../../config/chain.js";
import { FaucetError, FAUCET_COOLDOWN_SECONDS, requestFaucetTokens } from "./faucet.service.js";
import { getOrCreateDepositAddress } from "./wallet.service.js";

function userIdOf(req: Request): string | null {
  const id = (req.user as { id?: unknown })?.id;
  return typeof id === "string" ? id : null;
}

export async function getDepositAddress(req: Request, res: Response) {
  const userId = userIdOf(req);
  if (!userId) return res.status(401).json({ message: "Not authenticated" });
  try {
    const address = await getOrCreateDepositAddress(userId);
    const lastFaucet = await prisma.faucetRequest.findFirst({
      where: { userId, status: { in: ["PENDING", "SUBMITTED", "CONFIRMED"] } },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });
    return res.json({
      address: address.address,
      chainId: chainConfig.CHAIN_ID,
      network: chainConfig.CHAIN_NAME,
      token: { address: chainConfig.TOKEN_ADDRESS, symbol: chainConfig.TOKEN_SYMBOL, decimals: chainConfig.TOKEN_DECIMALS },
      explorerUrl: chainConfig.BLOCK_EXPLORER_URL,
      faucetAvailableAt: lastFaucet
        ? new Date(lastFaucet.createdAt.getTime() + FAUCET_COOLDOWN_SECONDS * 1000).toISOString()
        : null,
    });
  } catch (error) {
    console.error("getDepositAddress error", error);
    return res.status(500).json({ message: "Could not create deposit address" });
  }
}

export async function getWalletBalance(req: Request, res: Response) {
  const userId = userIdOf(req);
  if (!userId) return res.status(401).json({ message: "Not authenticated" });
  const balance = await prisma.balance.findUnique({
    where: { userId_asset: { userId, asset: chainConfig.TOKEN_SYMBOL } },
  });
  return res.json({
    asset: chainConfig.TOKEN_SYMBOL,
    availableMicro: (balance?.availableMicro ?? 0n).toString(),
    lockedMicro: (balance?.lockedMicro ?? 0n).toString(),
  });
}

export async function getDeposits(req: Request, res: Response) {
  const userId = userIdOf(req);
  if (!userId) return res.status(401).json({ message: "Not authenticated" });
  const rows = await prisma.deposit.findMany({
    where: { userId, chainId: chainConfig.CHAIN_ID },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return res.json(rows.map((row) => ({
    id: row.id,
    txHash: row.txHash,
    logIndex: row.logIndex,
    amountMicro: row.amountMicro.toString(),
    blockNumber: row.blockNumber.toString(),
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    explorerUrl: `${chainConfig.BLOCK_EXPLORER_URL}/tx/${row.txHash}`,
  })));
}

export async function faucet(req: Request, res: Response) {
  const userId = userIdOf(req);
  if (!userId) return res.status(401).json({ message: "Not authenticated" });
  try {
    return res.status(202).json(await requestFaucetTokens(
      userId,
      req.ip || req.socket.remoteAddress || "unknown",
    ));
  } catch (error) {
    if (error instanceof FaucetError) return res.status(error.status).json({ message: error.message });
    console.error("faucet error", error);
    return res.status(500).json({ message: "Could not send test tokens" });
  }
}