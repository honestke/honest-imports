"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AvailabilityText, ConditionBadge, Flag, SampleTag, VerificationBadge } from "@/components/Badges";
import { HeartIcon } from "@/components/Icons";
import { ProductArt } from "@/components/ProductArt";
import { ProductCard } from "@/components/ProductCard";
import { CostBreakdown, ShippingToggle } from "@/components/Shipping";
import { arrivalWindow, defaultMethod, kes, money } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import type { ShippingMethod } from "@/lib/types";

export function ProductView({ id }: { id: string }) {
  const store = useStore();
  const router = useRouter();
  const p = store.product(id);
  const now = store.now;
  const [method, setMethod] = useState<ShippingMethod | null>(null);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  if (!p) {
    return (
      <div className="container-x py-20 text-center">
        <h1 className="h-section">Product not found</h1>
        <p className="mt-2 text-slate-500">It may have been removed from the catalogue.</p>
        <Link href="/shop" className="btn-primary mt-6">Back to shop</Link>
      </div>
    );
  }
  const m = method ?? defaultMethod(p);
  const air = p.airEligible ? store.price(p, "air") : null;
  const sea = p.seaEligible ? store.price(p, "sea") : null;
  const b = (m === "air" ? air : sea) ?? (air ?? sea)!;
  const loved = store.hydrated && store.wishlist.includes(p.id);
  const cat = store.categories.find((c) => c.id === p.category);
  const related = store.products.filter((x) => x.category === p.category && x.id !== p.id && !x.tags.includes("customer-import")).slice(0, 4);
  const unavailable = p.availability === "Unavailable";

  const specs: [string, string][] = [
    ["Brand", p.brand],
    ["Model", p.model],
    ["Condition", p.condition],
    ...(p.phone
      ? ([
          ["Storage", p.phone.storage],
          ["Colour", p.phone.colour],
          ["Network", p.phone.network],
          ["SIM", p.phone.sim],
          ["Lock status", p.phone.locked],
        ] as [string, string][])
      : []),
    ...Object.entries(p.specs),
    ["Shipping weight", `${p.weightKg} kg`],
    ["Package size", `${p.dimsCm.join(" × ")} cm`],
    ["Source", `${p.retailer} (${p.country === "US" ? "United States" : "United Kingdom"})`],
    ["Seller type", p.sellerType],
    ["Price checked", p.priceCheckedAt],
  ];

  return (
    <div className="container-x py-8">
      <nav className="text-xs text-slate-500" aria-label="Breadcrumb">
        <Link href="/shop" className="hover:underline">Shop</Link> /{" "}
        <Link href={`/shop?cat=${p.category}`} className="hover:underline">{cat?.name ?? p.category}</Link> /{" "}
        <span className="text-slate-700">{p.name}</span>
      </nav>

      <div className="mt-5 grid gap-10 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <ProductArt product={p} size="text-[140px] sm:text-[180px]" className="aspect-square rounded-[26px] border border-slate-200" />
          {p.isSample && (
            <p className="mt-3 text-xs text-slate-500">
              Illustration shown. This is a sample listing; supplier photos are attached when the
              live product feed is connected.
            </p>
          )}
        </div>

        <div>
          <div className="flex flex-wrap gap-1.5">
            <ConditionBadge c={p.condition} />
            <Flag c={p.country} />
            <VerificationBadge p={p} full />
            {p.isSample && <SampleTag />}
          </div>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-navy-900">{p.name}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {p.brand} · Model {p.model} · <AvailabilityText a={p.availability} />
          </p>

          <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 p-4 text-sm">
            <div>
              <div className="text-xs text-slate-500">Supplier price ({p.retailer})</div>
              <div className="text-lg font-bold">{money(p.supplierPrice, p.currency)}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Converted to KSh</div>
              <div className="text-lg font-bold">{kes(b.supplierKes)}</div>
            </div>
          </div>

          <h2 className="mt-6 mb-2 text-sm font-bold text-navy-900">Choose shipping</h2>
          <ShippingToggle value={b.method} onChange={setMethod} air={air} sea={sea} />

          <div className="mt-5 flex items-end justify-between">
            <div>
              <div className="text-xs text-slate-500">Final estimated price, delivered</div>
              <div className="text-3xl font-extrabold text-navy-900">{kes(b.total)}</div>
              <div className="text-sm text-slate-600" suppressHydrationWarning>
                Estimated arrival: <b>{arrivalWindow(b.daysMin, b.daysMax, now)}</b>
              </div>
            </div>
            <label className="text-sm">
              <span className="label">Qty</span>
              <input
                type="number"
                min={1}
                max={20}
                value={qty}
                onChange={(e) => setQty(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                className="input w-20"
              />
            </label>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              className="btn-primary flex-1"
              disabled={unavailable}
              onClick={() => {
                store.addToCart(p.id, b.method, qty);
                setAdded(true);
              }}
            >
              {added ? "✓ Added to cart" : "Add to Cart"}
            </button>
            <button
              className="btn-gold flex-1"
              disabled={unavailable}
              onClick={() => {
                store.addToCart(p.id, b.method, qty);
                router.push("/checkout");
              }}
            >
              Buy Now
            </button>
            <button className="btn-outline" onClick={() => store.toggleWishlist(p.id)} aria-pressed={loved}>
              <HeartIcon width={18} height={18} className={loved ? "fill-red-500 stroke-red-500" : ""} />
              {loved ? "Saved" : "Wishlist"}
            </button>
          </div>
          {added && (
            <Link href="/cart" className="mt-2 inline-block text-sm font-semibold text-navy-700 hover:underline">
              View cart →
            </Link>
          )}

          <div className="mt-6">
            <CostBreakdown b={b} qty={qty} />
          </div>

          <div className="mt-6 rounded-xl border border-slate-200 p-4 text-sm">
            <h3 className="font-bold text-navy-900">Warranty</h3>
            <p className="mt-1 text-slate-600">{p.warranty}</p>
          </div>
        </div>
      </div>

      <section className="mt-12 grid gap-10 lg:grid-cols-2">
        <div>
          <h2 className="text-xl font-bold text-navy-900">Description</h2>
          <p className="mt-3 leading-relaxed text-slate-700">{p.description}</p>
        </div>
        <div>
          <h2 className="text-xl font-bold text-navy-900">Specifications</h2>
          <dl className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
            {specs.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[140px_1fr] gap-3 px-4 py-2.5">
                <dt className="text-slate-500">{k}</dt>
                <dd className="text-slate-800">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {related.length > 0 && (
        <section className="mt-14">
          <h2 className="h-section">You may also like</h2>
          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((r) => <ProductCard key={r.id} p={r} />)}
          </div>
        </section>
      )}
    </div>
  );
}
