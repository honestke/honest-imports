import type { Condition, Country, Currency } from "@/lib/types";

/** Connection states shown in Admin. "connected" is only ever set by a passing live test. */
export type ConnectionStatus =
  | "connected"
  | "not_connected"
  | "awaiting_credentials"
  | "auth_failed"
  | "sync_error"
  | "unavailable"
  | "disabled";

export const STATUS_LABEL: Record<ConnectionStatus, string> = {
  connected: "Connected",
  not_connected: "Not connected",
  awaiting_credentials: "Awaiting credentials",
  auth_failed: "Authentication failed",
  sync_error: "Sync error",
  unavailable: "Temporarily unavailable",
  disabled: "Disabled",
};

/** How we get data from a retailer. */
export type AccessKind =
  | "official_api" // public, documented API we have implemented
  | "feed" // authorised product feed (affiliate network / shopping channel)
  | "manual" // staff enter offers by hand; prices marked "manually updated"
  | "none"; // nothing built yet

export interface Capabilities {
  search: boolean;
  livePrice: boolean;
  stock: boolean;
  images: boolean;
  conditions: boolean;
  variants: boolean;
  ordering: boolean; // automated purchase submission
  tracking: boolean;
}

export const NO_CAPS: Capabilities = {
  search: false,
  livePrice: false,
  stock: false,
  images: false,
  conditions: false,
  variants: false,
  ordering: false,
  tracking: false,
};

/** Refurbished grades as returned by suppliers, kept verbatim. Never "new". */
export type Grade = string;

/** Common product-offer format every plugin maps its data into. */
export interface NormalizedOffer {
  supplierId: string;
  retailer: string;
  country: Country;
  /** Supplier's own id for the item (eBay item id, Best Buy SKU…). */
  externalId: string;
  title: string;
  brand?: string;
  model?: string;
  price: number;
  currency: Currency;
  /** Previous / list price if the supplier reports one. */
  listPrice?: number;
  condition: Condition;
  /** Supplier's condition wording, e.g. "Excellent", "Very Good - Refurbished". */
  conditionDetail?: string;
  grade?: Grade;
  stock: "in_stock" | "limited" | "out_of_stock" | "unknown";
  quantityAvailable?: number;
  images: string[];
  url: string;
  seller?: { name: string; feedbackPct?: number; feedbackCount?: number };
  shippingNote?: string;
  weightKg?: number;
  /** Retailer's variant group (Google Shopping item_group_id) and the variant's own attributes. */
  groupId?: string;
  colour?: string;
  size?: string;
  gtin?: string;
  /** ISO time this offer was fetched from the supplier. */
  fetchedAt: string;
  /** "live" = straight from the supplier's API just now; "manual" = staff entered. */
  priceSource: "live" | "manual";
}

export interface TestResult {
  status: ConnectionStatus;
  message: string;
  checkedAt: string;
  latencyMs?: number;
}

export interface SearchOptions {
  limit?: number;
  condition?: "new" | "refurbished" | "used";
}

export interface SupplierPlugin {
  id: string;
  name: string;
  country: Country;
  website: string;
  access: AccessKind;
  capabilities: Capabilities;
  /** Environment variables this plugin reads. Values never leave the server. */
  credentials: { env: string; label: string; secret: boolean }[];
  /** Plain-language note on what access exists and what is needed. */
  accessNote: string;
  /** Where to apply for access, if anywhere. */
  signupUrl?: string;
  /** Retailer Network record this connector serves. Verification lives there; this is integration only. */
  retailerId?: string;
  /** Feeds only: last download parsed and stored. */
  feedConnected?: boolean;
  hasCredentials(): boolean;
  test?(): Promise<TestResult>;
  search?(q: string, opts?: SearchOptions): Promise<NormalizedOffer[]>;
  getOffer?(externalId: string): Promise<NormalizedOffer | null>;
  /** Try to resolve a retailer product URL to an offer. */
  fromUrl?(url: URL): Promise<NormalizedOffer | null>;
}

export class SupplierError extends Error {
  constructor(
    message: string,
    public kind: "auth" | "rate_limited" | "unavailable" | "bad_response" | "not_found",
    public status?: number,
  ) {
    super(message);
  }
}

export function statusFromError(e: unknown): ConnectionStatus {
  if (e instanceof SupplierError) {
    if (e.kind === "auth") return "auth_failed";
    if (e.kind === "unavailable" || e.kind === "rate_limited") return "unavailable";
  }
  return "sync_error";
}
