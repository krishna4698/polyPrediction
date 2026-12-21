import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/authContext";
import { AdminBtcMonitor } from "./components/AdminBtcMonitor";
import { AdminSidebar, type AdminNavItem } from "./navbar/AdminSidebar";
import { CreateMarketCard } from "./components/CreateMarketCard";

type AdminSection = "monitor" | "create-market";

const ADMIN_NAV_ITEMS: readonly AdminNavItem<AdminSection>[] = [
  { id: "monitor", label: "Monitor", live: true },
  { id: "create-market", label: "Create Market" },
];

export function AdminPage() {
  const { user, loading, openAuth } = useAuth();
  const navigate = useNavigate();
  const [section, setSection] = useState<AdminSection>("monitor");
  const isAdmin = user?.role === "ADMIN";

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <AdminSidebar
        items={ADMIN_NAV_ITEMS}
        active={section}
        onSelect={setSection}
        showNav={Boolean(isAdmin)}
      />

      <main className="min-w-0 flex-1 px-4 py-6 lg:px-8">
        <div className="mx-auto max-w-5xl">
          {loading ? (
            <div className="py-8 text-sm text-gray-500">Loading admin workspace…</div>
          ) : !user ? (
            <div className="max-w-md rounded-xl border border-[#1f242b] bg-[#13171c] p-6">
              <h1 className="text-lg font-bold text-white">Admin Sign In</h1>
              <p className="mt-1 text-sm text-gray-400">
                Log in with an administrator account to access admin controls.
              </p>
              <button
                onClick={() => openAuth("login")}
                className="mt-4 rounded-lg bg-[#2172e5] px-4 py-2 text-sm font-bold text-white hover:bg-[#1a63cc]"
              >
                Log In
              </button>
            </div>
          ) : !isAdmin ? (
            <div className="max-w-md rounded-xl border border-[#1f242b] bg-[#13171c] p-6">
              <h1 className="text-lg font-bold text-white">Admin Access Required</h1>
              <p className="mt-1 text-sm text-gray-400">
                This account does not have administrator permissions.
              </p>
              <button
                onClick={() => navigate("/")}
                className="mt-4 rounded-lg border border-[#1f242b] px-4 py-2 text-sm font-semibold text-gray-300 hover:text-white"
              >
                ← Back to Markets
              </button>
            </div>
          ) : (
            <>
              {section === "monitor" && <AdminBtcMonitor />}
              {section === "create-market" && <CreateMarketCard />}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
