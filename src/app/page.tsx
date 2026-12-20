"use client";

import Link from "next/link";
import { useState } from "react";
import { SearchBox } from "@/components/Header";
import { LinkIcon, PlaneIcon, ShieldIcon, ShipIcon, TruckIcon } from "@/components/Icons";
import { ProductCard } from "@/components/ProductCard";
import { kes } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import type { Product } from "@/lib/types";

function Row({ title, href, items, sub }: { title: string; href: string; items: Product[]; sub?: string }) {
  if (!items.length) return null;
  return (
    <section className="container-x mt-16">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <h2 className="h-section">{title}</h2>
          {sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}
        </div>
        <Link href={href} className="shrink-0 text-sm font-semibold text-navy-700 hover:underline">
          View all →
        </Link>
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {items.slice(0, 4).map((p) => (
          <ProductCard key={p.id} p={p} />
        ))}
      </div>
    </section>
  );
}

const STEPS = [
  ["Find a product", "Browse our catalogue or paste a link from a supported US or UK store."],
  ["See the final price", "Product, freight, duties, VAT, clearance and delivery — in KSh, before you pay."],
  ["Choose shipping", "Air for speed, sea for bulky items and lower cost. Switch any time before checkout."],
  ["Pay with M-Pesa", "We buy from the retailer, receive it at our US/UK warehouse and ship it to Kenya."],
  ["Receive it locally", "We clear customs and deliver to your door or pickup point. Track every step."],
];

const REVIEWS = [
  "Customer reviews will appear here once the first orders are delivered.",
  "Reviews are published only from real, delivered orders — never written or bought.",
  "Ordered with us? Leave a review from your account after delivery.",
];

const FAQ = [
  ["Are the prices final?", "Prices are estimates calculated from the supplier price, the current exchange rate, freight and Kenyan import taxes. We confirm the final amount before your order is placed with the retailer."],
  ["What's the difference between air and sea freight?", "Air is faster (about 1–2 weeks) and best for phones, laptops and small items. Sea takes 5–8 weeks and is cheaper for heavy or bulky goods such as furniture, TVs and appliances."],
  ["Which stores can I import from?", "Our Import Anything tool recognises 27 US and UK stores, including Amazon, eBay, Best Buy, Currys, Argos and Apple. If a page can't be read automatically, submit it manually and we'll quote it."],
  ["Will a US or UK phone work in Kenya?", "We list unlocked phones and show network and SIM/eSIM details on every listing. Note that US iPhone models from the iPhone 14 onwards are eSIM-only."],
  ["Do UK appliances work in Kenya?", "Generally yes — Kenya uses 230–240V with UK-style (Type G) sockets. US appliances are usually 120V and may need a transformer."],
  ["How do I pay?", "Checkout supports M-Pesa: an STK push to your phone where enabled, or Paybill instructions with your order number."],
  ["What does \"Verified\" mean?", "A verified badge appears only when our team has checked both the source website and the seller. Listings not yet checked show the seller type with 'verification pending'."],
];

export default function Home() {
  const { products, source, settings } = useStore();
  const [faqOpen, setFaqOpen] = useState<number | null>(0);
  const vis = products.filter((p) => !p.tags.includes("customer-import") && p.availability !== "Unavailable" && (source === "ALL" || p.country === source));
  const tag = (t: string) => vis.filter((p) => p.tags.includes(t));
  const cat = (c: string) => vis.filter((p) => p.category === c);
  const recent = [...vis].sort((a, b) => b.addedAt.localeCompare(a.addedAt));

  return (
    <>
      <section className="relative overflow-hidden bg-navy-900 text-white">
        <svg className="pointer-events-none absolute -right-40 -bottom-56 h-[720px] w-[720px] opacity-[0.08]" viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r="90" fill="none" stroke="#fff" strokeWidth="1" />
          <ellipse cx="100" cy="100" rx="40" ry="90" fill="none" stroke="#fff" strokeWidth="1" />
          <ellipse cx="100" cy="100" rx="70" ry="90" fill="none" stroke="#fff" strokeWidth="1" />
          <path d="M10 100h180M20 60h160M20 140h160" stroke="#fff" strokeWidth="1" />
        </svg>
        <div className="container-x relative grid gap-12 py-16 lg:grid-cols-[1.2fr_1fr] lg:py-24">
          <div className="fade-up">
            <span className="chip bg-white/10 text-gold-500 ring-1 ring-white/15">USA · UK → Kenya</span>
            <h1 className="mt-5 text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-6xl">
              Shop Globally.
              <br />
              <span className="text-gold-500">Receive Locally.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-navy-100/90">
              Discover products from the United States and United Kingdom. We handle sourcing,
              shipping and importation so you can shop internationally with confidence.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/shop" className="btn-gold px-6 py-3 text-base">Explore Products</Link>
              <Link href="/import" className="btn border border-white/30 px-6 py-3 text-base text-white hover:bg-white/10">
                <LinkIcon width={18} height={18} /> Import a Product
              </Link>
            </div>
            <div className="mt-8 max-w-xl text-ink">
              <SearchBox big />
            </div>
          </div>
          <div className="fade-up hidden lg:block" style={{ animationDelay: "120ms" }}>
            <div className="rounded-2xl bg-white p-6 text-ink shadow-2xl shadow-black/30">
              <div className="text-xs font-bold tracking-widest text-slate-500 uppercase">How every price is built</div>
              <ul className="mt-4 space-y-2.5 text-sm">
                {["Supplier price converted to KSh", "International air or sea freight", "Import duty, VAT & levies", "Customs clearance & handling", "Delivery to your door"].map((s) => (
                  <li key={s} className="flex items-center gap-2"><ShieldIcon width={16} height={16} className="text-gold-600" />{s}</li>
                ))}
              </ul>
              <div className="mt-5 rounded-xl bg-navy-50 p-4">
                <div className="text-xs text-slate-500">One total, shown before you pay</div>
                <div className="text-2xl font-extrabold text-navy-900">Everything in KSh</div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 text-center text-xs text-slate-600">
                <div className="rounded-lg border p-2"><b className="block text-base text-navy-900">1 USD</b>≈ {kes(settings.usdToKes)}</div>
                <div className="rounded-lg border p-2"><b className="block text-base text-navy-900">1 GBP</b>≈ {kes(settings.gbpToKes)}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="container-x mt-6">
        <p className="rounded-lg bg-gold-100 px-4 py-2.5 text-xs text-gold-600">
          <b>Preview catalogue:</b> listings marked &quot;Sample price&quot; use illustrative supplier prices, not live
          retailer prices. Live supplier feeds connect in a later phase.
        </p>
      </div>

      <Row title="Trending Products" href="/shop?tag=trending" items={tag("trending")} />
      <Row title="New & Verified Phones" href="/phones" items={cat("phones").filter((p) => p.condition === "Brand New")} sub="Unlocked phones from manufacturers and authorised retailers." />
      <Row title="Best Deals from the USA" href="/shop?tag=deal-us" items={tag("deal-us")} />
      <Row title="Best Deals from the UK" href="/shop?tag=deal-uk" items={tag("deal-uk")} />
      <Row title="Computers and Technology" href="/shop?cat=computers" items={cat("computers")} />
      <Row title="Gaming and Accessories" href="/shop?cat=gaming" items={cat("gaming")} />
      <Row title="Fashion and Lifestyle" href="/shop?cat=fashion" items={cat("fashion")} />
      <Row title="Refurbished Electronics" href="/shop?condition=Refurbished" items={vis.filter((p) => p.condition === "Refurbished")} sub="Clearly labelled — never sold as new." />
      <Row title="Recently Added Products" href="/shop?sort=new" items={recent} />

      <section className="container-x mt-20">
        <h2 className="h-section">How It Works</h2>
        <ol className="mt-6 grid gap-4 md:grid-cols-5">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="card p-5">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-navy-900 text-sm font-bold text-gold-500">{i + 1}</span>
              <h3 className="mt-3 font-bold text-navy-900">{t}</h3>
              <p className="mt-1 text-sm text-slate-600">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="shipping" className="container-x mt-20 scroll-mt-32">
        <h2 className="h-section">Air vs Sea Freight</h2>
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {[
            { icon: PlaneIcon, t: "Air Freight", d: `${Math.min(settings.freight.UK.airDaysMin, settings.freight.US.airDaysMin)}–${Math.max(settings.freight.UK.airDaysMax, settings.freight.US.airDaysMax)} days`, pts: ["Fastest option", "Best for phones, laptops, watches and small electronics", "Charged on actual or volumetric weight, whichever is higher", `UK rate ${kes(settings.freight.UK.airPerKg)}/kg · US rate ${kes(settings.freight.US.airPerKg)}/kg`] },
            { icon: ShipIcon, t: "Sea Freight", d: `${Math.min(settings.freight.UK.seaDaysMin, settings.freight.US.seaDaysMin)}–${Math.max(settings.freight.UK.seaDaysMax, settings.freight.US.seaDaysMax)} days`, pts: ["Lowest cost for heavy and bulky goods", "Shared container (LCL) for individual orders", "Full container (FCL) for eligible business customers — contact us", "Charged by volume (CBM) or weight, whichever is higher"] },
          ].map(({ icon: Icon, t, d, pts }) => (
            <div key={t} className="card p-6">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-lg font-bold text-navy-900"><Icon /> {t}</h3>
                <span className="chip bg-navy-50 text-navy-700">{d}</span>
              </div>
              <ul className="mt-4 space-y-2 text-sm text-slate-600">
                {pts.map((x) => <li key={x} className="flex gap-2"><span className="text-gold-600">✓</span>{x}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="container-x mt-20">
        <h2 className="h-section">Customer Reviews</h2>
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {REVIEWS.map((r) => (
            <figure key={r} className="card border-dashed p-6">
              <div className="text-gold-500">☆☆☆☆☆</div>
              <blockquote className="mt-2 text-sm text-slate-600">{r}</blockquote>
            </figure>
          ))}
        </div>
      </section>

      <section id="faq" className="container-x mt-20 scroll-mt-32">
        <h2 className="h-section">Frequently Asked Questions</h2>
        <div className="mt-6 divide-y divide-slate-200 rounded-xl border border-slate-200">
          {FAQ.map(([q, a], i) => (
            <div key={q}>
              <button
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-navy-900"
                onClick={() => setFaqOpen(faqOpen === i ? null : i)}
                aria-expanded={faqOpen === i}
              >
                {q}
                <span className="text-xl text-slate-400">{faqOpen === i ? "−" : "+"}</span>
              </button>
              {faqOpen === i && <p className="fade-up px-5 pb-5 text-sm text-slate-600">{a}</p>}
            </div>
          ))}
        </div>
      </section>

      <section className="container-x mt-20">
        <div className="flex flex-col items-start justify-between gap-5 rounded-2xl bg-navy-900 p-8 text-white md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl font-bold">Seen something on a US or UK store?</h2>
            <p className="mt-1 text-navy-100/80">Paste the link and get an estimated landed price in KSh.</p>
          </div>
          <Link href="/import" className="btn-gold px-6 py-3"><TruckIcon /> Import Anything</Link>
        </div>
      </section>
    </>
  );
}
