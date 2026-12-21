"use client";

import { useCallback, useEffect, useState } from "react";
import { CAPABILITY_COLUMNS, CONNECTOR_MATRIX, type Allowed } from "@/lib/connectors";
import { money } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import { useAdmin } from "./AdminContext";
import { FeedsPanel } from "./FeedsPanel";
import type { Availability } from "@/lib/types";

/* Mirrors the server's describe() output. No credential values are ever sent. */
interface Supplier {
  id: string;
  name: string;
  country: "US" | "UK";
  website: string;
  access: "official_api" | "feed" | "manual" | "none";
  retailerId: string | null;
  capabilities: Record<string, boolean>;
  accessNote: string;
  signupUrl?: string;
  enabled: boolean;
  credentials: { env: string; label: string; set: boolean }[];
  status: string;
  statusLabel: string;
  lastTest: { status: string; message: string; checkedAt: string; latencyMs?: number } | null;
  lastSync: string | null;
  searches: number;
  offersFetched: number;
  logs: { at: string; level: "info" | "error"; message: string }[];
}

interface Offer {
  price: number;
  currency: "USD" | "GBP";
  stock: "in_stock" | "limited" | "out_of_stock" | "unknown";
  fetchedAt: string;
  images: string[];
}

const TONE: Record<string, string> = {
  connected: "bg-emerald-50 text-emerald-700",
  not_connected: "bg-slate-100 text-slate-600",
  awaiting_credentials: "bg-amber-50 text-amber-800",
  auth_failed: "bg-red-50 text-red-700",
  sync_error: "bg-red-50 text-red-700",
  unavailable: "bg-orange-50 text-orange-800",
  disabled: "bg-slate-100 text-slate-500",
};

const ACCESS: Record<Supplier["access"], string> = {
  official_api: "Official API",
  feed: "Product feed",
  manual: "Manual entry",
  none: "No integration",
};

const when = (iso: string | null) => (iso ? `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC` : "Never");

const STOCK: Record<Offer["stock"], Availability> = {
  in_stock: "In Stock",
  limited: "Limited",
  out_of_stock: "Unavailable",
  unknown: "On Request",
};

export function Integrations() {
  const store = useStore();
  const { call: adminCall } = useAdmin();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const call = adminCall as (path: string, init?: RequestInit) => Promise<any>;
  const [data, setData] = useState<{ suppliers: Supplier[]; checkedAt: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    setBusy("load");
    setError(null);
    try {
      setData(await call("/api/admin/suppliers"));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }, [call]);

  useEffect(() => {
    // fetch server state once on open
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const test = async (s: Supplier) => {
    setBusy(s.id);
    try {
      const j = await call(`/api/admin/suppliers/${s.id}`, { method: "POST", body: JSON.stringify({ action: "test" }) });
      setData((d) => d && { ...d, suppliers: d.suppliers.map((x) => (x.id === s.id ? j.supplier : x)) });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const linked = (id: string) => store.products.filter((p) => p.supplierRef?.supplierId === id);
  const byRetailer = (name: string) => store.products.filter((p) => p.retailer.toLowerCase() === name.toLowerCase()).length;

  const sync = async (s: Supplier) => {
    const items = linked(s.id);
    if (!items.length) {
      setNote(`No catalogue products are linked to ${s.name} yet. Add one from the live search on the shop or link it in the product editor.`);
      return;
    }
    setBusy(s.id);
    setNote(null);
    try {
      const j: { offers: Record<string, Offer | null>; errors: Record<string, string>; syncedAt: string } = await call(
        `/api/admin/suppliers/${s.id}`,
        { method: "POST", body: JSON.stringify({ action: "sync", ids: items.map((p) => p.supplierRef!.externalId) }) },
      );
      let changed = 0;
      let gone = 0;
      store.set("products", (ps) =>
        ps.map((p) => {
          const ref = p.supplierRef;
          if (ref?.supplierId !== s.id || !(ref.externalId in j.offers)) return p;
          const o = j.offers[ref.externalId];
          if (!o) {
            gone++;
            return { ...p, availability: "Unavailable" as const, priceCheckedAt: j.syncedAt };
          }
          if (o.price !== p.supplierPrice) changed++;
          return { ...p, supplierPrice: o.price, currency: o.currency, availability: STOCK[o.stock], priceCheckedAt: o.fetchedAt, isSample: false };
        }),
      );
      const failed = Object.keys(j.errors).length;
      setNote(`${s.name}: ${items.length} linked products checked. ${changed} price changes, ${gone} no longer listed${failed ? `, ${failed} could not be fetched` : ""}.`);
      void load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const suppliers = data?.suppliers ?? [];
  const counts = suppliers.reduce<Record<string, number>>((m, s) => ((m[s.statusLabel] = (m[s.statusLabel] ?? 0) + 1), m), {});
  const backMarket = store.products.filter((p) => p.retailer.toLowerCase().startsWith("back market"));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2 text-xs">
          {Object.entries(counts).map(([k, n]) => (
            <span key={k} className="rounded-full border border-slate-200 bg-white px-3 py-1.5">
              <b className="text-navy-900">{n}</b> {k}
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <button className="btn-outline" onClick={() => void load()} disabled={busy === "load"}>
            {busy === "load" ? "Checking…" : "Refresh statuses"}
          </button>
        </div>
      </div>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {note && <p className="rounded-lg bg-navy-50 px-3 py-2 text-sm text-navy-900">{note}</p>}

      <div className="rounded-lg bg-navy-50 px-4 py-3 text-xs text-slate-600">
        A retailer shows <b>Connected</b> only after a live test against its API passes. Credentials are set as
        server environment variables (hosting dashboard → Environment Variables) and are never sent to this page.
        To switch an integration off, add its id to <code>SUPPLIERS_DISABLED</code>. Test history and logs are kept in
        server memory until the database is added, so they reset when the server restarts.
      </div>

      {(["US", "UK"] as const).map((c) => (
        <section key={c}>
          <h3 className="mb-2 font-bold text-navy-900">{c === "US" ? "United States" : "United Kingdom"}</h3>
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="bg-navy-50 text-left text-xs text-slate-500">
                <tr>
                  <th className="p-3">Retailer</th>
                  <th className="p-3">Access</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Last test</th>
                  <th className="p-3">Last sync</th>
                  <th className="p-3 text-right">Catalogue items</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {suppliers
                  .filter((s) => s.country === c)
                  .map((s) => (
                    <SupplierRow
                      key={s.id}
                      s={s}
                      open={open === s.id}
                      onToggle={() => setOpen(open === s.id ? null : s.id)}
                      busy={busy === s.id}
                      onTest={() => void test(s)}
                      onSync={() => void sync(s)}
                      linked={linked(s.id).length}
                      listed={byRetailer(s.name)}
                    />
                  ))}
                {!data && (
                  <tr>
                    <td className="p-3 text-slate-500" colSpan={7}>{busy === "load" ? "Running connection checks…" : "No data."}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      <FeedsPanel onChange={load} />
      <CapabilityMatrix />

      <section className="card p-5 text-sm">
        <h3 className="font-bold text-navy-900">Back Market refurbished offers (manual)</h3>
        <p className="mt-1 text-slate-600">
          Back Market has no public buyer API, so offers are entered by staff in Products: set the retailer to
          “Back Market”, condition “Refurbished”, the exact grade shown on Back Market, the listing URL and the price you
          saw. Customers see these prices as manually updated with the date checked, never as live.
        </p>
        <table className="mt-3 w-full text-sm">
          <thead className="text-left text-xs text-slate-500">
            <tr><th className="py-1">Item</th><th>Grade</th><th>Price</th><th>Checked</th></tr>
          </thead>
          <tbody>
            {backMarket.map((p) => (
              <tr key={p.id} className="border-t">
                <td className="py-1.5">{p.name}</td>
                <td>{p.grade ?? <span className="text-amber-700">Grade missing</span>}</td>
                <td>{money(p.supplierPrice, p.currency)}</td>
                <td>{p.priceCheckedAt.slice(0, 10)}</td>
              </tr>
            ))}
            {!backMarket.length && (
              <tr><td className="py-2 text-slate-500" colSpan={4}>No Back Market offers entered yet.</td></tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}

const ALLOWED_TONE: Record<Allowed, string> = {
  Yes: "bg-emerald-50 text-emerald-800",
  Approval: "bg-amber-50 text-amber-800",
  No: "bg-slate-100 text-slate-500",
  "Not confirmed": "bg-sky-50 text-sky-800",
};

/** What each retailer permits, separate from what is built and from verification status. */
function CapabilityMatrix() {
  return (
    <section className="card p-5 text-sm">
      <h3 className="font-bold text-navy-900">Connector capability matrix</h3>
      <p className="mt-1 text-slate-600">
        What each retailer&apos;s own published terms allow. &ldquo;Approval&rdquo; means the retailer offers it only to partners it
        approves. This is not a connection status: a retailer is connected only when its live test above passes. Researched
        21 Dec 2026.
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[900px] text-xs">
          <thead className="text-left text-slate-500">
            <tr>
              <th className="py-2 pr-2">Retailer</th>
              {Object.values(CAPABILITY_COLUMNS).map((c) => (
                <th key={c} className="px-1 py-2">{c}</th>
              ))}
              <th className="px-1 py-2">In our code</th>
              <th className="py-2 pl-2">How access is obtained</th>
            </tr>
          </thead>
          <tbody>
            {CONNECTOR_MATRIX.map((r) => (
              <tr key={r.retailer} className="border-t align-top">
                <td className="py-2 pr-2 font-semibold text-navy-900">{r.retailer}</td>
                {(Object.keys(CAPABILITY_COLUMNS) as (keyof typeof CAPABILITY_COLUMNS)[]).map((k) => (
                  <td key={k} className="px-1 py-2">
                    <span className={`rounded px-1.5 py-0.5 font-semibold ${ALLOWED_TONE[r.allows[k]]}`}>{r.allows[k]}</span>
                  </td>
                ))}
                <td className="px-1 py-2">{r.built}</td>
                <td className="py-2 pl-2 text-slate-600">
                  {r.route}{" "}
                  {r.source && (
                    <a href={r.source} target="_blank" rel="noreferrer" className="font-semibold text-brand underline">Source</a>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function SupplierRow({
  s,
  open,
  onToggle,
  busy,
  onTest,
  onSync,
  linked,
  listed,
}: {
  s: Supplier;
  open: boolean;
  onToggle: () => void;
  busy: boolean;
  onTest: () => void;
  onSync: () => void;
  linked: number;
  listed: number;
}) {
  const caps = Object.entries(s.capabilities).filter(([, v]) => v).map(([k]) => k);
  return (
    <>
      <tr className="border-t align-top">
        <td className="p-3">
          <button onClick={onToggle} className="text-left font-semibold text-navy-900 hover:text-brand" aria-expanded={open}>
            {s.name}
          </button>
          <div className="text-[11px] text-slate-400">{s.id}</div>
          <Verification id={s.retailerId} />
        </td>
        <td className="p-3 text-xs">{ACCESS[s.access]}</td>
        <td className="p-3">
          <span className={`chip ${TONE[s.status] ?? ""}`}>{s.statusLabel}</span>
        </td>
        <td className="p-3 text-xs text-slate-500">
          {s.lastTest ? (
            <>
              {when(s.lastTest.checkedAt)}
              {s.lastTest.latencyMs != null && <div>{s.lastTest.latencyMs} ms</div>}
            </>
          ) : (
            "Not tested"
          )}
        </td>
        <td className="p-3 text-xs text-slate-500">
          {when(s.lastSync)}
          {s.searches > 0 && <div>{s.searches} requests · {s.offersFetched} offers</div>}
        </td>
        <td className="p-3 text-right text-xs">
          {listed}
          {linked > 0 && <div className="text-slate-400">{linked} linked live</div>}
        </td>
        <td className="p-3 text-right whitespace-nowrap">
          {s.access === "official_api" && (
            <button className="btn-outline px-2.5 py-1 text-xs" onClick={onTest} disabled={busy || !s.credentials.every((c) => c.set)}>
              {busy ? "Working…" : "Test"}
            </button>
          )}
          {s.status === "connected" && (
            <button className="btn-outline ml-1.5 px-2.5 py-1 text-xs" onClick={onSync} disabled={busy}>
              Sync prices
            </button>
          )}
          <button className="ml-1.5 px-1.5 py-1 text-xs text-brand" onClick={onToggle}>
            {open ? "Hide" : "Details"}
          </button>
        </td>
      </tr>
      {open && (
        <tr className="bg-navy-50/50">
          <td colSpan={7} className="p-4 text-xs text-slate-600">
            <p>{s.accessNote}</p>
            {s.lastTest && <p className="mt-2"><b>Last test result:</b> {s.lastTest.message}</p>}
            {caps.length > 0 && <p className="mt-2"><b>Capabilities:</b> {caps.join(", ")}</p>}
            {s.credentials.length > 0 && (
              <div className="mt-2">
                <b>Credentials (server environment variables):</b>
                <ul className="mt-1 space-y-0.5">
                  {s.credentials.map((c) => (
                    <li key={c.env}>
                      <code>{c.env}</code> · {c.label} · {c.set ? <span className="text-emerald-700">set</span> : <span className="text-amber-700">not set</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="mt-2 flex flex-wrap gap-3">
              <a href={s.website} target="_blank" rel="noreferrer" className="text-brand underline">Retailer website</a>
              {s.signupUrl && <a href={s.signupUrl} target="_blank" rel="noreferrer" className="text-brand underline">Apply for access</a>}
            </p>
            <div className="mt-3">
              <b>Recent log</b>
              <ul className="mt-1 space-y-0.5 font-mono text-[11px]">
                {s.logs.map((l, i) => (
                  <li key={i} className={l.level === "error" ? "text-red-700" : ""}>{when(l.at)} {l.message}</li>
                ))}
                {!s.logs.length && <li className="text-slate-400">No entries since the server started.</li>}
              </ul>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

/** Verification lives in the Retailer Network and is separate from whether an integration works. */
function Verification({ id }: { id: string | null }) {
  const { retailers } = useStore();
  const r = id ? retailers.find((x) => x.id === id) : undefined;
  return <div className="text-[11px] text-slate-500">Verification: {r ? r.status : "no Retailer Network record"}</div>;
}
