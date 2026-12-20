import type { Condition, CustomsClass } from "./types";

export interface Extracted {
  name?: string;
  brand?: string;
  model?: string;
  image?: string;
  price?: number;
  currency?: string;
  condition?: Condition;
  availability?: string;
  description?: string;
}

function decode(s: string) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

function findProduct(node: unknown): Record<string, unknown> | null {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) {
    for (const n of node) {
      const r = findProduct(n);
      if (r) return r;
    }
    return null;
  }
  const o = node as Record<string, unknown>;
  const t = o["@type"];
  if (t === "Product" || (Array.isArray(t) && t.includes("Product"))) return o;
  for (const k of ["@graph", "mainEntity", "itemListElement"]) {
    const r = findProduct(o[k]);
    if (r) return r;
  }
  return null;
}

function conditionFrom(v: unknown): Condition | undefined {
  const s = String(v ?? "").toLowerCase();
  if (!s) return undefined;
  if (s.includes("refurb")) return "Refurbished";
  if (s.includes("used")) return "Used";
  if (s.includes("damaged")) return "Used";
  if (s.includes("new")) return "Brand New";
  return undefined;
}

/** Reads only what the page itself publishes. Missing fields stay missing. */
export function extractFromHtml(html: string): Extracted {
  const out: Extracted = {};
  const scripts = html.matchAll(
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  );
  for (const m of scripts) {
    let data: unknown;
    try {
      data = JSON.parse(m[1].trim());
    } catch {
      continue;
    }
    const prod = findProduct(data);
    if (!prod) continue;
    if (typeof prod.name === "string") out.name = decode(prod.name);
    const brand = prod.brand as { name?: string } | string | undefined;
    if (typeof brand === "string") out.brand = brand;
    else if (brand?.name) out.brand = brand.name;
    const model = prod.mpn ?? prod.model ?? prod.sku;
    if (typeof model === "string") out.model = model;
    const img = prod.image as string | string[] | { url?: string } | undefined;
    out.image = Array.isArray(img) ? img[0] : typeof img === "string" ? img : img?.url;
    if (typeof prod.description === "string") out.description = decode(prod.description).slice(0, 600);
    let offers = prod.offers as Record<string, unknown> | Record<string, unknown>[] | undefined;
    if (Array.isArray(offers)) offers = offers[0];
    if (offers) {
      const price = offers.price ?? offers.lowPrice;
      const n = Number(price);
      if (Number.isFinite(n) && n > 0) out.price = n;
      if (typeof offers.priceCurrency === "string") out.currency = offers.priceCurrency;
      out.condition = conditionFrom(offers.itemCondition) ?? out.condition;
      if (typeof offers.availability === "string")
        out.availability = offers.availability.split("/").pop();
    }
    out.condition = out.condition ?? conditionFrom(prod.itemCondition);
    break;
  }
  const meta = (prop: string) => {
    const re = new RegExp(
      `<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']|<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`,
      "i",
    );
    const m = html.match(re);
    return m ? decode(m[1] ?? m[2]) : undefined;
  };
  out.name ??= meta("og:title");
  out.image ??= meta("og:image");
  out.description ??= meta("og:description");
  if (out.price === undefined) {
    const n = Number(meta("product:price:amount") ?? meta("og:price:amount"));
    if (Number.isFinite(n) && n > 0) out.price = n;
  }
  out.currency ??= meta("product:price:currency") ?? meta("og:price:currency");
  return out;
}

const RULES: [RegExp, CustomsClass, string][] = [
  [/\b(iphone|galaxy s|galaxy a|galaxy z|pixel \d|smartphone|oneplus|motorola|phone)\b/i, "mobile_phones", "Smartphones"],
  [/\b(macbook|laptop|notebook|thinkpad|chromebook|desktop|imac|mac mini|ssd|nvme|monitor|router|mesh|graphics card|rtx|gpu|cpu|ram|ipad)\b/i, "computers", "Computers"],
  [/\b(playstation|ps5|xbox|nintendo|switch|steam deck|controller|gaming)\b/i, "gaming", "Gaming"],
  [/\b(sneaker|trainer|shoe|boot|sandal)s?\b/i, "footwear", "Shoes"],
  [/\b(jacket|jeans|shirt|t-shirt|dress|hoodie|coat|trousers|sweater)\b/i, "apparel", "Clothing"],
  [/\b(watch|handbag|bag|wallet|backpack|sunglasses)\b/i, "watches_bags", "Watches & bags"],
  [/\b(sofa|chair|table|desk|bed|wardrobe|shelf)\b/i, "furniture", "Furniture"],
  [/\b(fryer|mixer|vacuum|kettle|toaster|blender|microwave|fridge|washing machine|dyson)\b/i, "appliances", "Appliances"],
  [/\b(tv|television|camera|headphones|earbuds|airpods|speaker|soundbar|tablet)\b/i, "consumer_electronics", "Electronics"],
];

/** A suggestion only — an administrator confirms the final classification. */
export function suggestClass(text: string): { customsClass: CustomsClass; label: string } {
  for (const [re, c, label] of RULES) if (re.test(text)) return { customsClass: c, label };
  return { customsClass: "general", label: "General merchandise" };
}
