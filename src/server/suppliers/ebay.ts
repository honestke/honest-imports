import "server-only";
import type { Condition, Country, Currency } from "@/lib/types";
import { env, supplierFetch } from "./http";
import { NO_CAPS, SupplierError, statusFromError, type NormalizedOffer, type SupplierPlugin, type TestResult } from "./types";

/**
 * eBay Browse API (official, public). One developer keyset covers both the US
 * and UK marketplaces; the marketplace is chosen per request with
 * X-EBAY-C-MARKETPLACE-ID. Docs: developer.ebay.com/api-docs/buy/browse
 */
const API = "https://api.ebay.com";
const SCOPE = "https://api.ebay.com/oauth/api_scope";

let token: { value: string; exp: number } | null = null;

async function appToken(): Promise<string> {
  if (token && token.exp > Date.now() + 60_000) return token.value;
  const id = env("EBAY_CLIENT_ID");
  const secret = env("EBAY_CLIENT_SECRET");
  if (!id || !secret) throw new SupplierError("eBay credentials not set", "auth");
  const j = await supplierFetch<{ access_token: string; expires_in: number }>(`${API}/identity/v1/oauth2/token`, {
    label: "eBay OAuth",
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "client_credentials", scope: SCOPE }).toString(),
  });
  token = { value: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return token.value;
}

/* eBay condition ids → our conditions. Refurbished/used are never shown as new. */
function mapCondition(id?: string): Condition {
  const n = Number(id);
  if (n === 1000) return "Brand New";
  if (n === 1500 || n === 1750) return "Open Box";
  if (n >= 2000 && n < 2750) return "Refurbished";
  return "Used";
}
const GRADE: Record<string, string> = { "2000": "Certified refurbished", "2010": "Excellent", "2020": "Very good", "2030": "Good", "2500": "Seller refurbished" };

interface EbayPrice { value: string; currency: string }
interface EbaySummary {
  itemId: string;
  legacyItemId?: string;
  title: string;
  price?: EbayPrice;
  marketingPrice?: { originalPrice?: EbayPrice };
  condition?: string;
  conditionId?: string;
  image?: { imageUrl: string };
  additionalImages?: { imageUrl: string }[];
  itemWebUrl: string;
  brand?: string;
  mpn?: string;
  seller?: { username: string; feedbackPercentage?: string; feedbackScore?: number };
  estimatedAvailabilities?: { estimatedAvailabilityStatus?: string; estimatedAvailableQuantity?: number }[];
  shippingOptions?: { shippingCost?: EbayPrice; shippingCostType?: string }[];
}

function normalize(it: EbaySummary, country: Country): NormalizedOffer | null {
  if (!it.price) return null; // auctions without a buy-now price
  const avail = it.estimatedAvailabilities?.[0];
  const st = avail?.estimatedAvailabilityStatus;
  const ship = it.shippingOptions?.[0]?.shippingCost;
  return {
    supplierId: country === "US" ? "ebay-us" : "ebay-uk",
    retailer: country === "US" ? "eBay US" : "eBay UK",
    country,
    externalId: it.itemId,
    title: it.title,
    brand: it.brand,
    model: it.mpn,
    price: Number(it.price.value),
    currency: it.price.currency as Currency,
    listPrice: it.marketingPrice?.originalPrice ? Number(it.marketingPrice.originalPrice.value) : undefined,
    condition: mapCondition(it.conditionId),
    conditionDetail: it.condition,
    grade: it.conditionId ? GRADE[it.conditionId] : undefined,
    stock: st === "IN_STOCK" ? "in_stock" : st === "LIMITED_STOCK" ? "limited" : st === "OUT_OF_STOCK" ? "out_of_stock" : "unknown",
    quantityAvailable: avail?.estimatedAvailableQuantity,
    images: [it.image?.imageUrl, ...(it.additionalImages ?? []).map((i) => i.imageUrl)].filter((x): x is string => !!x).slice(0, 8),
    url: it.itemWebUrl,
    seller: it.seller
      ? { name: it.seller.username, feedbackPct: it.seller.feedbackPercentage ? Number(it.seller.feedbackPercentage) : undefined, feedbackCount: it.seller.feedbackScore }
      : undefined,
    shippingNote: ship ? (Number(ship.value) === 0 ? "Free domestic shipping" : `Domestic shipping ${ship.currency} ${ship.value}`) : undefined,
    fetchedAt: new Date().toISOString(),
    priceSource: "live",
  };
}

const CONDITION_FILTER = { new: "1000|1500", refurbished: "2000|2010|2020|2030|2500", used: "2750|3000|4000|5000|6000" } as const;

function makeEbay(country: Country): SupplierPlugin {
  const marketplace = country === "US" ? "EBAY_US" : "EBAY_GB";
  const headers = async () => ({ Authorization: `Bearer ${await appToken()}`, "X-EBAY-C-MARKETPLACE-ID": marketplace });

  const getOffer = async (itemId: string) => {
    const path = /^\d+$/.test(itemId)
      ? `item/get_item_by_legacy_id?legacy_item_id=${itemId}`
      : `item/${encodeURIComponent(itemId)}`;
    try {
      const it = await supplierFetch<EbaySummary>(`${API}/buy/browse/v1/${path}`, { label: `eBay ${country} item`, headers: await headers() });
      return normalize(it, country);
    } catch (e) {
      if (e instanceof SupplierError && e.kind === "not_found") return null;
      throw e;
    }
  };

  return {
    id: country === "US" ? "ebay-us" : "ebay-uk",
    name: country === "US" ? "eBay US" : "eBay UK",
    country,
    website: country === "US" ? "https://www.ebay.com" : "https://www.ebay.co.uk",
    access: "official_api",
    capabilities: { ...NO_CAPS, search: true, livePrice: true, stock: true, images: true, conditions: true, variants: false },
    credentials: [
      { env: "EBAY_CLIENT_ID", label: "App ID (Client ID)", secret: false },
      { env: "EBAY_CLIENT_SECRET", label: "Cert ID (Client Secret)", secret: true },
    ],
    accessNote:
      "Official eBay Browse API. Search, live prices, stock estimates, condition and seller feedback. Buying still happens by staff on eBay (Order API needs separate approval from eBay).",
    signupUrl: "https://developer.ebay.com/my/keys",
    hasCredentials: () => !!env("EBAY_CLIENT_ID") && !!env("EBAY_CLIENT_SECRET"),
    async test(): Promise<TestResult> {
      const t0 = Date.now();
      const checkedAt = new Date().toISOString();
      try {
        const j = await supplierFetch<{ total?: number }>(`${API}/buy/browse/v1/item_summary/search?q=iphone&limit=1`, {
          label: `eBay ${country} search`,
          headers: await headers(),
        });
        return { status: "connected", message: `Live search returned ${j.total ?? 0} results on ${marketplace}.`, checkedAt, latencyMs: Date.now() - t0 };
      } catch (e) {
        return { status: statusFromError(e), message: (e as Error).message, checkedAt, latencyMs: Date.now() - t0 };
      }
    },
    async search(q, opts = {}) {
      const p = new URLSearchParams({ q, limit: String(Math.min(opts.limit ?? 12, 50)) });
      const filters = ["buyingOptions:{FIXED_PRICE}", `deliveryCountry:${country === "US" ? "US" : "GB"}`];
      if (opts.condition) filters.push(`conditionIds:{${CONDITION_FILTER[opts.condition]}}`);
      p.set("filter", filters.join(","));
      const j = await supplierFetch<{ itemSummaries?: EbaySummary[] }>(`${API}/buy/browse/v1/item_summary/search?${p}`, {
        label: `eBay ${country} search`,
        headers: await headers(),
      });
      return (j.itemSummaries ?? []).map((it) => normalize(it, country)).filter((x): x is NormalizedOffer => !!x);
    },
    getOffer,
    async fromUrl(url) {
      const host = url.hostname.replace(/^www\./, "");
      if (host !== (country === "US" ? "ebay.com" : "ebay.co.uk")) return null;
      const m = url.pathname.match(/\/itm\/(?:[^/]+\/)?(\d{9,15})/);
      return m ? getOffer(m[1]) : null;
    },
  };
}

export const ebayUS = makeEbay("US");
export const ebayUK = makeEbay("UK");
