import type {
  Country,
  PriceBreakdown,
  PricingSettings,
  Product,
  ShippingMethod,
} from "./types";

/**
 * Starting values only. Every figure is a placeholder to be confirmed by the
 * business and is editable in Admin → Pricing. Nothing here is a quoted rate.
 */
export const DEFAULT_SETTINGS: PricingSettings = {
  updatedAt: "2026-12-21T00:00:00.000Z",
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
  marginPct: 8,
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
  if (method === "air") {
    const volumetric = vol / r.airVolumetricDivisor;
    const chargeable = Math.max(p.weightKg, volumetric);
    const kg = Math.ceil(chargeable * 2) / 2; // carriers bill in 0.5 kg steps
    return {
      cost: Math.max(r.airMinCharge, kg * r.airPerKg),
      label: `${kg.toFixed(1)} kg chargeable (${volumetric >= p.weightKg ? "volumetric" : "actual"} weight)`,
      daysMin: r.airDaysMin,
      daysMax: r.airDaysMax,
    };
  }
  const cbm = Math.max(vol / 1_000_000, p.weightKg / 1000, r.seaMinCbm);
  return {
    cost: cbm * r.seaPerCbm,
    label: `${cbm.toFixed(3)} CBM chargeable (LCL)`,
    daysMin: r.seaDaysMin,
    daysMax: r.seaDaysMax,
  };
}

/**
 * Landed-cost estimate:
 * supplier price → KSh, + freight, + insurance = customs value (CIF);
 * duty and excise on CIF; VAT on CIF + duty + excise; IDF and RDL on CIF;
 * + clearance, handling, local delivery and the service margin.
 */
export function priceProduct(
  s: PricingSettings,
  p: Shippable,
  method: ShippingMethod,
): PriceBreakdown {
  const supplierKes = toKes(s, p.supplierPrice, p.currency);
  const f = freightCost(s, p, method);
  const insurance = (supplierKes + f.cost) * (s.insurancePct / 100);
  const customsValue = supplierKes + f.cost + insurance;
  const c = s.customs[p.customsClass] ?? s.customs.general;
  const importDuty = customsValue * (c.importDuty / 100);
  const excise = (customsValue + importDuty) * (c.excise / 100);
  const vat = (customsValue + importDuty + excise) * (s.vatPct / 100);
  const idf = customsValue * (s.idfPct / 100);
  const rdl = customsValue * (s.rdlPct / 100);
  const taxes = importDuty + excise + vat + idf + rdl;
  const localDelivery = s.localDelivery[sizeTier(p)];
  const margin = Math.max(s.marginMin, (supplierKes + f.cost) * (s.marginPct / 100));
  const total =
    customsValue + taxes + s.clearanceFee + s.handlingFee + localDelivery + margin;
  return {
    method,
    supplierKes,
    freight: f.cost,
    chargeableLabel: f.label,
    insurance,
    customsValue,
    importDuty,
    excise,
    vat,
    idf,
    rdl,
    taxes,
    clearance: s.clearanceFee,
    handling: s.handlingFee,
    localDelivery,
    margin,
    total: Math.ceil(total / 50) * 50,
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
export function defaultMethod(p: Pick<Product, "airEligible" | "seaEligible">): ShippingMethod {
  return p.airEligible ? "air" : "sea";
}
