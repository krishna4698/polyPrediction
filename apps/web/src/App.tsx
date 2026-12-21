import { useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Header } from "./components/layout/Header";
import { MarketsPage } from "./pages/MarketsPage";
import { MarketPage } from "./pages/MarketPage";
import { BtcUpDownPage } from "./pages/BtcUpDownPage";
import { PositionsPage } from "./pages/PositionsPage";
import { DepositPage } from "./pages/DepositPage";
import { AdminPage } from "./admin/AdminPage";

export default function App() {
  const [query, setQuery] = useState("");
  const { pathname } = useLocation();
  const isAdminRoute = pathname.startsWith("/admin");

  return (
    <div className="min-h-screen bg-[#0b0e11]">
      {!isAdminRoute && <Header query={query} onQuery={setQuery} />}

      <Routes>
        <Route path="/" element={<MarketsPage query={query} />} />
        <Route path="/market/btc-updown" element={<BtcUpDownPage />} />
        <Route path="/market/:id" element={<MarketPage />} />
        <Route path="/positions" element={<PositionsPage />} />
        <Route path="/deposit" element={<DepositPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
