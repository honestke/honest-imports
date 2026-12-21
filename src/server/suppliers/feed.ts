import "server-only";
import type { Condition } from "@/lib/types";
import { db, ensureDb } from "../db";
import { type FeedConfig, parseFeed, toOffers } from "./feedParse";
import { NO_CAPS, SupplierError, type NormalizedOffer, type SupplierPlugin } from "./types";

export type { FeedConfig, FeedField } from "./feedParse";

/**
 * Authorised product feeds.
 *
 * Retailers that join an affiliate network (Awin, Impact, CJ, Rakuten and
 * others) or a shopping channel publish their catalogue as a product feed:
 * a CSV/TSV file or a Google Shopping XML file at a private URL. Once a
 * retailer approves HONEST IMPORTS, the owner pastes that URL here.
 *
 * Rules kept here:
 *  - The feed URL often contains an access key, so it stays on the server.
 *    Admin screens only ever see its host.
 *  - A feed is "connected" only after a download parsed into valid offers.
 *  - Rows without a price, currency, product link or a condition we can map
 *    with certainty are skipped, never guessed. A missing condition is not
 *    read as "new".
 */

const MAX_BYTES = 40 * 1024 * 1024;

/* ---------------- download ---------------- */

async function download(url: string): Promise<string> {
  let res: Response;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(45_000), cache: "no-store", headers: { "user-agent": "HonestImportsFeedReader/1.0" } });
  } catch (e) {
    throw new SupplierError(`Feed download failed: ${(e as Error).message}`, "unavailable");
  }
  if (res.status === 401 || res.status === 403) throw new SupplierError(`Feed refused access (${res.status}). Check the feed URL or key.`, "auth", res.status);
  if (!res.ok) throw new SupplierError(`Feed download failed (${res.status}).`, res.status >= 500 ? "unavailable" : "bad_response", res.status);
  const len = Number(res.headers.get("content-length"));
  if (len > MAX_BYTES) throw new SupplierError(`Feed is ${(len / 1e6).toFixed(0)} MB; the limit is ${MAX_BYTES / 1e6} MB. Ask the network for a filtered feed.`, "bad_response");
  const type = res.headers.get("content-type") ?? "";
  const isGzip = /gzip/.test(type) || /\.gz(\?|$)/.test(new URL(url).pathname);
  const buf = new Uint8Array(await res.arrayBuffer());
  if (buf.byteLength > MAX_BYTES) throw new SupplierError("Feed is larger than the size limit.", "bad_response");
  if (isGzip || (buf[0] === 0x1f && buf[1] === 0x8b)) {
    const { gunzipSync } = await import("node:zlib");
    return gunzipSync(buf).toString("utf8");
  }
  return new TextDecoder().decode(buf);
}

/* ---------------- storage ---------------- */

export async function listFeeds(): Promise<FeedConfig[]> {
  await ensureDb();
  const rows = (await db().query(`SELECT data FROM feeds ORDER BY created_at`)) as { data: FeedConfig }[];
  return rows.map((r) => r.data);
}
export async function getFeed(id: string) {
  await ensureDb();
  const rows = (await db().query(`SELECT data FROM feeds WHERE id = $1`, [id])) as { data: FeedConfig }[];
  return rows[0]?.data ?? null;
}
export async function saveFeed(f: FeedConfig) {
  await db().query(`INSERT INTO feeds (id, data) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET data = $2, updated_at = now()`, [f.id, JSON.stringify(f)]);
}
export async function deleteFeed(id: string) {
  await db().query(`DELETE FROM feed_offers WHERE feed_id = $1`, [id]);
  await db().query(`DELETE FROM feeds WHERE id = $1`, [id]);
}

/** Admin-safe view: the feed URL is reduced to its host, because it often carries an access key. */
export const publicFeed = (f: FeedConfig) => {
  let host = "";
  try {
    host = new URL(f.url).host;
  } catch {}
  const { url: _url, ...rest } = f;
  void _url;
  return { ...rest, urlHost: host };
};

/** Download, parse and record the result. Connected only when valid offers came back. */
export async function testFeed(f: FeedConfig, { store = false } = {}) {
  const t0 = Date.now();
  const at = new Date().toISOString();
  try {
    const rows = parseFeed(await download(f.url));
    if (!rows.length) throw new SupplierError("The feed downloaded but contained no products.", "bad_response");
    const r = toOffers(f, rows, at);
    const top = Object.entries(r.reasons).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${n} ${k}`).join(", ");
    const ok = r.offers.length > 0;
    const msg = ok
      ? `${r.offers.length} valid products${r.skipped ? `; ${r.skipped} skipped (${top})` : ""}.`
      : `No usable products: ${top || "columns not recognised"}. Check the column mapping.`;
    f.lastTest = { status: ok ? "connected" : "sync_error", message: msg, checkedAt: at, latencyMs: Date.now() - t0, offers: r.offers.length, skipped: r.skipped, columns: r.columns.slice(0, 80), detected: r.detected };
    if (store && ok) {
      await storeOffers(f.id, r.offers);
      f.lastSync = { at, offers: r.offers.length, skipped: r.skipped, ok: true, message: msg };
    }
    await saveFeed(f);
    return { feed: f, sample: r.offers.slice(0, 5) };
  } catch (e) {
    const err = e as SupplierError;
    const status = err.kind === "auth" ? "auth_failed" : err.kind === "unavailable" ? "unavailable" : "sync_error";
    f.lastTest = { status, message: err.message, checkedAt: at, latencyMs: Date.now() - t0 };
    if (store) f.lastSync = { at, offers: 0, skipped: 0, ok: false, message: err.message };
    await saveFeed(f);
    return { feed: f, sample: [] };
  }
}

/** Replace a feed's stored offers in one transaction, in batches. */
async function storeOffers(feedId: string, offers: NormalizedOffer[]) {
  const sql = db();
  const batches: NormalizedOffer[][] = [];
  for (let i = 0; i < offers.length; i += 500) batches.push(offers.slice(i, i + 500));
  await sql.transaction((tx) => [
    tx.query(`DELETE FROM feed_offers WHERE feed_id = $1`, [feedId]),
    ...batches.map((b) =>
      tx.query(
        `INSERT INTO feed_offers (feed_id, external_id, title, data)
         SELECT $1, x->>'externalId', lower(x->>'title'), x FROM jsonb_array_elements($2::jsonb) x
         ON CONFLICT (feed_id, external_id) DO UPDATE SET data = EXCLUDED.data, title = EXCLUDED.title`,
        [feedId, JSON.stringify(b)],
      ),
    ),
  ]);
}

const CONDITION_GROUP: Record<string, Condition[]> = {
  new: ["Brand New"],
  refurbished: ["Refurbished", "Certified Refurbished", "Manufacturer Refurbished"],
  used: ["Used"],
};

/** Feeds as supplier plugins, so search, offer look-up and pre-checkout checks treat them like any connector. */
export function feedPlugin(f: FeedConfig): SupplierPlugin {
  const connected = f.lastTest?.status === "connected" && !!f.lastSync?.ok;
  return {
    id: f.id,
    name: f.name,
    country: f.country,
    website: "",
    access: "feed",
    capabilities: { ...NO_CAPS, search: true, livePrice: true, stock: true, images: true, conditions: true },
    credentials: [],
    accessNote: "Authorised product feed supplied through the retailer's affiliate or shopping programme. Prices are as of the last feed download.",
    hasCredentials: () => !!f.url,
    retailerId: f.retailerId,
    feedConnected: connected,
    async test() {
      return (await testFeed(f)).feed.lastTest!;
    },
    async search(q, opts) {
      const words = q.toLowerCase().split(/\s+/).filter((w) => w.length > 1).slice(0, 6);
      if (!words.length) return [];
      const conds = opts?.condition ? CONDITION_GROUP[opts.condition] : null;
      const rows = (await db().query(
        `SELECT data FROM feed_offers WHERE feed_id = $1 AND ${words.map((_, i) => `title LIKE $${i + 2}`).join(" AND ")}
         ${conds ? `AND data->>'condition' = ANY($${words.length + 2})` : ""} LIMIT $${words.length + (conds ? 3 : 2)}`,
        [f.id, ...words.map((w) => `%${w.replace(/[%_]/g, "")}%`), ...(conds ? [conds] : []), opts?.limit ?? 12],
      )) as { data: NormalizedOffer }[];
      return rows.map((r) => r.data);
    },
    async getOffer(externalId) {
      const rows = (await db().query(`SELECT data FROM feed_offers WHERE feed_id = $1 AND external_id = $2`, [f.id, externalId])) as { data: NormalizedOffer }[];
      return rows[0]?.data ?? null;
    },
  };
}
