# HONEST IMPORTS

**Shop Globally. Receive Locally.**

An international shopping and import platform for customers in Kenya: browse products sourced
from the United States and United Kingdom, see prices already converted to Kenyan Shillings,
compare air and sea freight, see the full estimated landed cost, pay with M-Pesa and track the
order to the door.

Built with Next.js 16 (App Router, Cache Components), React 19, TypeScript and Tailwind CSS 4.

## What's in this build (Phases 1–3 + groundwork for 4–5)

| Area | Where |
| --- | --- |
| Storefront: home (13 sections), Shop All with search and filters (category, type, brand, country, landed price range, condition, new/refurbished, air/sea, availability), sorting | `src/app/page.tsx`, `src/app/shop` |
| New & Verified Phones: model, storage, colour, network, SIM/eSIM, lock status, warranty, source, verification | `src/app/phones` |
| Product pages: gallery, specs, supplier → KSh conversion, air/sea selector, full cost breakdown, arrival window, cart, buy now, wishlist | `src/app/product/[id]` |
| Pricing engine: FX + buffer, air (actual vs volumetric weight) and sea (CBM/LCL) freight, insurance, import duty and excise by customs class, VAT, IDF, RDL, clearance, handling, size-based local delivery, service margin | `src/lib/pricing.ts` |
| Cart and checkout: per-item air/sea switching, quantities, totals split into products / shipping / taxes / fees, Kenyan counties, M-Pesa | `src/app/cart`, `src/app/checkout` |
| Import Anything: recognises 27 US/UK stores, reads public schema.org / Open Graph product data server-side, suggests a customs class, prices air and sea; manual entry and "ask for a quote" fallbacks | `src/app/import`, `src/app/api/import`, `src/lib/stores.ts`, `src/lib/extract.ts` |
| Tracking: 11-stage visual tracker with timestamps and references | `src/app/track`, `src/components/Tracker.tsx` |
| Request a Product, Contact / support tickets | `src/app/request`, `src/app/contact` |
| Customer account: profile, addresses, orders, payments, wishlist, tracking, notifications, saved links, requests, support | `src/app/account` |
| Admin: KPIs, product CRUD, import from URL, categories, availability, seller verification, all pricing settings with live preview and market FX check, order payment confirmation and tracking updates, customers, quotes, support, catalogue sync (stale prices, duplicates, JSON upload/download) | `src/app/admin` |
| M-Pesa Daraja STK Push + callback (enabled by env vars) | `src/app/api/mpesa` |

## Honesty rules built in

- Catalogue items are **sample listings**: supplier prices are illustrative and every card says
  "Sample price". Product images are line illustrations until real supplier photos are attached.
- Every rate in `DEFAULT_SETTINGS` is a placeholder to be confirmed by the business. All of them
  are editable in **Admin → Pricing**; nothing is hard-coded into prices.
- The **Verified** badge shows only when an administrator records a check (`verifiedAt`).
- Conditions (Brand New, Open Box, Refurbished, Used) are always shown; refurbished items are
  never labelled new.
- Import Anything never invents data: missing fields stay empty for the customer to fill in.
  Many retailers block automated page reads (HTTP 403); the UI then falls back to manual entry.
  No official supplier API is connected yet.
- Without M-Pesa credentials the checkout says so and promises Paybill details instead of faking a payment.

## Current data layer

Until the backend phase, all state (catalogue edits, settings, cart, orders, accounts, requests)
lives in the browser's `localStorage` via `src/lib/store.tsx`. Each slice maps to a future
PostgreSQL table behind a REST API. **The admin dashboard is not access-controlled yet**; add
role-based authentication before going live.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

Copy `.env.example` to `.env.local` and fill in Daraja credentials to enable STK Push.

## Roadmap

1. Backend (FastAPI or Node) + PostgreSQL; move each store slice to an API; role-based auth.
2. Supplier integrations (official APIs / affiliate feeds) and scheduled price sync.
3. Logistics API tracking, email/SMS notifications, warehouse operations.
4. Cheapest verified supplier per product across retailers.
