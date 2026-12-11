import { useState } from "react";
import { placeBtcOrder } from "../../api";
import { useAuth } from "../../context/authContext";

export type BtcDirection = "UP" | "DOWN";

const PAYOUT_MULTIPLIER = 1.8;
const LOCK_LAST_SECONDS = 10;
const QUICKS = [1, 5, 10, 100];

export function BtcTradePanel({
  roundId,
  secLeft,
}: {
  roundId: string | null;
  secLeft: number;
}) {
  const { user, openAuth, refreshUser } = useAuth();
  const [side, setSide] = useState<BtcDirection>("UP");
  const [amount, setAmount] = useState(10);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const isLocked = !roundId || secLeft <= LOCK_LAST_SECONDS;
  const estPayout = amount > 0 ? amount * PAYOUT_MULTIPLIER : 0;

  async function submit() {
    if (!user) {
      openAuth("login");
      return;
    }
    if (!roundId) {
      setMsg({ ok: false, text: "Round not ready yet." });
      return;
    }
    if (secLeft <= LOCK_LAST_SECONDS) {
      setMsg({ ok: false, text: "Round locked for final 10 seconds." });
      return;
    }
    if (!Number.isFinite(amount) || amount < 1) {
      setMsg({ ok: false, text: "Minimum amount is $1." });
      return;
    }

    setBusy(true);
    setMsg(null);
    const res = await placeBtcOrder({ roundId, side, amount });
    setBusy(false);

    if (res.ok) {
      setMsg({
        ok: true,
        text: `Placed ${side === "UP" ? "Up" : "Down"} $${amount} on #${roundId.slice(0, 8)}`,
      });
      void refreshUser();
    } else {
      setMsg({ ok: false, text: res.message ?? "Failed to place BTC order" });
    }
  }

  return (
    <div className="rounded-xl border border-[#1f242b] bg-[#13171c] p-4">
      <div className="mb-4 flex items-center justify-between border-b border-[#1f242b] pb-3">
        <span className="text-sm font-semibold text-white">Predict</span>
        {roundId && (
          <span
            title={roundId}
            className="rounded bg-[#1b2028] px-2 py-0.5 font-mono text-[11px] text-gray-400"
          >
            #{roundId.slice(0, 8)}
          </span>
        )}
      </div>

      {/* Up / Down */}
      <div className="mb-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setSide("UP")}
          className={`rounded-md py-3 text-sm font-bold transition ${
            side === "UP"
              ? "bg-[#1ca35a] text-white"
              : "bg-[#16191e] text-gray-300 hover:bg-[#1b1f25]"
          }`}
        >
          Up
        </button>
        <button
          type="button"
          onClick={() => setSide("DOWN")}
          className={`rounded-md py-3 text-sm font-bold transition ${
            side === "DOWN"
              ? "bg-[#c43d2c] text-white"
              : "bg-[#16191e] text-gray-300 hover:bg-[#1b1f25]"
          }`}
        >
          Down
        </button>
      </div>

      {/* Amount ($) */}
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
        {QUICKS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => setAmount((a) => a + q)}
            className="rounded-md bg-[#1b1f25] px-3 py-1 text-xs font-semibold text-gray-300 hover:bg-[#232830]"
          >
            +${q}
          </button>
        ))}
      </div>

      <div className="mb-4 flex justify-between text-xs text-gray-500">
        <span>Est. payout ({PAYOUT_MULTIPLIER}x)</span>
        <span className="font-semibold text-[#3fcf8e]">
          ${estPayout.toFixed(2)}
        </span>
      </div>

      <button
        type="button"
        onClick={submit}
        disabled={busy || (Boolean(user) && isLocked)}
        className="w-full rounded-lg bg-[#2172e5] py-3 text-sm font-bold text-white transition hover:bg-[#1a63cc] disabled:opacity-50"
      >
        {!user
          ? "Log In to Trade"
          : busy
            ? "Placing..."
            : !roundId
              ? "Starting round…"
              : secLeft <= LOCK_LAST_SECONDS
                ? "Locked (ending soon)"
                : `Bet ${side === "UP" ? "Up" : "Down"}`}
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
