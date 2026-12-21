"use client";

import { useCallback, useEffect, useState } from "react";
import { money } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import { useAdmin } from "./AdminContext";

interface Provider {
  id: string;
  name: string;
  kind: "manual" | "rates_api" | "tracking_api";
  carriers: string[];
  envKey?: string;
  signupUrl?: string;
  note: string;
  status: string;
  hasKey: boolean;
  test?: { status: string; message: string; checkedAt: string };
}
type Wh = { name: string; street1: string; street2?: string; city: string; state?: string; zip: string; phone?: string };

const LABEL: Record<string, string> = {
  connected: "Connected",
  awaiting_credentials: "Awaiting credentials",
  not_connected: "Not tested",
  auth_failed: "Key rejected",
  unavailable: "Temporarily unavailable",
  sync_error: "Error",
  manual: "Manual rates",
};
const TONE: Record<string, string> = { connected: "bg-emerald-50 text-emerald-700", manual: "bg-navy-50 text-navy-700" };
const blank: Wh = { name: "", street1: "", city: "", state: "", zip: "", phone: "" };

/** Admin → Logistics: providers, their real connection status, and the warehouse addresses used for live quotes. */
export function LogisticsPanel() {
  const store = useStore();
  const { call } = useAdmin();
  const [providers, setProviders] = useState<Provider[] | null>(null);
  const [wh, setWh] = useState<Record<"US" | "UK", Wh>>({ US: blank, UK: blank });
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    try {
      const j = await call<{ providers: Provider[]; warehouses: Partial<Record<"US" | "UK", Wh>> }>("/api/admin/logistics");
      setProviders(j.providers);
      setWh({ US: { ...blank, ...j.warehouses.US }, UK: { ...blank, ...j.warehouses.UK } });
    } catch (e) {
      setMsg((e as Error).message);
    }
  }, [call]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time fetch on mount
    void load();
  }, [load]);

  async function test(id: string) {
    setBusy(id);
    try {
      const j = await call<{ providers: Provider[] }>("/api/admin/logistics", { method: "POST", body: JSON.stringify({ action: "test", id }) });
      setProviders(j.providers);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function saveWh(e: React.FormEvent) {
    e.preventDefault();
    setBusy("wh");
    try {
      await call("/api/admin/logistics", { method: "POST", body: JSON.stringify({ action: "warehouses", warehouses: wh }) });
      setMsg("Warehouse addresses saved.");
    } catch (err) {
      setMsg((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const confirmed = store.settings.carrierRates ?? {};
  return (
    <div className="space-y-5 text-sm">
      <div className="rounded-lg bg-navy-50 px-4 py-3 text-xs text-slate-600">
        Customer prices use only the carrier rates you enter and confirm (Pricing for Kenya, Markets for other countries). Live
        providers below are for staff quotes and carrier tracking. A provider shows <b>Connected</b> only after its test passes with
        your key. Keys are set as server environment variables and never sent to this page.
      </div>
      {msg && <p className="rounded-lg bg-navy-50 px-3 py-2 text-navy-900">{msg}</p>}

      <div className="grid gap-4 md:grid-cols-3">
        {(providers ?? []).map((p) => (
          <div key={p.id} className="card space-y-2 p-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-bold text-navy-900">{p.name}</h3>
              <span className={`chip shrink-0 ${TONE[p.status] ?? "bg-amber-50 text-amber-800"}`}>{LABEL[p.status] ?? p.status}</span>
            </div>
            <p className="text-xs text-slate-600">{p.note}</p>
            <p className="text-xs text-slate-500">Carriers: {p.carriers.join(", ")}</p>
            {p.kind === "manual" ? (
              <ul className="text-xs">
                <li>Air (DHL Express): {confirmed.air ? `confirmed ${confirmed.air.setAt.slice(0, 10)}` : "rates not confirmed"}</li>
                <li>Sea ({store.carrier("sea")}): {confirmed.sea ? `confirmed ${confirmed.sea.setAt.slice(0, 10)}` : "rates not confirmed"}</li>
              </ul>
            ) : (
              <>
                {p.test && <p className="text-xs text-slate-500">Last test {p.test.checkedAt.slice(0, 16).replace("T", " ")} UTC: {p.test.message}</p>}
                {!p.hasKey && (
                  <p className="text-xs">
                    Needs <code>{p.envKey}</code>.{" "}
                    {p.signupUrl && <a className="text-brand underline" href={p.signupUrl} target="_blank" rel="noreferrer">Get a key</a>}
                  </p>
                )}
                <button className="btn-outline py-1.5 text-xs" disabled={busy === p.id} onClick={() => void test(p.id)}>{busy === p.id ? "Testing…" : "Test connection"}</button>
              </>
            )}
          </div>
        ))}
        {!providers && <p className="text-slate-500">Loading…</p>}
      </div>

      <form onSubmit={saveWh} className="card space-y-3 p-5">
        <div>
          <h3 className="font-bold text-navy-900">Warehouse addresses (for live quotes)</h3>
          <p className="text-xs text-slate-600">Where retailers deliver your US and UK purchases before they ship to the customer. Kept on the server only; customers never see them.</p>
        </div>
        {(["US", "UK"] as const).map((o) => (
          <fieldset key={o} className="grid gap-2 sm:grid-cols-6">
            <legend className="text-xs font-semibold text-slate-500">{o === "US" ? "United States" : "United Kingdom"}</legend>
            {(["name", "street1", "street2", "city", "state", "zip", "phone"] as const).map((k) => (
              <input
                key={k}
                className={`input py-1.5 ${k === "street1" || k === "name" ? "sm:col-span-2" : ""}`}
                aria-label={`${o} ${k}`}
                placeholder={{ name: "Company / name", street1: "Street", street2: "Unit (optional)", city: "City", state: o === "US" ? "State" : "County (optional)", zip: o === "US" ? "ZIP" : "Postcode", phone: "Phone" }[k]}
                value={wh[o][k] ?? ""}
                onChange={(e) => setWh((w) => ({ ...w, [o]: { ...w[o], [k]: e.target.value } }))}
              />
            ))}
          </fieldset>
        ))}
        <button className="btn-primary" disabled={busy === "wh"}>{busy === "wh" ? "Saving…" : "Save addresses"}</button>
      </form>
    </div>
  );
}

interface Quote {
  origin: string;
  rates?: { carrier: string; service: string; amount: number; currency: string; days?: number | null }[];
  error?: string;
  parcel?: { weightKg: number; dimsCm: [number, number, number] };
}

/** Live carrier quotes for one order (staff only). */
export function OrderQuotes({ orderId }: { orderId: string }) {
  const { call } = useAdmin();
  const [q, setQ] = useState<{ quotes: Quote[]; quotedAt: string } | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="rounded-lg bg-navy-50 p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="label mb-0">Live shipping quotes</span>
        <button
          type="button"
          className="btn-outline py-1 text-xs"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setErr("");
            try {
              setQ(await call(`/api/admin/orders/${orderId}/quote`, { method: "POST" }));
            } catch (e) {
              setErr((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Asking carriers…" : "Get quotes"}
        </button>
      </div>
      {err && <p className="mt-1 text-red-700">{err}</p>}
      {q?.quotes.map((x) => (
        <div key={x.origin} className="mt-2">
          <b>From {x.origin}</b>
          {x.parcel && <span className="text-slate-500"> · one parcel {x.parcel.weightKg.toFixed(2)} kg, {x.parcel.dimsCm.map((d) => Math.round(d)).join("×")} cm (check real packing)</span>}
          {x.error && <p className="text-amber-800">{x.error}</p>}
          <ul>
            {x.rates?.map((r) => (
              <li key={r.carrier + r.service}>
                {r.carrier} {r.service}: <b>{r.currency === "USD" || r.currency === "GBP" ? money(r.amount, r.currency) : `${r.currency} ${r.amount}`}</b>
                {r.days ? ` · ${r.days} days` : ""}
              </li>
            ))}
            {x.rates && !x.rates.length && <li>No carrier returned a rate.</li>}
          </ul>
        </div>
      ))}
      {q && <p className="mt-1 text-slate-500">Quoted {q.quotedAt.slice(0, 16).replace("T", " ")} UTC from EasyPost. Customer prices are unchanged.</p>}
    </div>
  );
}
