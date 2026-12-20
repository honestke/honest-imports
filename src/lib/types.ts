export type Country = "US" | "UK";
export type Currency = "USD" | "GBP";
export type ShippingMethod = "air" | "sea";
export type Condition = "Brand New" | "Open Box" | "Refurbished" | "Used";
export type Availability = "In Stock" | "Limited" | "On Request" | "Unavailable";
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
  image?: string;
  sourceUrl?: string;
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
  usdToKes: number;
  gbpToKes: number;
  fxBufferPct: number;
  freight: Record<Country, FreightRates>;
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
}

export interface PriceBreakdown {
  method: ShippingMethod;
  supplierKes: number;
  freight: number;
  chargeableLabel: string;
  insurance: number;
  customsValue: number;
  importDuty: number;
  excise: number;
  vat: number;
  idf: number;
  rdl: number;
  taxes: number;
  clearance: number;
  handling: number;
  localDelivery: number;
  margin: number;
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

export interface OrderLine {
  productId: string;
  name: string;
  qty: number;
  method: ShippingMethod;
  unitEstimate: number;
}

export interface Order {
  id: string;
  createdAt: string;
  customer: {
    name: string;
    phone: string;
    email: string;
    address: string;
    county: string;
    town: string;
    deliveryMethod: string;
  };
  lines: OrderLine[];
  total: number;
  payment: {
    method: "M-Pesa";
    status: "Awaiting payment" | "Confirmed" | "Failed";
    reference?: string;
  };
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
}

export interface Account {
  name: string;
  email: string;
  phone: string;
  addresses: { label: string; address: string; county: string; town: string }[];
  savedLinks: string[];
}
