export type Country = "US" | "UK";
export type Currency = "USD" | "GBP";
export type ShippingMethod = "air" | "sea";
export type Carrier = "DHL Express" | "DHL Global Forwarding" | "Maersk";
export type SeaCarrier = Exclude<Carrier, "DHL Express">;
/** Owner's confirmation that the rates entered for a method are the carrier's own. */
export interface CarrierRates {
  carrier: Carrier;
  source: string;
  setAt: string;
}
export interface Shipment {
  carrier: Carrier;
  ref: string;
  addedAt: string;
}
export type Condition =
  | "Brand New"
  | "Open Box"
  | "Refurbished"
  | "Certified Refurbished"
  | "Manufacturer Refurbished"
  | "Used";
export const CONDITIONS: Condition[] = ["Brand New", "Open Box", "Certified Refurbished", "Manufacturer Refurbished", "Refurbished", "Used"];
export const isRefurb = (c: Condition) => c === "Refurbished" || c === "Certified Refurbished" || c === "Manufacturer Refurbished";
/** Condition filter values: "" any, "new", "refurb" (any refurbished grade), or an exact condition. */
export const CONDITION_FILTERS: { value: string; label: string }[] = [
  { value: "", label: "Any condition" },
  { value: "new", label: "Brand New" },
  { value: "refurb", label: "Refurbished (all types)" },
  { value: "Certified Refurbished", label: "Certified Refurbished" },
  { value: "Manufacturer Refurbished", label: "Manufacturer Refurbished" },
  { value: "Open Box", label: "Open Box" },
  { value: "Used", label: "Used" },
];
export function matchesCondition(c: Condition, f: string) {
  if (!f) return true;
  if (f === "new") return c === "Brand New";
  if (f === "refurb") return isRefurb(c);
  return c === f;
}

/**
 * Condition details as the seller states them. Anything missing is shown as
 * "Not stated by seller", never guessed.
 */
export interface ConditionInfo {
  /** New: sealed in original packaging, opened, or not stated. */
  packaging?: string;
  /** New: region/variant, e.g. "US model (A3256)". */
  regionalModel?: string;
  /** Refurbished: who refurbished it, if not the retailer. */
  refurbisher?: string;
  testing?: string;
  batteryHealth?: string;
  cosmetic?: string;
  accessories?: string;
  /** When staff compared the condition claims with the listing. */
  checkedAt?: string;
}
export type Availability = "In Stock" | "Limited" | "On Request" | "Unavailable";
/** Customer-facing wording. "On Request" is stored, but customers see that the stock is unconfirmed. */
export const availabilityLabel = (a: Availability) => (a === "On Request" ? "Stock not confirmed" : a);
export type VerificationLevel =
  | "Official Manufacturer"
  | "Authorized Retailer"
  | "Verified Marketplace Seller"
  | "Unverified Seller";

/** Built-in ids: phones, electronics, computers, gaming, fashion, home. Admins can add more. */
export type CategoryId = string;

/** Customs classification keys. Rates live in PricingSettings, never here. */
export type CustomsClass =
  | "mobile_phones"
  | "computers"
  | "consumer_electronics"
  | "gaming"
  | "apparel"
  | "footwear"
  | "watches_bags"
  | "furniture"
  | "appliances"
  | "general";

export interface Product {
  id: string;
  name: string;
  brand: string;
  model: string;
  category: CategoryId;
  subcategory: string;
  condition: Condition;
  /** Supplier grade for refurbished/used stock, verbatim (e.g. Back Market "Excellent"). */
  grade?: string;
  conditionInfo?: ConditionInfo;
  /** Groups the same model across conditions and retailers for comparison, e.g. "iphone-17-pro-256". */
  modelGroup?: string;
  /** Groups variants of one product (storage, colour, size) so customers can switch between them, e.g. "iphone-17-pro". */
  family?: string;
  /** What makes this variant different, as the retailer states it. Phones fall back to phone.storage / phone.colour. */
  variant?: { storage?: string; colour?: string; size?: string };
  /** Barcode (GTIN / EAN / UPC) from the retailer, when supplied. */
  gtin?: string;
  country: Country;
  retailer: string;
  /** What kind of seller this is. Only displayed as "verified" if verifiedAt is set. */
  sellerType: VerificationLevel;
  /** ISO date an administrator actually checked the source and seller. null = not checked. */
  verifiedAt: string | null;
  supplierPrice: number;
  currency: Currency;
  /** Supplier price is illustrative sample data, not a live retailer price. */
  isSample: boolean;
  priceCheckedAt: string;
  weightKg: number;
  dimsCm: [number, number, number];
  customsClass: CustomsClass;
  airEligible: boolean;
  seaEligible: boolean;
  availability: Availability;
  description: string;
  specs: Record<string, string>;
  warranty: string;
  /** Main supplier photo. */
  image?: string;
  /** Further supplier photos (other angles), shown in the gallery after image. */
  images?: string[];
  sourceUrl?: string;
  /** Link to a connected supplier integration, so prices can be re-checked live. */
  supplierRef?: { supplierId: string; externalId: string };
  phone?: {
    storage: string;
    colour: string;
    network: string;
    sim: string;
    locked: "Unlocked" | "Carrier locked";
  };
  tags: string[];
  addedAt: string;
}

export interface FreightRates {
  airPerKg: number; // in KSh per chargeable kg
  airMinCharge: number; // KSh
  airVolumetricDivisor: number; // cm³ per kg (carrier rule, often 5000 or 6000)
  airDaysMin: number;
  airDaysMax: number;
  seaPerCbm: number; // KSh per CBM (LCL)
  seaMinCbm: number;
  seaDaysMin: number;
  seaDaysMax: number;
}

export interface CustomsRate {
  label: string;
  importDuty: number; // percent
  excise: number; // percent
}

export interface PricingSettings {
  updatedAt: string;
  /** When the USD/GBP rates were last set, and where they came from. */
  fxUpdatedAt: string;
  fxSource: string;
  usdToKes: number;
  gbpToKes: number;
  fxBufferPct: number;
  freight: Record<Country, FreightRates>;
  /** Air always goes by DHL Express; sea by the carrier chosen here. */
  seaCarrier?: SeaCarrier;
  /** A method is only offered once its rates are confirmed for the current carrier. */
  carrierRates?: Partial<Record<ShippingMethod, CarrierRates>>;
  /** Assessment, coverage and suspension per logistics provider. */
  carrierQuality?: Partial<Record<Carrier, import("./retailers").CarrierQuality>>;
  /** The owner's own customer-protection terms, shown separately from retailer terms. Empty = not published. */
  protectionPolicy?: string;
  insurancePct: number;
  vatPct: number;
  idfPct: number;
  rdlPct: number;
  customs: Record<CustomsClass, CustomsRate>;
  clearanceFee: number;
  handlingFee: number;
  localDelivery: { small: number; medium: number; large: number };
  marginPct: number;
  marginMin: number;
  /** Countries sold into. Kenya's rates and taxes are the fields above. */
  markets?: import("./markets").MarketConfig[];
  /** Which products customers can see (see lib/catalog). */
  catalog?: import("./catalog").CatalogSettings;
  /** Extra import levies on the customs value (markets other than Kenya). */
  levies?: import("./markets").Levy[];
  /** Set only on a market view (see marketView): which market these figures are for. */
  market?: {
    code: string;
    name: string;
    currency: string;
    locale: string;
    roundTo: number;
    hasRate: boolean;
    pricingReady: boolean;
    payments: import("./markets").PaymentProvider[];
  };
}

/** How freight was charged, so the page can explain actual vs volumetric weight. */
export interface FreightBasis {
  actualKg: number;
  volumetricKg: number;
  /** Air: the larger of actual and volumetric weight. */
  chargeableKg: number;
  /** Air: chargeable weight rounded up to the carrier step (0.5 kg). */
  billedKg: number;
  ratePerKg: number;
  minCharge: number;
  minChargeApplied: boolean;
  volumetricDivisor: number;
  /** Sea: cubic metres charged (LCL) and the minimum. */
  cbm: number;
  ratePerCbm: number;
  minCbm: number;
}

/**
 * Every money field is whole shillings, and total === sum of the lines
 * (supplierKes + freight + insurance + importDuty + excise + vat + idf + rdl
 *  + clearance + handling + localDelivery + margin + rounding).
 */
export interface PriceBreakdown {
  method: ShippingMethod;
  supplierKes: number;
  /** KSh per unit of supplier currency actually used (incl. FX buffer). */
  fxRate: number;
  freight: number;
  chargeableLabel: string;
  basis: FreightBasis;
  insurance: number;
  customsValue: number;
  importDuty: number;
  excise: number;
  vat: number;
  idf: number;
  rdl: number;
  /** Market-specific levies other than Kenya's IDF and RDL. */
  levies: { label: string; amount: number }[];
  taxes: number;
  clearance: number;
  handling: number;
  localDelivery: number;
  margin: number;
  /** Lines before rounding the total up to the nearest KSh 50. */
  subtotal: number;
  rounding: number;
  total: number;
  daysMin: number;
  daysMax: number;
}

export interface CartItem {
  productId: string;
  qty: number;
  method: ShippingMethod;
}

export const ORDER_STAGES = [
  "Order received",
  "Payment confirmed",
  "Product purchased",
  "Awaiting supplier dispatch",
  "Received at US/UK warehouse",
  "Warehouse processing",
  "International shipment dispatched",
  "Arrived in Kenya",
  "Customs clearance",
  "Local delivery",
  "Delivered",
] as const;

export interface TrackingEvent {
  stage: number;
  at: string;
  note?: string;
  reference?: string;
}

export type PaymentStatus =
  | "Awaiting payment"
  | "Payment pending"
  | "Paid"
  | "Failed"
  | "Cancelled"
  | "Refunded"
  // legacy value from earlier builds
  | "Confirmed";

/** Money owed to the retailer vs kept by HONEST IMPORTS, in KSh. */
export interface MoneySplit {
  supplierKes: number;
  /** Freight, duty/VAT and clearance paid to third parties on the customer's behalf. */
  passThroughKes: number;
  businessKes: number;
  totalKes: number;
  fxRate: Partial<Record<Currency, number>>;
  supplierForeign: { amount: number; currency: Currency }[];
}

export type ProcurementStatus =
  | "Awaiting payment confirmation"
  | "Ready to buy"
  | "Price changed - review"
  | "Purchased from supplier"
  | "Supplier payment failed"
  | "Out of stock at supplier"
  | "Cancelled";

export interface Procurement {
  productId: string;
  retailer: string;
  sourceUrl?: string;
  /** Link to a connected supplier integration, so prices can be re-checked live. */
  supplierRef?: { supplierId: string; externalId: string };
  expected: { amount: number; currency: Currency };
  status: ProcurementStatus;
  /** Filled by staff after buying: retailer order number and amount actually paid. */
  supplierOrderRef?: string;
  paid?: { amount: number; currency: Currency };
  updatedAt: string;
  note?: string;
}

export interface OrderLine {
  productId: string;
  name: string;
  qty: number;
  method: ShippingMethod;
  unitEstimate: number;
  /** How the item is bought from the retailer (see lib/fulfilment). Older orders: assisted. */
  fulfilment?: import("./fulfilment").FulfilmentModel;
  /** Snapshot at purchase, so later edits cannot change what the customer was shown. */
  condition?: Condition;
  grade?: string;
  retailer?: string;
  retailerStatus?: string;
  returnSummary?: string;
  carrier?: string;
}

export interface Order {
  id: string;
  createdAt: string;
  /** Country the order is for, and the currency its amounts are in. Older orders: Kenya, KES. */
  market?: string;
  currency?: string;
  customer: {
    name: string;
    phone: string;
    email: string;
    address: string;
    county: string;
    town: string;
    deliveryMethod: string;
    /** Delivery country (ISO code) and postcode. Older orders: Kenya. */
    country?: string;
    postcode?: string;
  };
  lines: OrderLine[];
  total: number;
  payment: {
    method: "M-Pesa" | "Card";
    /** Only the server (M-Pesa callback) may move this to "Paid". */
    status: PaymentStatus;
    reference?: string;
  };
  /** How the customer's money divides; recorded at checkout from the same breakdown the customer saw. */
  split?: MoneySplit;
  /** Manual buying from the retailer by staff. */
  procurement?: Procurement[];
  /** When the customer confirmed they had read each item's return terms. */
  returnTermsAcceptedAt?: string;
  /** Carrier waybills, booking or container numbers added by staff. */
  shipments?: Shipment[];
  /** The customer cancelled the order before paying. Nothing is bought or charged after this. */
  cancelledAt?: string;
  /** Confirmed payments that arrived when the order was already paid or cancelled. Owed back to the customer. */
  refundsDue?: { ref: string; provider: string; amount: number; currency: string; reason: string; at: string; refundedAt?: string; refundRef?: string }[];
  events: TrackingEvent[];
}

export interface ProductRequest {
  id: string;
  createdAt: string;
  url: string;
  name: string;
  country: Country | "Either";
  description: string;
  method: ShippingMethod | "Either";
  info: string;
  contact: string;
  status: "New" | "Quoted" | "Closed";
  quote?: number;
}

export interface SupportTicket {
  id: string;
  createdAt: string;
  subject: string;
  message: string;
  status: "Open" | "Answered" | "Closed";
  contact?: string;
}

/** A customer asked to be told if a product's estimated price changes. */
export interface PriceWatch {
  productId: string;
  method: ShippingMethod;
  /** Estimated landed total when the watch was set. */
  total: number;
  at: string;
}

export interface Account {
  name: string;
  email: string;
  phone: string;
  addresses: { label: string; address: string; county: string; town: string }[];
  savedLinks: string[];
}
