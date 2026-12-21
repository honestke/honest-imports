import "server-only";
import type { Condition } from "@/lib/types";
import { env, supplierFetch } from "./http";
import { NO_CAPS, SupplierError, statusFromError, type NormalizedOffer, type SupplierPlugin, type TestResult } from "./types";

/** Best Buy Products API (official, free key from developer.bestbuy.com). */
const API = "https://api.bestbuy.com/v1";
const SHOW = "sku,name,manufacturer,modelNumber,salePrice,regularPrice,onlineAvailability,orderable,condition,image,largeFrontImage,alternateViewsImage,url,shippingWeight";

interface BBProduct {
  sku: number;
  name: string;
  manufacturer?: string;
  modelNumber?: string;
  salePrice: number;
  regularPrice?: number;
  onlineAvailability?: boolean;
  orderable?: string;
  condition?: string;
  image?: string;
  largeFrontImage?: string;
  alternateViewsImage?: string;
  url: string;
  shippingWeight?: number; // pounds
}

const cond = (c?: string): Condition => (c === "New" ? "Brand New" : c === "Refurbished" ? "Refurbished" : c === "Pre-Owned" ? "Used" : "Open Box");

function normalize(p: BBProduct): NormalizedOffer {
  return {
    supplierId: "bestbuy",
    retailer: "Best Buy",
    country: "US",
    externalId: String(p.sku),
    title: p.name,
    brand: p.manufacturer,
    model: p.modelNumber,
    price: p.salePrice,
    currency: "USD",
    listPrice: p.regularPrice && p.regularPrice > p.salePrice ? p.regularPrice : undefined,
    condition: cond(p.condition),
    conditionDetail: p.condition,
    stock: p.onlineAvailability ? "in_stock" : p.orderable === "SoldOut" ? "out_of_stock" : "unknown",
    images: [p.largeFrontImage, p.image, p.alternateViewsImage].filter((x): x is string => !!x),
    url: p.url,
    weightKg: p.shippingWeight ? Math.round(p.shippingWeight * 0.4536 * 100) / 100 : undefined,
    fetchedAt: new Date().toISOString(),
    priceSource: "live",
  };
}

const key = () => {
  const k = env("BESTBUY_API_KEY");
  if (!k) throw new SupplierError("Best Buy API key not set", "auth");
  return k;
};

async function bySku(sku: string) {
  try {
    const p = await supplierFetch<BBProduct>(`${API}/products/${encodeURIComponent(sku)}.json?apiKey=${key()}&show=${SHOW}`, { label: "Best Buy product" });
    return normalize(p);
  } catch (e) {
    if (e instanceof SupplierError && e.kind === "not_found") return null;
    throw e;
  }
}

export const bestBuy: SupplierPlugin = {
  id: "bestbuy",
  name: "Best Buy",
  country: "US",
  website: "https://www.bestbuy.com",
  access: "official_api",
  capabilities: { ...NO_CAPS, search: true, livePrice: true, stock: true, images: true, conditions: true },
  credentials: [{ env: "BESTBUY_API_KEY", label: "API key", secret: true }],
  accessNote: "Official Best Buy Products API. Live prices, online availability, photos and condition. No ordering API; staff buy on bestbuy.com.",
  signupUrl: "https://developer.bestbuy.com/",
  hasCredentials: () => !!env("BESTBUY_API_KEY"),
  async test(): Promise<TestResult> {
    const t0 = Date.now();
    const checkedAt = new Date().toISOString();
    try {
      const j = await supplierFetch<{ total?: number }>(`${API}/products(search=iphone)?apiKey=${key()}&format=json&pageSize=1&show=sku`, { label: "Best Buy search" });
      return { status: "connected", message: `Live search returned ${j.total ?? 0} products.`, checkedAt, latencyMs: Date.now() - t0 };
    } catch (e) {
      return { status: statusFromError(e), message: (e as Error).message, checkedAt, latencyMs: Date.now() - t0 };
    }
  },
  async search(q, opts = {}) {
    const words = q.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean).slice(0, 6);
    if (!words.length) return [];
    const parts = words.map((w) => `search=${encodeURIComponent(w)}`);
    if (opts.condition === "new") parts.push("condition=new");
    if (opts.condition === "refurbished") parts.push("condition=refurbished");
    if (opts.condition === "used") parts.push("condition=pre-owned");
    const j = await supplierFetch<{ products?: BBProduct[] }>(
      `${API}/products(${parts.join("&")})?apiKey=${key()}&format=json&pageSize=${Math.min(opts.limit ?? 12, 50)}&show=${SHOW}`,
      { label: "Best Buy search" },
    );
    return (j.products ?? []).map(normalize);
  },
  getOffer: bySku,
  async fromUrl(url) {
    if (url.hostname.replace(/^www\./, "") !== "bestbuy.com") return null;
    const m = url.search.match(/skuId=(\d+)/) ?? url.pathname.match(/\/(\d{6,8})\.p/);
    return m ? bySku(m[1]) : null;
  },
};
