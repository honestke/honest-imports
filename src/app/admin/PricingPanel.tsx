"use client";

import { useState } from "react";
import { CostBreakdown } from "@/components/Shipping";
import { DEFAULT_SETTINGS, priceProduct } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import type { Country, CustomsClass, FreightRates, PricingSettings } from "@/lib/types";

function Num({ label, value, onChange, step = "any", suffix }: { label: string; value: number; onChange: (n: number) => void; step?: string; suffix?: string }) {
  const id = `pp-${label.replace(/\W+/g, "-")}`;
  return (
    <div>
      <label className="label" htmlFor={id}>{label}{suffix && <span className="normal-case text-slate-400"> ({suffix})</span>}</label>
      <input id={id} className="input py-2" type="number" step={step} min={0} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

const FREIGHT_FIELDS: [keyof FreightRates, string, string][] = [
  ["airPerKg", "Air rate", "KSh/kg"],
  ["airMinCharge", "Air minimum", "KSh"],
  ["airVolumetricDivisor", "Volumetric divisor", "cm³/kg"],
  ["airDaysMin", "Air days min", "days"],
  ["airDaysMax", "Air days max", "days"],
  ["seaPerCbm", "Sea LCL rate", "KSh/CBM"],
  ["seaMinCbm", "Sea minimum", "CBM"],
  ["seaDaysMin", "Sea days min", "days"],
  ["seaDaysMax", "Sea days max", "days"],
];

export function PricingPanel() {
  const store = useStore();
  const [s, setS] = useState<PricingSettings>(store.settings);
  const [saved, setSaved] = useState(false);
  const [preview, setPreview] = useState(store.products[0]?.id ?? "");
  const [fx, setFx] = useState<{ state: string; usd?: number; gbp?: number; source?: string }>({ state: "" });
  const dirty = JSON.stringify(s) !== JSON.stringify(store.settings);
  const up = (patch: Partial<PricingSettings>) => { setS((x) => ({ ...x, ...patch })); setSaved(false); };
  const upF = (c: Country, k: keyof FreightRates, v: number) => up({ freight: { ...s.freight, [c]: { ...s.freight[c], [k]: v } } });
  const upC = (k: CustomsClass, f: "importDuty" | "excise", v: number) => up({ customs: { ...s.customs, [k]: { ...s.customs[k], [f]: v } } });
  const pp = store.product(preview);

  async function fetchRates() {
    setFx({ state: "loading" });
    try {
      const r = await fetch("/api/fx");
      const j = await r.json();
      if (!j.ok) throw new Error(j.reason);
      setFx({ state: `Market mid-rate from ${j.source} (${j.date})`, usd: j.usd, gbp: j.gbp, source: `${j.source} market mid-rate, ${j.date}` });
    } catch (e) {
      setFx({ state: `Couldn't fetch rates: ${(e as Error).message}` });
    }
  }

  return (
    <div className="grid gap-8 xl:grid-cols-[1fr_380px]">
      <div className="space-y-6">
        <section className="card p-5">
          <h3 className="font-bold text-navy-900">Exchange rates</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <Num label="1 USD" suffix="KSh" value={s.usdToKes} onChange={(v) => up({ usdToKes: v, fxUpdatedAt: new Date().toISOString(), fxSource: "Entered by staff" })} />
            <Num label="1 GBP" suffix="KSh" value={s.gbpToKes} onChange={(v) => up({ gbpToKes: v, fxUpdatedAt: new Date().toISOString(), fxSource: "Entered by staff" })} />
            <Num label="FX buffer" suffix="%" value={s.fxBufferPct} onChange={(v) => up({ fxBufferPct: v })} />
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Rates last set {new Date(s.fxUpdatedAt).toLocaleString("en-KE")} · {s.fxSource}. Customers see this date on every product.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <button type="button" className="btn-outline py-1.5 text-xs" onClick={fetchRates}>Check current market rate</button>
            {fx.state && <span className="text-slate-500">{fx.state}</span>}
            {fx.usd && fx.gbp && (
              <button type="button" className="font-semibold text-navy-700 underline" onClick={() => up({ usdToKes: Math.round(fx.usd! * 100) / 100, gbpToKes: Math.round(fx.gbp! * 100) / 100, fxUpdatedAt: new Date().toISOString(), fxSource: fx.source ?? "Market rate" })}>
                Use USD {fx.usd.toFixed(2)} / GBP {fx.gbp.toFixed(2)}
              </button>
            )}
          </div>
        </section>

        {(["UK", "US"] as Country[]).map((c) => (
          <section key={c} className="card p-5">
            <h3 className="font-bold text-navy-900">Freight from {c === "UK" ? "United Kingdom" : "United States"}</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {FREIGHT_FIELDS.map(([k, label, suffix]) => (
                <Num key={k} label={`${c} ${label}`} suffix={suffix} value={s.freight[c][k]} onChange={(v) => upF(c, k, v)} />
              ))}
            </div>
          </section>
        ))}

        <section className="card p-5">
          <h3 className="font-bold text-navy-900">Taxes &amp; levies</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-4">
            <Num label="VAT" suffix="%" value={s.vatPct} onChange={(v) => up({ vatPct: v })} />
            <Num label="IDF" suffix="%" value={s.idfPct} onChange={(v) => up({ idfPct: v })} />
            <Num label="RDL" suffix="%" value={s.rdlPct} onChange={(v) => up({ rdlPct: v })} />
            <Num label="Insurance" suffix="%" value={s.insurancePct} onChange={(v) => up({ insurancePct: v })} />
          </div>
          <h4 className="mt-5 text-sm font-bold text-navy-900">Customs classification rates</h4>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-slate-500"><tr><th className="py-2">Classification</th><th className="py-2">Import duty %</th><th className="py-2">Excise %</th></tr></thead>
              <tbody>
                {(Object.keys(s.customs) as CustomsClass[]).map((k) => (
                  <tr key={k} className="border-t">
                    <td className="py-1.5 pr-3">{s.customs[k].label}</td>
                    <td className="py-1.5 pr-3"><input aria-label={`${s.customs[k].label} duty`} className="input w-24 py-1.5" type="number" min={0} value={s.customs[k].importDuty} onChange={(e) => upC(k, "importDuty", Number(e.target.value))} /></td>
                    <td className="py-1.5"><input aria-label={`${s.customs[k].label} excise`} className="input w-24 py-1.5" type="number" min={0} value={s.customs[k].excise} onChange={(e) => upC(k, "excise", Number(e.target.value))} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card p-5">
          <h3 className="font-bold text-navy-900">Fees, delivery &amp; margin</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <Num label="Clearance fee" suffix="KSh/item" value={s.clearanceFee} onChange={(v) => up({ clearanceFee: v })} />
            <Num label="Handling fee" suffix="KSh/item" value={s.handlingFee} onChange={(v) => up({ handlingFee: v })} />
            <Num label="Service margin" suffix="%" value={s.marginPct} onChange={(v) => up({ marginPct: v })} />
            <Num label="Minimum margin" suffix="KSh" value={s.marginMin} onChange={(v) => up({ marginMin: v })} />
            <Num label="Delivery small" suffix="KSh" value={s.localDelivery.small} onChange={(v) => up({ localDelivery: { ...s.localDelivery, small: v } })} />
            <Num label="Delivery medium" suffix="KSh" value={s.localDelivery.medium} onChange={(v) => up({ localDelivery: { ...s.localDelivery, medium: v } })} />
            <Num label="Delivery large" suffix="KSh" value={s.localDelivery.large} onChange={(v) => up({ localDelivery: { ...s.localDelivery, large: v } })} />
          </div>
        </section>
      </div>

      <aside className="space-y-4 xl:sticky xl:top-36 xl:h-fit">
        <div className="card p-4">
          <div className="flex gap-2">
            <button className="btn-primary flex-1" disabled={!dirty} onClick={() => { store.set("settings", { ...s, updatedAt: new Date().toISOString() }); setSaved(true); }}>
              Save &amp; recalculate all prices
            </button>
            <button className="btn-outline" onClick={() => up(DEFAULT_SETTINGS)}>Defaults</button>
          </div>
          {saved && <p className="mt-2 text-xs text-emerald-700">Saved. Every catalogue price now uses these rates.</p>}
          {dirty && <p className="mt-2 text-xs text-amber-700">Unsaved changes — preview below uses them.</p>}
          <p className="mt-2 text-[11px] text-slate-500">Last saved {new Date(store.settings.updatedAt).toLocaleString("en-KE")}</p>
        </div>
        <div className="card p-4">
          <label className="label" htmlFor="pp-preview">Preview product</label>
          <select id="pp-preview" className="input py-2" value={preview} onChange={(e) => setPreview(e.target.value)}>
            {store.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        {pp && <CostBreakdown b={priceProduct(s, pp, pp.airEligible ? "air" : "sea")} />}
      </aside>
    </div>
  );
}
