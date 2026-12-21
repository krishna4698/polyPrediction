import { prisma } from "db";

export interface ResolvedRoundResult {
  roundId: string;
  roundStart: number;
  winningSide: "UP" | "DOWN";
  endPriceCents: number;
  winnerUserIds: string[];
}

export interface BtcRoundPool {
  roundId: string | null;
  upAmountCents: number;
  downAmountCents: number;
  upCount: number;
  downCount: number;
}

const TX_OPTIONS = { maxWait: 15_000, timeout: 20_000 };

function toCents(usd: number): number {
  return Math.round(usd * 100);
}

// Har 1m window ke liye BtcRound row upsert karta hai (restart pe duplicate nahi banta).
export async function ensureRound(
  roundStart: number,
  roundEnd: number,
  startPriceUsd: number
): Promise<string> {
  const round = await prisma.btcRound.upsert({
    where: { roundStart },
    create: {
      roundStart,
      startTime: new Date(roundStart * 1000),
      endTime: new Date(roundEnd * 1000),
      startPriceCents: toCents(startPriceUsd),
    },
    update: {},
    select: { id: true },
  });
  return round.id;
}

// OPEN round ko atomically close karta hai, losers mark karta hai, aur 1 bulk SQL query se
// sabhi winners ka User.usdBalance update karta hai.
export async function resolveRound(
  roundStart: number,
  endPriceUsd: number,
  overrideSide?: "UP" | "DOWN"
): Promise<ResolvedRoundResult | null> {
  const endPriceCents = toCents(endPriceUsd);

  return prisma.$transaction(async (tx) => {
    const round = await tx.btcRound.findUnique({
      where: { roundStart },
      select: { id: true, status: true, startPriceCents: true },
    });
    if (!round || round.status !== "OPEN") return null;

    const winningSide =
      overrideSide ?? (endPriceCents >= round.startPriceCents ? "UP" : "DOWN");

    // Conditional update guarantee karta hai ki ek round sirf 1 baar resolve ho.
    const claimed = await tx.btcRound.updateMany({
      where: { id: round.id, status: "OPEN" },
      data: { status: "RESOLVED", endPriceCents, winningSide },
    });
    if (claimed.count === 0) return null;

    await tx.btcPick.updateMany({
      where: {
        roundId: round.id,
        side: { not: winningSide },
        status: "PENDING",
      },
      data: { status: "LOST", payoutCents: 0 },
    });

    const winners = await tx.$queryRaw<{ id: string }[]>`
      WITH won AS (
        UPDATE "BtcPick"
        SET "status" = 'WON',
            "payoutCents" = ROUND("amountCents" * 1.8)::int
        WHERE "roundId" = ${round.id}
          AND "side" = ${winningSide}::"BtcSide"
          AND "status" = 'PENDING'
        RETURNING "userId", "payoutCents"
      ),
      summed AS (
        SELECT "userId", SUM("payoutCents")::int AS total
        FROM won
        GROUP BY "userId"
      )
      UPDATE "User" u
      SET "usdBalance" = u."usdBalance" + s.total
      FROM summed s
      WHERE u.id = s."userId"
      RETURNING u.id
    `;

    return {
      roundId: round.id,
      roundStart,
      winningSide,
      endPriceCents,
      winnerUserIds: winners.map((w) => w.id),
    };
  }, TX_OPTIONS);
}

// Server restart hone ke baad agar koi purana OPEN round expire ho gaya ho toh resolve karta hai.
export async function resolveStaleRounds(
  currentRoundStart: number,
  fallbackPriceUsd: number
): Promise<ResolvedRoundResult[]> {
  const stale = await prisma.btcRound.findMany({
    where: { status: "OPEN", roundStart: { lt: currentRoundStart } },
    select: { roundStart: true },
  });
  const results: ResolvedRoundResult[] = [];
  for (const r of stale) {
    const res = await resolveRound(r.roundStart, fallbackPriceUsd);
    if (res) results.push(res);
  }
  return results;
}

export async function getRoundPool(roundId: string | null): Promise<BtcRoundPool> {
  const pool: BtcRoundPool = {
    roundId,
    upAmountCents: 0,
    downAmountCents: 0,
    upCount: 0,
    downCount: 0,
  };
  if (!roundId) return pool;

  const rows = await prisma.btcPick.groupBy({
    by: ["side"],
    where: { roundId },
    _sum: { amountCents: true },
    _count: { _all: true },
  });

  for (const row of rows) {
    const amount = row._sum.amountCents ?? 0;
    const count = row._count._all;
    if (row.side === "UP") {
      pool.upAmountCents = amount;
      pool.upCount = count;
    } else {
      pool.downAmountCents = amount;
      pool.downCount = count;
    }
  }

  return pool;
}
