import "server-only";
import type { Country } from "@/lib/types";
import { bestBuy } from "./bestbuy";
import { ebayUK, ebayUS } from "./ebay";
import { env } from "./http";
import { NO_CAPS, STATUS_LABEL, type ConnectionStatus, type SupplierPlugin, type TestResult } from "./types";

/**
 * Every retailer we plan to source from. Only plugins with access
 * "official_api" can ever show Connected, and only after a live test passes.
 * Notes describe the access route honestly; nothing here is a claim that
 * access has been granted.
 */
function planned(
  id: string,
  name: string,
  country: Country,
  website: string,
  accessNote: string,
  signupUrl?: string,
  access: SupplierPlugin["access"] = "none",
): SupplierPlugin {
  return { id, name, country, website, access, capabilities: NO_CAPS, credentials: [], accessNote, signupUrl, hasCredentials: () => false };
}

const AFFILIATE_FEED = "No public product API. A product feed may be available through an affiliate network after the retailer approves us; not applied for yet.";
const NO_API = "No public product or ordering API. Items are bought manually by staff from the retailer's website.";

export const PLUGINS: SupplierPlugin[] = [
  // United States
  planned("amazon-us", "Amazon US", "US", "https://www.amazon.com",
    "Amazon's product API is only issued to approved Amazon Associates accounts that meet Amazon's sales requirements. Not approved yet; items are bought manually.",
    "https://affiliate-program.amazon.com/"),
  ebayUS,
  planned("walmart", "Walmart", "US", "https://www.walmart.com",
    "Walmart's product API is available to approved Walmart affiliates. Not applied for yet.", "https://affiliates.walmart.com/"),
  bestBuy,
  planned("newegg", "Newegg", "US", "https://www.newegg.com", AFFILIATE_FEED),
  planned("swappa", "Swappa", "US", "https://swappa.com", "Used-device marketplace with no public buyer API. Listings are checked and bought manually."),
  planned("bh", "B&H Photo", "US", "https://www.bhphotovideo.com", AFFILIATE_FEED),
  planned("target", "Target", "US", "https://www.target.com", AFFILIATE_FEED),
  planned("apple-us", "Apple (US)", "US", "https://www.apple.com/shop", "Apple publishes no product, price or ordering API. Prices are checked by staff on apple.com."),
  planned("costco", "Costco", "US", "https://www.costco.com", `${NO_API} Requires a Costco membership.`),
  planned("macys", "Macy's", "US", "https://www.macys.com", AFFILIATE_FEED),
  planned("wayfair", "Wayfair", "US", "https://www.wayfair.com", `${NO_API} Large furniture usually needs a sea-freight quote.`),
  // United Kingdom
  planned("amazon-uk", "Amazon UK", "UK", "https://www.amazon.co.uk",
    "Amazon's product API is only issued to approved Amazon Associates accounts that meet Amazon's sales requirements. Not approved yet; items are bought manually.",
    "https://affiliate-program.amazon.co.uk/"),
  ebayUK,
  planned("backmarket", "Back Market", "UK", "https://www.backmarket.co.uk",
    "Back Market offers no public buyer API. Staff enter refurbished offers by hand with the exact grade (Excellent / Very Good / Good) and the date checked; these prices are always labelled \"manually updated\", never live.",
    undefined, "manual"),
  planned("currys", "Currys", "UK", "https://www.currys.co.uk", AFFILIATE_FEED),
  planned("argos", "Argos", "UK", "https://www.argos.co.uk", AFFILIATE_FEED),
  planned("johnlewis", "John Lewis", "UK", "https://www.johnlewis.com", AFFILIATE_FEED),
  planned("cex", "CeX", "UK", "https://uk.webuy.com", "No documented public API. Second-hand stock is checked and bought manually; CeX grades (A/B/C) are recorded as given."),
  planned("ao", "AO.com", "UK", "https://ao.com", AFFILIATE_FEED),
  planned("very", "Very", "UK", "https://www.very.co.uk", AFFILIATE_FEED),
  planned("asos", "ASOS", "UK", "https://www.asos.com", AFFILIATE_FEED),
];

export const getPlugin = (id: string) => PLUGINS.find((p) => p.id === id);

const disabledIds = () => new Set((env("SUPPLIERS_DISABLED") ?? "").split(",").map((s) => s.trim()).filter(Boolean));
export const isEnabled = (p: SupplierPlugin) => !disabledIds().has(p.id);

/* ---- status, test results and logs (kept in server memory until a database is added) ---- */

const lastTest = new Map<string, TestResult>();
const TEST_TTL = 10 * 60_000;
export interface LogEntry { at: string; supplier: string; level: "info" | "error"; message: string }
const logs: LogEntry[] = [];
export function log(supplier: string, level: LogEntry["level"], message: string) {
  logs.unshift({ at: new Date().toISOString(), supplier, level, message: message.slice(0, 400) });
  logs.length = Math.min(logs.length, 200);
}
export const recentLogs = (supplier?: string) => (supplier ? logs.filter((l) => l.supplier === supplier) : logs).slice(0, 50);
const counters = new Map<string, { searches: number; offers: number; lastSync?: string }>();
export function countSync(id: string, offers: number) {
  const c = counters.get(id) ?? { searches: 0, offers: 0 };
  c.searches++;
  c.offers += offers;
  c.lastSync = new Date().toISOString();
  counters.set(id, c);
}

export async function runTest(p: SupplierPlugin): Promise<TestResult> {
  const r = p.test
    ? await p.test()
    : { status: "not_connected" as const, message: "No integration built for this retailer.", checkedAt: new Date().toISOString() };
  lastTest.set(p.id, r);
  log(p.id, r.status === "connected" ? "info" : "error", `Connection test: ${STATUS_LABEL[r.status]}. ${r.message}`);
  return r;
}

/** Status shown to admins. Connected only when a live test passed recently. */
export async function statusOf(p: SupplierPlugin, { retest = false } = {}): Promise<{ status: ConnectionStatus; test?: TestResult }> {
  if (!isEnabled(p)) return { status: "disabled" };
  if (p.access !== "official_api") return { status: "not_connected" };
  if (!p.hasCredentials()) return { status: "awaiting_credentials" };
  let t = lastTest.get(p.id);
  if (retest || !t || Date.now() - Date.parse(t.checkedAt) > TEST_TTL) t = await runTest(p);
  return { status: t.status, test: t };
}

/** Plugins the public site may query right now: enabled, credentialed, last test passed. */
export async function liveSearchPlugins() {
  const out: SupplierPlugin[] = [];
  for (const p of PLUGINS) {
    if (!p.search || !isEnabled(p) || !p.hasCredentials()) continue;
    const { status } = await statusOf(p);
    if (status === "connected") out.push(p);
  }
  return out;
}

/** Safe summary for the admin dashboard: never includes credential values. */
export async function describe(p: SupplierPlugin, retest = false) {
  const { status, test } = await statusOf(p, { retest });
  const c = counters.get(p.id);
  return {
    id: p.id,
    name: p.name,
    country: p.country,
    website: p.website,
    access: p.access,
    capabilities: p.capabilities,
    accessNote: p.accessNote,
    signupUrl: p.signupUrl,
    enabled: isEnabled(p),
    credentials: p.credentials.map((k) => ({ env: k.env, label: k.label, set: !!env(k.env) })),
    status,
    statusLabel: STATUS_LABEL[status],
    lastTest: test ?? null,
    lastSync: c?.lastSync ?? null,
    searches: c?.searches ?? 0,
    offersFetched: c?.offers ?? 0,
    logs: recentLogs(p.id).slice(0, 10),
  };
}
