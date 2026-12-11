// Minimal live-updates client. Opens a socket to the backend gateway, subscribes
// to a market channel, and calls `onUpdate` whenever the engine reports a change.
// Auto-reconnects; returns an unsubscribe function.
const WS_URL = "ws://localhost:3000/ws";

export function subscribeMarket(marketId: string, onUpdate: () => void): () => void {
  let socket: WebSocket | null = null;
  let closed = false;
  let retry: ReturnType<typeof setTimeout> | undefined;

  const connect = () => {
    socket = new WebSocket(WS_URL);
    socket.onopen = () =>
      socket?.send(JSON.stringify({ type: "sub", channel: `market:${marketId}` }));
    socket.onmessage = () => onUpdate();
    socket.onerror = () => socket?.close();
    socket.onclose = () => {
      if (!closed) retry = setTimeout(connect, 1000); // reconnect with backoff
    };
  };
  connect();

  return () => {
    closed = true;
    if (retry) clearTimeout(retry);
    socket?.close();
  };
}

export function subscribeUser(userId: string, onUpdate: () => void): () => void {
  let socket: WebSocket | null = null;
  let closed = false;
  let retry: ReturnType<typeof setTimeout> | undefined;

  const connect = () => {
    socket = new WebSocket(WS_URL);
    socket.onopen = () => socket?.send(JSON.stringify({
      type: "sub",
      channel: `user:${userId}`,
    }));
    socket.onmessage = () => onUpdate();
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

export interface BtcTick {
  time: number;
  value: number;
  roundId: string | null;
  roundStart: number;
  roundEnd: number;
  priceToBeat: number | null;
}

export  function subscribeBtc(onTick: (tick: BtcTick) => void): () => void {
  let socket: WebSocket | null = null;
  let closed = false;
  let retry: ReturnType<typeof setTimeout> | undefined;

  const connect = () => {
    socket = new WebSocket(WS_URL);
    socket.onopen = () =>
      socket?.send(JSON.stringify({ type: "sub", channel: "btc:price" }));
    socket.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        if (msg.channel === "btc:price" && typeof msg.value === "number") {
          onTick(msg);
        }
      } catch {
        /* ignore malformed messages */
      }
    };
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
