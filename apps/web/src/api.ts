import type {
  AuthUser,
  Market,
  OpenOrder,
  OrderBook,
  Position,
  Side,
  Trade,
} from "./types";

export const BASE = "http://localhost:3000";

// Auth is cookie-based: the backend sets an httpOnly cookie on login/signup, and
// every authenticated request must send it. `credentials: "include"` is the
// fetch equivalent of axios's `withCredentials: true`.
export const withCreds: RequestInit = { credentials: "include" };

export interface DepositAddressResponse {
  address: string;
  chainId: number;
  network: string;
  token: { address: string; symbol: string; decimals: number };
  explorerUrl: string;
  faucetAvailableAt: string | null;
}

export interface WalletBalanceResponse {
  asset: string;
  availableMicro: string;
  lockedMicro: string;
}

export interface DepositResponse {
  id: string;
  txHash: string;
  logIndex: number;
  amountMicro: string;
  blockNumber: string;
  status: "CREDITED" | "REORGED";
  createdAt: string;
  explorerUrl: string;
}

export interface BtcPoint {
  time: number;
  value: number;
}

export interface BtcLiveResponse {
  roundId: string | null;
  roundStart: number;
  roundEnd: number;
  priceToBeat: number | null;
  currentPrice: number | null;
  history: BtcPoint[];
}

export interface BtcPick {
  id: string;
  roundId: string;
  userId: string;
  side: "UP" | "DOWN";
  amountCents: number;
  payoutCents: number;
  status: "PENDING" | "WON" | "LOST";
  createdAt: string;
}

export async function getBtcLive(): Promise<BtcLiveResponse> {
  const res = await fetch(`${BASE}/btc/live`);
  if (!res.ok) throw new Error("Failed to load live BTC price");
  return res.json();
}

export async function getDepositAddress(): Promise<DepositAddressResponse> {
  const res = await fetch(`${BASE}/wallet/deposit-address`, withCreds);
  if (!res.ok) throw new Error("Could not load deposit address");
  return res.json();
}

export async function getWalletBalance(): Promise<WalletBalanceResponse> {
  const res = await fetch(`${BASE}/wallet/balance`, withCreds);
  if (!res.ok) throw new Error("Could not load wallet balance");
  return res.json();
}

export async function getDeposits(): Promise<DepositResponse[]> {
  const res = await fetch(`${BASE}/wallet/deposits`, withCreds);
  if (!res.ok) throw new Error("Could not load deposits");
  return res.json();
}

export async function requestFaucet(): Promise<{
  requestId: string;
  txHash: string;
  amountMicro: string;
  cooldownSeconds: number;
}> {
  const res = await fetch(`${BASE}/wallet/faucet`, { method: "POST", ...withCreds });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message ?? "Faucet request failed");
  return data;
}

export async function signup(body: {
  email: string;
  username: string;
  password: string;
}): Promise<void> {
  const res = await fetch(`${BASE}/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    ...withCreds,
  });
  if (!res.ok) throw new Error((await res.text()) || "Sign up failed");
}

export async function login(body: {
  email: string;
  password: string;
}): Promise<void> {
  const res = await fetch(`${BASE}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    ...withCreds,
  });
  if (!res.ok) throw new Error((await res.text()) || "Login failed");
}

// Session check — returns the current user if the cookie is valid, else null.
export async function me(): Promise<AuthUser | null> {
  const res = await fetch(`${BASE}/me`, withCreds);
  if (!res.ok) return null;
  return res.json();
}

export async function logout(): Promise<void> {
  await fetch(`${BASE}/logout`, { method: "POST", ...withCreds });
}

export async function listMarkets(): Promise<Market[]> {
  const res = await fetch(`${BASE}/market`);
  if (!res.ok) throw new Error("failed to load markets");
  return res.json();
}

export async function getMarket(id: string): Promise<Market> {
  const res = await fetch(`${BASE}/market/${id}`);
  if (!res.ok) throw new Error("failed to load market");
  return res.json();
}

export async function getOrderBook(marketId: string): Promise<OrderBook> {
  const res = await fetch(`${BASE}/order/${marketId}/book`);
  if (!res.ok) throw new Error("failed to load orderbook");
  return res.json();
}

export async function getTrades(marketId: string): Promise<Trade[]> {
  const res = await fetch(`${BASE}/order/${marketId}/trades`);
  if (!res.ok) throw new Error("failed to load trades");
  const data = await res.json();
  return data.trades;
}

// The signed-in user's positions (cookie-authenticated).
export async function getPositions(): Promise<Position[]> {
  const res = await fetch(`${BASE}/positions`, withCreds);
  if (!res.ok) throw new Error("failed to load positions");
  return res.json();
}

// The signed-in user's open (resting) orders. Pass a marketId to scope to one
// market, or omit for all markets (used on the portfolio page).
export async function getOpenOrders(marketId?: string): Promise<OpenOrder[]> {
  const url = marketId
    ? `${BASE}/order/orders?marketId=${encodeURIComponent(marketId)}`
    : `${BASE}/order/orders`;
  const res = await fetch(url, withCreds);
  if (!res.ok) throw new Error("failed to load open orders");
  return res.json();
}

export async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  // Errors may be JSON ({message}) or plain text (auth middleware).
  const text = await res.text();
  let message = text || fallback;
  try {
    message = JSON.parse(text).message ?? message;
  } catch {
    /* keep raw text */
  }
  return message;
}

export async function placeBtcOrder(body: {
  roundId: string;
  side: "UP" | "DOWN";
  amount: number;
}): Promise<{ ok: boolean; pick?: BtcPick; message?: string }> {
  const res = await fetch(`${BASE}/btc/order`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    ...withCreds,
  });
  if (!res.ok) {
    return { ok: false, message: await readErrorMessage(res, "BTC order failed") };
  }
  const data = await res.json();
  return { ok: true, pick: data.pick };
}

export async function placeOrder(
  marketId: string,
  body: { outcomeId: string; side: Side; price: number; quantity: number }
): Promise<{ ok: boolean; message?: string }> {
  const res = await fetch(`${BASE}/order/${marketId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    ...withCreds, // send the auth cookie
  });
  if (!res.ok) {
    return { ok: false, message: await readErrorMessage(res, "order failed") };
  }
  return { ok: true };
}
export async function cancelOrder(
  orderId: string
): Promise<{ ok: boolean; message?: string }> {
  const res = await fetch(`${BASE}/order/orders/${orderId}`, {
    method: "DELETE",
    ...withCreds, 
  });
  if (!res.ok) {
    return { ok: false, message: await readErrorMessage(res, "cancel failed") };
  }
  return { ok: true };
}

// export async function createMarket(body: {
//   title: string;
//   description: string;
// }): Promise<Market> {
//   const now = new Date();
//   const closes = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
//   const res = await fetch(`${BASE}/market/create`, {
//     method: "POST",
//     headers: { "Content-Type": "application/json" },
//     body: JSON.stringify({
//       title: body.title,
//       description: body.description,
//       opensAt: now.toISOString(),
//       closesAt: closes.toISOString(),
//       outcomes: [{ name: "Yes" }, { name: "No" }],
//     }),
//   });
//   if (!res.ok) throw new Error("failed to create market");
//   return res.json();
// }
