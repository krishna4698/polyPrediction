import { useEffect, useRef, useState } from "react";
import type { BtcPoint } from "../../api";
import { BtcPriceChart } from "../../components/btcUpDown/BtcPriceChart";
import { subscribeBtc, subscribeBtcAdmin, type BtcPoolUpdate } from "../../ws";
import {
  getAdminBtcLive,
  setAdminBtcOverride,
  type BtcOverrideSide,
} from "../adminApi";

const OVERRIDE_OPTIONS: readonly {
  side: BtcOverrideSide;
  label: string;
  activeClass: string;
  idleHover: string;
}[] = [
  {
    side: null,
    label: "Auto",
    activeClass: "bg-[#2172e5] text-white",
    idleHover: "hover:text-white",
  },
  {
    side: "UP",
    label: "Force Up",
    activeClass: "bg-[#1ca35a] text-white",
    idleHover: "hover:text-[#3fcf8e]",
  },
  {
    side: "DOWN",
    label: "Force Down",
    activeClass: "bg-[#c43d2c] text-white",
    idleHover: "hover:text-[#ff6b54]",
  },
];

function emptyPool(roundId: string | null): BtcPoolUpdate {
  return {
    roundId,
    upAmountCents: 0,
    downAmountCents: 0,
    upCount: 0,
    downCount: 0,
  };
}

function fmtUsd(price: number | null): string {
  if (price === null) return "—";
  return `$${price.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtCents(cents: number): string {
  return `$${(cents / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtCountdown(secLeft: number): string {
  const s = Math.max(0, secLeft);
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export function AdminBtcMonitor() {
  const [history, setHistory] = useState<BtcPoint[]>([]);
  const [latestPoint, setLatestPoint] = useState<BtcPoint | null>(null);
  const [priceToBeat, setPriceToBeat] = useState<number | null>(null);
  const [currentPrice, setCurrentPrice] = useState<number | null>(null);
  const [roundId, setRoundId] = useState<string | null>(null);
  const [roundEnd, setRoundEnd] = useState(0);
  const [pool, setPool] = useState<BtcPoolUpdate>(() => emptyPool(null));
  const [overrideSide, setOverrideSide] = useState<BtcOverrideSide>(null);
  const [savingOverride, setSavingOverride] = useState(false);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const [error, setError] = useState<string | null>(null);
  const lastRoundIdRef = useRef<string | null>(null);

  useEffect(() => {
    let alive = true;

    getAdminBtcLive()
      .then((snap) => {
        if (!alive) return;
        lastRoundIdRef.current = snap.roundId;
        setHistory(snap.history);
        setPriceToBeat(snap.priceToBeat);
        setCurrentPrice(snap.currentPrice);
        setRoundId(snap.roundId);
        setRoundEnd(snap.roundEnd);
        setPool(snap.pool);
        setOverrideSide(snap.overrideSide);
        setError(null);
      })
      .catch((err) => {
        if (alive) {
          setError(err instanceof Error ? err.message : "Failed to load BTC admin feed");
        }
      });

    const unsubPrice = subscribeBtc((tick) => {
      setLatestPoint({ time: tick.time, value: tick.value });
      setCurrentPrice(tick.value);
      setPriceToBeat(tick.priceToBeat);
      setRoundId(tick.roundId);
      setRoundEnd(tick.roundEnd);
      if (tick.roundId !== lastRoundIdRef.current) {
        lastRoundIdRef.current = tick.roundId;
        setOverrideSide(null);
      }
      setPool((prev) =>
        prev.roundId === tick.roundId ? prev : emptyPool(tick.roundId)
      );
    });

    const unsubPool = subscribeBtcAdmin((nextPool) => {
      setPool(nextPool);
    });

    const timer = setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 1000);

    return () => {
      alive = false;
      unsubPrice();
      unsubPool();
      clearInterval(timer);
    };
  }, []);

  const diff =
    currentPrice !== null && priceToBeat !== null
      ? currentPrice - priceToBeat
      : null;
  const isUp = diff !== null ? diff >= 0 : true;
  const secLeft = roundEnd > 0 ? roundEnd - nowSec : 0;

  const totalCents = pool.upAmountCents + pool.downAmountCents;
  const upPct = totalCents > 0 ? Math.round((pool.upAmountCents / totalCents) * 100) : 50;
  const downPct = totalCents > 0 ? 100 - upPct : 50;

  async function handleOverride(nextSide: BtcOverrideSide) {
    if (!roundId || savingOverride) return;
    setSavingOverride(true);
    setError(null);
    try {
      const res = await setAdminBtcOverride({ roundId, side: nextSide });
      setOverrideSide(res.overrideSide);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update round override");
    } finally {
      setSavingOverride(false);
    }
  }

  return (
    <div className="space-y-5">
      {error && (
        <div className="rounded-lg border border-red-900 bg-red-950/40 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* Round & Price summary */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#1f242b] bg-[#13171c] p-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <span className="h-2 w-2 rounded-full bg-red-500" />
            <span className="font-semibold text-red-500">LIVE</span>
            <span>BTC Up or Down 1m</span>
            {roundId && (
              <span
                title={roundId}
                className="rounded bg-[#1b2028] px-1.5 py-0.5 font-mono text-[11px] text-gray-400"
              >
                Round #{roundId.slice(0, 8)}
              </span>
            )}
          </div>
          <div className="mt-1 text-base font-bold text-white">
            Active Round Exposure
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <div>
            <div className="text-[11px] uppercase tracking-wide text-gray-500">
              Price to Beat
            </div>
            <div className="text-lg font-bold text-gray-200">
              {fmtUsd(priceToBeat)}
            </div>
          </div>

          <div>
            <div className="text-[11px] uppercase tracking-wide text-gray-500">
              Current Price
            </div>
            <div className="flex items-baseline gap-2">
              <span
                className={`text-lg font-bold ${
                  isUp ? "text-[#3fcf8e]" : "text-[#ff6b54]"
                }`}
              >
                {fmtUsd(currentPrice)}
              </span>
              {diff !== null && (
                <span
                  className={`text-xs font-semibold ${
                    isUp ? "text-[#3fcf8e]" : "text-[#ff6b54]"
                  }`}
                >
                  {diff >= 0 ? "+" : "-"}
                  {Math.abs(diff).toFixed(2)}
                </span>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-[#1f242b] bg-[#0b0e11] px-3 py-2 text-right">
            <div className="text-[10px] uppercase tracking-wide text-gray-500">
              Ends in
            </div>
            <div className="font-mono text-base font-bold text-white">
              {roundEnd > 0 ? fmtCountdown(secLeft) : "—"}
            </div>
          </div>
        </div>
      </div>

      {/* Chart + Live UP/DOWN pool */}
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <BtcPriceChart
          history={history}
          latestPoint={latestPoint}
          priceToBeat={priceToBeat}
        />

        <div className="rounded-xl border border-[#1f242b] bg-[#13171c] p-4">
          <div className="mb-4 flex items-center justify-between border-b border-[#1f242b] pb-3">
            <span className="text-sm font-semibold text-white">Live Round Pool</span>
            <span className="text-xs font-semibold text-gray-400">
              Total {fmtCents(totalCents)}
            </span>
          </div>

          {/* Split bar */}
          <div className="mb-4">
            <div className="mb-1.5 flex justify-between text-xs font-semibold">
              <span className="text-[#3fcf8e]">UP {upPct}%</span>
              <span className="text-[#ff6b54]">DOWN {downPct}%</span>
            </div>
            <div className="flex h-2.5 overflow-hidden rounded-full bg-[#1f242b]">
              <div
                className="bg-[#1ca35a] transition-all duration-300"
                style={{ width: `${upPct}%` }}
              />
              <div
                className="bg-[#c43d2c] transition-all duration-300"
                style={{ width: `${downPct}%` }}
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="rounded-lg border border-[#1a3a2a] bg-[#0f2419] p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-[#3fcf8e]">
                  Up Volume
                </span>
                <span className="text-xs text-gray-400">
                  {pool.upCount} {pool.upCount === 1 ? "bet" : "bets"}
                </span>
              </div>
              <div className="mt-1 text-2xl font-bold text-white">
                {fmtCents(pool.upAmountCents)}
              </div>
            </div>

            <div className="rounded-lg border border-[#3f1c18] bg-[#261210] p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-[#ff6b54]">
                  Down Volume
                </span>
                <span className="text-xs text-gray-400">
                  {pool.downCount} {pool.downCount === 1 ? "bet" : "bets"}
                </span>
              </div>
              <div className="mt-1 text-2xl font-bold text-white">
                {fmtCents(pool.downAmountCents)}
              </div>
            </div>
          </div>

          <div className="mt-4 border-t border-[#1f242b] pt-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-300">
                Round Result Override
              </span>
              <span className="text-[11px] text-gray-500">
                {overrideSide ? `Locked: ${overrideSide}` : "Auto (Price)"}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {OVERRIDE_OPTIONS.map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  disabled={!roundId || savingOverride}
                  onClick={() => handleOverride(opt.side)}
                  className={`rounded-lg py-2 text-xs font-semibold transition disabled:opacity-50 ${
                    overrideSide === opt.side
                      ? opt.activeClass
                      : `border border-[#1f242b] bg-[#0b0e11] text-gray-400 ${opt.idleHover}`
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <p className="mt-4 text-[11px] text-gray-500">
            Updates automatically as orders arrive and resets on each 1-minute rollover.
          </p>
        </div>
      </div>
    </div>
  );
}
