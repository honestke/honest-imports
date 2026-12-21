import { blankRetailer, type RetailerRecord } from "@/lib/retailers";

/**
 * Starting waiting list. Every entry is "Pending Verification": nothing here has
 * been reviewed. Websites are only to identify the business; registration
 * details, policies and permissions are recorded during the review itself.
 */
const AT = "2026-12-21T00:00:00.000Z";
const OWNER = "Recommended by owner for first review";
const CATALOGUE = "Appears in the starting catalogue";

type Seed = [name: string, website: string, served: ("US" | "UK")[], categories: string[], aliases: string[], source: string];

const SEEDS: Seed[] = [
  ["Back Market", "https://www.backmarket.com", ["US", "UK"], ["Refurbished technology", "Electronics"], ["Back Market UK", "Back Market US"], OWNER],
  ["B&H Photo Video", "https://www.bhphotovideo.com", ["US"], ["Electronics", "Cameras"], [], OWNER],
  ["John Lewis", "https://www.johnlewis.com", ["UK"], ["Electronics", "Home appliances", "Furniture", "Fashion"], [], OWNER],
  ["Currys", "https://www.currys.co.uk", ["UK"], ["Electronics", "Home appliances"], [], OWNER],
  ["Apple", "https://www.apple.com", ["US", "UK"], ["Electronics"], ["Apple Store US", "Apple Store UK"], OWNER],
  ["Amazon", "https://www.amazon.com", ["US", "UK"], ["General merchandise", "Electronics"], ["Amazon US", "Amazon UK"], CATALOGUE],
  ["Best Buy", "https://www.bestbuy.com", ["US"], ["Electronics", "Gaming", "Home appliances"], [], CATALOGUE],
  ["Target", "https://www.target.com", ["US"], ["General merchandise"], [], CATALOGUE],
  ["Walmart", "https://www.walmart.com", ["US"], ["General merchandise"], [], CATALOGUE],
  ["Costco", "https://www.costco.com", ["US"], ["General merchandise", "Electronics"], [], CATALOGUE],
  ["Wayfair", "https://www.wayfair.com", ["US"], ["Furniture", "Home appliances"], [], CATALOGUE],
  ["Macy's", "https://www.macys.com", ["US"], ["Fashion", "Footwear", "Beauty"], [], CATALOGUE],
  ["Newegg", "https://www.newegg.com", ["US"], ["Electronics", "Gaming"], [], CATALOGUE],
  ["eBay", "https://www.ebay.com", ["US", "UK"], ["General merchandise", "Refurbished technology"], ["eBay US", "eBay UK"], CATALOGUE],
  ["ASOS", "https://www.asos.com", ["UK"], ["Fashion", "Footwear"], [], CATALOGUE],
  ["Argos", "https://www.argos.co.uk", ["UK"], ["General merchandise", "Home appliances"], [], CATALOGUE],
  ["AO", "https://ao.com", ["UK"], ["Home appliances", "Electronics"], [], CATALOGUE],
  ["CeX", "https://uk.webuy.com", ["UK"], ["Refurbished technology", "Gaming"], [], CATALOGUE],
  ["Very", "https://www.very.co.uk", ["UK"], ["General merchandise", "Fashion"], [], CATALOGUE],
];

export const SEED_RETAILERS: RetailerRecord[] = SEEDS.map(([name, website, countriesServed, categories, aliases, source]) =>
  blankRetailer(name, AT, { website, countriesServed, categories, aliases, source }),
);
