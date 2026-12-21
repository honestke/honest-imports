"use client";

import { useCallback, useEffect, useState } from "react";
import { money } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import { useAdmin } from "./AdminContext";

/* Mirrors publicFeed() on the server: the feed URL itself is never sent, only its host. */
interface Feed {
  id: string;
  retailerId: string;
  name: string;
  country: "US" | "UK";
  currency: "USD" | "GBP";
  urlHost: string;
  mapping: Record<string, string>;
  createdAt: string;
  lastTest?: { status: string; message: string; checkedAt: string; offers?: number; skipped?: number; columns?: string[]; detected?: Record<string, string> };
  lastSync?: { at: string; offers: number; skipped: number; ok: boolean; message: string };
}
interface Sample { externalId: string; title: string; price: number; currency: "USD" | "GBP"; condition: string; stock: string; url: string }

const FIELDS: [string, string, boolean][] = [
  ["id", "Product id", true],
  ["title", "Title", true],
  ["link", "Product link", true],
  ["price", "Price", true],
  ["condition", "Condition", true],
  ["salePrice", "Sale price", false],
  ["currency", "Currency", false],
  ["availability", "Stock", false],
  ["image", "Image", false],
  ["brand", "Brand", false],
  ["gtin", "GTIN / EAN / UPC", false],
  ["mpn", "MPN / model", false],
  ["groupId", "Variant group (item_group_id)", false],
  ["colour", "Colour", false],
  ["size", "Size", false],
];

const when = (iso?: string) => (iso ? `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC` : "Never");

function statusOf(f: Feed) {
  if (!f.lastTest) return { label: "Not tested", tone: "bg-slate-100 text-slate-600" };
  if (f.lastTest.status !== "connected") return { label: f.lastTest.status === "auth_failed" ? "Access refused" : "Failed", tone: "bg-red-50 text-red-700" };
  if (!f.lastSync?.ok) return { label: "Test passed, not synced", tone: "bg-amber-50 text-amber-800" };
  return { label: "Connected", tone: "bg-emerald-50 text-emerald-700" };
}

/**
 * Authorised product feeds: once a retailer approves HONEST IMPORTS on an
 * affiliate network, the owner pastes the feed URL it provides here.
 */
export function FeedsPanel({ onChange }: { onChange: () => void }) {
  const store = useStore();
  const { call: adminCall } = useAdmin();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const call = adminCall as (path: string, init?: RequestInit) => Promise<any>;
  const [feeds, setFeeds] = useState<Feed[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [samples, setSamples] = useState<Record<string, Sample[]>>({});
  const [form, setForm] = useState({ retailerId: "", country: "US", currency: "USD", url: "", network: "" });
  const [editing, setEditing] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setFeeds((await call("/api/admin/feeds")).feeds);
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [call]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const put = (f: Feed) => setFeeds((fs) => (fs ?? []).map((x) => (x.id === f.id ? f : x)));

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy("add");
    setErr(null);
    try {
      const j = await call("/api/admin/feeds", { method: "POST", body: JSON.stringify(form) });
      setFeeds((fs) => [...(fs ?? []), j.feed]);
      setForm({ ...form, url: "", network: "" });
      onChange();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function act(f: Feed, action: "test" | "sync") {
    setBusy(f.id);
    setErr(null);
    try {
      const j = await call(`/api/admin/feeds/${f.id}`, { method: "POST", body: JSON.stringify({ action }) });
      put(j.feed);
      setSamples((s) => ({ ...s, [f.id]: j.sample }));
      onChange();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function saveMapping(f: Feed, mapping: Record<string, string>) {
    setBusy(f.id);
    try {
      put((await call(`/api/admin/feeds/${f.id}`, { method: "PATCH", body: JSON.stringify({ mapping }) })).feed);
      setEditing(null);
      onChange();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function remove(f: Feed) {
    if (!window.confirm(`Remove ${f.name} and its stored products?`)) return;
    setBusy(f.id);
    try {
      await call(`/api/admin/feeds/${f.id}`, { method: "DELETE" });
      setFeeds((fs) => (fs ?? []).filter((x) => x.id !== f.id));
      onChange();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const retailerName = (id: string) => store.retailers.find((r) => r.id === id)?.name ?? id;
  const verification = (id: string) => store.retailers.find((r) => r.id === id)?.status ?? "Unknown";

  return (
    <section className="card p-5 text-sm">
      <h3 className="font-bold text-navy-900">Product feeds</h3>
      <p className="mt-1 text-slate-600">
        When a retailer approves HONEST IMPORTS on an affiliate network (Awin, Impact, CJ, Rakuten and others) or a shopping
        channel, the network gives you a product feed link: a CSV, TSV or Google Shopping XML file. Paste it here. The link
        often contains a private key, so it is kept on the server and only its web address host is shown.
      </p>
      <p className="mt-2 text-xs text-slate-500">
        A feed shows Connected only after it downloads and gives valid products. Rows without a price, product link or a
        clear condition (new, open box, refurbished, used) are skipped, never guessed. Products from a connected feed
        appear in the live retailer search on the shop with the time they were downloaded. Feeds are downloaded when you
        press Sync; scheduled syncing comes in Phase 3.
      </p>

      <form onSubmit={add} className="mt-4 grid gap-2 rounded-lg bg-navy-50 p-3 sm:grid-cols-[1.2fr_80px_90px_2fr_1fr_auto]">
        <select className="input py-2" required value={form.retailerId} onChange={(e) => setForm({ ...form, retailerId: e.target.value })} aria-label="Retailer">
          <option value="">Retailer…</option>
          {store.retailers.map((r) => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </select>
        <select className="input py-2" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value, currency: e.target.value === "UK" ? "GBP" : "USD" })} aria-label="Store country">
          <option value="US">US</option>
          <option value="UK">UK</option>
        </select>
        <select className="input py-2" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} aria-label="Feed currency">
          <option value="USD">USD</option>
          <option value="GBP">GBP</option>
        </select>
        <input className="input py-2" type="url" required placeholder="https://… feed link from the network" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} aria-label="Feed URL" />
        <input className="input py-2" placeholder="Network (e.g. Awin)" value={form.network} onChange={(e) => setForm({ ...form, network: e.target.value })} aria-label="Affiliate network" />
        <button className="btn-primary py-2" disabled={busy === "add"}>{busy === "add" ? "Adding…" : "Add feed"}</button>
      </form>
      {err && <p className="mt-2 text-red-700">{err}</p>}

      <div className="mt-4 space-y-3">
        {feeds === null && <p className="text-slate-500">Loading feeds…</p>}
        {feeds?.length === 0 && <p className="text-slate-500">No feeds yet. None of the retailers has given HONEST IMPORTS a product feed so far.</p>}
        {feeds?.map((f) => {
          const st = statusOf(f);
          return (
            <div key={f.id} className="rounded-lg border border-slate-200 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <b className="text-navy-900">{f.name}</b>
                <span className={`chip ${st.tone}`}>{st.label}</span>
                <span className="text-xs text-slate-500">
                  {f.country} · {f.currency} · {f.urlHost} · Retailer verification: <b>{verification(f.retailerId)}</b> ({retailerName(f.retailerId)})
                </span>
                <span className="ml-auto flex gap-2">
                  <button className="btn-outline px-3 py-1 text-xs" disabled={busy === f.id} onClick={() => act(f, "test")}>Test</button>
                  <button className="btn-primary px-3 py-1 text-xs" disabled={busy === f.id} onClick={() => act(f, "sync")}>{busy === f.id ? "Working…" : "Sync now"}</button>
                  <button className="px-2 text-xs text-slate-600 underline" onClick={() => setEditing(editing === f.id ? null : f.id)}>Columns</button>
                  <button className="px-2 text-xs text-red-700 underline" onClick={() => remove(f)}>Remove</button>
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Last test {when(f.lastTest?.checkedAt)}{f.lastTest ? `: ${f.lastTest.message}` : ""}
                {f.lastSync && <> · Last sync {when(f.lastSync.at)}: {f.lastSync.ok ? `${f.lastSync.offers} products stored` : f.lastSync.message}</>}
              </p>
              {editing === f.id && <MappingEditor f={f} busy={busy === f.id} onSave={(m) => saveMapping(f, m)} />}
              {!!samples[f.id]?.length && (
                <table className="mt-2 w-full text-xs">
                  <thead className="text-left text-slate-500"><tr><th className="py-1">Sample product</th><th>Condition</th><th>Stock</th><th>Price</th></tr></thead>
                  <tbody>
                    {samples[f.id].map((o) => (
                      <tr key={o.externalId} className="border-t">
                        <td className="py-1"><a className="hover:underline" href={o.url} target="_blank" rel="noopener noreferrer nofollow">{o.title}</a></td>
                        <td>{o.condition}</td>
                        <td>{o.stock.replace(/_/g, " ")}</td>
                        <td>{money(o.price, o.currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function MappingEditor({ f, busy, onSave }: { f: Feed; busy: boolean; onSave: (m: Record<string, string>) => void }) {
  const cols = f.lastTest?.columns ?? [];
  const [m, setM] = useState<Record<string, string>>({ ...(f.lastTest?.detected ?? {}), ...f.mapping });
  if (!cols.length) return <p className="mt-2 text-xs text-slate-500">Run Test first so the feed&apos;s columns can be read.</p>;
  return (
    <div className="mt-2 rounded-lg bg-navy-50 p-3">
      <p className="text-xs text-slate-600">Columns found in the feed, matched to ours automatically. Change any match the feed names differently. Saving clears the last result; test again afterwards.</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        {FIELDS.map(([k, label, req]) => (
          <label key={k} className="text-xs">
            <span className="font-semibold text-slate-700">{label}{req && " *"}</span>
            <select className="input mt-0.5 py-1.5" value={m[k] ?? ""} onChange={(e) => setM({ ...m, [k]: e.target.value })}>
              <option value="">Not in feed</option>
              {cols.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
        ))}
      </div>
      <button className="btn-primary mt-2 px-3 py-1.5 text-xs" disabled={busy} onClick={() => onSave(Object.fromEntries(Object.entries(m).filter(([, v]) => v)))}>Save columns</button>
    </div>
  );
}
