import { WebSocketServer, WebSocket } from "ws";
import type { Server } from "http";
import { Redis } from "ioredis";
import { onBtcPoolUpdate, onBtcRoundResolved, onBtcTick } from "./modules/btc/btc.feed.js";

// Live-update WebSocket gateway (port 3000 ke /ws path pe attach hota hai):
// 1. Browser connect hoke { type: "sub", channel: "market:..." / "user:..." / "btc:price" } bhejta hai.
// 2. Redis se market:* aur user:* updates (engine / chain-worker) aate hain aur sahi sockets ko forward hote hain.
// 3. btc.feed.ts se har 1s `btc_tick` aata hai aur "btc:price" wale sockets ko bheja jata hai.
export function attachWebsocket(server: Server) {
  const wss = new WebSocketServer({ server, path: "/ws" });

  // Redis subscriber connection (blocking psubscribe ke liye alag connection).
  const sub = new Redis({
    host: process.env.REDIS_HOST ?? "localhost",
    port: parseInt(process.env.REDIS_PORT ?? "6379", 10),
  });
  sub.psubscribe("market:*", "user:*");

  // Har connected browser socket -> usne kaun-kaun se channels subscribe kiye hain.
  const subscriptions = new Map<WebSocket, Set<string>>();

  // Redis se koi bhi market/user update aaye toh sirf us channel ke subscribers ko bhejo.
  sub.on("pmessage", (_pattern, channel, message) => {
    for (const [socket, channels] of subscriptions) {
      if (channels.has(channel) && socket.readyState === WebSocket.OPEN) {
        socket.send(message);
      }
    }
  });

  // btc.feed.ts se har 1s live BTC price aane par "btc_tick" label ke sath "btc:price" clients ko bhejo.
  onBtcTick((tick) => {
    const payload = JSON.stringify({ type: "btc_tick", channel: "btc:price", ...tick });
    for (const [socket, channels] of subscriptions) {
      if (channels.has("btc:price") && socket.readyState === WebSocket.OPEN) {
        socket.send(payload);
      }
    }
  });

  // Jab 1m BTC round resolve ho, toh btc:price clients aur sabhi winner users ko live update bhejo.
  onBtcRoundResolved((res) => {
    const roundPayload = JSON.stringify({
      type: "btc_resolved",
      channel: "btc:price",
      roundId: res.roundId,
      roundStart: res.roundStart,
      winningSide: res.winningSide,
      endPriceCents: res.endPriceCents,
    });
    const winnerSet = new Set(res.winnerUserIds);
    const winPayload = JSON.stringify({ type: "btc_win", roundId: res.roundId });

    for (const [socket, channels] of subscriptions) {
      if (socket.readyState !== WebSocket.OPEN) continue;
      if (channels.has("btc:price")) socket.send(roundPayload);
      for (const userId of winnerSet) {
        if (channels.has(`user:${userId}`)) {
          socket.send(winPayload);
          break;
        }
      }
    }
  });

  // Admin ko har BTC order / round rollover pe live UP vs DOWN pool totals bhejo.
  onBtcPoolUpdate((pool) => {
    const payload = JSON.stringify({ type: "btc_pool", channel: "btc:admin", ...pool });
    for (const [socket, channels] of subscriptions) {
      if (channels.has("btc:admin") && socket.readyState === WebSocket.OPEN) {
        socket.send(payload);
      }
    }
  });

  // Naya browser connect hone par uske sub/unsub messages handle karo aur close pe clean karo.
  wss.on("connection", (socket) => {
    subscriptions.set(socket, new Set());

    socket.on("message", (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        console.log("on connection, on message", msg)
        const channels = subscriptions.get(socket);
        if (!channels || typeof msg.channel !== "string") return;
        if (msg.type === "sub") channels.add(msg.channel);
        else if (msg.type === "unsub") channels.delete(msg.channel);
      } catch {
        /* ignore malformed client messages */
      }
    });
    socket.on("close", () => subscriptions.delete(socket));
    socket.on("error", () => socket.close());
  });

  console.log("WebSocket gateway listening on /ws");
}
