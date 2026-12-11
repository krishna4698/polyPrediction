import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { Market, OrderBook, Trade } from "../types";
import { getMarket, getOrderBook, getTrades } from "../api";
import { subscribeMarket } from "../ws";
import { avatarColors, fmtVol, initials, statsFromBook } from "../derive";
import { OrderBookPanel } from "../components/orderbook/OrderBookPanel";
import { TradePanel } from "../components/market/TradePanel";
import { TradesPanel } from "../components/market/TradesPanel";
import { OpenOrdersPanel } from "../components/market/OpenOrdersPanel";

type Tab = "Order Book" | "Graph" | "Resolution";

export function MarketPage() {
  const { id: marketId = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [market, setMarket] = useState<Market | null>(null);
  const [book, setBook] = useState<OrderBook | null>(null);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [tab, setTab] = useState<Tab>("Order Book");
  // Shared outcome: the trade panel drives it, the order book follows it
  // (like Polymarket — no separate toggle on the book).
  const [outcome, setOutcome] = useState<"Yes" | "No">("Yes");
  // bumped after placing an order so the open-orders panel reloads immediately
  const [ordersKey, setOrdersKey] = useState(0);

  const refresh = useCallback(async () => {
    try {
      const [b, t] = await Promise.all([getOrderBook(marketId), getTrades(marketId)]);
      setBook(b);
      setTrades(t);
    } catch {
      /* ignore transient polling errors */
    }
  }, [marketId]);

  useEffect(() => {
    getMarket(marketId).then(setMarket).catch(() => {});
    refresh();
    // Live: refresh the moment the engine reports a change on this market.
    const unsubscribe = subscribeMarket(marketId, refresh);
    // Safety net in case the socket drops (much slower than the old 1.5s poll).
    const id = setInterval(refresh, 8000);
    return () => {
      unsubscribe();
      clearInterval(id);
    };
  }, [marketId, refresh]);

  if (!market)
    return <div className="px-6 py-10 text-sm text-gray-500">Loading…</div>;

  const s = statsFromBook(book);
  const [c1, c2] = avatarColors(market.id);
  const lastPrice = trades[0]?.price ?? null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 lg:px-6">
      <button
        onClick={() => navigate("/")}
        className="mb-4 text-sm text-gray-400 transition hover:text-gray-200"
      >
        ← Markets
      </button>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* main column */}
        <div>
          {/* header */}
          <div className="flex items-start gap-4">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg text-base font-bold text-white"
              style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}
            >
              {initials(market.title)}
            </div>
            <div className="flex-1">
              <h1 className="text-xl font-bold leading-snug text-white">
                {market.title}
              </h1>
              <div className="mt-1 text-sm text-gray-500">
                {fmtVol(s.volume)} Vol.
              </div>
            </div>
          </div>

          {/* probability + quick buy */}
          <div className="mt-5 flex flex-wrap items-center gap-5">
            <div>
              <span className="text-4xl font-bold text-white">{s.yesPercent}%</span>
              <span className="ml-2 text-sm font-medium text-gray-500">
                Yes chance
              </span>
            </div>
            <div className="ml-auto flex gap-2">
              <div className="rounded-lg bg-[#103527] px-5 py-2.5 text-center">
                <div className="text-sm font-bold text-[#3fcf8e]">
                  Buy Yes {s.buyYes}¢
                </div>
              </div>
              <div className="rounded-lg bg-[#3a1815] px-5 py-2.5 text-center">
                <div className="text-sm font-bold text-[#ff6b54]">
                  Buy No {s.buyNo}¢
                </div>
              </div>
            </div>
          </div>

          {/* tabs */}
          <div className="mt-6 flex gap-6 border-b border-[#1f242b] text-sm font-semibold">
            {(["Order Book", "Graph", "Resolution"] as Tab[]).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`pb-3 transition ${
                  tab === t
                    ? "border-b-2 border-[#2172e5] text-white"
                    : "text-gray-500 hover:text-gray-300"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="mt-4">
            {tab === "Order Book" && (
              <div className="space-y-4">
                <OrderBookPanel book={book} lastPrice={lastPrice} view={outcome} />
                <TradesPanel trades={trades} />
              </div>
            )}
            {tab === "Graph" && (
              <div className="rounded-xl border border-[#1f242b] bg-[#13171c] p-10 text-center text-sm text-gray-500">
                Price history chart coming soon.
              </div>
            )}
            {tab === "Resolution" && (
              <div className="rounded-xl border border-[#1f242b] bg-[#13171c] p-5 text-sm leading-relaxed text-gray-400">
                {market.description || "No resolution details provided."}
              </div>
            )}
          </div>
        </div>

        {/* trade panel + open orders */}
        <div className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <TradePanel
            market={market}
            book={book}
            onPlaced={() => {
              refresh();
              setOrdersKey((k) => k + 1);
            }}
            outcome={outcome}
            onOutcomeChange={setOutcome}
          />
          <OpenOrdersPanel marketId={marketId} refreshKey={ordersKey} />
        </div>
      </div>
    </div>
  );
}
