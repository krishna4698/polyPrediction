import type { Request, Response, NextFunction } from "express";
import { prisma } from "db";

export const adminMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const userId = (req.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return res.status(401).json({ message: "Not authenticated" });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });
    if (!user || user.role !== "ADMIN") {
      return res.status(403).json({ message: "Admin access required" });
    }
    next();
  } catch (err) {
    console.error("adminMiddleware error:", err);
    return res.status(500).json({ message: "Failed to verify admin role" });
  }
};
