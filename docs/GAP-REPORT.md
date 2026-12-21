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

Each phase lists what it depends on. Phases 1, 3 (code) and 4 (code) need nothing from the owner to start.

### Phase 1 — Global market foundation (no credentials needed)
- Markets as configuration: country, currency, language, payment providers, shipping destinations, tax rules. Kenya / KSh / M-Pesa becomes one market.
- Multi-currency prices from a live exchange-rate feed, with owner-set buffers per market.
- Customer addresses for any supported destination.
- Keep all existing pages and data working.

### Phase 2 — First live retailer (needs: Best Buy key; eBay keys + Partner Network application)
- Run the existing Best Buy and eBay connectors in production.
- Scheduled synchronisation: prices, stock, images, conditions, identifiers, source URLs, last-checked time.
- Auto-import of eligible products into the catalogue; sample listings retired as live ones replace them.
- Pre-checkout re-verification (already built) becomes active.
- Affiliate tracking on links so commission is earned.

### Phase 3 — Shipping marketplace (code now; live rates need an EasyPost or Shippo account)
- Shipping provider interface: carriers, freight forwarders, manual-rate providers (today's DHL / Maersk).
- Live rates from a multi-carrier API where available; only services valid for the route and product are shown.
- Customer chooses a service or accepts the recommended one (cheapest / fastest / best value).

### Phase 4 — Payment and commission engine (code now; live needs provider accounts)
- Payment provider interface: M-Pesa (Kenya), card provider, affiliate checkout hand-off.
- Per-line purchase model (affiliate / approved direct / assisted / split) recorded on each order.
- Commission and fee ledger separate from retailer payments.
- Direct supplier payment marked "implemented" only after a real approved integration passes a live test.

### Phase 5 — Back Market and approval-based integrations (needs retailer approval)
- Contact Back Market for partner or affiliate access; build the connector once terms are known.
- eBay Order API and Best Buy Commerce API applications.

### Phase 6 — Verification and integration side by side
- Admin shows verification status and integration status separately for every retailer, including direct-purchasing permission.

## 5. Honest limits
- No retailer has been verified; that remains the owner's decision.
- Retailers that ship only domestically (Apple, Samsung, John Lewis, Best Buy and others) can serve customers outside their country only through assisted purchase with a forwarding address, which some of them prohibit. This shapes which markets each retailer can serve.
- Sources: each claim above comes from the retailer's or provider's own published pages, read on 21 December 2026. Pages that blocked automated reading are marked "not confirmed".
