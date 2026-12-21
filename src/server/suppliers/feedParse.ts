import type { Condition, Country, Currency } from "@/lib/types";
import type { NormalizedOffer, TestResult } from "./types";

/** Pure feed parsing and normalising: no network or database, so it can be tested on its own. */

export type FeedField = "id" | "title" | "link" | "price" | "salePrice" | "currency" | "availability" | "condition" | "image" | "brand" | "gtin" | "mpn" | "groupId" | "colour" | "size";

export interface FeedConfig {
  id: string;
  /** Retailer Network record this feed belongs to. */
  retailerId: string;
  name: string;
  country: Country;
  /** Used when rows carry no currency of their own. */
  currency: Currency;
  url: string;
  /** Owner overrides: our field -> the feed's column name. */
  mapping: Partial<Record<FeedField, string>>;
  createdAt: string;
  lastTest?: TestResult & { offers?: number; skipped?: number; columns?: string[]; detected?: Partial<Record<FeedField, string>> };
  lastSync?: { at: string; offers: number; skipped: number; ok: boolean; message: string };
}

/** Column names commonly used for each field (lower-case, without the g: prefix). */
const ALIASES: Record<FeedField, string[]> = {
  id: ["id", "sku", "product_id", "item_id", "merchant_product_id", "aw_product_id", "catalog_item_id", "catalogitemid", "offer_id"],
  title: ["title", "name", "product_name", "productname"],
  link: ["link", "url", "product_url", "producturl", "deep_link", "deeplink", "aw_deep_link", "merchant_deep_link", "buy_url", "click_url"],
  price: ["price", "search_price", "current_price", "currentprice", "store_price", "retail_price"],
  salePrice: ["sale_price", "saleprice"],
  currency: ["currency", "price_currency", "currency_code"],
  availability: ["availability", "in_stock", "stock_status", "stockavailability", "stock_availability", "stock"],
  condition: ["condition", "product_condition", "item_condition"],
  image: ["image_link", "image_url", "imageurl", "merchant_image_url", "aw_image_url", "large_image", "image"],
  brand: ["brand", "brand_name", "manufacturer"],
  gtin: ["gtin", "ean", "upc", "isbn", "product_gtin"],
  mpn: ["mpn", "model_number", "manufacturer_part_number"],
  groupId: ["item_group_id", "group_id", "parent_id", "parent_sku", "parent_product_id"],
  colour: ["color", "colour", "product_color", "product_colour"],
  size: ["size", "product_size"],
};

const MAX_OFFERS = 20_000;

/* ---------------- parsing ---------------- */

type Row = Record<string, string>;

/** RFC 4180 CSV / TSV parser (quoted fields, escaped quotes, newlines inside quotes). */
export function parseDelimited(text: string): Row[] {
  const first = text.slice(0, text.indexOf("\n") >>> 0 || 2000);
  const counts = { ",": 0, "\t": 0, "|": 0, ";": 0 } as Record<string, number>;
  for (const ch of first) if (ch in counts) counts[ch]++;
  const delim = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else q = false;
      } else field += c;
    } else if (c === '"' && field === "") q = true;
    else if (c === delim) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((x) => x !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((x) => x !== "")) rows.push(row);
  const head = (rows.shift() ?? []).map((h) => h.replace(/^\uFEFF/, "").trim());
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? "").trim()])));
}

const decode = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, "&")
    .trim();

/** Google Shopping RSS/Atom feeds: one <item> or <entry> per product, fields as child elements. */
export function parseXml(text: string): Row[] {
  const items = text.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/g) ?? [];
  return items.map((it) => {
    const row: Row = {};
    const body = it.replace(/^<(item|entry)[^>]*>/, "").replace(/<\/(item|entry)>$/, "");
    for (const m of body.matchAll(/<([\w:.-]+)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/g)) {
      const key = m[1];
      if (!(key in row)) row[key] = decode(m[2]);
    }
    // Atom links: <link href="…"/>
    const href = body.match(/<link[^>]*href="([^"]+)"/);
    if (href && !row.link) row.link = decode(href[1]);
    return row;
  });
}

export function parseFeed(text: string): Row[] {
  const t = text.trimStart();
  return t.startsWith("<") ? parseXml(t) : parseDelimited(text);
}

const norm = (k: string) => k.toLowerCase().replace(/^g:/, "").replace(/[\s-]+/g, "_");

/** Which feed column feeds each of our fields: owner overrides first, then known names. */
export function detectColumns(columns: string[], over: FeedConfig["mapping"] = {}): Partial<Record<FeedField, string>> {
  const out: Partial<Record<FeedField, string>> = {};
  for (const f of Object.keys(ALIASES) as FeedField[]) {
    if (over[f] && columns.includes(over[f]!)) {
      out[f] = over[f];
      continue;
    }
    const hit = ALIASES[f].map((a) => columns.find((c) => norm(c) === a)).find(Boolean);
    if (hit) out[f] = hit;
  }
  return out;
}

/* ---------------- normalising ---------------- */

/** Only wording we can map with certainty. Anything else returns null and the row is skipped. */
export function mapCondition(v: string): Condition | null {
  const s = v.toLowerCase().replace(/[_-]+/g, " ").trim();
  if (!s) return null;
  if (s === "new" || s === "brand new") return "Brand New";
  if (s.includes("open box")) return "Open Box";
  if (s.includes("certified") && s.includes("refurb")) return "Certified Refurbished";
  if (s.includes("manufacturer") && s.includes("refurb")) return "Manufacturer Refurbished";
  if (s.includes("refurb") || s.includes("renewed")) return "Refurbished";
  if (s === "used" || s.startsWith("used ") || s.includes("pre owned") || s.includes("second hand")) return "Used";
  return null;
}

function mapStock(v: string): NormalizedOffer["stock"] {
  const s = v.toLowerCase().replace(/[_-]+/g, " ").trim();
  if (!s) return "unknown";
  if (["in stock", "instock", "yes", "true", "1", "available"].includes(s)) return "in_stock";
  if (s.includes("limited") || s.includes("low stock")) return "limited";
  if (["out of stock", "outofstock", "no", "false", "0", "sold out", "discontinued"].includes(s)) return "out_of_stock";
  return "unknown";
}

/** "199.99 USD", "£1,299.00", "1299" → amount and currency (if stated). */
function parsePrice(v: string): { amount: number; currency?: string } | null {
  if (!v) return null;
  const cur = v.match(/\b([A-Z]{3})\b/)?.[1] ?? (v.includes("£") ? "GBP" : v.includes("$") ? "USD" : undefined);
  const num = v.replace(/[^\d.,]/g, "");
  // 1.299,00 (European) vs 1,299.00
  const clean = /,\d{2}$/.test(num) && !/\.\d{2}$/.test(num) ? num.replace(/\./g, "").replace(",", ".") : num.replace(/,/g, "");
  const amount = Number(clean);
  return Number.isFinite(amount) && amount > 0 ? { amount, currency: cur } : null;
}

export function toOffers(cfg: FeedConfig, rows: Row[], fetchedAt: string) {
  const columns = Object.keys(rows[0] ?? {});
  const col = detectColumns(columns, cfg.mapping);
  const offers: NormalizedOffer[] = [];
  const reasons: Record<string, number> = {};
  const skip = (r: string) => (reasons[r] = (reasons[r] ?? 0) + 1);
  const get = (row: Row, f: FeedField) => (col[f] ? (row[col[f]!] ?? "").trim() : "");
  for (const row of rows) {
    if (offers.length >= MAX_OFFERS) break;
    const title = get(row, "title");
    const id = get(row, "id") || get(row, "gtin");
    const link = get(row, "link");
    if (!title || !id) {
      skip("missing id or title");
      continue;
    }
    if (!/^https:\/\//i.test(link)) {
      skip("missing or non-https product link");
      continue;
    }
    const sale = parsePrice(get(row, "salePrice"));
    const base = parsePrice(get(row, "price"));
    const p = sale ?? base;
    if (!p) {
      skip("missing price");
      continue;
    }
    const currency = (p.currency ?? (get(row, "currency").toUpperCase() || cfg.currency)) as string;
    if (currency !== "USD" && currency !== "GBP") {
      skip(`currency ${currency} not supported`);
      continue;
    }
    const condition = mapCondition(get(row, "condition"));
    if (!condition) {
      skip("condition missing or unclear");
      continue;
    }
    const img = get(row, "image");
    offers.push({
      supplierId: cfg.id,
      retailer: cfg.name,
      country: cfg.country,
      externalId: id.slice(0, 120),
      title: title.slice(0, 300),
      brand: get(row, "brand") || undefined,
      model: get(row, "mpn") || undefined,
      price: p.amount,
      currency: currency as Currency,
      listPrice: sale && base && base.amount > sale.amount ? base.amount : undefined,
      condition,
      conditionDetail: get(row, "condition") || undefined,
      stock: mapStock(get(row, "availability")),
      images: /^https:\/\//i.test(img) ? [img] : [],
      url: link,
      groupId: get(row, "groupId").slice(0, 120) || undefined,
      colour: get(row, "colour").slice(0, 60) || undefined,
      size: get(row, "size").slice(0, 60) || undefined,
      gtin: get(row, "gtin").replace(/\D/g, "").slice(0, 14) || undefined,
      fetchedAt,
      priceSource: "live",
    });
  }
  return { offers, columns, detected: col, skipped: rows.length - offers.length, reasons };
}

