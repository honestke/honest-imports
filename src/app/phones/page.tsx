"use client";

import Link from "next/link";
import { useState } from "react";
import { ConditionBadge, Flag, SampleTag, VerificationBadge } from "@/components/Badges";
import { ProductArt } from "@/components/ProductArt";
import { defaultMethod, money } from "@/lib/pricing";
import { isVerifiedStatus } from "@/lib/retailers";
import { CONDITION_FILTERS, matchesCondition } from "@/lib/types";
import { useStore, useMoney } from "@/lib/store";

const LEVELS = [
  ["Official Manufacturer", "Bought directly from Apple, Samsung, Google and other brand stores."],
  ["Authorized Retailer", "Bought from retailers the manufacturer authorises, such as Best Buy, Currys or B&H."],
  ["Verified Marketplace Seller", "A marketplace seller our team has checked (history, ratings, returns)."],
  ["Unverified Seller", "Not checked yet. Shown for transparency — buy with this in mind."],
];

export default function PhonesPage() {
  const kes = useMoney();
  const { listed: products, source, price, addToCart, settings, ships, carrier, retailer } = useStore();
  const [brand, setBrand] = useState("");
  const [cond, setCond] = useState("");
  const phones = products.filter(
    (p) =>
      p.category === "phones" &&
      (source === "ALL" || p.country === source) &&
      (!brand || p.brand === brand) &&
      matchesCondition(p.condition, cond),
  );
  const brands = [...new Set(products.filter((p) => p.category === "phones").map((p) => p.brand))];

  return (
    <div className="container-x py-10">
      <h1 className="h-section">New &amp; Verified Phones</h1>
      <p className="mt-2 max-w-2xl text-slate-600">
        Unlocked smartphones sourced from manufacturers and authorised retailers in the US and UK.
        Every listing states its exact condition — refurbished and used phones are never sold as new.
      </p>

      <div className="mt-6 grid gap-3 md:grid-cols-4">
        {LEVELS.map(([t, d]) => (
          <div key={t} className="card p-4">
            <div className="text-sm font-bold text-navy-900">{t}</div>
            <p className="mt-1 text-xs text-slate-600">{d}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-slate-500">
        The navy <b>Verified</b> badge only appears after our team has checked the source and seller
        for that listing. Others show &quot;verification pending&quot;.
      </p>

      <div className="mt-8 flex flex-wrap gap-2">
        <select aria-label="Brand" className="input w-auto py-2" value={brand} onChange={(e) => setBrand(e.target.value)}>
          <option value="">All brands</option>
          {brands.map((b) => <option key={b}>{b}</option>)}
        </select>
        <select aria-label="Condition" className="input w-auto py-2" value={cond} onChange={(e) => setCond(e.target.value)}>
          {CONDITION_FILTERS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </div>

      <div className="mt-6 space-y-4">
        {phones.map((p) => {
          const m = defaultMethod(p, settings);
          const air = ships(p, m) ? price(p, m) : null;
          return (
            <article key={p.id} className="card grid gap-5 p-4 md:grid-cols-[160px_1fr_220px]">
              <Link href={`/product/${p.id}`}>
                <ProductArt product={p} label={false} sizes="96px" className="aspect-square rounded-lg" />
              </Link>
              <div>
                <div className="flex flex-wrap gap-1">
                  <ConditionBadge c={p.condition} />
                  <Flag c={p.country} />
                  <VerificationBadge p={p} full retailerVerified={!!retailer(p) && isVerifiedStatus(retailer(p)!.status)} />
                  {p.isSample && <SampleTag />}
                </div>
                <Link href={`/product/${p.id}`} className="mt-2 block text-lg font-bold text-navy-900 hover:underline">
                  {p.name} · {p.phone?.storage} · {p.phone?.colour}
                </Link>
                <dl className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                  {[
                    ["Model", p.model],
                    ["Network", p.phone?.network],
                    ["SIM", p.phone?.sim],
                    ["Lock status", p.phone?.locked],
                    ["Warranty", p.warranty],
                    ["Source", p.retailer],
                  ].map(([k, v]) => (
                    <div key={k} className="flex gap-2">
                      <dt className="w-24 shrink-0 text-slate-500">{k}</dt>
                      <dd className="text-slate-800">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="flex flex-col justify-between gap-3 rounded-lg bg-navy-50 p-4">
                <div>
                  <div className="text-xs text-slate-500">Supplier price</div>
                  <div className="font-semibold">{money(p.supplierPrice, p.currency)}</div>
                  <div className="mt-2 text-xs text-slate-500">{air ? `Final delivered price (${carrier(m)}, est.)` : `Item price${p.isSample ? " (sample)" : ""}`}</div>
                  <div className="text-2xl font-extrabold text-navy-900">{air ? kes(air.total) : kes(price(p, "air").supplierKes)}</div>
                  <div className="text-xs text-slate-500">{air ? `${air.daysMin}–${air.daysMax} days` : "+ shipping & import taxes, added in your quote"}</div>
                </div>
                <button className="btn-primary" onClick={() => addToCart(p.id, m)} disabled={p.availability === "Unavailable" || !air}>
                  Add to cart
                </button>
              </div>
            </article>
          );
        })}
        {!phones.length && <p className="text-slate-500">No phones match these filters.</p>}
      </div>
    </div>
  );
}
