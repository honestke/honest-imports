"use client";

import Link from "next/link";
import { arrivalWindow, defaultMethod, kes, money } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import type { Product } from "@/lib/types";
import { AvailabilityText, ConditionBadge, Flag, SampleTag, VerificationBadge } from "./Badges";
import { HeartIcon, PlaneIcon, ShipIcon } from "./Icons";
import { ProductArt } from "./ProductArt";

export function ProductCard({ p }: { p: Product }) {
  const { price, addToCart, toggleWishlist, wishlist, hydrated, settings, now } = useStore();
  const air = p.airEligible ? price(p, "air") : null;
  const sea = p.seaEligible ? price(p, "sea") : null;
  const best = air ?? sea!;
  const loved = hydrated && wishlist.includes(p.id);
  const supplierKes =
    p.supplierPrice * (p.currency === "USD" ? settings.usdToKes : settings.gbpToKes) * (1 + settings.fxBufferPct / 100);

  return (
    <article className="group card flex flex-col overflow-hidden transition-shadow hover:shadow-lg hover:shadow-navy-900/5">
      <div className="relative">
        <Link href={`/product/${p.id}`} aria-label={p.name}>
          <ProductArt product={p} className="aspect-[4/3] transition-transform duration-300 group-hover:scale-[1.02]" />
        </Link>
        <div className="absolute top-2 left-2 flex flex-wrap gap-1">
          <ConditionBadge c={p.condition} />
          <Flag c={p.country} />
        </div>
        <button
          onClick={() => toggleWishlist(p.id)}
          aria-label={loved ? "Remove from wishlist" : "Add to wishlist"}
          aria-pressed={loved}
          className="absolute top-2 right-2 grid h-8 w-8 place-items-center rounded-full bg-white/90 shadow-sm hover:bg-white"
        >
          <HeartIcon width={16} height={16} className={loved ? "fill-red-500 stroke-red-500" : ""} />
        </button>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
          <span className="truncate">
            {p.brand} · {p.model}
          </span>
          <AvailabilityText a={p.availability} />
        </div>
        <Link href={`/product/${p.id}`} className="mt-1 line-clamp-2 min-h-10 text-sm font-bold text-navy-900 hover:underline">
          {p.name}
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-1">
          <VerificationBadge p={p} />
          {p.isSample && <SampleTag />}
        </div>
        <dl className="mt-3 space-y-0.5 text-xs text-slate-600">
          <div className="flex justify-between">
            <dt className="truncate">Supplier · {p.retailer}</dt>
            <dd className="font-medium text-slate-800">{money(p.supplierPrice, p.currency)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Converted to KSh</dt>
            <dd className="font-medium text-slate-800">{kes(supplierKes)}</dd>
          </div>
        </dl>
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
          <div className={`rounded-lg border p-2 ${air ? "border-slate-200" : "border-dashed border-slate-200 text-slate-400"}`}>
            <div className="flex items-center gap-1 font-semibold"><PlaneIcon width={14} height={14} /> Air</div>
            <div className="mt-0.5 font-bold whitespace-nowrap text-navy-900">{air ? kes(air.total) : "Not available"}</div>
            {air && <div className="text-[11px] text-slate-500">{air.daysMin}–{air.daysMax} days</div>}
          </div>
          <div className={`rounded-lg border p-2 ${sea ? "border-slate-200" : "border-dashed border-slate-200 text-slate-400"}`}>
            <div className="flex items-center gap-1 font-semibold"><ShipIcon width={14} height={14} /> Sea</div>
            <div className="mt-0.5 font-bold whitespace-nowrap text-navy-900">{sea ? kes(sea.total) : "Not available"}</div>
            {sea && <div className="text-[11px] text-slate-500">{sea.daysMin}–{sea.daysMax} days</div>}
          </div>
        </div>
        <div className="mt-3 flex items-end justify-between gap-2 border-t border-slate-100 pt-3">
          <div>
            <div className="text-[11px] text-slate-500">Est. landed in Kenya from</div>
            <div className="text-lg font-extrabold text-navy-900">{kes(Math.min(air?.total ?? Infinity, sea?.total ?? Infinity))}</div>
            <div className="text-[11px] text-slate-500" suppressHydrationWarning>
              Arrives ~{arrivalWindow(best.daysMin, best.daysMax, now)}
            </div>
          </div>
          <button
            className="btn-primary px-3 py-2"
            disabled={p.availability === "Unavailable"}
            onClick={() => addToCart(p.id, defaultMethod(p))}
          >
            Add
          </button>
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ items }: { items: Product[] }) {
  if (!items.length)
    return <p className="rounded-xl border border-dashed p-10 text-center text-slate-500">No products match.</p>;
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {items.map((p) => (
        <ProductCard key={p.id} p={p} />
      ))}
    </div>
  );
}
