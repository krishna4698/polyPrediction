import { BASE, readErrorMessage, withCreds, type BtcLiveResponse } from "../api";
import type { Market } from "../types";
import type { BtcPoolUpdate } from "../ws";

export type BtcOverrideSide = "UP" | "DOWN" | null;

export interface AdminBtcLiveResponse extends BtcLiveResponse {
  pool: BtcPoolUpdate;
  overrideSide: BtcOverrideSide;
}

export async function getAdminBtcLive(): Promise<AdminBtcLiveResponse> {
  const res = await fetch(`${BASE}/btc/admin/live`, withCreds);
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, "Failed to load admin BTC live data"));
  }
  return res.json();
}

export async function setAdminBtcOverride(body: {
  roundId: string;
  side: BtcOverrideSide;
}): Promise<{ roundId: string; overrideSide: BtcOverrideSide }> {
  const res = await fetch(`${BASE}/btc/admin/override`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    ...withCreds,
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, "Failed to update round override"));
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
