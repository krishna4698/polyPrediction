import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/authContext";

export interface AdminNavItem<T extends string = string> {
  id: T;
  label: string;
  icon?: ReactNode;
  live?: boolean;
}

export function AdminSidebar<T extends string>({
  items,
  active,
  onSelect,
  showNav = true,
}: {
  items: readonly AdminNavItem<T>[];
  active: T;
  onSelect: (id: T) => void;
  showNav?: boolean;
}) {
  const { user, openAuth, logout } = useAuth();
  const [open, setOpen] = useState(false);

  const pickItem = (id: T) => {
    onSelect(id);
    setOpen(false);
  };

  const activeLabel = items.find((i) => i.id === active)?.label ?? "Admin";

  const sidebarBody = (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex items-center justify-between border-b border-[#1f242b] px-4 py-4">
        <Link
          to="/admin"
          onClick={() => setOpen(false)}
          className="flex items-center gap-2"
        >
          <span className="grid h-7 w-7 place-items-center rounded bg-[#2172e5] text-sm font-black text-white">
            P
          </span>
          <span className="text-base font-bold tracking-tight text-white">
            poly<span className="text-[#2172e5]">Prediction</span>
          </span>
        </Link>
        <span className="rounded border border-[#2172e5]/40 bg-[#2172e5]/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#60a5fa]">
          Admin
        </span>
      </div>

      {/* Nav items */}
      {showNav && (
        <nav className="flex-1 space-y-1 p-3" aria-label="Admin sidebar">
          <div className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-gray-500">
            Dashboard
          </div>
          {items.map((item) => {
            const isActive = item.id === active;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => pickItem(item.id)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-semibold transition ${
                  isActive
                    ? "border border-[#1f242b] bg-[#13171c] text-white"
                    : "border border-transparent text-gray-400 hover:bg-[#13171c]/60 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.live && (
                  <span className="h-2 w-2 rounded-full bg-red-500" />
                )}
              </button>
            );
          })}
        </nav>
      )}

      {/* Footer: back to markets + account */}
      <div className="mt-auto space-y-3 border-t border-[#1f242b] p-3">
        <Link
          to="/"
          onClick={() => setOpen(false)}
          className="flex items-center justify-center rounded-lg border border-[#1f242b] bg-[#13171c] px-3 py-2 text-xs font-semibold text-gray-300 transition hover:border-[#2f3742] hover:text-white"
        >
          ← Back to Markets
        </Link>

        {user ? (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-[#13171c]/60 px-3 py-2">
            <span className="truncate text-xs text-gray-400" title={user.email}>
              {user.email}
            </span>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                void logout();
              }}
              className="shrink-0 text-xs font-semibold text-gray-300 hover:text-white"
            >
              Log Out
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              openAuth("login");
            }}
            className="w-full rounded-lg bg-[#2172e5] py-2 text-xs font-semibold text-white transition hover:bg-[#1a63cc]"
          >
            Log In
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="sticky top-0 z-20 flex items-center justify-between border-b border-[#1f242b] bg-[#0b0e11]/95 px-4 py-3 backdrop-blur md:hidden">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            aria-label="Open admin sidebar"
            onClick={() => setOpen(true)}
            className="grid h-9 w-9 place-items-center rounded-lg border border-[#1f242b] bg-[#13171c] text-gray-300 hover:text-white"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
          <span className="text-sm font-bold text-white">
            {showNav ? activeLabel : "Admin"}
          </span>
        </div>

        <Link
          to="/"
          className="rounded-lg border border-[#1f242b] bg-[#13171c] px-2.5 py-1.5 text-xs font-semibold text-gray-300 hover:text-white"
        >
          ← Markets
        </Link>
      </div>

      {/* Mobile slide-over drawer */}
      {open && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 border-r border-[#1f242b] bg-[#0d1116]">
            {sidebarBody}
          </aside>
        </div>
      )}

      {/* Desktop sticky sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-[#1f242b] bg-[#0d1116] md:sticky md:top-0 md:block md:h-screen">
        {sidebarBody}
      </aside>
    </>
  );
}
