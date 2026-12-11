import type { Trade } from "../../types";

export function TradesPanel({ trades }: { trades: Trade[] }) {
  return (
    <div className="rounded-xl border border-[#1f242b] bg-[#13171c]">
      <div className="border-b border-[#1f242b] px-4 py-3 text-sm font-semibold text-gray-200">
        Recent Trades    
      </div>            
      {trades.length === 0 ? (
        <div className="px-4 py-4 text-xs text-gray-600">No trades yet.</div>
      ) : (
        <div className="px-4 py-2">
          <div className="grid grid-cols-3 pb-1 text-[11px] uppercase tracking-wide text-gray-500">
            <span>Price</span>
            <span className="text-right">Shares</span>
            <span className="text-right">Time</span>
          </div>
          {trades.map((t) => (
            <div key={t.id} className="grid grid-cols-3 py-[3px] text-[13px]">
              <span className="font-semibold text-[#3fcf8e]">{t.price}¢</span>
              <span className="text-right text-gray-300">
                {t.quantity.toLocaleString()}
              </span>
              <span className="text-right text-gray-500">
                {new Date(t.createdAt).toLocaleTimeString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
