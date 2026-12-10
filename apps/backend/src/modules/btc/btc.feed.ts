import WebSocket from "ws";

// Live BTC/USD price feed (Binance se ek single connection sabhi clients ke liye):
// 1. loadInitialHistory() startup pe pichhle 5 min (300 x 1s candles) le aata hai.
// 2. connectBinanceWs() live btcusdt@trade stream sunta hai (+ REST pollFallback agar WS drop ho).
// 3. recordPrice() ek second ke multiple trades ko 1-second point mein clean karta hai,
//    naya 5m round aane par priceToBeat set karta hai, aur har 1s listeners ko tick deta hai.
// 4. ws.ts onBtcTick() se subscribe karke saare browsers ko `btc:price` pe live bhejta hai.

export interface BtcPoint {
  time: number; // unix seconds (lightweight-charts format)
  value: number; // USD price
}

export interface BtcTick extends BtcPoint {
  roundStart: number;
  roundEnd: number;
  priceToBeat: number | null;
}

const BINANCE_WS = "wss://stream.binance.com:9443/ws/btcusdt@trade";
const BINANCE_KLINES =
  "https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=1s&limit=300";
const BINANCE_PRICE =
  "https://api.binance.com/api/v3/ticker/price?symbol=BTCUSDT";

const ROUND_SECONDS = 300;
const MAX_HISTORY = 360;

// Registered callbacks (jaise ws.ts) jinhe har 1 second naya tick milta hai.
const listeners = new Set<(tick: BtcTick) => void>();

let history: BtcPoint[] = [];
let currentPrice: number | null = null;
let roundStart = getRoundStart(Math.floor(Date.now() / 1000));
let priceToBeat: number | null = null;
let lastBroadcastSec = 0;
let started = false;

// Kisi bhi unix-second ko uske 5-minute (300s) window ke start pe align karta hai.
function getRoundStart(sec: number): number {
  return Math.floor(sec / ROUND_SECONDS) * ROUND_SECONDS;
}

// Binance ke fast trades ko 1-second points mein badalta hai, naya 5m round aane pe
// priceToBeat set karta hai, aur har second ek baar listeners ko update bhejta hai.
function recordPrice(price: number, tsMs: number) {
  const sec = Math.floor(tsMs / 1000);
  const slot = getRoundStart(sec);

  // Naya 5m window shuru hua -> is time ka pehla price naya Price to Beat banega.
  if (slot !== roundStart) {
    roundStart = slot;
    priceToBeat = price;
  } else if (priceToBeat === null) {
    priceToBeat = price;
  }

  currentPrice = price;

  // Har second sirf 1 point rakho (same second ke trade pe value update, naye second pe push).
  const last = history.at(-1);
  if (last && last.time === sec) {
    last.value = price;
  } else if (!last || sec > last.time) {
    history.push({ time: sec, value: price });
    if (history.length > MAX_HISTORY) history.shift();
  }

  // Har 1 second mein max 1 baar listeners ko broadcast karo.
  if (sec > lastBroadcastSec) {
    lastBroadcastSec = sec;
    const tick: BtcTick = {
      time: sec,
      value: price,
      roundStart,
      roundEnd: roundStart + ROUND_SECONDS,
      priceToBeat,
    };
    for (const fn of listeners) fn(tick);
  }
}

// Startup pe pichhle 300 seconds ki candles laata hai taaki chart turant bhara dikhe.
async function loadInitialHistory() {
  try {
    const res = await fetch(BINANCE_KLINES);
    if (!res.ok) return;
    const rows = (await res.json()) as unknown[][];
    const points: BtcPoint[] = [];

    for (const row of rows) {
      const openMs = Number(row[0]);
      const close = Number(row[4]);
      if (Number.isFinite(openMs) && Number.isFinite(close)) {
        points.push({ time: Math.floor(openMs / 1000), value: close });
      }
    }

    const latest = points.at(-1);
    if (!latest) return;

    history = points;
    currentPrice = latest.value;
    roundStart = getRoundStart(latest.time);

    // Round start ke baad wali pehli candle ko Price to Beat set karo.
    const strike = points.find((p) => p.time >= roundStart) ?? latest;
    priceToBeat = strike.value;
  } catch (err) {
    console.error("Failed to load initial BTC history:", err);
  }
}

// Binance se live BTC/USDT trades sunta hai; connection toote toh 2s mein reconnect.
function connectBinanceWs() {
  const ws = new WebSocket(BINANCE_WS);

  ws.on("message", (raw) => {
    try {
      const msg = JSON.parse(raw.toString()) as { p?: string; T?: number };
      const price = msg.p ? Number(msg.p) : NaN;
      if (Number.isFinite(price)) {
        recordPrice(price, msg.T ?? Date.now());
      }
    } catch {
      /* ignore malformed trade tick */
    }
  });

  ws.on("error", () => ws.close());
  ws.on("close", () => {
    setTimeout(connectBinanceWs, 2000);
  });
}

// Agar Binance WS band ho ya 3s tak koi tick na aaye toh REST API se price lao.
async function pollFallback() {
  const nowSec = Math.floor(Date.now() / 1000);
  if (nowSec - lastBroadcastSec < 3) return;
  try {
    const res = await fetch(BINANCE_PRICE);
    if (!res.ok) return;
    const data = (await res.json()) as { price?: string };
    const price = data.price ? Number(data.price) : NaN;
    if (Number.isFinite(price)) recordPrice(price, Date.now());
  } catch {
    /* ignore transient fetch error */
  }
}

export function startBtcFeed() {
  if (started) return;
  started = true;
  void loadInitialHistory().then(() => {
    connectBinanceWs();
    setInterval(() => void pollFallback(), 3000);
  });
}

// Live 1-second BTC ticks sunne ke liye callback register karta hai; unsubscribe function return karta hai.
export function onBtcTick(fn: (tick: BtcTick) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// GET /btc/live isko return karta hai taaki page khulte hi chart history mil jaye.
export function getBtcSnapshot() {
  return {
    roundStart,
    roundEnd: roundStart + ROUND_SECONDS,
    priceToBeat,
    currentPrice,
    history,
  };
}
