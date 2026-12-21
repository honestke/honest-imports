"use client";
/* eslint-disable @next/next/no-img-element -- seller photos come from retailer CDNs */

import Link from "next/link";
import { useState } from "react";
import { money } from "@/lib/pricing";
import { useStore, useMoney } from "@/lib/store";

interface Offer {
  supplierId: string;
  retailer: string;
  country: "US" | "UK";
  externalId: string;
  title: string;
  price: number;
  currency: "USD" | "GBP";
  condition: string;
  conditionDetail?: string;
  grade?: string;
  stock: "in_stock" | "limited" | "out_of_stock" | "unknown";
  images: string[];
  url: string;
  seller?: { name: string; feedbackPct?: number; feedbackCount?: number };
  fetchedAt: string;
}

interface Result {
  ok: boolean;
  reason?: string;
  fetchedAt?: string;
  searched?: { id: string; name: string; ok: boolean; count: number }[];
  offers?: Offer[];
}

const STOCK = { in_stock: "In stock", limited: "Limited stock", out_of_stock: "Out of stock", unknown: "Stock not reported" };

/**
 * Searches connected retailer APIs on demand (not on every keystroke, to
 * respect their quotas). Shows only what the retailers returned, with the
 * retailer's own photos and the time it was fetched.
 */
export function LiveRetailerSearch({ q }: { q: string }) {
  const kes = useMoney();
  const { view: settings } = useStore();
  const [res, setRes] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [cond, setCond] = useState("");

  const run = async () => {
    setBusy(true);
    try {
      const r = await fetch(`/api/suppliers/search?${new URLSearchParams({ q, ...(cond ? { condition: cond } : {}) })}`);
      setRes(await r.json());
    } catch {
      setRes({ ok: false, reason: "Could not reach the server." });
    } finally {
      setBusy(false);
    }
  };

  const fx = (o: Offer) => o.price * (o.currency === "USD" ? settings.usdToKes : settings.gbpToKes);
  const searched = res?.searched ?? [];

  return (
    <section className="mt-10 rounded-[20px] border border-slate-200 bg-white p-5" aria-labelledby="live-h">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="live-h" className="text-lg font-extrabold text-navy-900">Search retailers live for “{q}”</h2>
          <p className="text-xs text-slate-500">Current listings straight from connected retailers, with the sellers&apos; own photos.</p>
        </div>
        <div className="flex gap-2">
          <select aria-label="Condition" className="input w-auto py-2 text-sm" value={cond} onChange={(e) => setCond(e.target.value)}>
            <option value="">Any condition</option>
            <option value="new">New</option>
            <option value="refurbished">Refurbished</option>
            <option value="used">Used</option>
          </select>
          <button className="btn-primary" onClick={() => void run()} disabled={busy || q.trim().length < 2}>
            {busy ? "Searching…" : "Search live"}
          </button>
        </div>
      </div>

      {res && !res.ok && <p className="mt-4 text-sm text-red-700">{res.reason}</p>}
      {res?.ok && !searched.length && (
        <p className="mt-4 rounded-lg bg-navy-50 px-4 py-3 text-sm text-slate-600">
          No retailer is connected for live search yet, so there are no live results. You can still{" "}
          <Link href={`/request?${new URLSearchParams({ name: q })}`} className="font-semibold text-brand underline">
            ask us to source it
          </Link>
          .
        </p>
      )}
      {res?.ok && searched.length > 0 && (
        <>
          <p className="mt-4 text-xs text-slate-500">
            Searched {searched.map((s) => `${s.name}${s.ok ? ` (${s.count})` : " (unavailable)"}`).join(", ")} at{" "}
            {res.fetchedAt?.slice(11, 16)} UTC. Other retailers are not connected and were not searched.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {res.offers!.map((o) => (
              <article key={`${o.supplierId}-${o.externalId}`} className="flex flex-col overflow-hidden rounded-[15px] border border-slate-200">
                <div className="grid h-40 place-items-center bg-[#fff]">
                  {o.images[0] ? (
                    <img src={o.images[0]} alt={o.title} loading="lazy" className="h-full w-full object-contain p-3" />
                  ) : (
                    <span className="text-xs text-slate-400">No photo from seller</span>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-3 text-xs">
                  <div className="mb-1 flex flex-wrap gap-1">
                    <span className="rounded-full bg-navy-50 px-2 py-0.5 font-semibold text-navy-900">{o.retailer}</span>
                    <span className={`rounded-full px-2 py-0.5 font-semibold ${o.condition === "Brand New" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>
                      {o.grade ? `${o.condition} · ${o.grade}` : o.conditionDetail ?? o.condition}
                    </span>
                  </div>
                  <h3 className="line-clamp-2 font-semibold text-navy-900">{o.title}</h3>
                  <div className="mt-2 text-base font-extrabold text-navy-900">{money(o.price, o.currency)}</div>
                  <div className="text-slate-500">≈ {kes(Math.round(fx(o)))} item only, before shipping and duty</div>
                  <div className="mt-1 text-slate-500">
                    {STOCK[o.stock]}
                    {o.seller && ` · seller ${o.seller.name}${o.seller.feedbackPct != null ? ` (${o.seller.feedbackPct}% positive)` : ""}`}
                  </div>
                  <div className="mt-auto flex gap-1.5 pt-3">
                    <a href={o.url} target="_blank" rel="noreferrer" className="btn-outline flex-1 justify-center px-2 py-1.5 text-[11px]">
                      View listing
                    </a>
                    <Link
                      href={`/request?${new URLSearchParams({ url: o.url, name: o.title, country: o.country })}`}
                      className="btn-primary flex-1 justify-center px-2 py-1.5 text-[11px]"
                    >
                      Get landed quote
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
          {!res.offers!.length && <p className="mt-3 text-sm text-slate-500">The connected retailers returned no matching listings.</p>}
        </>
      )}
    </section>
  );
}
