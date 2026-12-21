import { blankRetailer, type RetailerRecord } from "@/lib/retailers";

/**
 * Starting waiting list. Every entry is "Pending Verification": nothing here has
 * been reviewed. Websites are only to identify the business; registration
 * details, policies and permissions are recorded during the review itself.
 */
const AT = "2026-12-21T00:00:00.000Z";
const OWNER = "Recommended by owner for first review";
const CATALOGUE = "Appears in the starting catalogue";

/** id is given where a record was renamed after it was first created, so its id stays stable. */
type Seed = [name: string, website: string, served: ("US" | "UK")[], categories: string[], aliases: string[], source: string, id?: string];

const SEEDS: Seed[] = [
  ["Back Market", "https://www.backmarket.com", ["US", "UK"], ["Refurbished technology", "Electronics"], ["Back Market UK", "Back Market US"], OWNER],
  ["B&H Photo Video", "https://www.bhphotovideo.com", ["US"], ["Electronics", "Cameras"], [], OWNER],
  ["John Lewis", "https://www.johnlewis.com", ["UK"], ["Electronics", "Home appliances", "Furniture", "Fashion"], [], OWNER],
  ["Currys", "https://www.currys.co.uk", ["UK"], ["Electronics", "Home appliances"], [], OWNER],
  // Country stores are separate records: each has its own selling company, returns and delivery rules.
  ["Apple Store US", "https://www.apple.com", ["US"], ["Electronics"], ["Apple Store US", "Apple US"], OWNER, "apple"],
  ["Apple Store UK", "https://www.apple.com/uk", ["UK"], ["Electronics"], ["Apple Store UK", "Apple UK"], OWNER],
  ["Amazon", "https://www.amazon.com", ["US", "UK"], ["General merchandise", "Electronics"], ["Amazon US", "Amazon UK"], CATALOGUE],
  ["Best Buy", "https://www.bestbuy.com", ["US"], ["Electronics", "Gaming", "Home appliances"], [], CATALOGUE],
  ["Target", "https://www.target.com", ["US"], ["General merchandise"], [], CATALOGUE],
  ["Walmart", "https://www.walmart.com", ["US"], ["General merchandise"], [], CATALOGUE],
  ["Costco", "https://www.costco.com", ["US"], ["General merchandise", "Electronics"], [], CATALOGUE],
  ["Wayfair", "https://www.wayfair.com", ["US"], ["Furniture", "Home appliances"], [], CATALOGUE],
  ["Macy's", "https://www.macys.com", ["US"], ["Fashion", "Footwear", "Beauty"], [], CATALOGUE],
  ["Newegg", "https://www.newegg.com", ["US"], ["Electronics", "Gaming"], [], CATALOGUE],
  ["eBay UK", "https://www.ebay.co.uk", ["UK"], ["General merchandise", "Refurbished technology"], ["eBay UK"], CATALOGUE, "ebay"],
  ["eBay US", "https://www.ebay.com", ["US"], ["General merchandise", "Refurbished technology"], ["eBay US"], CATALOGUE],
  ["ASOS", "https://www.asos.com", ["UK"], ["Fashion", "Footwear"], [], CATALOGUE],
  ["Argos", "https://www.argos.co.uk", ["UK"], ["General merchandise", "Home appliances"], [], CATALOGUE],
  ["AO", "https://ao.com", ["UK"], ["Home appliances", "Electronics"], [], CATALOGUE],
  ["CeX", "https://uk.webuy.com", ["UK"], ["Refurbished technology", "Gaming"], [], CATALOGUE],
  ["Very", "https://www.very.co.uk", ["UK"], ["General merchandise", "Fashion"], [], CATALOGUE],
  ["Samsung US", "https://www.samsung.com/us", ["US"], ["Electronics", "Home appliances"], ["Samsung US"], CATALOGUE, "samsung"],
  ["Samsung UK", "https://www.samsung.com/uk", ["UK"], ["Electronics", "Home appliances"], ["Samsung UK"], CATALOGUE],
  ["Google Store US", "https://store.google.com/us", ["US"], ["Electronics"], ["Google Store US"], CATALOGUE, "google-store"],
  ["Google Store UK", "https://store.google.com/gb", ["UK"], ["Electronics"], ["Google Store UK"], CATALOGUE],
  ["Swappa", "https://swappa.com", ["US"], ["Refurbished technology"], [], CATALOGUE],
];

export const SEED_RETAILERS: RetailerRecord[] = SEEDS.map(([name, website, countriesServed, categories, aliases, source, id]) =>
  blankRetailer(name, AT, { website, countriesServed, categories, aliases, source, ...(id ? { id } : {}) }),
);
