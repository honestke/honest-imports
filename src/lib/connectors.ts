/**
 * Connector capability matrix: what each retailer's own published terms allow,
 * kept separate from (a) whether HONEST IMPORTS has built the connector and
 * (b) whether it has been verified. Nothing here means "connected": a
 * connection only exists after a live test passes in Admin → Integrations.
 * Researched 21 Dec 2026 from the retailers' and providers' own pages.
 */

/** "Approval" = the retailer offers it only to partners it approves. */
export type Allowed = "Yes" | "Approval" | "No" | "Not confirmed";
export type Built = "Built — awaiting keys" | "Manual entries only" | "Not built";

export const CAPABILITY_COLUMNS = {
  discovery: "Product discovery",
  price: "Price sync",
  stock: "Stock sync",
  ordering: "Direct ordering",
  payment: "Direct supplier payment",
  tracking: "Order tracking",
} as const;
export type CapabilityKey = keyof typeof CAPABILITY_COLUMNS;

export interface ConnectorRow {
  retailer: string;
  allows: Record<CapabilityKey, Allowed>;
  built: Built;
  /** How access is obtained and any conditions. */
  route: string;
  source?: string;
}

const none: Record<CapabilityKey, Allowed> = { discovery: "No", price: "No", stock: "No", ordering: "No", payment: "No", tracking: "No" };
const feed = (a: Allowed): Record<CapabilityKey, Allowed> => ({ discovery: a, price: a, stock: a, ordering: "No", payment: "No", tracking: "No" });
const unknown: Record<CapabilityKey, Allowed> = {
  discovery: "Not confirmed", price: "Not confirmed", stock: "Not confirmed", ordering: "Not confirmed", payment: "Not confirmed", tracking: "Not confirmed",
};
const AFFILIATE = "Product feed at most, through an affiliate network after the retailer approves us. No ordering API.";

export const CONNECTOR_MATRIX: ConnectorRow[] = [
  {
    retailer: "eBay US / eBay UK",
    allows: { discovery: "Approval", price: "Approval", stock: "Approval", ordering: "Approval", payment: "Approval", tracking: "Approval" },
    built: "Built — awaiting keys",
    route:
      "Browse API for search, price, condition and availability; production use is for eBay partners (apply through eBay Partner Network). Order API checkout, which pays eBay directly, is a Limited Release for approved developers. Supports ebay.co.uk.",
    source: "https://developer.ebay.com/api-docs/buy/static/buy-requirements.html",
  },
  {
    retailer: "Best Buy",
    allows: { discovery: "Yes", price: "Yes", stock: "Yes", ordering: "Approval", payment: "Approval", tracking: "Approval" },
    built: "Built — awaiting keys",
    route: "Products API key by email signup. Commerce API (place and track orders) is invitation-only. Affiliate links via Impact.",
    source: "https://bestbuyapis.github.io/api-documentation/",
  },
  {
    retailer: "Amazon US / Amazon UK",
    allows: { discovery: "Approval", price: "Approval", stock: "Approval", ordering: "No", payment: "No", tracking: "No" },
    built: "Not built",
    route:
      "Creators API needs an Amazon Associates account with at least 10 qualifying sales in the last 30 days. Associates may not place orders on behalf of anyone else. Prices must show a time-stamp; cache at most 24 hours.",
    source: "https://affiliate-program.amazon.com/creatorsapi/docs/en-us/introduction",
  },
  {
    retailer: "Back Market",
    allows: unknown,
    built: "Manual entries only",
    route: "No public buyer API or affiliate feed could be confirmed; its site blocks automated checks. Needs a partnership enquiry to Back Market.",
  },
  { retailer: "Walmart", allows: feed("Approval"), built: "Not built", route: "Product data for approved Walmart affiliates. No ordering API.", source: "https://affiliates.walmart.com/" },
  ...["Target", "John Lewis", "Currys", "Argos", "AO", "Very", "ASOS", "Newegg", "B&H Photo Video", "Macy's"].map(
    (retailer): ConnectorRow => ({ retailer, allows: feed("Approval"), built: "Not built", route: AFFILIATE }),
  ),
  ...["Apple Store US / UK", "Samsung US / UK", "Google Store US / UK", "Costco", "CeX", "Swappa", "Wayfair"].map(
    (retailer): ConnectorRow => ({ retailer, allows: none, built: "Not built", route: "No published product, price or ordering API. Checked and bought by hand." }),
  ),
];
