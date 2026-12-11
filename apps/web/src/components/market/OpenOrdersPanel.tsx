import { useEffect, useState } from "react";
import type { OpenOrder } from "../../types";
import { getOpenOrders } from "../../api";
import { useAuth } from "../../context/authContext";
import { cancelOrder } from "../../api";

export function OpenOrdersPanel({
  marketId,
  showMarket = false,
  refreshKey = 0,
}: {
  marketId?: string;
  showMarket?: boolean;
  refreshKey?: number;
}) {
  const { user } = useAuth();
  const [orders, setOrders] = useState<OpenOrder[] | null>(null);

  useEffect(() => {
    if (!user) {
      setOrders([]);
      return;
    }
    let alive = true;
    (async () => {
      try {
        const os = await getOpenOrders(marketId);
        if (alive) setOrders(os);
      } catch {
        if (alive) setOrders([]);
      }
    })();
    // light polling so fills tick down without a manual refresh
    const id = setInterval(async () => {
      try {
        const os = await getOpenOrders(marketId);
        if (alive) setOrders(os);
      } catch {
      }
    }, 5000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [user, marketId, refreshKey]);

  if (!user) return null;

  // Ask the backend to cancel, then drop the row locally. The engine releases
  // the funds async, so we optimistically remove it here; the 5s poll reconciles
  // if anything went wrong (e.g. it filled just before we cancelled).
  async function submitCancelOrder(orderId: string) {
    const res = await cancelOrder(orderId);
    if (!res.ok) {
      alert(res.message ?? "could not cancel order");
      return;
    }
    setOrders((prev) => (prev ? prev.filter((o) => o.id !== orderId) : prev));
  }


  return (
    <div className="rounded-xl border border-[#1f242b] bg-[#13171c]">
      <div className="flex items-center justify-between border-b border-[#1f242b] px-4 py-3">
        <span className="text-sm font-semibold text-gray-200">Open Orders</span>
        {orders && orders.length > 0 && (
          <span className="rounded-full bg-[#1b1f25] px-2 py-0.5 text-xs font-semibold text-gray-400">
            {orders.length}
          </span>
        )}
      </div>

      {orders == null ? (
        <div className="px-4 py-8 text-center text-sm text-gray-500">
          Loading…
        </div>
      ) : orders.length === 0 ? (
        <div className="px-4 py-8 text-center text-sm text-gray-600">
          No open orders. Placed orders that aren't filled yet show up here.
        </div>
      ) : (
        <div className="flex flex-col">
          {orders.map((o) => (
            <OpenOrderRow
              key={o.id}
              order={o}
              showMarket={showMarket}
              onCancel={submitCancelOrder}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function OpenOrderRow({
  order,
  showMarket,
  onCancel,
}: {
  order: OpenOrder;
  showMarket: boolean;
  onCancel: (orderId: string) => Promise<void>;
}) {
  const isNo = order.outcomeName.toLowerCase() === "no";
  const isBuy = order.side === "Buy";
  const pct =
    order.quantity > 0 ? (order.filled / order.quantity) * 100 : 0;

  const [cancelling, setCancelling] = useState(false);

  async function handleCancel() {
    setCancelling(true);
    try {
      await onCancel(order.id);
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="border-b border-[#1f242b] px-4 py-3 last:border-0">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold ${
              isBuy
                ? "bg-[#3fcf8e]/15 text-[#3fcf8e]"
                : "bg-[#ff6b54]/15 text-[#ff6b54]"
            }`}
          >
            {order.side}
          </span>
          <span
            className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold ${
              isNo
                ? "bg-[#ff6b54]/15 text-[#ff6b54]"
                : "bg-[#3fcf8e]/15 text-[#3fcf8e]"
            }`}
          >
            {order.outcomeName}
          </span>
          {showMarket && (
            <span className="truncate text-sm text-gray-300">
              {order.marketTitle}
            </span>
          )}
        </div>
        <span className="shrink-0 text-sm font-semibold text-gray-200">
          {order.price}¢
        </span>
      </div>

      {/* fill progress */}
      <div className="mt-2 flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#1b1f25]">
          <div
            className="h-full rounded-full bg-[#2172e5] transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="shrink-0 text-[11px] text-gray-500">
          {order.filled.toLocaleString()}/{order.quantity.toLocaleString()}{" "}
          filled
        </span>
        <button
          className="shrink-0 rounded-lg bg-red-600 px-2 py-0.5 text-[11px] font-semibold text-white transition-colors hover:bg-red-500 disabled:opacity-50"
          onClick={handleCancel}
          disabled={cancelling}
        >
          {cancelling ? "Cancelling…" : "Cancel"}
        </button>
      </div>
      
    </div>
  );
}
