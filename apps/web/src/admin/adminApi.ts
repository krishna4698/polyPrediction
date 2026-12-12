import { BASE, readErrorMessage, withCreds, type BtcLiveResponse } from "../api";
import type { Market } from "../types";
import type { BtcPoolUpdate } from "../ws";

export interface AdminBtcLiveResponse extends BtcLiveResponse {
  pool: BtcPoolUpdate;
}

export async function getAdminBtcLive(): Promise<AdminBtcLiveResponse> {
  const res = await fetch(`${BASE}/btc/admin/live`, withCreds);
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, "Failed to load admin BTC live data"));
  }
  return res.json();
}

export interface CreateMarketInput {
  title: string;
  description: string;
  opensAt: string;
  closesAt: string;
}

export async function createMarket(body: CreateMarketInput): Promise<Market> {
  const res = await fetch(`${BASE}/market/create`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...body,
      outcomes: [{ name: "Yes" }, { name: "No" }],
    }),
    ...withCreds,
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, "Failed to create market"));
  }
  return res.json();
}
