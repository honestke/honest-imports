import type {
  Carrier,
  Country,
  FreightBasis,
  PriceBreakdown,
  PricingSettings,
  Product,
  ShippingMethod,
} from "./types";
import { fmtMoney } from "./markets";
import { hasShippingDetails } from "./catalog";

/**
 * Starting values only. Every figure is a placeholder to be confirmed by the
 * business and is editable in Admin → Pricing. Nothing here is a quoted rate.
 */
export const DEFAULT_SETTINGS: PricingSettings = {
  updatedAt: "2026-12-21T00:00:00.000Z",
  fxUpdatedAt: "2026-12-21T00:00:00.000Z",
  fxSource: "Starting placeholder rate — set in Admin → Pricing",
  usdToKes: 129,
  gbpToKes: 163,
  fxBufferPct: 2,
  freight: {
    US: {
      airPerKg: 1450,
      airMinCharge: 2500,
      airVolumetricDivisor: 5000,
      airDaysMin: 7,
      airDaysMax: 14,
      seaPerCbm: 52000,
      seaMinCbm: 0.03,
      seaDaysMin: 45,
      seaDaysMax: 60,
    },
    UK: {
      airPerKg: 1150,
      airMinCharge: 2000,
      airVolumetricDivisor: 5000,
      airDaysMin: 5,
      airDaysMax: 10,
      seaPerCbm: 45000,
      seaMinCbm: 0.03,
      seaDaysMin: 35,
      seaDaysMax: 50,
    },
  },
  insurancePct: 1,
  vatPct: 16,
  idfPct: 2.5,
  rdlPct: 2,
  customs: {
    mobile_phones: { label: "Mobile phones", importDuty: 0, excise: 10 },
    computers: { label: "Computers & laptops", importDuty: 0, excise: 0 },
    consumer_electronics: { label: "Consumer electronics", importDuty: 25, excise: 0 },
    gaming: { label: "Gaming consoles & accessories", importDuty: 25, excise: 0 },
    apparel: { label: "Clothing", importDuty: 35, excise: 0 },
    footwear: { label: "Footwear", importDuty: 35, excise: 0 },
    watches_bags: { label: "Watches, bags & accessories", importDuty: 25, excise: 0 },
    furniture: { label: "Furniture", importDuty: 25, excise: 0 },
    appliances: { label: "Household appliances", importDuty: 25, excise: 0 },
    general: { label: "General merchandise", importDuty: 25, excise: 0 },
  },
  clearanceFee: 1500,
  handlingFee: 500,
  localDelivery: { small: 350, medium: 800, large: 2500 },
  marginPct: 5,
  marginMin: 1000,
};

export const rateFor = (s: PricingSettings, currency: "USD" | "GBP") =>
  (currency === "USD" ? s.usdToKes : s.gbpToKes) * (1 + s.fxBufferPct / 100);

export const toKes = (s: PricingSettings, amount: number, currency: "USD" | "GBP") =>
  amount * rateFor(s, currency);

type Shippable = Pick<
  Product,
  "supplierPrice" | "currency" | "country" | "weightKg" | "dimsCm" | "customsClass"
>;

export function sizeTier(p: Pick<Product, "weightKg" | "dimsCm">) {
  const vol = p.dimsCm[0] * p.dimsCm[1] * p.dimsCm[2];
  if (p.weightKg > 15 || vol > 120000) return "large" as const;
  if (p.weightKg > 3 || vol > 15000) return "medium" as const;
  return "small" as const;
}

export function freightCost(
  s: PricingSettings,
  p: Pick<Product, "country" | "weightKg" | "dimsCm">,
  method: ShippingMethod,
) {
  const r = s.freight[p.country as Country];
  const vol = p.dimsCm[0] * p.dimsCm[1] * p.dimsCm[2];
  const volumetricKg = vol / r.airVolumetricDivisor;
  const chargeableKg = Math.max(p.weightKg, volumetricKg);
  const billedKg = Math.ceil(chargeableKg * 2) / 2; // carriers bill in 0.5 kg steps
  const cbm = Math.max(vol / 1_000_000, p.weightKg / 1000, r.seaMinCbm);
  const basis: FreightBasis = {
    actualKg: p.weightKg,
    volumetricKg,
    chargeableKg,
    billedKg,
    ratePerKg: r.airPerKg,
    minCharge: r.airMinCharge,
    minChargeApplied: billedKg * r.airPerKg < r.airMinCharge,
    volumetricDivisor: r.airVolumetricDivisor,
    cbm,
    ratePerCbm: r.seaPerCbm,
    minCbm: r.seaMinCbm,
  };
  if (method === "air") {
    return {
      cost: Math.max(r.airMinCharge, billedKg * r.airPerKg),
      label: basis.minChargeApplied
        ? `Minimum DHL Express charge (billed weight ${billedKg.toFixed(1)} kg)`
        : `${billedKg.toFixed(1)} kg billed × ${fmtMoney(r.airPerKg, s)}/kg`,
      basis,
      daysMin: r.airDaysMin,
      daysMax: r.airDaysMax,
    };
  }
  return {
    cost: cbm * r.seaPerCbm,
    label:
      cbm === r.seaMinCbm
        ? `Minimum ${r.seaMinCbm} CBM shared container space`
        : `${cbm.toFixed(3)} CBM × ${fmtMoney(r.seaPerCbm, s)}/CBM`,
    basis,
    daysMin: r.seaDaysMin,
    daysMax: r.seaDaysMax,
  };
}

/**
 * Landed-cost estimate:
 * supplier price → KSh, + freight, + insurance = customs value (CIF);
 * duty and excise on CIF; VAT on CIF + duty + excise; IDF and RDL on CIF;
 * + clearance, handling, local delivery and the service margin.
 * Each line is rounded to whole shillings first, and the total is the sum of
 * the lines plus an explicit rounding line, so what customers see always adds up.
 */
export function priceProduct(
  s: PricingSettings,
  p: Shippable,
  method: ShippingMethod,
): PriceBreakdown {
  const R = Math.round;
  const fxRate = rateFor(s, p.currency);
  const supplierKes = R(p.supplierPrice * fxRate);
  const f = freightCost(s, p, method);
  const freight = R(f.cost);
  const insurance = R((supplierKes + freight) * (s.insurancePct / 100));
  const customsValue = supplierKes + freight + insurance;
  const c = s.customs[p.customsClass] ?? s.customs.general;
  const importDuty = R(customsValue * (c.importDuty / 100));
  const excise = R((customsValue + importDuty) * (c.excise / 100));
  const vat = R((customsValue + importDuty + excise) * (s.vatPct / 100));
  const idf = R(customsValue * (s.idfPct / 100));
  const rdl = R(customsValue * (s.rdlPct / 100));
  const levies = (s.levies ?? []).map((l) => ({ label: l.label, amount: R(customsValue * (l.pct / 100)) }));
  const taxes = importDuty + excise + vat + idf + rdl + levies.reduce((a, l) => a + l.amount, 0);
  const clearance = R(s.clearanceFee);
  const handling = R(s.handlingFee);
  const localDelivery = R(s.localDelivery[sizeTier(p)]);
  const margin = R(Math.max(s.marginMin, (supplierKes + freight) * (s.marginPct / 100)));
  const subtotal = customsValue + taxes + clearance + handling + localDelivery + margin;
  const step = s.market?.roundTo ?? 50;
  const total = Math.ceil(subtotal / step) * step;
  return {
    method,
    supplierKes,
    fxRate,
    freight,
    chargeableLabel: f.label,
    basis: f.basis,
    insurance,
    customsValue,
    importDuty,
    excise,
    vat,
    idf,
    rdl,
    levies,
    taxes,
    clearance,
    handling,
    localDelivery,
    margin,
    subtotal,
    rounding: total - subtotal,
    total,
    daysMin: f.daysMin,
    daysMax: f.daysMax,
  };
}

export const kes = (n: number) =>
  "KSh " + Math.round(n).toLocaleString("en-KE", { maximumFractionDigits: 0 });

export const money = (n: number, c: "USD" | "GBP") =>
  (c === "USD" ? "$" : "£") +
  n.toLocaleString(c === "USD" ? "en-US" : "en-GB", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

/** Date window for delivery. `now` comes from the store after mount, so prerendered HTML shows day counts. */
export function arrivalWindow(daysMin: number, daysMax: number, now: number | null) {
  if (now === null) return `${daysMin}–${daysMax} days`;
  const fmt = (d: number) => {
    const x = new Date(now);
    x.setDate(x.getDate() + d);
    return x.toLocaleDateString("en-KE", { day: "numeric", month: "short" });
  };
  return `${fmt(daysMin)} – ${fmt(daysMax)}`;
}
export const SEA_CARRIERS = ["Maersk", "DHL Global Forwarding"] as const;

/** The carrier used for a method: DHL Express by air, the chosen carrier by sea. */
export const carrierName = (s: Pick<PricingSettings, "seaCarrier">, m: ShippingMethod): Carrier =>
  m === "air" ? "DHL Express" : (s.seaCarrier ?? "Maersk");

/** True once the owner has confirmed this method's rates for its current carrier. */
export function ratesSet(s: Pick<PricingSettings, "seaCarrier" | "carrierRates">, m: ShippingMethod) {
  const r = s.carrierRates?.[m];
  return !!r?.setAt && r.carrier === carrierName(s, m);
}

/** Carrier is not suspended and collects from this origin. */
export function carrierAvailable(s: Pick<PricingSettings, "seaCarrier" | "carrierQuality">, m: ShippingMethod, origin?: Country) {
  const q = s.carrierQuality?.[carrierName(s, m)];
  if (!q) return true;
  if (q.suspended) return false;
  return !origin || q.origins.includes(origin);
}

/** A product can be ordered by a method only if it fits, the carrier serves it and its rates are set. */
export function ships(
  s: Pick<PricingSettings, "seaCarrier" | "carrierRates" | "carrierQuality">,
  p: Pick<Product, "airEligible" | "seaEligible"> & { country?: Country; weightKg?: number; dimsCm?: [number, number, number] },
  m: ShippingMethod,
) {
  // Freight can't be priced without weight and size (products imported from a feed may not have them yet).
  if (p.weightKg !== undefined && !hasShippingDetails({ weightKg: p.weightKg, dimsCm: p.dimsCm ?? [0, 0, 0] })) return false;
  return (m === "air" ? p.airEligible : p.seaEligible) && ratesSet(s, m) && carrierAvailable(s, m, p.country);
}

export function defaultMethod(
  p: Pick<Product, "airEligible" | "seaEligible">,
  s?: Pick<PricingSettings, "seaCarrier" | "carrierRates" | "carrierQuality">,
): ShippingMethod {
  if (s) return ships(s, p, "air") || (!ships(s, p, "sea") && p.airEligible) ? "air" : "sea";
  return p.airEligible ? "air" : "sea";
}

/** Carrier's own public tracking page for a waybill, booking or container number. */
export function trackingUrl(carrier: Carrier, ref: string) {
  const r = encodeURIComponent(ref.trim());
  if (carrier === "Maersk") return `https://www.maersk.com/tracking/${r}`;
  if (carrier === "DHL Global Forwarding")
    return `https://www.dhl.com/global-en/home/tracking/tracking-global-forwarding.html?submit=1&tracking-id=${r}`;
  return `https://www.dhl.com/global-en/home/tracking/tracking-express.html?submit=1&tracking-id=${r}`;
}
