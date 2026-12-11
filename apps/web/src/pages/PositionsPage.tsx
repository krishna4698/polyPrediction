import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { OrderBook, Position } from "../types";
import { getPositions, getOrderBook } from "../api";
import { useAuth } from "../context/authContext";
import { OpenOrdersPanel } from "../components/market/OpenOrdersPanel";

// cents -> "$1,234.56"
const usd = (cents: number) =>
  `$${(cents / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

// Mark price for a YES book: mid of best bid/ask, falling back to whichever side
// exists. Returns null when the book is empty (no way to mark).
function yesMark(book: OrderBook | undefined): number | null {
  if (!book) return null;
  const bid = book.bids[0]?.price;
  const ask = book.asks[0]?.price;
  if (bid != null && ask != null) return Math.round((bid + ask) / 2);
  return bid ?? ask ?? null;
}

interface Row extends Position {
  mark: number | null; // current price in own terms, null if unmarkable
  cost: number; // cents put in (quantity * avg)
  value: number | null; // cents now worth (quantity * mark)
  pnl: number | null; // value - cost
}

export function PositionsPage() {
  const navigate = useNavigate();
  const { user, openAuth, checkAuth } = useAuth();
  const [positions, setPositions] = useState<Position[] | null>(null);
  const [books, setBooks] = useState<Record<string, OrderBook>>({});
  const [error, setError] = useState<string | null>(null);

  // Refresh the cash balance whenever the portfolio is opened (it may have
  // changed from fills since the session was loaded).
  useEffect(() => {
    if (user) checkAuth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    (async () => {
      try {
        const ps = await getPositions();
        if (!alive) return;
        setPositions(ps);
        setError(null);
        const ids = [...new Set(ps.map((p) => p.marketId))];
        const entries = await Promise.all(
          ids.map(async (id) => {
            try {
              return [id, await getOrderBook(id)] as const;
            } catch {
              return null;
            }
          })
        );
        if (!alive) return;
        const map: Record<string, OrderBook> = {};
        for (const e of entries) if (e) map[e[0]] = e[1];
        setBooks(map);
      } catch {
        if (alive) setError("Could not load your positions.");
      }
    })();
    return () => {
      alive = false;
    };
  }, [user]);

  const rows: Row[] = useMemo(() => {
    if (!positions) return [];
    return positions.map((p) => {
      const markYes = yesMark(books[p.marketId]);
      const isNo = p.outcomeName.toLowerCase() === "no";
      const mark = markYes == null ? null : isNo ? 100 - markYes : markYes;
      const cost = p.quantity * p.averagePrice;
      const value = mark == null ? null : p.quantity * mark;
      const pnl = value == null ? null : value - cost;
      return { ...p, mark, cost, value, pnl };
    });
  }, [positions, books]);

  const totals = useMemo(() => {
    let cost = 0;
    let value = 0;
    let pnl = 0;
    for (const r of rows) {
      cost += r.cost;
      value += r.value ?? r.cost; // unmarkable → hold at cost
      if (r.pnl != null) pnl += r.pnl;
    }
    return { cost, value, pnl };
  }, [rows]);

  if (!user) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-16 lg:px-6">
        <div className="mx-auto max-w-sm rounded-xl border border-[#1f242b] bg-[#13171c] p-8 text-center">
          <p className="text-sm text-gray-400">
            Log in to view your portfolio and positions.
          </p>
          <button
            onClick={() => openAuth("login")}
            className="mt-4 rounded-lg bg-[#2172e5] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1a63cc]"
          >
            Log In
          </button>
        </div>
      </main>
    );
  }

  const cash = user.usdBalance;
  const locked = user.lockedBalance;
  const portfolio = cash + locked + totals.value;

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 lg:px-6">
      <h1 className="mb-4 text-xl font-bold text-white">Portfolio</h1>

      {/* Summary stats */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Portfolio value" value={usd(portfolio)} />
        <StatCard label="Available cash" value={usd(cash)} />
        <StatCard label="In open orders" value={usd(locked)} muted />
        <StatCard
          label="Unrealized P&L"
          value={`${totals.pnl >= 0 ? "+" : "-"}${usd(Math.abs(totals.pnl))}`}
          tone={totals.pnl > 0 ? "up" : totals.pnl < 0 ? "down" : undefined}
        />
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-900 bg-red-950/40 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* Open orders (all markets) */}
      <div className="mb-6">
        <OpenOrdersPanel showMarket refreshKey={0} />
      </div>

      {/* Positions table */}
      <h2 className="mb-2 text-sm font-semibold text-gray-300">Positions</h2>
      <div className="overflow-hidden rounded-xl border border-[#1f242b] bg-[#13171c]">
        <div className="grid grid-cols-[2fr_0.7fr_0.8fr_0.8fr_0.9fr_1fr] gap-2 border-b border-[#1f242b] px-4 py-3 text-[11px] uppercase tracking-wide text-gray-500">
          <span>Market</span>
          <span className="text-right">Shares</span>
          <span className="text-right">Avg</span>
          <span className="text-right">Mark</span>
          <span className="text-right">Value</span>
          <span className="text-right">P&L</span>
        </div>

        {positions == null ? (
          <div className="px-4 py-10 text-center text-sm text-gray-500">
            Loading positions…
          </div>
        ) : rows.length === 0 ? (
          <div className="px-4 py-12 text-center text-sm text-gray-500">
            You don't hold any positions yet.
          </div>
        ) : (
          rows.map((r) => (
            <PositionRow
              key={r.id}
              row={r}
              onOpen={(id) => navigate(`/market/${id}`)}
            />
          ))
        )}
      </div>
    </main>
  );
}

function StatCard({
  label,
  value,
  tone,
  muted,
}: {
  label: string;
  value: string;
  tone?: "up" | "down";
  muted?: boolean;
}) {
  const color =
    tone === "up"
      ? "text-[#3fcf8e]"
      : tone === "down"
        ? "text-[#ff6b54]"
        : muted
          ? "text-gray-400"
          : "text-white";
  return (
    <div className="rounded-xl border border-[#1f242b] bg-[#13171c] px-4 py-3">
      <div className="text-[11px] uppercase tracking-wide text-gray-500">
        {label}
      </div>
      <div className={`mt-1 text-lg font-bold ${color}`}>{value}</div>
    </div>
  );
}

function PositionRow({
  row,
  onOpen,
}: {
  row: Row;
  onOpen: (marketId: string) => void;
}) {
  const isNo = row.outcomeName.toLowerCase() === "no";
  const pnlPct =
    row.pnl != null && row.cost > 0 ? (row.pnl / row.cost) * 100 : null;

  return (
    <button
      onClick={() => onOpen(row.marketId)}
      className="grid w-full grid-cols-[2fr_0.7fr_0.8fr_0.8fr_0.9fr_1fr] items-center gap-2 border-b border-[#1f242b] px-4 py-3 text-left text-sm transition last:border-0 hover:bg-[#171c22]"
    >
      <div className="flex items-center gap-2 pr-2">
        <span
          className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold ${
            isNo
              ? "bg-[#ff6b54]/15 text-[#ff6b54]"
              : "bg-[#3fcf8e]/15 text-[#3fcf8e]"
          }`}
        >
          {row.outcomeName}
        </span>
        <span className="truncate text-gray-200">{row.marketTitle}</span>
      </div>

      <span className="text-right text-gray-300">
        {row.quantity.toLocaleString()}
      </span>
      <span className="text-right text-gray-400">{row.averagePrice}¢</span>
      <span className="text-right text-gray-300">
        {row.mark != null ? `${row.mark}¢` : "—"}
      </span>
      <span className="text-right text-gray-200">
        {row.value != null ? usd(row.value) : usd(row.cost)}
      </span>

      <span className="text-right">
        {row.pnl == null ? (
          <span className="text-gray-500">—</span>
        ) : (
          <span
            className={`font-semibold ${
              row.pnl >= 0 ? "text-[#3fcf8e]" : "text-[#ff6b54]"
            }`}
          >
            {row.pnl >= 0 ? "+" : "-"}
            {usd(Math.abs(row.pnl))}
            {pnlPct != null && (
              <span className="ml-1 text-xs opacity-80">
                ({row.pnl >= 0 ? "+" : ""}
                {pnlPct.toFixed(1)}%)
              </span>
            )}
          </span>
        )}
      </span>
    </button>
  );
}
