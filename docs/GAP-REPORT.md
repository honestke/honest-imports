# HONEST IMPORTS — Gap report and roadmap

Status as of 21 December 2026. This report separates what works from what only has a screen, and what each retailer and service actually allows according to its own published terms. Nothing here is counted as operational because an interface exists.

## 1. Where the platform stands

Today HONEST IMPORTS is a manual import service for one market: customers in Kenya see prices in KSh, pay by M-Pesa, and the owner buys each item from a US or UK retailer and ships it. The intended product is a global multi-retailer shopping platform. The existing work is the foundation for that, not the finished model.

## 2. Feature audit

### Fully implemented (works end to end today)
| Feature | Notes |
|---|---|
| Permanent database (Neon Postgres) | Orders, products, retailers, cases, audit log |
| Catalogue browsing, search, filters | Including new / refurbished / open box / used conditions |
| Product requests ("Shop for me") | Customer pastes any link; owner prices it |
| Order tracking | 11 stages plus carrier tracking links |
| Retailer verification framework | 7 statuses, 14 checks, evidence, expiry, suspension |
| Return terms per retailer, shown before checkout | Separate from HONEST IMPORTS' own terms |
| Customer protection cases | Evidence files, replies, responsibility, outcomes |
| Admin dashboard | Single owner login |
| Carrier management | Suspend / restrict by origin |
| Exchange-rate lookup | Free feed; owner applies rates manually |

### Partially implemented
| Feature | What works | What's missing |
|---|---|---|
| Pricing | KSh landed-price formula, 5% fee | Only KSh; placeholder exchange rates |
| Retailer connectors | eBay (Browse API) and Best Buy (Products API) connectors are written and tested against their documented formats | Never run in production: no API keys |
| Pre-checkout price re-check | Re-checks connected retailers at order time | No retailer is connected |
| Shipping | DHL Express (air), Maersk / DHL Global Forwarding (sea) | No rates entered; no live rate API; two origins only |

### Simulated or sample (clearly labelled on the site)
| Item | Labelled as |
|---|---|
| 49 catalogue listings | "Sample price" — 5 now carry a checked retailer price |
| Product photos | "Representative photo" (Unsplash) |
| Exchange rates | "Starting placeholder rate" |

### Missing
- Global markets: other countries, currencies, languages, customer addresses outside Kenya, per-country tax rules.
- Automatic catalogue synchronisation (scheduled sync jobs, auto-import of eligible products).
- Payment engine: card payments, multiple providers, commission ledger, split payments.
- Shipping marketplace: multiple providers, live rates, recommended option.
- Back Market integration.
- Connector capability matrix covering checkout, ordering, payment and tracking per retailer.

### Needs the owner's credentials (owner signs up; developer integrates)
| Item | Signup | Cost / condition |
|---|---|---|
| Best Buy Products API | developer.bestbuy.com, email activation | Key issued on signup; terms at developer.bestbuy.com/legal to accept |
| eBay developer keys | developer.ebay.com | Production Buy API use is "intended for eBay partners only" — needs eBay Partner Network approval (see §3) |
| Multi-carrier shipping (EasyPost or Shippo) | Free signup | EasyPost: no platform fee with its own carrier rates; Shippo: free up to 30 labels/month |
| M-Pesa Daraja | developer.safaricom.co.ke | Needs a business paybill or till for production |
| Card payments | Stripe lists Kenya only as "Extended network" via Paystack | Provider choice to confirm |

### Needs a retailer's commercial approval (cannot be built until granted)
| Retailer | What must be approved |
|---|---|
| eBay | Production Buy API access via eBay Partner Network application; Order API (checkout) is a Limited Release "available only to select developers approved by business units" |
| Best Buy | Commerce API (placing orders) is invitation-only |
| Amazon | Creators API needs an Associates account with at least 10 qualifying sales in the last 30 days. Amazon's Associates policies forbid placing orders "on behalf of any other person or entity" |
| Back Market | No public buyer API or affiliate feed could be confirmed; its site blocked every check. Requires contacting Back Market for a partnership |
| Walmart, Target, John Lewis, Currys and others | Affiliate network approval for a product feed; none offer ordering APIs |

## 3. Connector capability matrix

What each retailer's own published terms allow. "Approval" means the capability exists but only after the retailer approves HONEST IMPORTS. "No" means no published route exists.

| Retailer | Product discovery | Price sync | Stock sync | Direct checkout / ordering | Direct supplier payment | Tracking | Built in code |
|---|---|---|---|---|---|---|---|
| eBay US / UK | Yes (Browse API, partner) | Yes | Availability status | Approval (Order API, Limited Release) | Approval (guest checkout pays eBay directly) | Approval (Order API) | Browse connector built, awaiting keys |
| Best Buy | Yes (Products API) | Yes | Yes | Invite only (Commerce API) | Invite only | Invite only | Connector built, awaiting key |
| Amazon US / UK | After 10 sales/30 days (Creators API) | Yes, must show time-stamp, cache ≤24h | Yes | No — forbidden for third parties | No | No | Not built |
| Back Market | Not confirmed | Not confirmed | Not confirmed | Not confirmed | Not confirmed | Not confirmed | Manual entries only |
| Walmart | Affiliate approval | Affiliate approval | Affiliate approval | No | No | No | Not built |
| Target, John Lewis, Currys, Argos, AO, Very, ASOS, Newegg, B&H, Macy's | Affiliate feed at most, after approval | Feed only | Feed only | No | No | No | Not built |
| Apple, Samsung, Google Store, Costco, CeX, Swappa, Wayfair | No published API | No | No | No | No | No | Not built |

**What this means for "direct supplier payment":** no major retailer lets a third-party site take the customer's payment and pay the retailer automatically, except eBay and Best Buy through approval-only programmes. The realistic payment models are:

1. **Affiliate checkout** — the customer pays the retailer on the retailer's own checkout; HONEST IMPORTS earns a commission (eBay Partner Network, Best Buy affiliate via Impact, Amazon Associates). Works only where the retailer delivers to the customer's address, i.e. customers in the US or UK.
2. **Approved direct ordering** — eBay Order API or Best Buy Commerce API, once approved: HONEST IMPORTS places the order and payment goes to the retailer through the API.
3. **Assisted purchase** (today's model) — the customer pays HONEST IMPORTS, which buys the item and ships it. Required for countries the retailer doesn't deliver to, such as Kenya.
4. **Split payment** (Stripe Connect) — only for sellers who onboard as HONEST IMPORTS' own connected sellers (e.g. independent refurbishers). Large retailers will not do this.

The platform should record, per order line, which of these models was used, and keep HONEST IMPORTS' commission and fees in a separate ledger.

## 4. Roadmap

Agreed order (21 December 2026). The immediate priority is a reliable global shopping and product-discovery platform. Payment integrations are deliberately left to the last phase: the system keeps room for them, but no time is spent building them before the catalogue and retailer integrations are ready.

### Phase 1 — Global markets (current; core done)
Done (commit e077d6b):
- Markets as configuration: country, currency, languages, payment methods, import taxes, levies, fees and freight per market. Kenya / KSh / M-Pesa is one market.
- Live exchange rates for every market currency, with owner-set buffers; manual rates as a fallback.
- Country picker in the header; prices shown in the chosen currency.
- A market shows delivered prices only after the owner enters and confirms its rates and taxes (Admin → Markets).
- Checkout opens only where a payment method exists; today that is Kenya (M-Pesa).

Still to do:
- Shipping destinations per market: done. Each market has its own freight rates, carriers and delivery times (Admin → Markets), its own address form at checkout, and orders record the delivery country.
- Translations: languages are stored per market, but the site is in English only.

### Phase 2 — Retailer integrations (needs: Best Buy key; eBay keys + Partner Network application)
Done (needs no keys):
- Authorised product feeds (Admin → Retailer integrations → Product feeds): paste the CSV, TSV or Google Shopping XML feed link an affiliate network gives once a retailer approves us. The link stays on the server; only its host is shown. A feed is Connected only after a download gives valid products; rows without a price, https link or a clear condition are skipped, never guessed. Connected feeds are searched by the shop's live retailer search and used by pre-checkout price checks.
- Connection test results are stored in the database, so a status is the same on every server and survives restarts.
- Every connector is linked to its Retailer Network record. Admin shows verification next to integration status; public retailer pages show "Live product data" separately from verification.
- Access notes corrected to what providers publish (Amazon Creators API requirements; Back Market not confirmed).

Waiting on the owner:
- Run the existing Best Buy and eBay connectors in production; status "connected" only after a live test.
- Add connectors for further verified retailers through official APIs or authorised affiliate/product feeds.
- Back Market: request partner or affiliate access; build the connector once terms are known.
- Verification status and integration status shown separately for every retailer.

### Phase 3 — Product catalogue
- Automatic product imports from connected retailers; sample listings retired as live ones replace them.
- Scheduled sync of prices, stock, images, identifiers, source URLs and last-checked time.
- Variants (storage, colour, size) and conditions: New, Refurbished, Open Box, Used — never mixed up.
- Pre-checkout re-verification of price and stock (already built) becomes active.

Done (needs no keys):
- The shop lists only products whose retailer data actually loaded: real price (not sample data), a retailer product link and a price check within the owner's limit (30 days by default). Sample listings are hidden unless the owner switches them on. Hidden products stay in Admin with the reason shown, open as "not in the shop right now", and the server refuses to sell them.
- Import from connected retailers: Admin → Catalogue sync searches connected feeds/APIs and imports chosen offers (title, price, condition, grade, stock, photos, link, barcode, variant attributes) as linked products. Weight and size are left empty, so shipping isn't priced until staff enter them.
- Daily sync (03:00 UTC, Vercel cron, needs `CRON_SECRET`) plus "Sync now": re-downloads feeds, refreshes linked products' price, stock and photos, marks delisted ones Unavailable, and leaves unreachable ones to age out of the shop. Run history is kept.
- Variants: products share a family; the product page lets customers switch storage, colour or size, only between listings in the same condition. Feeds' item_group_id, colour and size columns map automatically.

Waiting on owner: a connected retailer (Best Buy key, eBay keys or an approved affiliate feed). Until then the shop shows only the hand-checked listings.

### Phase 4 — Logistics (live rates need an EasyPost or Shippo account)
- Shipping provider interface: carriers, freight forwarders and manual-rate providers (today's DHL / Maersk).
- Delivery options and estimates per market; only services valid for the route and product are shown.
- Tracking and landed-cost calculation per destination (duty/tax APIs such as Zonos or Avalara where useful).

Done (needs no keys):
- Logistics providers (Admin → Logistics) with real status: owner-entered carrier rates (what customer prices use), EasyPost live quotes and DHL Shipment Tracking. Each API shows Connected only after a test with its key passes.
- Staff live quotes per order: from the US/UK warehouse to the customer's address, one parcel from the items' weight and size, customs details sent for international quotes. Quotes never change customer prices. Warehouse addresses are stored server-side only.
- Customer tracking page shows DHL's own scan events for DHL waybills (cached 30 minutes); Maersk keeps the link to Maersk tracking.
- Delivery options already shown only when the product fits the method, the carrier serves that origin and its rates are confirmed; products without weight and size are not offered shipping.

Waiting on the owner: EASYPOST_API_KEY (easypost.com) and DHL_API_KEY (developer.dhl.com), then press Test connection. The DHL connection follows DHL's documented Unified Tracking format; DHL's docs page blocked automated reading, so it is unproven until that test passes.

### Phase 5 — Customer experience
- Search across connected retailers, product comparisons, shopping cart, product requests and order management.
- International address forms per market.

Done:
- International address forms per market: region (County, State, Province, Emirate…), postcode rules (US ZIP, UK postcode, Canadian and South African postal codes) and phone numbers with country codes. The server checks the same rules; M-Pesa still accepts only Kenyan numbers and KSh orders.
- Product comparison: customers tick Compare on up to four products and see price, delivered estimate, condition, retailer verification, stock, warranty, price-check date and every stated spec side by side (/compare).
- Order management: customers can cancel an unpaid order from the tracking page. Refused once a payment is paid, pending or under review; M-Pesa refuses cancelled orders.
- Wishlist, compare, shop, home, retailer and product pages show only products in the shop.

Still to do: translations (the site is English only).

### Phase 6 — Payments and commissions (in progress)
- International payment methods per market (card provider, others), alongside M-Pesa for Kenya.
- Direct retailer payment where an approved integration supports it, marked implemented only after a live test with a real authorised integration.
- HONEST IMPORTS revenue (service fee / commission) recorded separately from retailer payments.
- Architecture already prepared: each market lists its payment methods, orders record their market and currency, and the server refuses checkout in markets without a working payment method.

Started 21 December 2026. Done in code:
- Card payments through Paystack's hosted checkout (KES, NGN, GHS, ZAR, USD). Card details are typed on Paystack's page, never ours. An order becomes Paid only when this server verifies the transaction with Paystack and the amount and currency match exactly; the return page and the webhook (signature-checked) both trigger that server check, never decide on their own. Mismatched amounts go to staff review. A second payment on an order, or one that lands after it was cancelled or refunded (card or M-Pesa), never counts as revenue: it is listed under "Refunds to make" in Admin → Revenue until the refund is recorded.
- Payment method per market: the owner ticks M-Pesa and/or Card in Admin → Markets; checkout offers only methods whose keys are set, and the server refuses any other. M-Pesa stays Kenya and KSh only.
- Money ledger (Admin → Revenue): every confirmed payment is split into received, owed to retailers, pass-through costs and HONEST IMPORTS revenue; staff purchases record what was actually paid to the retailer; refunds made outside the site can be recorded. Partial refunds add up and can never exceed what was paid. Entries are written once per payment, so repeated callbacks can't double-count. Earlier paid orders are added automatically.
- Tested 22 December 2026 against a throwaway database and a simulated Paystack (24 scenarios: forged and repeated notifications, double payment, late payment, wrong amount or currency, refunds, cancellation). Not yet tested with real Paystack or Daraja accounts.
- Each order line records how it is bought. Only assisted purchase is available; affiliate checkout and direct ordering through retailer APIs are listed with what they need, and stay off.

Waiting on the owner: a Paystack account (paystack.com, business verification), PAYSTACK_SECRET_KEY in the hosting environment variables, the webhook URL set in the Paystack dashboard, and ticking Card for the markets that should offer it. Card payments are not proven until a real test payment passes. Direct retailer payment stays unbuilt until a retailer approves an ordering API.

## 5. Honest limits
- No retailer has been verified; that remains the owner's decision.
- Retailers that ship only domestically (Apple, Samsung, John Lewis, Best Buy and others) can serve customers outside their country only through assisted purchase with a forwarding address, which some of them prohibit. This shapes which markets each retailer can serve.
- Sources: each claim above comes from the retailer's or provider's own published pages, read on 21 December 2026. Pages that blocked automated reading are marked "not confirmed".
