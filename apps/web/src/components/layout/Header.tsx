import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/authContext";

export function Header({
  query,
  onQuery,
}: {
  query: string;
  onQuery: (v: string) => void;
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-20 border-b border-[#1f242b] bg-[#0b0e11]/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 lg:px-6">
        <Link to="/" className="flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded bg-[#2172e5] text-sm font-black text-white">
            P
          </span>
          <span className="text-lg font-bold tracking-tight text-white">
            poly<span className="text-[#2172e5]">Prediction</span>
          </span>
        </Link>

        <div className="relative mx-2 hidden flex-1 sm:block">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">
            ⌕
          </span>
          <input
            value={query}
            onChange={(e) => {
              onQuery(e.target.value);
              if (pathname !== "/") navigate("/");
            }}
            placeholder="Search markets…"
            className="w-full rounded-lg border border-[#1f242b] bg-[#13171c] py-2 pl-9 pr-3 text-sm text-gray-200 outline-none focus:border-[#2172e5]"
          />
        </div>

        <Link
          to={pathname === "/positions" ? "/" : "/positions"}
          className={`hidden whitespace-nowrap text-sm font-semibold transition sm:block ${
            pathname === "/positions"
              ? "text-white"
              : "text-gray-400 hover:text-white"
          }`}
        >
          Portfolio
        </Link>

        <Link
          to="/deposit"
          className={`hidden whitespace-nowrap text-sm font-semibold transition sm:block ${
            pathname === "/deposit"
              ? "text-white"
              : "text-gray-400 hover:text-white"
          }`}
        >
          Deposit
        </Link>

        {user?.role === "ADMIN" && (
          <Link
            to="/admin"
            className={`hidden whitespace-nowrap text-sm font-semibold transition sm:block ${
              pathname === "/admin"
                ? "text-white"
                : "text-gray-400 hover:text-white"
            }`}
          >
            Admin
          </Link>
        )}

        <BalancePill onClick={() => navigate("/positions")} />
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
