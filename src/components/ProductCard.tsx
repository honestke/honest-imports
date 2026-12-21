"use client";

import Link from "next/link";
import { defaultMethod, money } from "@/lib/pricing";
import { isVerifiedStatus } from "@/lib/retailers";
import { useStore, useMoney } from "@/lib/store";
import { type Condition, type Product, availabilityLabel } from "@/lib/types";
import { HeartIcon, PlaneIcon, ShipIcon } from "./Icons";
import { ProductArt } from "./ProductArt";

const COND: Record<Condition, string> = {
  "Brand New": "bg-[#e7f8ef] text-[#087443]",
  "Open Box": "bg-[#e0f2fe] text-[#0369a1]",
  Refurbished: "bg-[#fef3c7] text-[#92400e]",
  "Certified Refurbished": "bg-[#fef3c7] text-[#92400e]",
  "Manufacturer Refurbished": "bg-[#fef3c7] text-[#92400e]",
  Used: "bg-[#eef0f3] text-[#475467]",
};

export function ProductCard({ p }: { p: Product }) {
  const kes = useMoney();
  const { price, ships, carrier, settings, view, addToCart, toggleWishlist, wishlist, hydrated, retailer, compare, toggleCompare } = useStore();
  const comparing = hydrated && compare.includes(p.id);
  const rt = retailer(p);
  const air = ships(p, "air") ? price(p, "air") : null;
  const sea = ships(p, "sea") ? price(p, "sea") : null;
  const from = Math.min(air?.total ?? Infinity, sea?.total ?? Infinity);
  const loved = hydrated && wishlist.includes(p.id);

  return (
    <article className="group min-w-0 overflow-hidden rounded-[17px] border border-slate-200 bg-white transition duration-200 hover:-translate-y-[3px] hover:shadow-soft">
      <Link href={`/product/${p.id}`} className="relative block" aria-label={p.name}>
        <ProductArt product={p} className="h-[145px] sm:h-[190px] [&_.art]:group-hover:scale-[1.05]" />
        <span className="absolute top-3 left-3 rounded-full border border-slate-200 bg-white px-2 py-[5px] text-[10px] font-bold text-navy-900">
          {p.country === "US" ? "USA" : "UK"}
        </span>
        <span className={`absolute top-3 right-3 rounded-full px-2 py-[5px] text-[10px] font-bold ${COND[p.condition]}`}>{p.condition}</span>
      </Link>
      <div className="p-[11px] sm:p-[15px]">
        <div className="mb-1 truncate text-[10px] text-slate-500 sm:text-[11px]">
          {p.retailer}
          {rt && isVerifiedStatus(rt.status) ? <span className="ml-1 font-semibold text-navy-900">· Verified retailer</span> : <span className="ml-1">· retailer not yet verified</span>}
          {p.grade && <span className="ml-1">· {p.grade}</span>}
        </div>
        <h3 className="mb-[7px] line-clamp-2 min-h-[34px] text-xs leading-[1.35] font-bold sm:min-h-[38px] sm:text-sm">
          <Link href={`/product/${p.id}`} className="text-navy-900 hover:text-brand">
            {p.name}
          </Link>
        </h3>
        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
          <span className="truncate">
            {p.retailer}
            {p.isSample ? " · Sample listing" : ""}
            {p.verifiedAt ? " · Verified" : ""}
          </span>
          <button
            onClick={() => toggleWishlist(p.id)}
            aria-label={loved ? "Remove from wishlist" : "Add to wishlist"}
            aria-pressed={loved}
            className={`shrink-0 text-sm ${loved ? "text-[#e11d48]" : "hover:text-brand"}`}
          >
            <HeartIcon width={16} height={16} className={loved ? "fill-[#e11d48]" : ""} />
          </button>
        </div>
        <div className="mt-3 text-[16px] font-extrabold tracking-[-0.5px] text-navy-900 sm:text-[19px]">
          {Number.isFinite(from) ? kes(from) : kes(price(p, defaultMethod(p, view)).supplierKes)}
        </div>
        <div className="text-[10px] text-slate-500 sm:text-[11px]">
          {Number.isFinite(from) ? "Est. landed" : "Item price + shipping & taxes"}
          {p.isSample ? " · sample price" : ""} · supplier {money(p.supplierPrice, p.currency)}
          {p.availability !== "In Stock" && <> · <span className="font-semibold text-[#b54708]">{availabilityLabel(p.availability)}</span></>}
        </div>
        <div className="my-[10px] mb-3 flex flex-wrap gap-1.5">
          {air && (
            <span className="rounded-[7px] bg-navy-50 px-[7px] py-[5px] text-[10px] text-slate-500" title={`${carrier("air")}: ${kes(air.total)}`}>
              <PlaneIcon width={11} height={11} className="mr-0.5 inline" /> {carrier("air")} {air.daysMin}–{air.daysMax} days
            </span>
          )}
          {sea && (
            <span className="rounded-[7px] bg-navy-50 px-[7px] py-[5px] text-[10px] text-slate-500" title={`${carrier("sea")}: ${kes(sea.total)}`}>
              <ShipIcon width={11} height={11} className="mr-0.5 inline" /> {carrier("sea")} {sea.daysMin}–{sea.daysMax} days
            </span>
          )}
        </div>
        <div className="flex gap-[7px]">
          <Link
            href={`/product/${p.id}`}
            className="flex flex-1 items-center justify-center rounded-[9px] border border-slate-200 bg-white px-2 py-[9px] text-[11px] font-bold text-navy-900 hover:border-brand"
          >
            Details
          </Link>
          <button
            className="flex-1 rounded-[9px] bg-brand px-2 py-[9px] text-[11px] font-bold text-[#fff] hover:bg-brand-dark disabled:opacity-50"
            disabled={p.availability === "Unavailable" || (!air && !sea)}
            title={!air && !sea ? "Shipping rates not set yet" : undefined}
            onClick={() => addToCart(p.id, defaultMethod(p, settings))}
          >
            Add to bag
          </button>
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
          <label className="flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" checked={comparing} onChange={() => toggleCompare(p.id)} aria-label={`Compare ${p.name}`} /> Compare
          </label>
          {comparing && compare.length > 1 && <Link href="/compare" className="font-semibold text-brand hover:underline">Compare {compare.length} →</Link>}
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ items }: { items: Product[] }) {
  const { catalogSource } = useStore();
  if (!items.length && catalogSource !== "server")
    return <p className="col-span-full p-[45px] text-center text-slate-500">Loading products…</p>;
  if (!items.length)
    return (
      <p className="col-span-full rounded-2xl border border-dashed border-slate-200 p-[45px] text-center text-slate-500">
        No products match those filters. Try another search or category.
      </p>
    );
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
      {items.map((p) => (
        <ProductCard key={p.id} p={p} />
      ))}
    </div>
  );
}
