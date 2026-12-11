import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getBtcLive, type BtcPoint } from "../api";
import { subscribeBtc } from "../ws";
import { BtcPriceChart } from "../components/btcUpDown/BtcPriceChart";
import { BtcTradePanel } from "../components/btcUpDown/BtcTradePanel";

function fmtUsd(price: number | null): string {
  if (price === null) return "—";
  return `$${price.toLocaleString(undefined, {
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

export function BtcUpDownPage() {
  const navigate = useNavigate();
  const [history, setHistory] = useState<BtcPoint[]>([]);
  const [latestPoint, setLatestPoint] = useState<BtcPoint | null>(null);
  const [priceToBeat, setPriceToBeat] = useState<number | null>(null);
  const [currentPrice, setCurrentPrice] = useState<number | null>(null);
  const [roundId, setRoundId] = useState<string | null>(null);
  const [roundEnd, setRoundEnd] = useState<number>(0);
  const [nowSec, setNowSec] = useState<number>(() => Math.floor(Date.now() / 1000));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getBtcLive()
      .then((snap) => {
        if (!alive) return;
        setHistory(snap.history);
        setPriceToBeat(snap.priceToBeat);
        setCurrentPrice(snap.currentPrice);
        setRoundId(snap.roundId);
        setRoundEnd(snap.roundEnd);
        setError(null);
      })
      .catch(() => {
        if (alive) setError("Could not load live BTC feed.");
      });

    const unsub = subscribeBtc((tick) => {
      setLatestPoint({ time: tick.time, value: tick.value });
      setCurrentPrice(tick.value);
      setPriceToBeat(tick.priceToBeat);
      setRoundId(tick.roundId);
      setRoundEnd(tick.roundEnd);
    });

    const timer = setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 1000);

    return () => {
      alive = false;
      unsub();
      clearInterval(timer);
    };
  }, []);

  const diff =
    currentPrice !== null && priceToBeat !== null
      ? currentPrice - priceToBeat
      : null;
  const isUp = diff !== null ? diff >= 0 : true;
  const secLeft = roundEnd > 0 ? roundEnd - nowSec : 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 lg:px-6">
      <button
        onClick={() => navigate("/")}
        className="mb-4 text-sm text-gray-400 transition hover:text-gray-200"
      >
        ← Markets
      </button>

      {error && (
        <div className="mb-4 rounded-lg border border-red-900 bg-red-950/40 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* Main column: Header + Live BTC chart */}
        <div>
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#f7931a] text-white">
                <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current" aria-hidden="true">
                  <path d="M14.8 11.4c1-.5 1.6-1.3 1.4-2.6-.2-1.6-1.5-2.2-3.2-2.4V4.5h-1.3v1.8h-1V4.5H9.4v1.9H6.8v1.4h1c.5 0 .7.2.7.6v6.9c0 .4-.2.6-.6.6H7v1.5h2.4v1.9h1.3v-1.9h1v1.9H13v-1.9c2.2-.2 3.7-.9 3.9-3 .1-1.3-.5-2.2-2.1-2.5zM10.7 8h1.5c.9 0 1.8.2 1.8 1.2 0 1-.8 1.3-1.8 1.3h-1.5V8zm1.8 7.5h-1.8v-2.9h1.8c1.2 0 2.1.3 2.1 1.4 0 1.2-.9 1.5-2.1 1.5z" />
                </svg>
              </div>
              <div>
                <h1 className="text-xl font-bold text-white">BTC Up or Down 1m</h1>
                <div className="mt-0.5 flex items-center gap-2 text-xs text-gray-500">
                  <span className="h-2 w-2 rounded-full bg-red-500" />
                  <span className="font-semibold text-red-500">LIVE</span>
                  <span>Binance BTC/USDT</span>
                  {roundId && (
                    <span
                      title={roundId}
                      className="rounded bg-[#1b2028] px-1.5 py-0.5 font-mono text-[11px] text-gray-400"
                    >
                      Round #{roundId.slice(0, 8)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-6">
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

              <div className="rounded-lg border border-[#1f242b] bg-[#13171c] px-3 py-2 text-right">
                <div className="text-[10px] uppercase tracking-wide text-gray-500">
                  Ends in
                </div>
                <div className="font-mono text-base font-bold text-white">
                  {roundEnd > 0 ? fmtCountdown(secLeft) : "—"}
                </div>
              </div>
            </div>
          </div>

          {/* Live BTC chart */}
          <div className="mt-5">
            <BtcPriceChart
              history={history}
              latestPoint={latestPoint}
              priceToBeat={priceToBeat}
            />
          </div>
        </div>

        {/* Right column: Predict panel */}
        <div className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <BtcTradePanel roundId={roundId} secLeft={secLeft} />
        </div>
      </div>
    </div>
  );
}
