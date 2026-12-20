import type { Country } from "./types";

/**
 * Store registry for the Import Anything engine.
 *
 * `integration` states honestly what works today:
 *  - "metadata": we recognise the store and try to read the public product
 *    page's structured data (schema.org JSON-LD / Open Graph). Many retailers
 *    block automated requests, in which case the customer falls back to the
 *    manual form. No official API is connected yet for any store.
 *  - "api": an official product API or feed is connected (none yet).
 */
export interface StoreDef {
  id: string;
  name: string;
  country: Country;
  domains: string[];
  integration: "metadata" | "api";
}

export const STORES: StoreDef[] = [
  { id: "amazon-uk", name: "Amazon UK", country: "UK", domains: ["amazon.co.uk"], integration: "metadata" },
  { id: "ebay-uk", name: "eBay UK", country: "UK", domains: ["ebay.co.uk"], integration: "metadata" },
  { id: "backmarket-uk", name: "Back Market UK", country: "UK", domains: ["backmarket.co.uk"], integration: "metadata" },
  { id: "currys", name: "Currys", country: "UK", domains: ["currys.co.uk"], integration: "metadata" },
  { id: "argos", name: "Argos", country: "UK", domains: ["argos.co.uk"], integration: "metadata" },
  { id: "johnlewis", name: "John Lewis", country: "UK", domains: ["johnlewis.com"], integration: "metadata" },
  { id: "asos", name: "ASOS", country: "UK", domains: ["asos.com"], integration: "metadata" },
  { id: "cex", name: "CeX", country: "UK", domains: ["uk.webuy.com", "webuy.com"], integration: "metadata" },
  { id: "ao", name: "AO", country: "UK", domains: ["ao.com"], integration: "metadata" },
  { id: "very", name: "Very", country: "UK", domains: ["very.co.uk"], integration: "metadata" },
  { id: "apple-uk", name: "Apple Store UK", country: "UK", domains: ["apple.com/uk"], integration: "metadata" },
  { id: "samsung-uk", name: "Samsung UK", country: "UK", domains: ["samsung.com/uk"], integration: "metadata" },
  { id: "google-uk", name: "Google Store UK", country: "UK", domains: ["store.google.com/gb"], integration: "metadata" },
  { id: "amazon-us", name: "Amazon US", country: "US", domains: ["amazon.com"], integration: "metadata" },
  { id: "ebay-us", name: "eBay US", country: "US", domains: ["ebay.com"], integration: "metadata" },
  { id: "walmart", name: "Walmart", country: "US", domains: ["walmart.com"], integration: "metadata" },
  { id: "bestbuy", name: "Best Buy", country: "US", domains: ["bestbuy.com"], integration: "metadata" },
  { id: "newegg", name: "Newegg", country: "US", domains: ["newegg.com"], integration: "metadata" },
  { id: "swappa", name: "Swappa", country: "US", domains: ["swappa.com"], integration: "metadata" },
  { id: "bhphoto", name: "B&H Photo Video", country: "US", domains: ["bhphotovideo.com"], integration: "metadata" },
  { id: "target", name: "Target", country: "US", domains: ["target.com"], integration: "metadata" },
  { id: "apple-us", name: "Apple Store US", country: "US", domains: ["apple.com"], integration: "metadata" },
  { id: "samsung-us", name: "Samsung US", country: "US", domains: ["samsung.com/us", "samsung.com"], integration: "metadata" },
  { id: "google-us", name: "Google Store US", country: "US", domains: ["store.google.com"], integration: "metadata" },
  { id: "costco", name: "Costco", country: "US", domains: ["costco.com"], integration: "metadata" },
  { id: "macys", name: "Macy's", country: "US", domains: ["macys.com"], integration: "metadata" },
  { id: "wayfair", name: "Wayfair", country: "US", domains: ["wayfair.com"], integration: "metadata" },
];

/** Match on host + path so apple.com/uk wins over apple.com. Longest match first. */
export function identifyStore(raw: string): StoreDef | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (!/^https?:$/.test(url.protocol)) return null;
  const host = url.hostname.replace(/^www\./, "").toLowerCase();
  const hostPath = (host + url.pathname).toLowerCase();
  const candidates = STORES.flatMap((s) => s.domains.map((d) => ({ s, d }))).sort(
    (a, b) => b.d.length - a.d.length,
  );
  for (const { s, d } of candidates) {
    const [dHost, ...rest] = d.split("/");
    const dPath = rest.length ? "/" + rest.join("/") : "";
    const hostOk = host === dHost || host.endsWith("." + dHost);
    if (!hostOk) continue;
    if (!dPath || hostPath.startsWith(host + dPath)) return s;
  }
  return null;
}
