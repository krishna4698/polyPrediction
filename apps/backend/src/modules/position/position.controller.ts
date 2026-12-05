import type { Request, Response } from "express";
import type jwt from "jsonwebtoken";
import { prisma } from "db";

// Positions for the SIGNED-IN user only. The auth middleware puts the JWT
// payload ({ id, email }) on req.user; we scope the query to that id so a user
// never sees anyone else's holdings. Market title + outcome name are joined in
// so the frontend can render without extra round-trips, and empty (fully-sold)
// positions are filtered out.
export const myPositions = async (req: Request, res: Response) => {
  const userId = (req.user as jwt.JwtPayload)?.id as string | undefined;
  if (!userId) return res.status(401).json({ message: "Not authenticated" });

  try {
    const positions = await prisma.positions.findMany({
      where: { userId, quantity: { gt: 0 } },
      include: {
        market: { select: { title: true } },
        outcome: { select: { name: true } },
      },
      orderBy: { market: { title: "asc" } },
    });

    const shaped = positions.map((p) => ({
      id: p.id,
      marketId: p.marketId,
      marketTitle: p.market.title,
      outcomeId: p.outcomeId,
      outcomeName: p.outcome.name,
      quantity: p.quantity,
      lockedQty: p.lockedQty,
      averagePrice: p.averagePrice,
    }));

    return res.json(shaped);
  } catch (e) {
    console.error("myPositions error", e);
    return res.status(500).json({ message: "could not load positions" });
  }
};
