import type { Request, Response } from "express";
import { prisma } from "db";
import {
  emitBtcPoolUpdate,
  getBtcSnapshot,
  getRoundOverride,
  setRoundOverride,
} from "./btc.feed.js";
import { getRoundPool } from "./btc.round.js";
import { btcOrderSchema, btcOverrideSchema } from "./btc.shema.js";

const LOCK_LAST_MS = 10_000;
const TX_OPTIONS = { maxWait: 15_000, timeout: 20_000 };

class BtcOrderError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

export const getLiveBtc = (_req: Request, res: Response) => {
  return res.json(getBtcSnapshot());
};

export const getAdminLiveBtc = async (_req: Request, res: Response) => {
  try {
    const snapshot = getBtcSnapshot();
    const pool = await getRoundPool(snapshot.roundId);
    return res.json({
      ...snapshot,
      pool,
      overrideSide: getRoundOverride(snapshot.roundId),
    });
  } catch (err) {
    console.error("Failed to fetch admin BTC live state:", err);
    return res.status(500).json({ message: "Failed to load BTC admin data" });
  }
};

export const setAdminBtcOverride = (req: Request, res: Response) => {
  const parsed = btcOverrideSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid override data" });
  }

  const { roundId, side } = parsed.data;
  if (!setRoundOverride(roundId, side)) {
    return res.status(400).json({ message: "Round is not the active open round" });
  }

  return res.json({ roundId, overrideSide: side });
};

export const createBtcOrder = async (req: Request, res: Response) => {
  const parsed = btcOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid BTC order data" });
  }

  const userId = (req.user as { id?: string })?.id;
  if (!userId) {
    return res.status(401).json({ message: "Not authenticated" });
  }

  const { roundId, side, amount } = parsed.data;
  const amountCents = Math.round(amount * 100);

  try {
    const pick = await prisma.$transaction(async (tx) => {
      const round = await tx.btcRound.findUnique({
        where: { id: roundId },
        select: { id: true, status: true, endTime: true },
      });

      if (!round) {
        throw new BtcOrderError(404, "Round not found");
      }
      if (round.status !== "OPEN") {
        throw new BtcOrderError(400, "Round is already closed");
      }
      if (round.endTime.getTime() - Date.now() <= LOCK_LAST_MS) {
        throw new BtcOrderError(400, "Round locked for the final 10 seconds");
      }

      // Conditional decrement prevents double-spending on concurrent requests.
      const debited = await tx.user.updateMany({
        where: { id: userId, usdBalance: { gte: amountCents } },
        data: { usdBalance: { decrement: amountCents } },
      });
      if (debited.count === 0) {
        throw new BtcOrderError(400, "Insufficient USD balance");
      }

      return tx.btcPick.create({
        data: {
          roundId: round.id,
          userId,
          side,
          amountCents,
        },
      });
    }, TX_OPTIONS);

    void getRoundPool(pick.roundId).then(emitBtcPoolUpdate).catch(() => {});
    return res.status(201).json({ pick });
  } catch (err) {
    if (err instanceof BtcOrderError) {
      return res.status(err.status).json({ message: err.message });
    }
    console.error("Failed to create BTC order:", err);
    return res.status(500).json({ message: "Failed to place BTC order" });
  }
};
