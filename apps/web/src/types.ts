export interface Outcome {
  id: string;
  marketId: string;
  name: string;
}

export interface Market {
  id: string;
  title: string;
  description: string;
  start_time: string;
  end_time: string;
  outcomes: Outcome[];
}

export interface BookLevel {
  price: number;
  quantity: number;
}

export interface OrderBook {
  yesOutcomeId: string;
  noOutcomeId: string | null;
  bids: BookLevel[]; // Buy Yes
  asks: BookLevel[]; // Sell Yes
}

export interface Trade {
  id: string;
  marketId: string;
  outcomeId: string;
  price: number;
  quantity: number;
  createdAt: string;
}

export type Side = "Buy" | "Sell";

// A user's open (resting, not-yet-filled) order (from GET /order/orders).
export interface OpenOrder {
  id: string;
  marketId: string;
  marketTitle: string;
  outcomeId: string;
  outcomeName: string; // "Yes" | "No"
  side: Side;
  price: number; // cents, own terms
  quantity: number; // total ordered
  remainingQuantity: number; // still resting
  filled: number; // quantity - remainingQuantity
}

// A user's holding in one outcome of one market (from GET /positions).
export interface Position {
  id: string;
  marketId: string;
  marketTitle: string;
  outcomeId: string;
  outcomeName: string; // "Yes" | "No"
  quantity: number;
  lockedQty: number; // shares reserved by open sell orders
  averagePrice: number; // cents, in this outcome's own terms (1-99)
}

// The public user profile returned by GET /me
export interface AuthUser {
  id: string;
  email: string;
  username: string;
  role: "USER" | "ADMIN";
  usdBalance: number;
  lockedBalance: number;
}
