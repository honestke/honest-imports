import type { CategoryId, CustomsClass, Product } from "@/lib/types";

export const CATEGORIES: {
  id: CategoryId;
  name: string;
  blurb: string;
  subcategories: string[];
}[] = [
  {
    id: "phones",
    name: "New & Verified Phones",
    blurb: "Unlocked smartphones from manufacturers and authorised retailers.",
    subcategories: ["Smartphones"],
  },
  {
    id: "electronics",
    name: "Electronics",
    blurb: "Tablets, wearables, TVs, cameras and audio.",
    subcategories: ["Smartphones", "Tablets", "Smartwatches", "Televisions", "Cameras", "Audio", "Accessories"],
  },
  {
    id: "computers",
    name: "Computers",
    blurb: "Laptops, MacBooks, components, monitors and networking.",
    subcategories: ["Laptops", "MacBooks", "Desktops", "Components", "Monitors", "Storage", "Networking"],
  },
  {
    id: "gaming",
    name: "Gaming",
    blurb: "Consoles, handhelds and accessories.",
    subcategories: ["PlayStation", "Xbox", "Nintendo", "Gaming PCs", "Gaming Accessories"],
  },
  {
    id: "fashion",
    name: "Fashion",
    blurb: "Shoes, clothing, watches and bags.",
    subcategories: ["Shoes", "Clothing", "Watches", "Bags", "Accessories"],
  },
  {
    id: "home",
    name: "Home & Living",
    blurb: "Furniture, kitchen, appliances, decor and lighting.",
    subcategories: ["Furniture", "Kitchen", "Appliances", "Decor", "Lighting"],
  },
];

const CHECKED = "2026-12-20";

type Seed = Omit<
  Product,
  "isSample" | "priceCheckedAt" | "verifiedAt" | "addedAt" | "airEligible" | "seaEligible" | "tags" | "warranty" | "specs"
> &
  Partial<Pick<Product, "airEligible" | "seaEligible" | "tags" | "warranty" | "specs" | "addedAt">>;

function p(s: Seed): Product {
  const vol = s.dimsCm[0] * s.dimsCm[1] * s.dimsCm[2];
  return {
    isSample: true,
    priceCheckedAt: CHECKED,
    verifiedAt: null,
    addedAt: s.addedAt ?? "2026-12-01",
    airEligible: s.airEligible ?? (s.weightKg <= 30 && vol <= 250000),
    seaEligible: s.seaEligible ?? true,
    tags: s.tags ?? [],
    warranty: s.warranty ?? "Manufacturer warranty terms apply in the source country; confirm before purchase.",
    specs: s.specs ?? {},
    ...s,
  };
}

const phone = (
  id: string,
  name: string,
  brand: string,
  model: string,
  country: "US" | "UK",
  retailer: string,
  sellerType: Product["sellerType"],
  price: number,
  storage: string,
  colour: string,
  condition: Product["condition"] = "Brand New",
  extra: Partial<Seed> = {},
) =>
  p({
    id,
    name,
    brand,
    model,
    category: "phones",
    subcategory: "Smartphones",
    condition,
    country,
    retailer,
    sellerType,
    supplierPrice: price,
    currency: country === "US" ? "USD" : "GBP",
    weightKg: 0.6,
    dimsCm: [18, 10, 6],
    customsClass: "mobile_phones" as CustomsClass,
    availability: "In Stock",
    description: `${name} ${storage} in ${colour}, sourced ${condition === "Brand New" ? "brand new and sealed" : condition.toLowerCase()} from ${retailer}. Unlocked for use on Kenyan networks (Safaricom, Airtel, Telkom) — band support listed below.`,
    phone: {
      storage,
      colour,
      network: "5G / 4G LTE — supports common Kenyan LTE bands (B1, B3, B8, B20, B28)",
      sim: brand === "Apple" && country === "US" ? "eSIM only (no physical SIM tray)" : "Nano-SIM + eSIM",
      locked: "Unlocked",
    },
    specs: { Storage: storage, Colour: colour },
    warranty:
      condition === "Brand New"
        ? "Manufacturer warranty; international coverage varies by brand."
        : condition === "Refurbished"
          ? "Seller refurbishment warranty (typically 12 months), claims via source retailer."
          : "Seller return window only.",
    ...extra,
  });

export const SAMPLE_PRODUCTS: Product[] = [
  // Phones
  phone("iphone-17-pro-256-us", "iPhone 17 Pro", "Apple", "A3256", "US", "Apple Store US", "Official Manufacturer", 1099, "256GB", "Cosmic Orange", "Brand New", { tags: ["trending", "new"] }),
  phone("iphone-17-256-uk", "iPhone 17", "Apple", "A3258", "UK", "Apple Store UK", "Official Manufacturer", 849, "256GB", "Lavender", "Brand New", { tags: ["trending", "deal-uk"] }),
  phone("iphone-16-128-uk", "iPhone 16", "Apple", "A3287", "UK", "Currys", "Authorized Retailer", 699, "128GB", "Teal", "Brand New", { tags: ["deal-uk"] }),
  phone("iphone-15-pro-refurb-uk", "iPhone 15 Pro (Refurbished)", "Apple", "A3102", "UK", "Back Market UK", "Verified Marketplace Seller", 529, "256GB", "Natural Titanium", "Refurbished", { tags: ["refurb"] }),
  phone("galaxy-s25-ultra-us", "Samsung Galaxy S25 Ultra", "Samsung", "SM-S938U1", "US", "Samsung US", "Official Manufacturer", 1299, "256GB", "Titanium Silverblue", "Brand New", { tags: ["trending"] }),
  phone("galaxy-s25-uk", "Samsung Galaxy S25", "Samsung", "SM-S931B", "UK", "Samsung UK", "Official Manufacturer", 799, "128GB", "Navy", "Brand New", { tags: ["deal-uk"] }),
  phone("galaxy-a56-uk", "Samsung Galaxy A56 5G", "Samsung", "SM-A566B", "UK", "Argos", "Authorized Retailer", 449, "128GB", "Awesome Graphite"),
  phone("pixel-10-pro-us", "Google Pixel 10 Pro", "Google", "GP10P", "US", "Google Store US", "Official Manufacturer", 999, "128GB", "Obsidian", "Brand New", { tags: ["new", "deal-us"] }),
  phone("pixel-9a-uk", "Google Pixel 9a", "Google", "GTF7P", "UK", "Google Store UK", "Official Manufacturer", 399, "128GB", "Iris", "Brand New", { tags: ["deal-uk"] }),
  phone("oneplus-13-us", "OnePlus 13", "OnePlus", "CPH2655", "US", "Best Buy", "Authorized Retailer", 899, "256GB", "Midnight Ocean"),
  phone("moto-edge-2025-us", "Motorola Edge (2025)", "Motorola", "XT2505", "US", "B&H Photo Video", "Authorized Retailer", 549, "256GB", "Pantone Deep Forest", "Brand New", { tags: ["deal-us"] }),
  phone("galaxy-s24-openbox-us", "Samsung Galaxy S24 (Open Box)", "Samsung", "SM-S921U1", "US", "Best Buy", "Authorized Retailer", 579, "128GB", "Onyx Black", "Open Box"),
  phone("iphone-14-used-us", "iPhone 14 (Used — Good)", "Apple", "A2649", "US", "Swappa", "Unverified Seller", 329, "128GB", "Midnight", "Used", { tags: ["refurb"] }),

  // Electronics
  p({ id: "ipad-air-m3-us", name: "iPad Air 11\" (M3)", brand: "Apple", model: "MC9X4LL/A", category: "electronics", subcategory: "Tablets", condition: "Brand New", country: "US", retailer: "Best Buy", sellerType: "Authorized Retailer", supplierPrice: 599, currency: "USD", weightKg: 1.0, dimsCm: [30, 22, 5], customsClass: "computers", availability: "In Stock", description: "11-inch Liquid Retina display, Apple M3 chip, 128GB Wi-Fi.", specs: { Chip: "Apple M3", Display: "11\" Liquid Retina", Storage: "128GB" }, tags: ["trending", "deal-us"] }),
  p({ id: "galaxy-tab-s10-uk", name: "Samsung Galaxy Tab S10 FE", brand: "Samsung", model: "SM-X520", category: "electronics", subcategory: "Tablets", condition: "Brand New", country: "UK", retailer: "Currys", sellerType: "Authorized Retailer", supplierPrice: 449, currency: "GBP", weightKg: 1.1, dimsCm: [31, 22, 5], customsClass: "consumer_electronics", availability: "In Stock", description: "10.9-inch tablet with S Pen included, 128GB." , specs: { Display: "10.9\" LCD", Storage: "128GB" } }),
  p({ id: "apple-watch-s11-us", name: "Apple Watch Series 11 GPS 46mm", brand: "Apple", model: "MXXX3", category: "electronics", subcategory: "Smartwatches", condition: "Brand New", country: "US", retailer: "Apple Store US", sellerType: "Official Manufacturer", supplierPrice: 429, currency: "USD", weightKg: 0.4, dimsCm: [15, 12, 8], customsClass: "watches_bags", availability: "In Stock", description: "Aluminium case with Sport Band.", tags: ["new"] }),
  p({ id: "sony-wh1000xm6-uk", name: "Sony WH-1000XM6", brand: "Sony", model: "WH1000XM6/B", category: "electronics", subcategory: "Audio", condition: "Brand New", country: "UK", retailer: "John Lewis", sellerType: "Authorized Retailer", supplierPrice: 399, currency: "GBP", weightKg: 0.9, dimsCm: [26, 22, 9], customsClass: "consumer_electronics", availability: "In Stock", description: "Wireless noise-cancelling over-ear headphones.", tags: ["trending"] }),
  p({ id: "airpods-pro-3-us", name: "AirPods Pro 3", brand: "Apple", model: "MFHP4AM/A", category: "electronics", subcategory: "Audio", condition: "Brand New", country: "US", retailer: "Target", sellerType: "Authorized Retailer", supplierPrice: 249, currency: "USD", weightKg: 0.3, dimsCm: [11, 11, 5], customsClass: "consumer_electronics", availability: "In Stock", description: "Active noise cancellation, USB-C MagSafe case.", tags: ["deal-us"] }),
  p({ id: "lg-c5-55-us", name: "LG C5 55\" OLED 4K TV", brand: "LG", model: "OLED55C5PUA", category: "electronics", subcategory: "Televisions", condition: "Brand New", country: "US", retailer: "Costco", sellerType: "Authorized Retailer", supplierPrice: 1299, currency: "USD", weightKg: 23, dimsCm: [136, 84, 18], customsClass: "consumer_electronics", availability: "Limited", airEligible: false, description: "55-inch OLED evo, α9 processor. Sea freight only due to size. US model — check input voltage (dual-voltage PSU) before purchase.", tags: ["deal-us"] }),
  p({ id: "sony-a7iv-uk", name: "Sony Alpha 7 IV Body", brand: "Sony", model: "ILCE-7M4", category: "electronics", subcategory: "Cameras", condition: "Brand New", country: "UK", retailer: "Currys", sellerType: "Authorized Retailer", supplierPrice: 1899, currency: "GBP", weightKg: 1.4, dimsCm: [20, 15, 15], customsClass: "consumer_electronics", availability: "In Stock", description: "33MP full-frame mirrorless camera body." }),
  p({ id: "anker-737-us", name: "Anker 737 Power Bank (PowerCore 24K)", brand: "Anker", model: "A1289", category: "electronics", subcategory: "Accessories", condition: "Brand New", country: "US", retailer: "Amazon US", sellerType: "Verified Marketplace Seller", supplierPrice: 109.99, currency: "USD", weightKg: 0.8, dimsCm: [18, 10, 6], customsClass: "consumer_electronics", availability: "In Stock", description: "24,000mAh, 140W USB-C. Lithium battery — air carriage subject to carrier rules." }),

  // Computers
  p({ id: "macbook-air-m4-13-us", name: "MacBook Air 13\" (M4)", brand: "Apple", model: "MW123LL/A", category: "computers", subcategory: "MacBooks", condition: "Brand New", country: "US", retailer: "B&H Photo Video", sellerType: "Authorized Retailer", supplierPrice: 999, currency: "USD", weightKg: 2.0, dimsCm: [36, 26, 6], customsClass: "computers", availability: "In Stock", description: "Apple M4, 16GB unified memory, 256GB SSD.", specs: { Chip: "Apple M4", Memory: "16GB", Storage: "256GB SSD", Keyboard: "US English" }, tags: ["trending", "deal-us"] }),
  p({ id: "macbook-pro-m4pro-14-uk", name: "MacBook Pro 14\" (M4 Pro)", brand: "Apple", model: "MX2H3B/A", category: "computers", subcategory: "MacBooks", condition: "Brand New", country: "UK", retailer: "Apple Store UK", sellerType: "Official Manufacturer", supplierPrice: 1999, currency: "GBP", weightKg: 2.6, dimsCm: [38, 28, 7], customsClass: "computers", availability: "In Stock", description: "M4 Pro, 24GB memory, 512GB SSD, UK keyboard.", specs: { Chip: "Apple M4 Pro", Memory: "24GB", Storage: "512GB SSD", Keyboard: "UK English" }, tags: ["new"] }),
  p({ id: "macbook-air-m2-refurb-uk", name: "MacBook Air 13\" M2 (Refurbished)", brand: "Apple", model: "MLY33B/A", category: "computers", subcategory: "MacBooks", condition: "Refurbished", country: "UK", retailer: "Back Market UK", sellerType: "Verified Marketplace Seller", supplierPrice: 579, currency: "GBP", weightKg: 2.0, dimsCm: [36, 26, 6], customsClass: "computers", availability: "In Stock", description: "Grade 'Excellent' refurbished, 8GB / 256GB.", tags: ["refurb", "deal-uk"] }),
  p({ id: "dell-xps-13-us", name: "Dell XPS 13 (Snapdragon X Elite)", brand: "Dell", model: "9345", category: "computers", subcategory: "Laptops", condition: "Brand New", country: "US", retailer: "Best Buy", sellerType: "Authorized Retailer", supplierPrice: 1199, currency: "USD", weightKg: 2.3, dimsCm: [38, 27, 7], customsClass: "computers", availability: "In Stock", description: "13.4\" FHD+, 16GB, 512GB SSD." }),
  p({ id: "thinkpad-x1-refurb-us", name: "Lenovo ThinkPad X1 Carbon Gen 11 (Refurbished)", brand: "Lenovo", model: "21HM", category: "computers", subcategory: "Laptops", condition: "Refurbished", country: "US", retailer: "Newegg", sellerType: "Verified Marketplace Seller", supplierPrice: 749, currency: "USD", weightKg: 2.0, dimsCm: [38, 26, 6], customsClass: "computers", availability: "Limited", description: "i7-1365U, 16GB, 512GB, refurbished by seller.", tags: ["refurb"] }),
  p({ id: "rtx-5070-us", name: "NVIDIA GeForce RTX 5070 Founders Edition", brand: "NVIDIA", model: "RTX5070-FE", category: "computers", subcategory: "Components", condition: "Brand New", country: "US", retailer: "Best Buy", sellerType: "Authorized Retailer", supplierPrice: 549, currency: "USD", weightKg: 2.2, dimsCm: [33, 18, 10], customsClass: "computers", availability: "Limited", description: "12GB GDDR7 graphics card.", tags: ["trending"] }),
  p({ id: "samsung-990-pro-2tb-uk", name: "Samsung 990 PRO 2TB NVMe SSD", brand: "Samsung", model: "MZ-V9P2T0", category: "computers", subcategory: "Storage", condition: "Brand New", country: "UK", retailer: "Amazon UK", sellerType: "Authorized Retailer", supplierPrice: 149, currency: "GBP", weightKg: 0.2, dimsCm: [12, 8, 2], customsClass: "computers", availability: "In Stock", description: "PCIe 4.0 M.2 SSD, up to 7,450MB/s.", tags: ["deal-uk"] }),
  p({ id: "dell-u2724d-us", name: "Dell UltraSharp 27\" QHD Monitor", brand: "Dell", model: "U2724D", category: "computers", subcategory: "Monitors", condition: "Brand New", country: "US", retailer: "B&H Photo Video", sellerType: "Authorized Retailer", supplierPrice: 449, currency: "USD", weightKg: 9.5, dimsCm: [72, 50, 18], customsClass: "computers", availability: "In Stock", description: "27\" IPS Black, 2560×1440, USB-C hub." }),
  p({ id: "tplink-deco-x55-uk", name: "TP-Link Deco X55 Mesh Wi-Fi 6 (3-pack)", brand: "TP-Link", model: "Deco X55", category: "computers", subcategory: "Networking", condition: "Brand New", country: "UK", retailer: "Argos", sellerType: "Authorized Retailer", supplierPrice: 179, currency: "GBP", weightKg: 1.8, dimsCm: [30, 22, 12], customsClass: "computers", availability: "In Stock", description: "AX3000 whole-home mesh system." }),
  p({ id: "mac-mini-m4-us", name: "Mac mini (M4)", brand: "Apple", model: "MU9D3LL/A", category: "computers", subcategory: "Desktops", condition: "Brand New", country: "US", retailer: "Apple Store US", sellerType: "Official Manufacturer", supplierPrice: 599, currency: "USD", weightKg: 1.4, dimsCm: [20, 20, 10], customsClass: "computers", availability: "In Stock", description: "M4, 16GB, 256GB SSD.", tags: ["new"] }),

  // Gaming
  p({ id: "ps5-pro-uk", name: "PlayStation 5 Pro", brand: "Sony", model: "CFI-7016", category: "gaming", subcategory: "PlayStation", condition: "Brand New", country: "UK", retailer: "Very", sellerType: "Authorized Retailer", supplierPrice: 699, currency: "GBP", weightKg: 4.8, dimsCm: [47, 38, 14], customsClass: "gaming", availability: "In Stock", description: "2TB, UK plug (adapter needed for some Kenyan sockets — BS 1363 is common in Kenya).", tags: ["trending", "deal-uk"] }),
  p({ id: "ps5-slim-digital-us", name: "PlayStation 5 Slim Digital", brand: "Sony", model: "CFI-2015", category: "gaming", subcategory: "PlayStation", condition: "Brand New", country: "US", retailer: "Walmart", sellerType: "Authorized Retailer", supplierPrice: 449, currency: "USD", weightKg: 4.0, dimsCm: [45, 36, 13], customsClass: "gaming", availability: "In Stock", description: "1TB digital edition." }),
  p({ id: "xbox-series-x-us", name: "Xbox Series X 1TB", brand: "Microsoft", model: "RRT-00001", category: "gaming", subcategory: "Xbox", condition: "Brand New", country: "US", retailer: "Target", sellerType: "Authorized Retailer", supplierPrice: 599, currency: "USD", weightKg: 6.5, dimsCm: [40, 25, 25], customsClass: "gaming", availability: "In Stock", description: "4K 120fps console." }),
  p({ id: "switch-2-uk", name: "Nintendo Switch 2", brand: "Nintendo", model: "BEE-001", category: "gaming", subcategory: "Nintendo", condition: "Brand New", country: "UK", retailer: "Argos", sellerType: "Authorized Retailer", supplierPrice: 395.99, currency: "GBP", weightKg: 1.6, dimsCm: [33, 20, 10], customsClass: "gaming", availability: "Limited", description: "7.9\" 1080p handheld/docked console.", tags: ["trending", "new"] }),
  p({ id: "steam-deck-oled-refurb-us", name: "Steam Deck OLED 512GB (Refurbished)", brand: "Valve", model: "1030", category: "gaming", subcategory: "Gaming PCs", condition: "Refurbished", country: "US", retailer: "eBay US", sellerType: "Unverified Seller", supplierPrice: 419, currency: "USD", weightKg: 1.8, dimsCm: [35, 22, 11], customsClass: "gaming", availability: "Limited", description: "Seller-refurbished, includes case and charger.", tags: ["refurb"] }),
  p({ id: "dualsense-edge-uk", name: "DualSense Edge Controller", brand: "Sony", model: "CFI-ZCP1", category: "gaming", subcategory: "Gaming Accessories", condition: "Brand New", country: "UK", retailer: "CeX", sellerType: "Verified Marketplace Seller", supplierPrice: 179, currency: "GBP", weightKg: 0.9, dimsCm: [24, 20, 9], customsClass: "gaming", availability: "In Stock", description: "Pro controller with swappable stick modules." }),

  // Fashion
  p({ id: "nike-af1-us", name: "Nike Air Force 1 '07", brand: "Nike", model: "CW2288-111", category: "fashion", subcategory: "Shoes", condition: "Brand New", country: "US", retailer: "Macy's", sellerType: "Authorized Retailer", supplierPrice: 115, currency: "USD", weightKg: 1.5, dimsCm: [35, 23, 13], customsClass: "footwear", availability: "In Stock", description: "Men's, white. Choose your US size at checkout notes.", tags: ["trending"] }),
  p({ id: "nb-990v6-uk", name: "New Balance 990v6", brand: "New Balance", model: "M990GL6", category: "fashion", subcategory: "Shoes", condition: "Brand New", country: "UK", retailer: "ASOS", sellerType: "Authorized Retailer", supplierPrice: 194.99, currency: "GBP", weightKg: 1.5, dimsCm: [35, 23, 13], customsClass: "footwear", availability: "In Stock", description: "Made in USA, grey suede/mesh." }),
  p({ id: "barbour-ashby-uk", name: "Barbour Ashby Wax Jacket", brand: "Barbour", model: "MWX0339", category: "fashion", subcategory: "Clothing", condition: "Brand New", country: "UK", retailer: "John Lewis", sellerType: "Authorized Retailer", supplierPrice: 269, currency: "GBP", weightKg: 1.8, dimsCm: [40, 30, 10], customsClass: "apparel", availability: "In Stock", description: "Classic waxed cotton jacket, olive.", tags: ["deal-uk"] }),
  p({ id: "levis-501-us", name: "Levi's 501 Original Jeans", brand: "Levi's", model: "00501-0101", category: "fashion", subcategory: "Clothing", condition: "Brand New", country: "US", retailer: "Macy's", sellerType: "Authorized Retailer", supplierPrice: 79.5, currency: "USD", weightKg: 0.8, dimsCm: [35, 25, 5], customsClass: "apparel", availability: "In Stock", description: "Straight fit, rinse wash." }),
  p({ id: "seiko-5-us", name: "Seiko 5 Sports Automatic", brand: "Seiko", model: "SRPD55", category: "fashion", subcategory: "Watches", condition: "Brand New", country: "US", retailer: "Amazon US", sellerType: "Verified Marketplace Seller", supplierPrice: 275, currency: "USD", weightKg: 0.5, dimsCm: [15, 12, 10], customsClass: "watches_bags", availability: "In Stock", description: "42.5mm automatic, stainless steel.", tags: ["deal-us"] }),
  p({ id: "coach-tabby-us", name: "Coach Tabby Shoulder Bag 26", brand: "Coach", model: "CH758", category: "fashion", subcategory: "Bags", condition: "Brand New", country: "US", retailer: "Macy's", sellerType: "Authorized Retailer", supplierPrice: 450, currency: "USD", weightKg: 1.2, dimsCm: [35, 25, 15], customsClass: "watches_bags", availability: "In Stock", description: "Polished pebble leather." }),

  // Home & Living
  p({ id: "ninja-af400-uk", name: "Ninja Foodi Dual Zone Air Fryer 9.5L", brand: "Ninja", model: "AF400UK", category: "home", subcategory: "Kitchen", condition: "Brand New", country: "UK", retailer: "AO", sellerType: "Authorized Retailer", supplierPrice: 199.99, currency: "GBP", weightKg: 9, dimsCm: [48, 40, 36], customsClass: "appliances", availability: "In Stock", description: "UK plug, 230V — compatible with Kenyan mains voltage.", tags: ["trending", "deal-uk"] }),
  p({ id: "dyson-v15-uk", name: "Dyson V15 Detect Absolute", brand: "Dyson", model: "SV47", category: "home", subcategory: "Appliances", condition: "Brand New", country: "UK", retailer: "Currys", sellerType: "Authorized Retailer", supplierPrice: 599.99, currency: "GBP", weightKg: 6.5, dimsCm: [80, 28, 26], customsClass: "appliances", availability: "In Stock", description: "Cordless vacuum, 230V UK charger." }),
  p({ id: "kitchenaid-artisan-us", name: "KitchenAid Artisan Stand Mixer 5qt", brand: "KitchenAid", model: "KSM150PS", category: "home", subcategory: "Kitchen", condition: "Brand New", country: "US", retailer: "Target", sellerType: "Authorized Retailer", supplierPrice: 449.99, currency: "USD", weightKg: 12.5, dimsCm: [45, 35, 40], customsClass: "appliances", availability: "In Stock", description: "US 120V model — needs a step-down transformer in Kenya. Prefer the UK 230V version for direct use." }),
  p({ id: "wayfair-sofa-us", name: "Mercury Row 3-Seater Fabric Sofa", brand: "Mercury Row", model: "MCRW-3S", category: "home", subcategory: "Furniture", condition: "Brand New", country: "US", retailer: "Wayfair", sellerType: "Authorized Retailer", supplierPrice: 899, currency: "USD", weightKg: 55, dimsCm: [210, 90, 80], customsClass: "furniture", availability: "On Request", airEligible: false, description: "Flat-packed sofa. Sea freight only (LCL).", tags: ["deal-us"] }),
  p({ id: "philips-hue-starter-uk", name: "Philips Hue White & Colour Starter Kit", brand: "Philips Hue", model: "8719514342842", category: "home", subcategory: "Lighting", condition: "Brand New", country: "UK", retailer: "Amazon UK", sellerType: "Authorized Retailer", supplierPrice: 129.99, currency: "GBP", weightKg: 1.3, dimsCm: [30, 22, 12], customsClass: "general", availability: "In Stock", description: "Bridge + 3 E27 bulbs, 230V." }),
  p({ id: "jl-table-lamp-uk", name: "John Lewis Ceramic Table Lamp", brand: "John Lewis", model: "JL-LMP-48", category: "home", subcategory: "Decor", condition: "Brand New", country: "UK", retailer: "John Lewis", sellerType: "Official Manufacturer", supplierPrice: 75, currency: "GBP", weightKg: 3.5, dimsCm: [40, 30, 30], customsClass: "general", availability: "In Stock", description: "Ceramic base with linen shade." }),
];
