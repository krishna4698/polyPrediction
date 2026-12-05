import type { OrderBook } from "./types";

export interface MarketStats {
  hasBook: boolean;
  /** mid/last Yes price shown as the headline probability (0-100) */
  yesPercent: number;
  /** price to BUY Yes — the best ask */
  buyYes: number;
  /** price to BUY No — 100 minus the best Yes bid */
  buyNo: number;
  bestBid: number | null;
  bestAsk: number | null;
  /** notional resting liquidity in whole dollars */
  volume: number;
  spread: number | null;
}

export function statsFromBook(book: OrderBook | null | undefined): MarketStats {
  const bestBid = book?.bids[0]?.price ?? null;
  const bestAsk = book?.asks[0]?.price ?? null;

  const yesPercent =
    bestBid !== null && bestAsk !== null
      ? Math.round((bestBid + bestAsk) / 2)
      : bestAsk ?? bestBid ?? 50;

  const buyYes = bestAsk ?? bestBid ?? yesPercent;
  const buyNo = 100 - (bestBid ?? bestAsk ?? yesPercent);

  let volume = 0;
  for (const l of book?.bids ?? []) volume += (l.price * l.quantity) / 100;
  for (const l of book?.asks ?? []) volume += ((100 - l.price) * l.quantity) / 100;

  return {
    hasBook: !!book && (book.bids.length > 0 || book.asks.length > 0),
    yesPercent,
    buyYes,
    buyNo,
    bestBid,
    bestAsk,
    volume: Math.round(volume),
    spread: bestBid !== null && bestAsk !== null ? bestAsk - bestBid : null,
  };
}

/** format a dollar amount like Polymarket: $1.2M, $857K, $959 */
export function fmtVol(v: number): string {
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `$${(v / 1_000).toFixed(0)}K`;
  return `$${v}`;
}

/** deterministic gradient for a market's avatar, derived from its id */
export function avatarColors(id: string): [string, string] {
  const palette: [string, string][] = [
    ["#2172e5", "#5b8def"],
    ["#27ae60", "#56d29a"],
    ["#e64800", "#ff8a4c"],
    ["#8b5cf6", "#c084fc"],
    ["#0ea5e9", "#67e8f9"],
    ["#f59e0b", "#fcd34d"],
    ["#ec4899", "#f9a8d4"],
  ];
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return palette[h % palette.length]!;
}

export function initials(title: string): string {
  const words = title.replace(/[^a-zA-Z0-9 ]/g, "").trim().split(/\s+/);
  return ((words[0]?.[0] ?? "") + (words[1]?.[0] ?? "")).toUpperCase() || "?";
}
