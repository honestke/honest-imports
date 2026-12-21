import "server-only";
import { randomBytes } from "node:crypto";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import type { Country, Currency } from "@/lib/types";
import { audit, getRetailers } from "../db";
import { type FeedConfig, type FeedField, getFeed, saveFeed } from "./feed";

export class FeedInputError extends Error {}

const FIELDS: FeedField[] = ["id", "title", "link", "price", "salePrice", "currency", "availability", "condition", "image", "brand", "gtin", "mpn", "groupId", "colour", "size"];

function privateIp(ip: string) {
  if (ip === "::1" || ip.startsWith("fc") || ip.startsWith("fd") || ip.startsWith("fe80")) return true;
  const m = ip.replace(/^::ffff:/, "").split(".").map(Number);
  if (m.length !== 4) return false;
  return m[0] === 10 || m[0] === 127 || m[0] === 0 || (m[0] === 169 && m[1] === 254) || (m[0] === 172 && m[1] >= 16 && m[1] <= 31) || (m[0] === 192 && m[1] === 168) || (m[0] === 100 && m[1] >= 64 && m[1] <= 127);
}

/** Feeds must be public https URLs; internal addresses are refused. */
export async function checkFeedUrl(raw: unknown) {
  let u: URL;
  try {
    u = new URL(String(raw ?? "").trim());
  } catch {
    throw new FeedInputError("Enter the full feed URL, starting with https://");
  }
  if (u.protocol !== "https:") throw new FeedInputError("Feed URL must start with https://");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) throw new FeedInputError("That address isn't a public feed URL.");
  const ips = isIP(host) ? [host] : (await lookup(host, { all: true }).catch(() => [])).map((a) => a.address);
  if (!ips.length) throw new FeedInputError(`Couldn't find ${host}. Check the feed URL.`);
  if (ips.some(privateIp)) throw new FeedInputError("That address isn't a public feed URL.");
  return u.toString();
}

const cleanMapping = (m: unknown): FeedConfig["mapping"] => {
  const out: FeedConfig["mapping"] = {};
  if (m && typeof m === "object")
    for (const f of FIELDS) {
      const v = (m as Record<string, unknown>)[f];
      if (typeof v === "string" && v.trim()) out[f] = v.trim().slice(0, 80);
    }
  return out;
};

export async function createFeed(body: Record<string, unknown>) {
  const retailers = await getRetailers();
  const r = retailers.find((x) => x.id === body.retailerId);
  if (!r) throw new FeedInputError("Choose a retailer from the Retailer Network.");
  const country = (body.country === "UK" ? "UK" : body.country === "US" ? "US" : null) as Country | null;
  if (!country) throw new FeedInputError("Choose the store country (US or UK).");
  const currency = (body.currency === "GBP" ? "GBP" : body.currency === "USD" ? "USD" : null) as Currency | null;
  if (!currency) throw new FeedInputError("Choose the feed's currency.");
  const url = await checkFeedUrl(body.url);
  const label = typeof body.network === "string" && body.network.trim() ? ` (${body.network.trim().slice(0, 40)})` : "";
  const f: FeedConfig = {
    id: `feed-${randomBytes(4).toString("hex")}`,
    retailerId: r.id,
    name: `${r.name} feed${label}`,
    country,
    currency,
    url,
    mapping: cleanMapping(body.mapping),
    createdAt: new Date().toISOString(),
  };
  await saveFeed(f);
  await audit("admin", "feed_added", "feeds", f.id, { retailerId: r.id, host: new URL(url).host });
  return f;
}

export async function updateFeed(id: string, body: Record<string, unknown>) {
  const f = await getFeed(id);
  if (!f) throw new FeedInputError("Feed not found.");
  if (body.url !== undefined) f.url = await checkFeedUrl(body.url);
  if (body.mapping !== undefined) f.mapping = cleanMapping(body.mapping);
  if (body.currency === "USD" || body.currency === "GBP") f.currency = body.currency;
  // Any change means the last result no longer proves the connection.
  f.lastTest = undefined;
  f.lastSync = undefined;
  await saveFeed(f);
  await audit("admin", "feed_changed", "feeds", f.id, { fields: Object.keys(body) });
  return f;
}
