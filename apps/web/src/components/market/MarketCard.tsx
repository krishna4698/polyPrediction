import type { Market, OrderBook } from "../../types";
import { avatarColors, fmtVol, initials, statsFromBook } from "../../derive";

export function MarketCard({
  market,
  book,
  onSelect,
}: {
  market: Market;
  book: OrderBook | null | undefined;
  onSelect: (id: string) => void;
}) {
  const s = statsFromBook(book);
  const [c1, c2] = avatarColors(market.id);

  return (
    <button
      onClick={() => onSelect(market.id)}
      className="group flex h-full flex-col rounded-xl border border-[#1f242b] bg-[#13171c] p-4 text-left transition hover:border-[#2f3742]"
    >
      <div className="flex items-start gap-3">
        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-xs font-bold text-white"
          style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}
        >
          {initials(market.title)}
        </div>
        <h3 className="line-clamp-2 flex-1 text-sm font-semibold leading-snug text-gray-100">
          {market.title}
        </h3>
        <div className="text-right">
          <div className="text-xl font-bold leading-none text-white">
            {s.yesPercent}%
          </div>
          <div className="mt-0.5 text-[10px] uppercase tracking-wide text-gray-500">
            chance
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <span className="rounded-md bg-[#103527] py-2 text-center text-sm font-semibold text-[#3fcf8e] transition group-hover:bg-[#15452f]">
          Buy Yes {s.buyYes}¢
        </span>
        <span className="rounded-md bg-[#3a1815] py-2 text-center text-sm font-semibold text-[#ff6b54] transition group-hover:bg-[#4a1c17]">
          Buy No {s.buyNo}¢
        </span>
      </div>

      <div className="mt-3 flex items-center justify-between text-xs text-gray-500">
        <span>{fmtVol(s.volume)} Vol.</span>
        {!s.hasBook && <span className="text-gray-600">no liquidity yet</span>}
      </div>
    </button>
  );
}
