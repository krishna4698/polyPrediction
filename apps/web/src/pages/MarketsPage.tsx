import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { Market, OrderBook } from "../types";
import { listMarkets, getOrderBook } from "../api";
import { MarketCard } from "../components/market/MarketCard";
import { BtcUpDownCard } from "../components/btcUpDown/BtcUpDownCard";

const CATEGORIES = [
  "Trending",
  "New",
  "Politics",
  "Sports",
  "Crypto",
  "Tech",
  "Culture",
  "Economy",
  "World",
];

export function MarketsPage({ query }: { query: string }) {
  const navigate = useNavigate();
  const [markets, setMarkets] = useState<Market[]>([]);
  const [books, setBooks] = useState<Record<string, OrderBook>>({});
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState("Trending");

  const loadMarkets = useCallback(async () => {
    try {
      const ms = await listMarkets();
      setMarkets(ms);
      setError(null);
      // prefetch each book so cards can show live prices + volume
      const entries = await Promise.all(
        ms.map(async (m) => {
          try {
            return [m.id, await getOrderBook(m.id)] as const;
          } catch {
            return null;
          }
        })
      );
      const map: Record<string, OrderBook> = {};
      for (const e of entries) if (e) map[e[0]] = e[1];
      setBooks(map);
    } catch {
      setError("Cannot reach backend on http://localhost:3000 — is it running?");
    }
  }, []);

  useEffect(() => {
    loadMarkets();
  }, [loadMarkets]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return markets;
    return markets.filter((m) => m.title.toLowerCase().includes(q));
  }, [markets, query]);

  return (
    <>
      <CategoryNav
        categories={CATEGORIES}
        active={category}
        onChange={setCategory}
      />

      {error && (
        <div className="mx-auto max-w-6xl px-4 pt-4 lg:px-6">
          <div className="rounded-lg border border-red-900 bg-red-950/40 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 py-6 lg:px-6">
        {category === "Crypto" ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <BtcUpDownCard onSelect={() => navigate("/market/btc-updown")} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-sm text-gray-600">
            {markets.length === 0
              ? "No markets yet — create one above."
              : "No markets match your search."}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((m) => (
              <MarketCard
                key={m.id}
                market={m}
                book={books[m.id]}
                onSelect={(id) => navigate(`/market/${id}`)}
              />
            ))}
          </div>
        )}
      </main>
    </>
  );
}

function CategoryNav({
  categories,
  active,
  onChange,
}: {
  categories: string[];
  active: string;
  onChange: (c: string) => void;
}) {
  return (
    <div className="border-b border-[#1f242b]">
      <div className="mx-auto flex max-w-6xl gap-5 overflow-x-auto px-4 py-3 text-sm lg:px-6">
        {categories.map((c) => (
          <button
            key={c}
            onClick={() => onChange(c)}
            className={`whitespace-nowrap font-medium transition ${
              active === c ? "text-white" : "text-gray-500 hover:text-gray-300"
            }`}
          >
            {c}
          </button>
        ))}
      </div>
    </div>
  );
}
