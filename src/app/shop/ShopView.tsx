"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { LiveRetailerSearch } from "@/components/LiveRetailerSearch";
import { ProductGrid } from "@/components/ProductCard";
import { useStore } from "@/lib/store";
import type { Product } from "@/lib/types";

type Filters = {
  q: string;
  cat: string;
  sub: string;
  brand: string;
  country: string;
  condition: string;
  ship: string;
  avail: string;
  min: string;
  max: string;
  tag: string;
  sort: string;
};

const CONDITIONS = ["Brand New", "Open Box", "Refurbished", "Used"];
const AVAILS = ["In Stock", "Limited", "On Request", "Unavailable"];

function Inner({ init }: { init: Filters }) {
  const { products, categories, source, price, ships, carrier } = useStore();
  const [f, setF] = useState<Filters>(init);
  const [showFilters, setShowFilters] = useState(false);
  const upd = (k: keyof Filters) => (e: { target: { value: string } }) =>
    setF((x) => ({ ...x, [k]: e.target.value, ...(k === "cat" ? { sub: "" } : {}) }));

  const cheapest = (p: Product) =>
    Math.min(
      ships(p, "air") ? price(p, "air").total : Infinity,
      ships(p, "sea") ? price(p, "sea").total : Infinity,
    );

  const brands = useMemo(() => [...new Set(products.map((p) => p.brand))].sort(), [products]);
  const subs = categories.find((c) => c.id === f.cat)?.subcategories ?? [];

  const items = useMemo(() => {
    const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
    const country = f.country || (source === "ALL" ? "" : source);
    let r = products.filter((p) => {
      if (p.tags.includes("customer-import")) return false;
      const hay = `${p.name} ${p.brand} ${p.model} ${p.subcategory} ${p.category} ${p.retailer}`.toLowerCase();
      if (words.some((w) => !hay.includes(w))) return false;
      if (f.cat && p.category !== f.cat && !(f.cat === "electronics" && p.category === "phones")) return false;
      if (f.sub && p.subcategory !== f.sub) return false;
      if (f.brand && p.brand !== f.brand) return false;
      if (country && p.country !== country) return false;
      if (f.condition === "new" && p.condition !== "Brand New") return false;
      if (f.condition === "refurb" && p.condition === "Brand New") return false;
      if (CONDITIONS.includes(f.condition) && p.condition !== f.condition) return false;
      if (f.ship === "air" && !ships(p, "air")) return false;
      if (f.ship === "sea" && !p.seaEligible) return false;
      if (f.avail && p.availability !== f.avail) return false;
      if (f.tag && !p.tags.includes(f.tag)) return false;
      const c = cheapest(p);
      if (f.min && c < Number(f.min)) return false;
      if (f.max && c > Number(f.max)) return false;
      return true;
    });
    if (f.sort === "low") r = [...r].sort((a, b) => cheapest(a) - cheapest(b));
    if (f.sort === "high") r = [...r].sort((a, b) => cheapest(b) - cheapest(a));
    if (f.sort === "new") r = [...r].sort((a, b) => b.addedAt.localeCompare(a.addedAt));
    return r;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cheapest derives from price
  }, [products, f, source, price]);

  const title = f.q
    ? `Results for “${f.q}”`
    : (categories.find((c) => c.id === f.cat)?.name ?? (f.tag === "trending" ? "Trending Products" : "Shop All"));

  const sel = "input py-2";
  return (
    <div className="container-x py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h-section">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {items.length} product{items.length === 1 ? "" : "s"} · prices are estimated landed costs in KSh
          </p>
        </div>
        <div className="flex gap-2">
          <button className="btn-outline lg:hidden" onClick={() => setShowFilters((s) => !s)}>
            Filters
          </button>
          <select aria-label="Sort" value={f.sort} onChange={upd("sort")} className="input w-auto py-2">
            <option value="">Sort: Featured</option>
            <option value="low">Price: low to high</option>
            <option value="high">Price: high to low</option>
            <option value="new">Newest</option>
          </select>
        </div>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[240px_1fr]">
        <aside className={`${showFilters ? "block" : "hidden"} space-y-4 lg:block`} aria-label="Filters">
          <div>
            <label className="label" htmlFor="f-q">Search</label>
            <input id="f-q" className={sel} value={f.q} onChange={upd("q")} placeholder="Name, brand, model…" />
          </div>
          <div>
            <label className="label" htmlFor="f-cat">Category</label>
            <select id="f-cat" className={sel} value={f.cat} onChange={upd("cat")}>
              <option value="">All categories</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          {subs.length > 1 && (
            <div>
              <label className="label" htmlFor="f-sub">Type</label>
              <select id="f-sub" className={sel} value={f.sub} onChange={upd("sub")}>
                <option value="">All types</option>
                {subs.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
          )}
          <div>
            <label className="label" htmlFor="f-brand">Brand</label>
            <select id="f-brand" className={sel} value={f.brand} onChange={upd("brand")}>
              <option value="">All brands</option>
              {brands.map((b) => <option key={b}>{b}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="f-country">Source country</label>
            <select id="f-country" className={sel} value={f.country} onChange={upd("country")}>
              <option value="">{source === "ALL" ? "US + UK" : `Header setting (${source})`}</option>
              <option value="US">United States</option>
              <option value="UK">United Kingdom</option>
            </select>
          </div>
          <div>
            <span className="label">Price range (KSh, landed)</span>
            <div className="flex gap-2">
              <input aria-label="Minimum price" className={sel} inputMode="numeric" placeholder="Min" value={f.min} onChange={upd("min")} />
              <input aria-label="Maximum price" className={sel} inputMode="numeric" placeholder="Max" value={f.max} onChange={upd("max")} />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="f-cond">Condition</label>
            <select id="f-cond" className={sel} value={f.condition} onChange={upd("condition")}>
              <option value="">Any condition</option>
              <option value="new">New only</option>
              <option value="refurb">Refurbished, open box or used</option>
              {CONDITIONS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="f-ship">Shipping</label>
            <select id="f-ship" className={sel} value={f.ship} onChange={upd("ship")}>
              <option value="">Air or sea</option>
              <option value="air">{carrier("air")} (air) available</option>
              <option value="sea">{carrier("sea")} (sea) available</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="f-avail">Availability</label>
            <select id="f-avail" className={sel} value={f.avail} onChange={upd("avail")}>
              <option value="">Any</option>
              {AVAILS.map((a) => <option key={a}>{a}</option>)}
            </select>
          </div>
          <button
            className="btn-outline w-full"
            onClick={() => setF({ q: "", cat: "", sub: "", brand: "", country: "", condition: "", ship: "", avail: "", min: "", max: "", tag: "", sort: "" })}
          >
            Clear filters
          </button>
        </aside>
        <div className="min-w-0">
          <ProductGrid items={items} />
          {f.q.trim().length >= 2 && <LiveRetailerSearch q={f.q.trim()} />}
        </div>
      </div>
    </div>
  );
}

export function ShopView() {
  const sp = useSearchParams();
  const g = (k: string) => sp.get(k) ?? "";
  const init: Filters = {
    q: g("q"),
    cat: g("cat"),
    sub: g("sub"),
    brand: g("brand"),
    country: g("country"),
    condition: g("condition"),
    ship: g("ship"),
    avail: g("avail"),
    min: g("min"),
    max: g("max"),
    tag: g("tag"),
    sort: g("sort"),
  };
  // Re-initialise when the URL changes (header search, nav links).
  return <Inner key={sp.toString()} init={init} />;
}
