import type { Carrier, Country, Product } from "./types";

/* ---------------------------------------------------------------------------
 * Verified Retailer Network.
 * A retailer is only "verified" after an administrator completes a review with
 * evidence. Popularity or brand recognition never counts as verification.
 * ------------------------------------------------------------------------- */

export const RETAILER_STATUSES = [
  "Pending Verification",
  "Under Review",
  "Verified Retailer",
  "Verified with Conditions",
  "Temporarily Suspended",
  "Verification Expired",
  "Rejected",
] as const;
export type RetailerStatus = (typeof RETAILER_STATUSES)[number];

export const RETAILER_CATEGORIES = [
  "Electronics",
  "Refurbished technology",
  "Fashion",
  "Footwear",
  "Home appliances",
  "Furniture",
  "Cameras",
  "Gaming",
  "Beauty",
  "Sports equipment",
  "General merchandise",
] as const;

/** The four separate questions every review answers. Passing one says nothing about the others. */
export const PILLARS = {
  legitimacy: "Business legitimacy & identity",
  authenticity: "Product authenticity & sourcing",
  logistics: "Logistics, tracking & delivery",
  commercial: "Commercial integration permissions",
} as const;
export type Pillar = keyof typeof PILLARS;
export type PillarDecision = "Not assessed" | "Pass" | "Pass with conditions" | "Fail";

/** The 14 checks in the verification brief, grouped under the pillar they belong to. */
export const CHECKS: { key: string; label: string; pillar: Pillar }[] = [
  { key: "identity", label: "Business legitimacy and identity", pillar: "legitimacy" },
  { key: "domain", label: "Official website and domain authenticity", pillar: "legitimacy" },
  { key: "registration", label: "Physical presence or company registration", pillar: "legitimacy" },
  { key: "payment", label: "Payment security", pillar: "legitimacy" },
  { key: "sourcing", label: "Product authenticity and sourcing standards", pillar: "authenticity" },
  { key: "reviews", label: "Customer reviews and complaint history", pillar: "authenticity" },
  { key: "warranty", label: "Warranty and after-sales support", pillar: "authenticity" },
  { key: "shipping", label: "Shipping coverage and delivery reliability", pillar: "logistics" },
  { key: "tracking", label: "Order tracking availability", pillar: "logistics" },
  { key: "insurance", label: "Shipping insurance or compensation", pillar: "logistics" },
  { key: "returns", label: "Return and refund policies", pillar: "logistics" },
  { key: "support", label: "Customer support accessibility", pillar: "logistics" },
  { key: "restrictions", label: "International shipping restrictions", pillar: "logistics" },
  { key: "integration", label: "Official API, affiliate programme or authorised integration", pillar: "commercial" },
];
export type CheckResult = "Not checked" | "Satisfactory" | "Concern" | "Not applicable";

/** Internal reliability assessment. Only dimensions with a rating and evidence count. */
export const TRUST_DIMENSIONS = {
  authenticity: "Product authenticity",
  shipping: "Shipping reliability",
  delivery: "Delivery performance",
  tracking: "Tracking availability",
  refunds: "Refund reliability",
  returns: "Return convenience",
  warranty: "Warranty support",
  complaints: "Customer complaints",
  service: "Customer service",
  international: "International delivery coverage",
} as const;
export type TrustDimension = keyof typeof TRUST_DIMENSIONS;
export type TrustRating = "Not yet assessed" | "Strong" | "Adequate" | "Weak";

export interface Evidence {
  id: string;
  at: string;
  label: string;
  /** Link to the source looked at (policy page, registry entry, review site). */
  url?: string;
  note?: string;
}

export interface ReturnPolicy {
  eligible: "Yes" | "No" | "Some items" | "Not recorded";
  windowDays: number | null;
  refundConditions: string;
  restockingFee: string;
  returnShipping: "Retailer pays" | "Customer pays" | "Depends on reason" | "Not recorded";
  internationalReturns: string;
  warranty: string;
  refundProcessing: string;
  /** The retailer's own policy page this was recorded from. */
  sourceUrl: string;
  recordedAt: string | null;
}

export interface CommercialPermissions {
  method: "Official API" | "Affiliate feed" | "Approved commercial agreement" | "Manual purchasing only" | "Not assessed";
  /** Each answered separately: "Yes", "No" or "Unknown". */
  productSync: "Yes" | "No" | "Unknown";
  directSupplierPayment: "Yes" | "No" | "Unknown";
  internationalDropship: "Yes" | "No" | "Unknown";
  notes: string;
}

export interface RetailerRecord {
  id: string;
  name: string;
  /** Names used on product listings that belong to this retailer, e.g. "Apple Store US". */
  aliases: string[];
  website: string;
  countryOfRegistration: string;
  countriesServed: Country[];
  categories: string[];
  status: RetailerStatus;
  /** Shown publicly when status is "Verified with Conditions". */
  conditions: string;
  /** Public explanation of why the retailer was approved (no confidential detail). */
  publicSummary: string;
  identityVerification: string;
  shippingPartners: string;
  deliveryCoverage: string;
  averageDelivery: string;
  supportDetails: string;
  policy: ReturnPolicy;
  commercial: CommercialPermissions;
  pillars: Record<Pillar, PillarDecision>;
  checks: Record<string, { result: CheckResult; note: string }>;
  trust: Record<TrustDimension, { rating: TrustRating; note: string }>;
  evidence: Evidence[];
  /** Internal only. Never sent to customers. */
  notes: string;
  lastVerifiedAt: string | null;
  nextReviewAt: string | null;
  /** Where the retailer came from: seed list, owner recommendation, customer requests. */
  source: string;
  history: { at: string; action: string; status: RetailerStatus; note?: string }[];
  createdAt: string;
}

/** What customers may see. Evidence, notes, checks and identity documents stay internal. */
export type PublicRetailer = Pick<
  RetailerRecord,
  | "id"
  | "name"
  | "aliases"
  | "website"
  | "countryOfRegistration"
  | "countriesServed"
  | "categories"
  | "conditions"
  | "publicSummary"
  | "shippingPartners"
  | "deliveryCoverage"
  | "averageDelivery"
  | "supportDetails"
  | "policy"
  | "lastVerifiedAt"
  | "nextReviewAt"
> & {
  status: RetailerStatus;
  labels: string[];
  /** Live product data connections, independent of verification. Only tested results; never assumed. */
  liveData?: LiveDataLink[];
};

export interface LiveDataLink {
  name: string;
  kind: "official_api" | "feed";
  /** True only when the last recorded test (and, for feeds, the last sync) succeeded. */
  connected: boolean;
  /** When that test or sync happened. */
  at: string | null;
}

export const isVerifiedStatus = (s: RetailerStatus) => s === "Verified Retailer" || s === "Verified with Conditions";

/** Stored status, with an approval past its review date shown as expired. */
export function effectiveStatus(r: Pick<RetailerRecord, "status" | "nextReviewAt">, now: number): RetailerStatus {
  if (isVerifiedStatus(r.status) && (!r.nextReviewAt || Date.parse(r.nextReviewAt) < now)) return "Verification Expired";
  return r.status;
}

/** Public trust labels, derived only from dimensions an administrator rated with a note. */
export function trustLabels(r: Pick<RetailerRecord, "trust" | "status">): string[] {
  const t = r.trust;
  const ok = (d: TrustDimension) => t[d]?.rating === "Strong" && !!t[d]?.note.trim();
  const weak = (d: TrustDimension) => t[d]?.rating === "Weak" && !!t[d]?.note.trim();
  const labels: string[] = [];
  if (ok("shipping") && ok("delivery") && ok("tracking")) labels.push("Excellent Logistics");
  if (ok("refunds") && ok("returns")) labels.push("Reliable Returns");
  if (ok("refunds") && ok("warranty") && ok("service") && !weak("complaints")) labels.push("Strong Customer Protection");
  if (ok("authenticity") && isVerifiedStatus(r.status)) labels.push("Verified Product Sourcing");
  if (weak("international")) labels.push("Limited International Delivery");
  if (weak("returns")) labels.push("Restricted Return Conditions");
  return labels;
}

export const NOT_ASSESSED = "Not Yet Assessed";

export function toPublic(r: RetailerRecord, now: number): PublicRetailer {
  const status = effectiveStatus(r, now);
  return {
    id: r.id,
    name: r.name,
    aliases: r.aliases,
    website: r.website,
    countryOfRegistration: r.countryOfRegistration,
    countriesServed: r.countriesServed,
    categories: r.categories,
    conditions: status === "Verified with Conditions" ? r.conditions : "",
    publicSummary: isVerifiedStatus(status) ? r.publicSummary : "",
    shippingPartners: r.shippingPartners,
    deliveryCoverage: r.deliveryCoverage,
    averageDelivery: r.averageDelivery,
    supportDetails: r.supportDetails,
    policy: r.policy,
    lastVerifiedAt: r.lastVerifiedAt,
    nextReviewAt: r.nextReviewAt,
    status,
    labels: trustLabels({ ...r, status }),
  };
}

/** What still blocks approval. Empty list = the review is complete enough to approve. */
export function approvalGaps(r: RetailerRecord, withConditions: boolean): string[] {
  const gaps: string[] = [];
  for (const [k, label] of Object.entries(PILLARS) as [Pillar, string][]) {
    const d = r.pillars[k];
    if (d === "Not assessed") gaps.push(`${label}: not assessed`);
    if (d === "Fail" && k !== "commercial") gaps.push(`${label}: failed`);
    if (d === "Pass with conditions" && !withConditions) gaps.push(`${label} passed with conditions, so approve "with conditions"`);
  }
  const unchecked = CHECKS.filter((c) => (r.checks[c.key]?.result ?? "Not checked") === "Not checked");
  if (unchecked.length) gaps.push(`${unchecked.length} of ${CHECKS.length} checks not done`);
  if (r.evidence.length === 0) gaps.push("No verification evidence stored");
  if (!r.policy.recordedAt || r.policy.eligible === "Not recorded") gaps.push("Return policy not recorded");
  if (!r.website) gaps.push("Official website missing");
  if (!r.publicSummary.trim()) gaps.push("Public explanation of the approval missing");
  if (withConditions && !r.conditions.trim()) gaps.push("Conditions not written");
  return gaps;
}

/** Retailer behind a product listing, matched on its listed retailer name. */
export function retailerFor<T extends { name: string; aliases: string[] }>(list: T[], p: Pick<Product, "retailer">): T | undefined {
  const n = p.retailer.trim().toLowerCase();
  return list.find((r) => r.name.toLowerCase() === n || r.aliases.some((a) => a.toLowerCase() === n));
}

export const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);

export function blankRetailer(name: string, at: string, over: Partial<RetailerRecord> = {}): RetailerRecord {
  return {
    id: slug(name),
    name,
    aliases: [],
    website: "",
    countryOfRegistration: "",
    countriesServed: [],
    categories: [],
    status: "Pending Verification",
    conditions: "",
    publicSummary: "",
    identityVerification: "",
    shippingPartners: "",
    deliveryCoverage: "",
    averageDelivery: "",
    supportDetails: "",
    policy: {
      eligible: "Not recorded",
      windowDays: null,
      refundConditions: "",
      restockingFee: "",
      returnShipping: "Not recorded",
      internationalReturns: "",
      warranty: "",
      refundProcessing: "",
      sourceUrl: "",
      recordedAt: null,
    },
    commercial: { method: "Not assessed", productSync: "Unknown", directSupplierPayment: "Unknown", internationalDropship: "Unknown", notes: "" },
    pillars: { legitimacy: "Not assessed", authenticity: "Not assessed", logistics: "Not assessed", commercial: "Not assessed" },
    checks: Object.fromEntries(CHECKS.map((c) => [c.key, { result: "Not checked" as CheckResult, note: "" }])),
    trust: Object.fromEntries(Object.keys(TRUST_DIMENSIONS).map((k) => [k, { rating: "Not yet assessed" as TrustRating, note: "" }])) as RetailerRecord["trust"],
    evidence: [],
    notes: "",
    lastVerifiedAt: null,
    nextReviewAt: null,
    source: "",
    history: [{ at, action: "Added to waiting list", status: "Pending Verification" }],
    createdAt: at,
    ...over,
  };
}

/* ---------------------------------------------------------------------------
 * Logistics providers: assessed on more than advertised speed.
 * ------------------------------------------------------------------------- */

export const CARRIER_DIMENSIONS = {
  availability: "Actual service availability",
  tracking: "Tracking quality",
  delivery: "Delivery performance",
  coverage: "International coverage",
  insurance: "Insurance",
  customs: "Customs handling",
  lost: "Lost shipment procedure",
  damaged: "Damaged shipment procedure",
  claims: "Claims process",
  confirmation: "Delivery confirmation",
} as const;
export type CarrierDimension = keyof typeof CARRIER_DIMENSIONS;

export interface CarrierQuality {
  /** Origins this carrier is set up to collect from for HONEST IMPORTS. */
  origins: Country[];
  suspended: { at: string; reason: string } | null;
  assessment: Partial<Record<CarrierDimension, { rating: TrustRating; note: string; at: string }>>;
}

export const defaultCarrierQuality = (): CarrierQuality => ({ origins: ["US", "UK"], suspended: null, assessment: {} });

export const CARRIERS: Carrier[] = ["DHL Express", "DHL Global Forwarding", "Maersk"];

/* ---------------------------------------------------------------------------
 * Customer protection cases.
 * ------------------------------------------------------------------------- */

export const CASE_TYPES = [
  "Wrong product",
  "Damaged product",
  "Counterfeit product",
  "Missing accessories",
  "Product not delivered",
  "Significantly different from description",
  "Warranty dispute",
  "Failed refund",
] as const;
export type CaseType = (typeof CASE_TYPES)[number];

export const CASE_STATUSES = [
  "Open",
  "Investigating",
  "Waiting for customer",
  "Waiting for retailer",
  "Waiting for carrier",
  "Resolved - refund",
  "Resolved - replacement",
  "Resolved - repair",
  "Closed - not upheld",
] as const;
export type CaseStatus = (typeof CASE_STATUSES)[number];

export const PARTIES = ["Not yet determined", "Retailer", "HONEST IMPORTS", "Carrier", "Manufacturer (warranty)", "Customer"] as const;
export type Party = (typeof PARTIES)[number];

export interface CaseFile {
  id: number;
  name: string;
  mime: string;
  size: number;
}

export interface ProtectionCase {
  id: string;
  createdAt: string;
  orderId: string;
  productId?: string;
  type: CaseType;
  description: string;
  status: CaseStatus;
  responsible: Party;
  files: CaseFile[];
  /** Messages visible to the customer. */
  updates: { at: string; by: "customer" | "staff"; text: string }[];
  /** Staff-only notes. */
  internal: { at: string; text: string }[];
  resolution?: string;
}

/**
 * Who is responsible at each stage of an order. This describes how the
 * service is set up; it is not a promise of compensation.
 */
export const RESPONSIBILITY: { stage: string; party: string; covers: string }[] = [
  { stage: "Listing and price", party: "HONEST IMPORTS", covers: "Showing the retailer's listing, condition and price accurately, and the estimate's calculation." },
  { stage: "Product and seller", party: "Retailer", covers: "Supplying the product as listed, genuine, in the stated condition, with what the listing says is included." },
  { stage: "Buying and receiving", party: "HONEST IMPORTS", covers: "Placing the order only after you pay, receiving it at the US/UK address and checking it against the listing." },
  { stage: "International transport", party: "Carrier (DHL or Maersk)", covers: "Moving the shipment to Kenya; loss or damage in transit is claimed from the carrier under its terms." },
  { stage: "Customs", party: "HONEST IMPORTS with KRA", covers: "Declaring and clearing the goods; KRA decides the final duty." },
  { stage: "Local delivery", party: "HONEST IMPORTS", covers: "Delivering to you or your pickup point in Kenya." },
  { stage: "Warranty", party: "Manufacturer or refurbisher", covers: "Repairs under the warranty terms, which may require service in the country of purchase." },
];

/** One-line return summary for a product, from its retailer's recorded policy. */
export function returnSummary(r: Pick<PublicRetailer, "policy" | "name"> | undefined): string {
  if (!r || !r.policy.recordedAt || r.policy.eligible === "Not recorded") return "Return terms not yet recorded";
  const p = r.policy;
  if (p.eligible === "No") return `${r.name}: returns not accepted`;
  const parts = [
    p.eligible === "Some items" ? "Returns on some items" : "Returns accepted",
    p.windowDays != null ? `within ${p.windowDays} days` : "",
    p.returnShipping !== "Not recorded" ? `(${p.returnShipping.toLowerCase()} return shipping)` : "",
    p.restockingFee ? `· restocking fee: ${p.restockingFee}` : "",
  ];
  return `${r.name}: ${parts.filter(Boolean).join(" ")}`;
}

/** Statuses whose products must not be sold at all. */
export const BLOCKED_STATUSES: RetailerStatus[] = ["Temporarily Suspended", "Rejected"];
