import type { PricingSettings, Product } from "./types";

/**
 * Which products customers can see.
 *
 * A product is listed only when its details were actually loaded from the
 * retailer: not sample data, with a working retailer link and a dated price
 * check that is recent enough. Everything else stays in Admin, where the
 * reason it is hidden is shown, and the server refuses to sell it.
 */

export interface CatalogSettings {
  /** Show sample listings (illustrative prices) to customers. Off by default. */
  showSamples?: boolean;
  /** Hide a product whose price has not been re-checked for this many days. 0 = never hide for age. */
  maxPriceAgeDays?: number;
}

export const DEFAULT_MAX_PRICE_AGE_DAYS = 30;

export const maxPriceAge = (s: Pick<PricingSettings, "catalog">) => s.catalog?.maxPriceAgeDays ?? DEFAULT_MAX_PRICE_AGE_DAYS;

/** Why a product is hidden from customers, or null when it is listed. `now` null skips the age check (prerender). */
export function hiddenReason(p: Product, s: Pick<PricingSettings, "catalog">, now: number | null): string | null {
  if (p.isSample) return s.catalog?.showSamples ? null : "Sample listing: no real retailer data loaded yet";
  if (!/^https:\/\//i.test(p.sourceUrl ?? "")) return "No retailer product link";
  const checked = Date.parse(p.priceCheckedAt);
  if (!Number.isFinite(checked)) return "Price has never been checked";
  const max = maxPriceAge(s);
  if (now !== null && max > 0 && now - checked > max * 86_400_000) return `Price not re-checked for over ${max} days`;
  if (!(p.supplierPrice > 0)) return "No price loaded";
  return null;
}

export const isListed = (p: Product, s: Pick<PricingSettings, "catalog">, now: number | null) => hiddenReason(p, s, now) === null;

/** Shipping can only be priced once the product's weight and size are known. */
export const hasShippingDetails = (p: Pick<Product, "weightKg" | "dimsCm">) =>
  p.weightKg > 0 && Array.isArray(p.dimsCm) && p.dimsCm.length === 3 && p.dimsCm.every((d) => d > 0);

/* ---------------- variants ---------------- */

export type VariantKey = "Storage" | "Colour" | "Size";
const KEYS: VariantKey[] = ["Storage", "Colour", "Size"];

/** A product's variant attributes as the retailer states them. Phones fall back to their phone details. */
export function variantAttrs(p: Pick<Product, "variant" | "phone">): Partial<Record<VariantKey, string>> {
  const out: Partial<Record<VariantKey, string>> = {};
  const storage = p.variant?.storage ?? p.phone?.storage;
  const colour = p.variant?.colour ?? p.phone?.colour;
  if (storage) out.Storage = storage;
  if (colour) out.Colour = colour;
  if (p.variant?.size) out.Size = p.variant.size;
  return out;
}

export interface VariantChoice {
  key: VariantKey;
  options: { value: string; productId: string; current: boolean }[];
}

/**
 * Switchable variants of one product. Only products in the same family AND the
 * same condition are offered, so a refurbished unit never appears as an option
 * of a new one (conditions are compared separately).
 */
export function variantChoices(p: Product, listed: Product[]): VariantChoice[] {
  if (!p.family) return [];
  const group = [p, ...listed.filter((x) => x.id !== p.id && x.family === p.family && x.condition === p.condition)];
  if (group.length < 2) return [];
  const mine = variantAttrs(p);
  const choices: VariantChoice[] = [];
  for (const key of KEYS) {
    const values = [...new Set(group.map((x) => variantAttrs(x)[key]).filter((v): v is string => !!v))];
    if (values.length < 2) continue;
    choices.push({
      key,
      options: values.map((value) => {
        const has = group.filter((x) => variantAttrs(x)[key] === value);
        // Prefer the variant that keeps the other attributes the customer already picked.
        const best =
          has.find((x) => KEYS.every((k) => k === key || variantAttrs(x)[k] === mine[k])) ??
          has.find((x) => x.id === p.id) ??
          has[0];
        return { value, productId: best.id, current: mine[key] === value };
      }),
    });
  }
  return choices;
}
