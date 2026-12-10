import type { Request, Response } from "express";
import { getBtcSnapshot } from "./btc.feed.js";

export const getLiveBtc = (_req: Request, res: Response) => {
  return res.json(getBtcSnapshot());
};
