import type { BookLevel, OrderBook } from "../../types";

type View = "Yes" | "No";

// Polymarket-style book. The engine keeps a single unified book priced in Yes;
// the No book is just its mirror because Yes + No = 100¢:
//   Buy Yes @ p  (bid) ⟺ Sell No @ (100-p)  → No ask
//   Sell Yes @ p (ask) ⟺ Buy  No @ (100-p)  → No bid
// `view` is controlled by the trade panel's Yes/No selection — the book has no
// toggle of its own, exactly like Polymarket.
export function OrderBookPanel({
  book,
  lastPrice,
  view,
}: {
  book: OrderBook | null;
  lastPrice?: number | null;
  view: View;
}) {
  if (!book)
    return (
      <div className="rounded-xl border border-[#1f242b] bg-[#13171c] p-6 text-sm text-gray-500">
        Loading book…
      </div>
    );

  const mirror = (levels: BookLevel[]): BookLevel[] =>
    levels.map((l) => ({ price: 100 - l.price, quantity: l.quantity }));

  // In the selected view, "asks" sit on top (high→low) and "bids" below (high→low).
  let asks: BookLevel[];
  let bids: BookLevel[];
  if (view === "Yes") {
    asks = [...book.asks].sort((a, b) => b.price - a.price);
    bids = [...book.bids].sort((a, b) => b.price - a.price);
  } else {
    // No asks = mirror of Yes bids; No bids = mirror of Yes asks
    asks = mirror(book.bids).sort((a, b) => b.price - a.price);
    bids = mirror(book.asks).sort((a, b) => b.price - a.price);
  }

  const bestBid = bids[0]?.price;
  const bestAsk = asks[asks.length - 1]?.price; // lowest ask = best ask
  const spread =
    bestBid !== undefined && bestAsk !== undefined ? bestAsk - bestBid : null;

  const shownLast =
    lastPrice == null ? null : view === "Yes" ? lastPrice : 100 - lastPrice;

  return (
    <div className="rounded-xl border border-[#1f242b] bg-[#13171c]">
      <div className="flex items-center justify-between border-b border-[#1f242b] px-4 py-3">
        <span className="text-sm font-semibold text-gray-200">Order Book</span>
        <span
          className={`text-xs font-semibold ${
            view === "Yes" ? "text-[#3fcf8e]" : "text-[#ff6b54]"
          }`}
        >
          {view}
        </span>
      </div>

      <div className="grid grid-cols-[1.4fr_1fr_1fr] px-4 pt-3 pb-1 text-[11px] uppercase tracking-wide text-gray-500">
        <span>Price</span>
        <span className="text-right">Shares</span>
        <span className="text-right">Total</span>
      </div>

      <BookSide levels={asks} tone="ask" fromTop />

      <div className="flex items-center gap-4 border-y border-[#1f242b] px-4 py-2 text-xs">
        <span className="text-gray-300">
          Last:{" "}
          <span className="font-semibold text-gray-100">
            {shownLast != null ? `${shownLast}¢` : bestBid != null ? `${bestBid}¢` : "—"}
          </span>
        </span>
        <span className="text-gray-500">
          Spread: <span className="text-gray-300">{spread != null ? `${spread}¢` : "—"}</span>
        </span>
      </div>

      <BookSide levels={bids} tone="bid" />

      <div className="h-2" />
    </div>
  );
}

function BookSide({
  levels,
  tone,
  fromTop = false,
}: {
  levels: { price: number; quantity: number }[];
  tone: "ask" | "bid";
  fromTop?: boolean;
}) {
  if (levels.length === 0) {
    return (
      <div className="px-4 py-2 text-xs text-gray-600">
        {tone === "ask" ? "No asks" : "No bids"}
      </div>
    );
  }

  // Cumulative depth accumulates outward from the best price. Asks are shown
  // high→low, so the best (lowest) ask is at the bottom → accumulate upward.
  const order = fromTop ? [...levels].reverse() : levels;
  let runShares = 0;
  const cum = new Map<number, number>();
  for (const l of order) {
    runShares += l.quantity;
    cum.set(l.price, runShares);
  }
  const maxCum = runShares || 1;

  return (
    <div className="flex flex-col">
      {levels.map((l) => {
        const cumShares = cum.get(l.price)!;
        return (
          <div
            key={`${tone}-${l.price}`}
            className="relative grid grid-cols-[1.4fr_1fr_1fr] px-4 py-[5px] text-[13px]"
          >
            <div
              className={`absolute inset-y-0 right-0 ${
                tone === "ask" ? "bg-[#e64800]/12" : "bg-[#27ae60]/12"
              }`}
              style={{ width: `${(cumShares / maxCum) * 100}%` }}
            />
            <span
              className={`relative z-10 font-semibold ${
                tone === "ask" ? "text-[#ff6b54]" : "text-[#3fcf8e]"
              }`}
            >
              {l.price}¢
            </span>
            <span className="relative z-10 text-right text-gray-300">
              {l.quantity.toLocaleString()}
            </span>
            <span className="relative z-10 text-right text-gray-500">
              ${((l.price * cumShares) / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })}
            </span>
          </div>
        );
      })}
    </div>
  );
}
