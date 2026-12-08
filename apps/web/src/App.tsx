import { useCallback, useEffect, useMemo, useState } from "react";
import type { Market, OrderBook } from "./types";
import { listMarkets, getOrderBook } from "./api";
import { useAuth } from "./context/authContext";
import { MarketCard } from "./components/MarketCard";
import { MarketDetail } from "./components/MarketDetail";
import { PositionsPage } from "./components/myPositions";
import { DepositPage } from "./components/DepositPage";

type Page = "markets" | "positions" | "deposit";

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

export default function App() {
  const [markets, setMarkets] = useState<Market[]>([]);
  const [books, setBooks] = useState<Record<string, OrderBook>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Trending");
  const [page, setPage] = useState<Page>("markets");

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
    <div className="min-h-screen bg-[#0b0e11]">
      <Header
        query={query}
        onQuery={setQuery}
        onHome={() => {
          setPage("markets");
          setSelectedId(null);
        }}
        page={page}
        onNavigate={(p) => {
          setPage(p);
          setSelectedId(null);
        }}
      />

      {page === "markets" && !selectedId && (
        <CategoryNav
          categories={CATEGORIES}
          active={category}
          onChange={setCategory}
        />
      )}

      {error && (
        <div className="mx-auto max-w-6xl px-4 pt-4 lg:px-6">
          <div className="rounded-lg border border-red-900 bg-red-950/40 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        </div>
      )}

      {page === "deposit" ? (
        <DepositPage />
      ) : page === "positions" ? (
        <PositionsPage
          onOpenMarket={(id) => {
            setPage("markets");
            setSelectedId(id);
          }}
        />
      ) : selectedId ? (
        <MarketDetail
          marketId={selectedId}
          onBack={() => {
            setSelectedId(null);
            loadMarkets();
          }}
        />
      ) : (
        <main className="mx-auto max-w-6xl px-4 py-6 lg:px-6">
          {/* <CreateMarketRow onCreated={loadMarkets} /> */}

          {filtered.length === 0 ? (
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
                  onSelect={setSelectedId}
                />
              ))}
            </div>
          )}
        </main>
      )}
    </div>
  );
}

function Header({
  query,
  onQuery,
  onHome,
  page,
  onNavigate,
}: {
  query: string;
  onQuery: (v: string) => void;
  onHome: () => void;
  page: Page;
  onNavigate: (p: Page) => void;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-[#1f242b] bg-[#0b0e11]/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 lg:px-6">
        <button onClick={onHome} className="flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded bg-[#2172e5] text-sm font-black text-white">
            P
          </span>
          <span className="text-lg font-bold tracking-tight text-white">
            poly<span className="text-[#2172e5]">Prediction</span>
          </span>
        </button>

        <div className="relative mx-2 hidden flex-1 sm:block">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">
            ⌕
          </span>
          <input
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Search markets…"
            className="w-full rounded-lg border border-[#1f242b] bg-[#13171c] py-2 pl-9 pr-3 text-sm text-gray-200 outline-none focus:border-[#2172e5]"
          />
        </div>

        <button
          onClick={() => onNavigate(page === "positions" ? "markets" : "positions")}
          className={`hidden whitespace-nowrap text-sm font-semibold transition sm:block ${
            page === "positions"
              ? "text-white"
              : "text-gray-400 hover:text-white"
          }`}
        >
          Portfolio
        </button>

        <button
          onClick={() => onNavigate("deposit")}
          className={`hidden whitespace-nowrap text-sm font-semibold transition sm:block ${
            page === "deposit" ? "text-white" : "text-gray-400 hover:text-white"
          }`}
        >
          Deposit
        </button>

        <BalancePill onClick={() => onNavigate("positions")} />
        <AuthButtons />
      </div>
    </header>
  );
}

// cents -> "$1,234.56"
function fmtUsd(cents: number): string {
  return `$${(cents / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

// Available cash, top-right. Doubles as a shortcut into the portfolio. Only
// shown when signed in.
function BalancePill({ onClick }: { onClick: () => void }) {
  const { user, loading } = useAuth();
  if (loading || !user) return null;
  return (
    <button
      onClick={onClick}
      className="hidden items-center gap-2 rounded-lg border border-[#1f242b] bg-[#13171c] px-3 py-2 text-sm transition hover:border-[#2f3742] sm:flex"
      title="Available cash"
    >
      <span className="text-[11px] uppercase tracking-wide text-gray-500">
        Cash
      </span>
      <span className="font-semibold text-[#3fcf8e]">
        {fmtUsd(user.usdBalance)}
      </span>
    </button>
  );
}

function AuthButtons() {
  const { user, loading, openAuth, logout } = useAuth();

  if (loading) {
    return <div className="h-9 w-20 animate-pulse rounded-lg bg-[#13171c]" />;
  }

  if (user) {
    return (
      <div className="flex items-center gap-3">
        <span className="hidden text-sm text-gray-300 sm:block">
          {user.email || "Signed in"}
        </span>
        <button
          onClick={logout}
          className="rounded-lg border border-[#1f242b] px-3 py-2 text-sm font-semibold text-gray-300 hover:text-white"
        >
          Log Out
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => openAuth("login")}
        className="hidden rounded-lg px-3 py-2 text-sm font-semibold text-gray-300 hover:text-white sm:block"
      >
        Log In
      </button>
      <button
        onClick={() => openAuth("signup")}
        className="rounded-lg bg-[#2172e5] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1a63cc]"
      >
        Sign Up
      </button>
    </div>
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

// function CreateMarketRow({ onCreated }: { onCreated: () => void }) {
//   const [open, setOpen] = useState(false);
//   const [title, setTitle] = useState("");
//   const [creating, setCreating] = useState(false);

//   async function handleCreate() {
//     if (!title.trim()) return;
//     setCreating(true);
//     try {
//       await createMarket({ title: title.trim(), description: title.trim() });
//       setTitle("");
//       setOpen(false);
//       onCreated();
//     } finally {
//       setCreating(false);
//     }
//   }

//   if (!open) {
//     return (
//       <div className="mb-5 flex justify-end">
//         <button
//           onClick={() => setOpen(true)}
//           className="rounded-lg border border-[#1f242b] bg-[#13171c] px-4 py-2 text-sm font-semibold text-gray-300 hover:border-[#2f3742]"
//         >
//           + New market
//         </button>
//       </div>
//     );
//   }

//   return (
//     <div className="mb-5 flex gap-2">
//       <input
//         value={title}
//         onChange={(e) => setTitle(e.target.value)}
//         onKeyDown={(e) => e.key === "Enter" && handleCreate()}
//         autoFocus
//         placeholder="New market question (Yes/No)…"
//         className="flex-1 rounded-lg border border-[#1f242b] bg-[#13171c] px-4 py-2 text-sm text-gray-200 outline-none focus:border-[#2172e5]"
//       />
//       <button
//         onClick={handleCreate}
//         disabled={creating}
//         className="rounded-lg bg-[#2172e5] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1a63cc] disabled:opacity-50"
//       >
//         {creating ? "Creating…" : "Create"}
//       </button>
//       <button
//         onClick={() => setOpen(false)}
//         className="rounded-lg border border-[#1f242b] px-3 py-2 text-sm text-gray-400 hover:text-gray-200"
//       >
//         Cancel
//       </button>
//     </div>
//   );
// }
