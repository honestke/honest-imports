"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CheckIcon, PlaneIcon, SearchIcon, ShipIcon, TruckIcon } from "@/components/Icons";
import { Photo, PhotoCredit } from "@/components/Photo";
import { PHOTOS } from "@/data/photos";
import { REP_PHOTOS, repPhotoUrl } from "@/data/productPhotos";
import { ProductGrid } from "@/components/ProductCard";
import { RouteGlobe } from "@/components/RouteGlobe";
import { ratesSet } from "@/lib/pricing";
import { useStore, useMoney } from "@/lib/store";
import { matchesCondition, type Product } from "@/lib/types";

const CATS = [
  { id: "All", label: "All products", photo: PHOTOS.warehouse.id },
  { id: "phones", label: "Phones", photo: REP_PHOTOS["iphone-16-128-uk"].id },
  { id: "computers", label: "Computers", photo: REP_PHOTOS["macbook-air-m4-13-us"].id },
  { id: "electronics", label: "Electronics", photo: REP_PHOTOS["sony-wh1000xm6-uk"].id },
  { id: "gaming", label: "Gaming", photo: REP_PHOTOS["ps5-pro-uk"].id },
  { id: "fashion", label: "Fashion", photo: REP_PHOTOS["nike-af1-us"].id },
  { id: "home", label: "Home & living", photo: REP_PHOTOS["wayfair-sofa-us"].id },
];

const TRUST: [React.ReactNode, string, string][] = [
  [<CheckIcon key="i" width={18} height={18} />, "Clear pricing", "Know the estimate upfront"],
  [<PlaneIcon key="i" width={18} height={18} />, "Flexible shipping", "Air or sea freight options"],
  [<TruckIcon key="i" width={18} height={18} />, "Kenya delivery", "One journey, tracked"],
  [<SearchIcon key="i" width={18} height={18} />, "Personal sourcing", "We help find your item"],
];

const STEPS = [
  ["1", "Choose your product", "Browse or request an item"],
  ["2", "Select freight", "Compare air and sea estimates"],
  ["3", "Confirm your order", "Review final costs before paying"],
  ["4", "Track delivery", "Follow your order to Kenya"],
];

const FAQ = [
  ["Are the prices final?", "Prices are estimates built from the supplier price, the current exchange rate, freight and Kenyan import taxes. We confirm the final amount before your order is placed with the retailer."],
  ["What's the difference between air and sea freight?", "Air is faster (about 1–2 weeks) and best for phones, laptops and small items. Sea takes 5–8 weeks and is cheaper for heavy or bulky goods such as furniture, TVs and appliances."],
  ["Which stores can I shop from?", "Our Shop for me tool recognises 27 US and UK stores, including Amazon, eBay, Best Buy, Currys, Argos and Apple. If a page can't be read automatically, add the details yourself or ask us to quote it."],
  ["Will a US or UK phone work in Kenya?", "We list unlocked phones and show network and SIM/eSIM details on every listing. Note that US iPhone models from the iPhone 14 onwards are eSIM-only."],
  ["Do UK appliances work in Kenya?", "Generally yes — Kenya uses 230–240V with UK-style sockets. US appliances are usually 120V and may need a transformer."],
  ["How do I pay?", "Checkout uses M-Pesa. Your final total is confirmed before we buy from the retailer."],
];

function TrustRow({ items }: { items: (string | React.ReactNode)[][] }) {
  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-3">
      {items.map(([icon, t, s]) => (
        <div key={String(t)} className="flex items-center gap-2 rounded-[14px] border border-slate-200 bg-white px-[9px] py-[11px] sm:gap-3 sm:px-4 sm:py-[15px]">
          <span className="grid h-[35px] w-[35px] shrink-0 place-items-center rounded-[10px] bg-navy-50 text-[17px] text-navy-900">{icon}</span>
          <div>
            <strong className="block text-xs text-navy-900">{t}</strong>
            <small className="mt-0.5 block text-[9px] text-slate-500 sm:text-[10px]">{s}</small>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Home() {
  const kes = useMoney();
  const router = useRouter();
  const { listed: products, price, view: settings, ships, carrier } = useStore();
  const mk = settings.market!;
  const [cat, setCat] = useState("All");
  const [origin, setOrigin] = useState<"All" | "US" | "UK">("All");
  const [cond, setCond] = useState("");
  const [sort, setSort] = useState("featured");
  const [url, setUrl] = useState("");
  const [faqOpen, setFaqOpen] = useState<number | null>(0);

  const cheapest = (p: Product) =>
    Math.min(ships(p, "air") ? price(p, "air").total : Infinity, ships(p, "sea") ? price(p, "sea").total : Infinity);

  const list = useMemo(() => {
    let r = products.filter(
      (p) =>
        !p.tags.includes("customer-import") &&
        p.availability !== "Unavailable" &&
        (cat === "All" || p.category === cat) &&
        (origin === "All" || p.country === origin) &&
        matchesCondition(p.condition, cond),
    );
    if (cat === "All" && sort === "featured") {
      r = [...r].sort((a, b) => Number(b.tags.includes("trending")) - Number(a.tags.includes("trending")));
    }
    if (sort === "low") r = [...r].sort((a, b) => cheapest(a) - cheapest(b));
    if (sort === "high") r = [...r].sort((a, b) => cheapest(b) - cheapest(a));
    return r;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cheapest derives from price
  }, [products, cat, origin, cond, sort, price]);

  const shopHref = `/shop?${new URLSearchParams({
    ...(cat !== "All" ? { cat } : {}),
    ...(origin !== "All" ? { country: origin } : {}),
    ...(cond ? { condition: cond } : {}),
    ...(sort !== "featured" ? { sort } : {}),
  })}`;

  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

  return (
    <>
      <section className="relative isolate overflow-hidden border-b border-slate-200">
        <Photo k="sky" priority className="ken-burns -z-20" />
        {/* soft overlay: white in light mode, deep navy in dark mode */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[linear-gradient(100deg,rgba(255,255,255,.97)_0%,rgba(255,255,255,.93)_42%,rgba(255,255,255,.72)_68%,rgba(240,245,255,.55)_100%)] dark:bg-[linear-gradient(100deg,rgba(12,17,27,.96)_0%,rgba(12,17,27,.9)_45%,rgba(12,17,27,.7)_100%)]"
        />
        {/* gentle aircraft crossing the sky */}
        <div aria-hidden="true" className="drift-x pointer-events-none absolute top-[14%] left-0 -z-10 text-2xl text-[#155eef]/40 dark:text-[#8eb5ff]/40">
          <PlaneIcon width={28} height={28} />
        </div>

        <div className="container-x grid items-center gap-8 py-10 sm:py-14 lg:min-h-[560px] lg:grid-cols-[1.1fr_.9fr] lg:py-16">
          <div className="fade-up">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#e5edff] px-[11px] py-[7px] text-[11px] font-extrabold tracking-[0.7px] text-[#155eef] uppercase dark:bg-[#1b2a4a] dark:text-[#8eb5ff]">
              USA · UK → {mk.name}
            </span>
            <h1 className="mt-[18px] mb-4 max-w-[640px] text-[40px] leading-[1.02] font-extrabold tracking-[-2px] text-navy-900 sm:text-[clamp(44px,5.6vw,66px)] sm:tracking-[-2.8px]">
              Shop the World.<br />
              <span className="bg-[linear-gradient(90deg,#155eef,#3b82f6_55%,#d99a12)] bg-clip-text text-transparent">
                We Deliver to {mk.name}.
              </span>
            </h1>
            <p className="mb-7 max-w-[540px] text-base text-slate-600 sm:text-lg">
              Discover products from the USA and UK, choose your preferred shipping method and let HONEST IMPORTS
              handle the journey.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                className="btn-primary px-6 py-[14px] text-[15px] shadow-[0_10px_24px_-10px_#155eef] hover:shadow-[0_14px_30px_-10px_#155eef]"
                onClick={() => scrollTo("shop")}
              >
                Explore Products&nbsp; →
              </button>
              <Link
                href="/import"
                className="btn border border-slate-200 bg-white px-6 py-[14px] text-[15px] text-navy-900 hover:border-brand"
              >
                Import a Product
              </Link>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
              <span>Prices in {mk.currency === "KES" ? "Kenyan shillings" : mk.currency}</span>
              <span aria-hidden="true">·</span>
              <span>Air or sea freight</span>
              <span aria-hidden="true">·</span>
              <span>M-Pesa checkout</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[460px]">
            <RouteGlobe className="float-y h-auto w-full drop-shadow-[0_30px_40px_rgba(21,94,239,.25)]" />
            <div className="absolute bottom-3 left-0 flex flex-wrap gap-2 text-[11px] font-bold">
              <span className="rounded-full border border-slate-200 bg-white/90 px-3 py-1.5 text-navy-900 backdrop-blur">
                <span className="mr-1 inline-block h-[3px] w-4 rounded bg-[#e0a51c] align-middle" /> Air · ~1–2 weeks
              </span>
              <span className="rounded-full border border-slate-200 bg-white/90 px-3 py-1.5 text-navy-900 backdrop-blur">
                <span className="mr-1 inline-block h-[3px] w-4 rounded border-t-2 border-dotted border-slate-400 align-middle" /> Sea · ~5–8 weeks
              </span>
            </div>
          </div>
        </div>
        <PhotoCredit k="sky" className="absolute right-3 bottom-2 text-slate-500" />
      </section>

      <section className="container-x pt-6 pb-8">
        <TrustRow items={TRUST} />
      </section>

      <section className="container-x scroll-mt-40" id="shop">
        <div className="mb-[18px] flex items-end justify-between gap-[18px]">
          <div>
            <h2 className="h-section">Shop popular picks</h2>
            <p className="mt-1 text-[13px] text-slate-500">
              Estimated landed prices in {mk.currency === "KES" ? "KSh" : mk.currency}, including freight, duties and delivery.
            </p>
          </div>
          <Link href={shopHref} className="shrink-0 text-[13px] font-bold text-brand">
            View all products →
          </Link>
        </div>

        <div className="mb-[42px] grid grid-cols-3 gap-2 sm:gap-3 md:grid-cols-4 lg:grid-cols-7">
          {CATS.map((c) => (
            <button
              key={c.id}
              onClick={() => setCat(c.id)}
              aria-pressed={cat === c.id}
              className={`group relative isolate h-[92px] overflow-hidden rounded-[15px] border-2 text-left transition duration-150 hover:-translate-y-0.5 sm:h-[110px] ${
                cat === c.id ? "-translate-y-0.5 border-brand" : "border-transparent"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- Unsplash CDN resizes */}
              <img src={repPhotoUrl(c.photo, 320)} alt="" loading="lazy" className="absolute inset-0 -z-20 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
              <span aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(16,24,40,0)_30%,rgba(16,24,40,.82))]" />
              <strong className="absolute bottom-2 left-2.5 text-xs text-[#fff] sm:text-[13px]">{c.label}</strong>
            </button>
          ))}
        </div>

        <div className="mb-4 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-wrap gap-2">
            {(["All", "US", "UK"] as const).map((o) => (
              <button key={o} onClick={() => setOrigin(o)} aria-pressed={origin === o} className={`pill ${origin === o ? "pill-active" : ""}`}>
                {o === "All" ? "All origins" : o === "US" ? "United States" : "United Kingdom"}
              </button>
            ))}
            {[
              { v: "", l: "Any condition" },
              { v: "new", l: "Brand new" },
              { v: "refurb", l: "Refurbished" },
            ].map((c) => (
              <button key={c.l} onClick={() => setCond(c.v)} aria-pressed={cond === c.v} className={`pill ${cond === c.v ? "pill-active" : ""}`}>
                {c.l}
              </button>
            ))}
          </div>
          <select
            aria-label="Sort products"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="rounded-[10px] border border-slate-200 bg-white px-3 py-[9px] text-sm text-navy-900"
          >
            <option value="featured">Featured</option>
            <option value="low">Price: low to high</option>
            <option value="high">Price: high to low</option>
          </select>
        </div>

        <ProductGrid items={list.slice(0, 12)} />
        {list.length > 12 && (
          <div className="mt-6 text-center">
            <Link href={shopHref} className="btn-outline">
              See all {list.length} products →
            </Link>
          </div>
        )}
      </section>

      <section className="container-x">
        <div className="relative isolate my-11 grid items-center gap-5 overflow-hidden rounded-[22px] p-[22px] text-[#fff] sm:px-[34px] sm:py-[38px] md:grid-cols-[1fr_auto]">
          <Photo k="port" className="-z-20" sizes="(max-width: 1240px) 100vw, 1240px" />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(95deg,rgba(11,25,60,.92),rgba(11,25,60,.78)_55%,rgba(11,25,60,.45))]" />
          <PhotoCredit k="port" className="absolute right-3 bottom-2 text-[#cbd5e1]" />
          <div>
            <h2 className="mb-[5px] text-[23px] font-bold tracking-[-0.7px] sm:text-[27px]">Too busy to search? Let us shop for you.</h2>
            <p className="text-[13px] text-[#c7d2e5]">
              Tell us what you need and where you found it. Our team can help source the right product.
            </p>
          </div>
          <Link href="/request" className="btn-primary whitespace-nowrap">
            Request a product&nbsp; →
          </Link>
        </div>
      </section>

      <section className="container-x scroll-mt-40" id="import">
        <div className="my-[42px] rounded-[20px] border border-slate-200 bg-white p-6">
          <span className="eyebrow">Personal sourcing</span>
          <h2 className="mt-2 text-[23px] font-bold text-navy-900">Found it somewhere else?</h2>
          <p className="mt-[5px] mb-[17px] text-[13px] text-slate-500">
            Paste a product link from a US or UK store. We&apos;ll read the details, estimate the landed cost with air
            and sea options, or pass it to our sourcing team.
          </p>
          <form
            className="flex flex-col gap-[9px] sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              router.push(`/import?url=${encodeURIComponent(url.trim())}`);
            }}
          >
            <input
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Paste product URL (https://…)"
              aria-label="Product URL"
              className="input min-w-0 flex-1"
            />
            <button className="btn-primary">Get a price&nbsp; →</button>
          </form>
          <div className="mt-[9px] text-[11px] text-slate-500">
            Prices from links are estimates. Final price and availability are confirmed before payment.
          </div>
        </div>
      </section>

      <section className="container-x scroll-mt-40" id="how">
        <div className="mb-[18px]">
          <h2 className="h-section">Simple from start to doorstep</h2>
          <p className="mt-1 text-[13px] text-slate-500">A clear process, with the important details visible along the way.</p>
        </div>
        <TrustRow items={STEPS} />

        <div className="mt-6 grid gap-3 md:grid-cols-2">
          {(["air", "sea"] as const).map((m) => {
            const uk = settings.freight.UK;
            const us = settings.freight.US;
            return (
              <div key={m} className="rounded-[14px] border border-slate-200 bg-white p-5 text-sm">
                <div className="flex items-center justify-between">
                  <strong className="flex items-center gap-1.5 text-navy-900">{m === "air" ? <><PlaneIcon width={16} height={16} /> {carrier("air")} (air)</> : <><ShipIcon width={16} height={16} /> {carrier("sea")} (sea)</>}</strong>
                  <span className="rounded-full bg-navy-50 px-2.5 py-1 text-[11px] text-slate-500">
                    {m === "air"
                      ? `${Math.min(uk.airDaysMin, us.airDaysMin)}–${Math.max(uk.airDaysMax, us.airDaysMax)} days`
                      : `${Math.min(uk.seaDaysMin, us.seaDaysMin)}–${Math.max(uk.seaDaysMax, us.seaDaysMax)} days`}
                  </span>
                </div>
                <p className="mt-2 text-[13px] text-slate-500">
                  {m === "air"
                    ? `Fastest. Best for phones, laptops and small items. Charged on actual or volumetric weight${ratesSet(settings, "air") ? ` — from ${kes(uk.airPerKg)}/kg (UK), ${kes(us.airPerKg)}/kg (US)` : "; rates being set up"}.`
                    : `Lowest cost for heavy and bulky goods. Shared container (LCL) for individual orders; full container (FCL) for business customers by quote.${ratesSet(settings, "sea") ? "" : " Rates being set up."}`}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <section id="faq" className="container-x mt-12 scroll-mt-40">
        <h2 className="h-section mb-[18px]">Frequently asked questions</h2>
        <div className="divide-y divide-slate-200 rounded-[17px] border border-slate-200 bg-white">
          {FAQ.map(([q, a], i) => (
            <div key={q}>
              <button
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold text-navy-900"
                onClick={() => setFaqOpen(faqOpen === i ? null : i)}
                aria-expanded={faqOpen === i}
              >
                {q}
                <span className="text-xl text-slate-400">{faqOpen === i ? "−" : "+"}</span>
              </button>
              {faqOpen === i && <p className="fade-up px-5 pb-5 text-[13px] text-slate-500">{a}</p>}
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
