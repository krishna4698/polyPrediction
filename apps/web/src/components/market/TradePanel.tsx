import { useState } from "react";
import type { Market, OrderBook, Side } from "../../types";
import { placeOrder } from "../../api";
import { statsFromBook } from "../../derive";
import { useAuth } from "../../context/authContext";

type OutcomeName = "Yes" | "No";
type Mode = "Market" | "Limit";

export function TradePanel({
  market,
  book,
  onPlaced,
  outcome,
  onOutcomeChange,
}: {
  market: Market;
  book: OrderBook | null;
  onPlaced: () => void;
  outcome: OutcomeName;
  onOutcomeChange: (o: OutcomeName) => void;
}) {
  const { user, openAuth } = useAuth();
  const yes = market.outcomes.find((o) => o.name === "Yes");
  const no = market.outcomes.find((o) => o.name === "No");
  const s = statsFromBook(book);

  const [side, setSide] = useState<Side>("Buy");
  const [mode, setMode] = useState<Mode>("Market");
  const [amount, setAmount] = useState(0); // dollars, Market mode
  const [limitPrice, setLimitPrice] = useState(50); // ¢, Limit mode
  const [shares, setShares] = useState(10); // Limit mode
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const yesPx = outcome === "Yes" ? s.buyYes : s.buyNo;
  const selOutcome = outcome === "Yes" ? yes : no;

  // estimated shares you receive when buying $amount at the current ask
  const estShares = yesPx > 0 ? Math.floor((amount * 100) / yesPx) : 0;

  async function submit() {
    if (!user) {
      openAuth("login"); // Polymarket-style: must be signed in to trade
      return;
    }
    if (!selOutcome) return;
    setBusy(true);
    setMsg(null);

    let price: number;
    let quantity: number;

    if (mode === "Market") {
      // cross the book: pay the displayed price, derive share count from $ amount
      price = Math.min(99, Math.max(1, yesPx));
      quantity = estShares;
    } else {
      price = Math.min(99, Math.max(1, limitPrice));
      quantity = shares;
    }

    if (quantity < 1) {
      setBusy(false);
      setMsg({ ok: false, text: "Enter an amount first." });
      return;
    }

    const res = await placeOrder(market.id, {
      outcomeId: selOutcome.id,
      side,
      price,
      quantity,
    });
    setBusy(false);
    if (res.ok) {
      setMsg({ ok: true, text: `${side} ${quantity} ${outcome} @ ${price}¢ submitted` });
      setAmount(0);
      onPlaced();
    } else {
      setMsg({ ok: false, text: res.message ?? "Order failed" });
    }
  }

  const quicks = [1, 5, 10, 100];

  return (
    <div className="rounded-xl border border-[#1f242b] bg-[#13171c] p-4">
      {/* Buy / Sell + mode */}
      <div className="mb-4 flex items-center justify-between border-b border-[#1f242b] pb-3">
        <div className="flex gap-4 text-sm font-semibold">
          {(["Buy", "Sell"] as Side[]).map((sd) => (
            <button
              key={sd}
              onClick={() => setSide(sd)}
              className={`pb-1 transition ${
                side === sd
                  ? "border-b-2 border-white text-white"
                  : "text-gray-500 hover:text-gray-300"
              }`}
            >
              {sd}
            </button>
          ))}
        </div>
        <select
          value={mode}
          onChange={(e) => setMode(e.target.value as Mode)}
          className="rounded-md border border-[#2a2f36] bg-[#0d1014] px-2 py-1 text-xs text-gray-300 outline-none"
        >
          <option>Market</option>
          <option>Limit</option>
        </select>
      </div>

      {/* Yes / No */}
      <div className="mb-4 grid grid-cols-2 gap-2">
        <button
          onClick={() => onOutcomeChange("Yes")}
          className={`rounded-md py-3 text-sm font-bold transition ${
            outcome === "Yes"
              ? "bg-[#1ca35a] text-white"
              : "bg-[#16191e] text-gray-300 hover:bg-[#1b1f25]"
          }`}
        >
          Yes {s.buyYes}¢
        </button>
        <button
          onClick={() => onOutcomeChange("No")}
          className={`rounded-md py-3 text-sm font-bold transition ${
            outcome === "No"
              ? "bg-[#c43d2c] text-white"
              : "bg-[#16191e] text-gray-300 hover:bg-[#1b1f25]"
          }`}
        >
          No {s.buyNo}¢
        </button>
      </div>

      {mode === "Market" ? (
        <>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-medium text-gray-400">Amount</span>
            <input
              type="number"
              min={0}
              value={amount || ""}
              placeholder="0"
              onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))}
              className="w-28 bg-transparent text-right text-3xl font-bold text-white outline-none placeholder:text-gray-600"
            />
          </div>
          <div className="mb-4 flex justify-end gap-2">
            {quicks.map((q) => (
              <button
                key={q}
                onClick={() => setAmount((a) => a + q)}
                className="rounded-md bg-[#1b1f25] px-3 py-1 text-xs font-semibold text-gray-300 hover:bg-[#232830]"
              >
                +${q}
              </button>
            ))}
          </div>
          <div className="mb-4 flex justify-between text-xs text-gray-500">
            <span>Est. shares</span>
            <span className="text-gray-300">
              {estShares.toLocaleString()} @ {yesPx}¢
            </span>
          </div>
        </>
      ) : (
        <>
          <label className="mb-1 block text-xs text-gray-500">
            Limit price — {limitPrice}¢
          </label>
          <input
            type="range"
            min={1}
            max={99}
            value={limitPrice}
            onChange={(e) => setLimitPrice(Number(e.target.value))}
            className="mb-4 w-full"
          />
          <label className="mb-1 block text-xs text-gray-500">Shares</label>
          <input
            type="number"
            min={1}
            value={shares}
            onChange={(e) => setShares(Math.max(1, Number(e.target.value)))}
            className="mb-4 w-full rounded-md border border-[#2a2f36] bg-[#0d1014] px-3 py-2 text-sm text-gray-200 outline-none focus:border-[#2172e5]"
          />
          <div className="mb-4 flex justify-between text-xs text-gray-500">
            <span>{side === "Buy" ? "You pay" : "Max cost"}</span>
            <span className="text-gray-300">
              ${((limitPrice * shares) / 100).toFixed(2)}
            </span>
          </div>
        </>
      )}

      <button
        onClick={submit}
        disabled={busy || !selOutcome}
        className="w-full rounded-lg bg-[#2172e5] py-3 text-sm font-bold text-white transition hover:bg-[#1a63cc] disabled:opacity-50"
      >
        {busy ? "Submitting…" : user ? "Trade" : "Log In to Trade"}
      </button>

      {msg && (
        <div
          className={`mt-3 text-center text-xs ${
            msg.ok ? "text-[#3fcf8e]" : "text-[#ff6b54]"
          }`}
        >
          {msg.text}
        </div>
      )}

      <p className="mt-3 text-center text-[11px] text-gray-600">
        By trading, you agree to the Terms of Use.
      </p>
    </div>
  );
}
