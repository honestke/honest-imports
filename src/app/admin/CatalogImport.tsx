"use client";

import { useCallback, useEffect, useState } from "react";
import { money } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import { useAdmin } from "./AdminContext";

interface Offer {
  supplierId: string;
  retailer: string;
  externalId: string;
  title: string;
  price: number;
  currency: "USD" | "GBP";
  condition: string;
  grade?: string;
  stock: string;
  images: string[];
  url: string;
  colour?: string;
  size?: string;
}
interface Run {
  at: string;
  feeds: { id: string; name: string; ok: boolean; message: string }[];
  sources: { id: string; name: string; checked: number; updated: number; gone: number; errors: number; skipped?: string }[];
  linked: number;
  durationMs: number;
}

const when = (iso: string) => `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;

/** Import products from connected retailers (feeds or APIs) into the catalogue. */
export function ImportFromRetailers() {
  const store = useStore();
  const { call } = useAdmin();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [searched, setSearched] = useState<{ name: string; ok: boolean; count: number }[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [category, setCategory] = useState(store.categories[0]?.id ?? "electronics");
  const [customsClass, setCustomsClass] = useState("general");
  const [msg, setMsg] = useState("");
  const cat = store.categories.find((c) => c.id === category);
  const [sub, setSub] = useState("");
  const key = (o: Offer) => `${o.supplierId}|${o.externalId}`;

  async function search(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const r = await fetch(`/api/suppliers/search?q=${encodeURIComponent(q)}`);
      const j = await r.json();
      if (!j.ok) throw new Error(j.reason);
      setOffers(j.offers);
      setSearched(j.searched);
      setPicked(new Set());
    } catch (err) {
      setMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function importPicked() {
    const chosen = offers.filter((o) => picked.has(key(o)));
    const bySource = new Map<string, string[]>();
    chosen.forEach((o) => bySource.set(o.supplierId, [...(bySource.get(o.supplierId) ?? []), o.externalId]));
    setBusy(true);
    let added = 0;
    let existing = 0;
    let failed = 0;
    try {
      for (const [supplierId, ids] of bySource) {
        const j = await call<{ added: number; existing: number; failed: string[] }>("/api/admin/catalog/import", {
          method: "POST",
          body: JSON.stringify({ supplierId, ids, category, subcategory: sub || cat?.subcategories[0] || "", customsClass }),
        });
        added += j.added;
        existing += j.existing;
        failed += j.failed.length;
      }
      await store.reloadCatalog();
      setMsg(
        `${added} imported${existing ? `, ${existing} already in the catalogue` : ""}${failed ? `, ${failed} could not be fetched` : ""}. ` +
          "Add each product's weight and size in Products before shipping can be priced.",
      );
      setPicked(new Set());
    } catch (err) {
      setMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card space-y-3 p-5 text-sm">
      <div>
        <h3 className="font-bold text-navy-900">Import products from connected retailers</h3>
        <p className="mt-1 text-slate-600">
          Searches only retailers whose product feed or API is connected. Imported products copy the retailer&apos;s title, price,
          condition, stock, photos and link, and stay linked so the daily sync keeps them current. Weight and size are not in retailer
          data, so fill them in before shipping can be priced.
        </p>
      </div>
      <form onSubmit={search} className="flex gap-2">
        <input className="input py-2" placeholder="e.g. iPhone 16 Pro" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search connected retailers" minLength={2} required />
        <button className="btn-outline" disabled={busy}>{busy ? "Searching…" : "Search"}</button>
      </form>
      {searched && !searched.length && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">
          No retailer is connected yet, so there is nothing to import. Connect a product feed or API under Retailer integrations first.
        </p>
      )}
      {searched && searched.length > 0 && (
        <p className="text-xs text-slate-500">Searched: {searched.map((s) => `${s.name} (${s.ok ? s.count : "failed"})`).join(", ")}</p>
      )}
      {offers.length > 0 && (
        <>
          <ul className="max-h-96 divide-y overflow-y-auto rounded-lg border">
            {offers.map((o) => (
              <li key={key(o)} className="flex items-center gap-3 p-2">
                <input
                  type="checkbox"
                  aria-label={`Select ${o.title}`}
                  checked={picked.has(key(o))}
                  onChange={(e) => setPicked((s) => { const n = new Set(s); if (e.target.checked) n.add(key(o)); else n.delete(key(o)); return n; })}
                />
                {/* eslint-disable-next-line @next/next/no-img-element -- retailer CDN */}
                {o.images[0] ? <img src={o.images[0]} alt="" className="h-10 w-10 rounded object-contain" /> : <span className="h-10 w-10 rounded bg-slate-100" />}
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-navy-900">{o.title}</div>
                  <div className="text-xs text-slate-500">
                    {o.retailer} · {o.condition}{o.grade ? ` (${o.grade})` : ""} · {o.stock.replace("_", " ")}
                    {o.colour ? ` · ${o.colour}` : ""}{o.size ? ` · ${o.size}` : ""}
                  </div>
                </div>
                <div className="font-semibold tabular-nums">{money(o.price, o.currency)}</div>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-xs">Category
              <select className="input py-1" value={category} onChange={(e) => { setCategory(e.target.value); setSub(""); }}>
                {store.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label className="text-xs">Subcategory
              <select className="input py-1" value={sub} onChange={(e) => setSub(e.target.value)}>
                {(cat?.subcategories ?? []).map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            <label className="text-xs">Customs classification
              <select className="input py-1" value={customsClass} onChange={(e) => setCustomsClass(e.target.value)}>
                {Object.entries(store.settings.customs).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </label>
            <button className="btn-primary" disabled={busy || !picked.size} onClick={() => void importPicked()}>
              Import {picked.size || ""} selected
            </button>
          </div>
        </>
      )}
      {msg && <p className="text-slate-700">{msg}</p>}
    </div>
  );
}

/** Daily sync status and a manual run. */
export function SyncRuns() {
  const store = useStore();
  const { call } = useAdmin();
  const [runs, setRuns] = useState<Run[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const linked = store.products.filter((p) => p.supplierRef).length;

  const load = useCallback(async () => {
    try {
      setRuns((await call<{ runs: Run[] }>("/api/admin/catalog/sync")).runs);
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [call]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time fetch of sync history on mount
    void load();
  }, [load]);

  async function run() {
    setBusy(true);
    setErr("");
    try {
      await call("/api/admin/catalog/sync", { method: "POST" });
      await Promise.all([load(), store.reloadCatalog()]);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const last = runs?.[0];
  return (
    <div className="card space-y-3 p-5 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-navy-900">Automatic price and stock sync</h3>
          <p className="mt-1 text-slate-600">
            Runs every day at 03:00 UTC: connected feeds are downloaded again, then every linked product ({linked} now) gets the
            retailer&apos;s current price, stock and photos. A product the retailer no longer lists becomes Unavailable. If a source
            can&apos;t be reached, its products keep their last check and leave the shop once that check is too old.
          </p>
        </div>
        <button className="btn-outline" onClick={() => void run()} disabled={busy}>{busy ? "Syncing…" : "Sync now"}</button>
      </div>
      {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{err}</p>}
      {runs && !runs.length && <p className="text-slate-500">No sync has run yet.</p>}
      {last && (
        <div className="rounded-lg bg-navy-50 p-3 text-xs">
          <div className="font-semibold text-navy-900">Last run {when(last.at)} · {last.linked} linked products · {(last.durationMs / 1000).toFixed(1)} s</div>
          {!last.feeds.length && !last.sources.length && <div className="mt-1 text-slate-600">Nothing to sync: no feeds and no linked products.</div>}
          <ul className="mt-1 space-y-0.5">
            {last.feeds.map((f) => <li key={f.id}>Feed {f.name}: {f.ok ? "downloaded" : "failed"} · {f.message}</li>)}
            {last.sources.map((s) => (
              <li key={s.id}>
                {s.name}: {s.skipped ?? `${s.checked} checked, ${s.updated} updated, ${s.gone} no longer listed${s.errors ? `, ${s.errors} errors` : ""}`}
              </li>
            ))}
          </ul>
        </div>
      )}
      {runs && runs.length > 1 && (
        <details className="text-xs text-slate-500">
          <summary className="cursor-pointer">Earlier runs</summary>
          <ul className="mt-1">{runs.slice(1).map((r) => <li key={r.at}>{when(r.at)} · {r.linked} linked · {r.sources.reduce((n, s) => n + s.updated, 0)} updated</li>)}</ul>
        </details>
      )}
    </div>
  );
}
