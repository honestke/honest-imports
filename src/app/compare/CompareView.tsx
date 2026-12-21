"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ProductArt } from "@/components/ProductArt";
import { isVerifiedStatus } from "@/lib/retailers";
import { defaultMethod, money } from "@/lib/pricing";
import { countryName, fmtDate } from "@/lib/listing";
import { useMoney, useStore } from "@/lib/store";
import { availabilityLabel, type Product } from "@/lib/types";

/** Side-by-side comparison of up to four listed products. Only what each listing states; blanks say so. */
export function CompareView() {
  const kes = useMoney();
  const store = useStore();
  const listed = new Map(store.listed.map((p) => [p.id, p]));
  const items = store.compare.map((id) => listed.get(id)).filter((p): p is Product => !!p);

  if (!store.hydrated || (store.catalogSource !== "server" && !items.length)) return <div className="container-x py-16 text-slate-500">Loading…</div>;
  if (items.length < 2)
    return (
      <div className="container-x py-20 text-center">
        <h1 className="h-section">Compare products</h1>
        <p className="mt-2 text-slate-500">Tick “Compare” on two to four products in the shop to see them side by side.</p>
        <Link href="/shop" className="btn-primary mt-6">Go to the shop</Link>
      </div>
    );

  const landed = (p: Product) => {
    const opts = (["air", "sea"] as const).filter((m) => store.ships(p, m)).map((m) => ({ m, b: store.price(p, m) }));
    if (!opts.length) return <>{kes(store.price(p, defaultMethod(p, store.view)).supplierKes)} <span className="text-xs text-slate-500">+ shipping &amp; import taxes</span></>;
    return (
      <ul>
        {opts.map(({ m, b }) => (
          <li key={m}>
            <b>{kes(b.total)}</b> <span className="text-xs text-slate-500">{store.carrier(m)}, {b.daysMin}–{b.daysMax} days</span>
          </li>
        ))}
      </ul>
    );
  };
  const specKeys = [...new Set(items.flatMap((p) => Object.keys(p.specs)))];
  const none = <span className="text-slate-400">Not stated</span>;
  const rows: [string, (p: Product) => ReactNode][] = [
    ["Price at retailer", (p) => money(p.supplierPrice, p.currency)],
    ["Delivered price (est.)", landed],
    ["Condition", (p) => `${p.condition}${p.grade ? ` · ${p.grade}` : ""}`],
    ["Ships from", (p) => countryName(p.country)],
    ["Retailer", (p) => { const r = store.retailer(p); return <>{p.retailer}<div className="text-xs text-slate-500">{r && isVerifiedStatus(r.status) ? "Verified retailer" : "Retailer not yet verified"}</div></>; }],
    ["Stock", (p) => availabilityLabel(p.availability)],
    ["Warranty", (p) => p.warranty || none],
    ["Price checked", (p) => fmtDate(p.priceCheckedAt)],
    ...specKeys.map((k): [string, (p: Product) => ReactNode] => [k, (p) => p.specs[k] || none]),
  ];

  return (
    <div className="container-x py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="h-section">Compare products</h1>
        <button className="text-sm text-slate-500 underline" onClick={() => store.set("compare", [])}>Clear comparison</button>
      </div>
      <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200">
        <table className="w-full min-w-[640px] table-fixed text-sm">
          <thead>
            <tr>
              <th className="w-40 p-3" />
              {items.map((p) => (
                <th key={p.id} className="p-3 text-left align-top font-normal">
                  <Link href={`/product/${p.id}`}><ProductArt product={p} label={false} sizes="200px" className="aspect-square rounded-lg" /></Link>
                  <Link href={`/product/${p.id}`} className="mt-2 block font-bold text-navy-900 hover:underline">{p.name}</Link>
                  <button className="mt-1 text-xs text-slate-500 underline" onClick={() => store.toggleCompare(p.id)}>Remove</button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, cell]) => (
              <tr key={label} className="border-t border-slate-200 align-top">
                <th scope="row" className="bg-slate-50 p-3 text-left text-xs font-semibold text-slate-600">{label}</th>
                {items.map((p) => <td key={p.id} className="p-3">{cell(p)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-slate-500">Details are as each retailer lists them. Delivered prices are estimates until confirmed at checkout.</p>
    </div>
  );
}
