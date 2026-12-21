import "server-only";
import type { LiveFx } from "@/lib/markets";

/**
 * Live mid-market exchange rates (units per 1 USD) from the free
 * open.er-api.com feed, which updates daily. Cached for an hour per server
 * instance. Returns null if the feed is down: markets then fall back to the
 * owner's own rates, never to a guessed figure.
 */
let cache: { at: number; fx: LiveFx } | null = null;
const TTL = 60 * 60_000;

export async function getLiveFx(): Promise<LiveFx | null> {
  if (cache && Date.now() - cache.at < TTL) return cache.fx;
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", { signal: AbortSignal.timeout(8000), cache: "no-store" });
    const j = (await res.json()) as { result: string; rates: Record<string, number>; time_last_update_utc: string };
    if (j.result !== "success" || !j.rates?.GBP) throw new Error("rate feed unavailable");
    const fx: LiveFx = { rates: j.rates, fetchedAt: new Date(j.time_last_update_utc).toISOString(), source: "open.er-api.com" };
    cache = { at: Date.now(), fx };
    return fx;
  } catch {
    return cache?.fx ?? null;
  }
}
