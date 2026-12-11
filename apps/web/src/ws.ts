// Minimal live-updates client. Opens a socket to the backend gateway, subscribes
// to a channel, and auto-reconnects until the returned cleanup function runs.
const WS_URL = "ws://localhost:3000/ws";

function openChannel(
  channel: string,
  onMessage: (raw: string) => void
): () => void {
  let socket: WebSocket | null = null;
  let closed = false;
  let retry: ReturnType<typeof setTimeout> | undefined;

  const connect = () => {
    socket = new WebSocket(WS_URL);
    socket.onopen = () =>
      socket?.send(JSON.stringify({ type: "sub", channel }));
    socket.onmessage = (e) => onMessage(String(e.data));
    socket.onerror = () => socket?.close();
    socket.onclose = () => {
      if (!closed) retry = setTimeout(connect, 1_000);
    };
  };
  connect();

  return () => {
    closed = true;
    if (retry) clearTimeout(retry);
    socket?.close();
  };
}

export function subscribeMarket(marketId: string, onUpdate: () => void): () => void {
  return openChannel(`market:${marketId}`, () => onUpdate());
}

export function subscribeUser(userId: string, onUpdate: () => void): () => void {
  return openChannel(`user:${userId}`, () => onUpdate());
}

export interface BtcTick {
  time: number;
  value: number;
  roundId: string | null;
  roundStart: number;
  roundEnd: number;
  priceToBeat: number | null;
}

export function subscribeBtc(onTick: (tick: BtcTick) => void): () => void {
  return openChannel("btc:price", (raw) => {
    try {
      const msg = JSON.parse(raw);
      if (msg.channel === "btc:price" && typeof msg.value === "number") {
        onTick(msg);
      }
    } catch {
      /* ignore malformed messages */
    }
  });
}

export interface BtcPoolUpdate {
  roundId: string | null;
  upAmountCents: number;
  downAmountCents: number;
  upCount: number;
  downCount: number;
}

export function subscribeBtcAdmin(onPool: (pool: BtcPoolUpdate) => void): () => void {
  return openChannel("btc:admin", (raw) => {
    try {
      const msg = JSON.parse(raw);
      if (msg.channel === "btc:admin" && msg.type === "btc_pool") {
        onPool(msg);
      }
    } catch {
      /* ignore malformed messages */
    }
  });
}
