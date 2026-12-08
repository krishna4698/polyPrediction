import { scanOnce } from "./scanner.js";

const POLL_MS = 5_000;

console.log("Polygon Amoy deposit worker started");
while (true) {
  let hasMore = false;
  try {
    hasMore = await scanOnce();
  } catch (error) {
    console.error("Chain scan failed", error);
  }
  if (!hasMore) {
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}
