import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { createMarket } from "../adminApi";

function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function CreateMarketCard() {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [opensAt, setOpensAt] = useState(() => toLocalInputValue(new Date()));
  const [closesAt, setClosesAt] = useState(() =>
    toLocalInputValue(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000))
  );
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{
    ok: boolean;
    text: string;
    marketId?: string;
  } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const openDate = new Date(opensAt);
    const closeDate = new Date(closesAt);

    if (!title.trim() || !description.trim()) {
      setMsg({ ok: false, text: "Title and description are required." });
      return;
    }
    if (Number.isNaN(openDate.getTime()) || Number.isNaN(closeDate.getTime())) {
      setMsg({ ok: false, text: "Please enter valid dates." });
      return;
    }
    if (closeDate <= openDate) {
      setMsg({ ok: false, text: "Close time must be after open time." });
      return;
    }

    setBusy(true);
    setMsg(null);
    try {
      const market = await createMarket({
        title: title.trim(),
        description: description.trim(),
        opensAt: openDate.toISOString(),
        closesAt: closeDate.toISOString(),
      });
      setTitle("");
      setDescription("");
      setMsg({
        ok: true,
        text: `Created "${market.title}"`,
        marketId: market.id,
      });
    } catch (err) {
      setMsg({
        ok: false,
        text: err instanceof Error ? err.message : "Failed to create market",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="max-w-xl rounded-xl border border-[#1f242b] bg-[#13171c] p-5"
    >
      <div className="mb-4 border-b border-[#1f242b] pb-3">
        <h2 className="text-base font-bold text-white">Create Prediction Market</h2>
        <p className="mt-0.5 text-xs text-gray-500">
          Creates a binary Yes / No order-book market.
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-400">
            Title
          </label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Will ETH pass $4,000 before June?"
            className="w-full rounded-lg border border-[#1f242b] bg-[#0b0e11] px-3 py-2 text-sm text-white outline-none focus:border-[#2172e5]"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-gray-400">
            Description / Resolution Rules
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Resolves Yes if..."
            className="w-full rounded-lg border border-[#1f242b] bg-[#0b0e11] px-3 py-2 text-sm text-white outline-none focus:border-[#2172e5]"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-400">
              Opens At
            </label>
            <input
              type="datetime-local"
              value={opensAt}
              onChange={(e) => setOpensAt(e.target.value)}
              className="w-full rounded-lg border border-[#1f242b] bg-[#0b0e11] px-3 py-2 text-sm text-white outline-none focus:border-[#2172e5]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-400">
              Closes At
            </label>
            <input
              type="datetime-local"
              value={closesAt}
              onChange={(e) => setClosesAt(e.target.value)}
              className="w-full rounded-lg border border-[#1f242b] bg-[#0b0e11] px-3 py-2 text-sm text-white outline-none focus:border-[#2172e5]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-[#2172e5] py-2.5 text-sm font-bold text-white transition hover:bg-[#1a63cc] disabled:opacity-50"
        >
          {busy ? "Creating..." : "Create Market"}
        </button>

        {msg && (
          <div
            className={`text-xs ${msg.ok ? "text-[#3fcf8e]" : "text-[#ff6b54]"}`}
          >
            <span>{msg.text}</span>
            {msg.marketId && (
              <Link
                to={`/market/${msg.marketId}`}
                className="ml-2 underline hover:text-white"
              >
                Open market →
              </Link>
            )}
          </div>
        )}
      </div>
    </form>
  );
}
