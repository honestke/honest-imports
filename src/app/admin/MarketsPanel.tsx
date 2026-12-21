"use client";

import { useState } from "react";
import { DEFAULT_SETTINGS, carrierName } from "@/lib/pricing";
import {
  HOME_MARKET,
  LANGUAGE_NAMES,
  PAYMENT_PROVIDERS,
  UI_LANGUAGES,
  marketsOf,
  type MarketConfig,
  type MarketPricing,
  type PaymentProvider,
} from "@/lib/markets";
import { useStore } from "@/lib/store";
import type { Country, CustomsClass, FreightRates, ShippingMethod } from "@/lib/types";

/**
 * Markets: the countries customers can shop from. Edits save automatically.
 * A market shows delivered prices only after its own rates and tax rules are
 * entered and confirmed here; checkout opens once it has a payment method.
 */

const FREIGHT: [keyof FreightRates, string][] = [
  ["airPerKg", "Air rate per kg"],
  ["airMinCharge", "Air minimum charge"],
  ["airVolumetricDivisor", "Volumetric divisor (cm³/kg)"],
  ["airDaysMin", "Air days min"],
  ["airDaysMax", "Air days max"],
  ["seaPerCbm", "Sea rate per CBM"],
  ["seaMinCbm", "Sea minimum CBM"],
  ["seaDaysMin", "Sea days min"],
  ["seaDaysMax", "Sea days max"],
];

/** A blank pricing record: every figure zero until the owner enters it. Nothing is assumed. */
function blankPricing(): MarketPricing {
  const zeroFreight = Object.fromEntries(FREIGHT.map(([k]) => [k, 0])) as unknown as FreightRates;
  return {
    freight: { US: { ...zeroFreight, airVolumetricDivisor: 5000 }, UK: { ...zeroFreight, airVolumetricDivisor: 5000 } },
    carrierRates: {},
    insurancePct: 0,
    vatPct: 0,
    customs: Object.fromEntries(
      Object.entries(DEFAULT_SETTINGS.customs).map(([k, v]) => [k, { label: v.label, importDuty: 0, excise: 0 }]),
    ) as MarketPricing["customs"],
    clearanceFee: 0,
    handlingFee: 0,
    localDelivery: { small: 0, medium: 0, large: 0 },
    marginMin: 0,
    levies: [],
  };
}

function Field({ label, value, onChange, step = "any" }: { label: string; value: number; onChange: (n: number) => void; step?: string }) {
  const id = `mk-${label.replace(/\W+/g, "-")}`;
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} className="input py-2" type="number" min={0} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

export function MarketsPanel() {
  const store = useStore();
  const markets = marketsOf(store.settings);
  const [open, setOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState({ code: "", name: "", currency: "", locale: "" });
  const [err, setErr] = useState("");
  const fx = store.fx;

  const save = (list: MarketConfig[]) => store.set("settings", (s) => ({ ...s, markets: list, updatedAt: new Date().toISOString() }));
  const update = (code: string, fn: (m: MarketConfig) => MarketConfig) => save(markets.map((m) => (m.code === code ? fn(m) : m)));

  function addMarket(e: React.FormEvent) {
    e.preventDefault();
    const code = draft.code.trim().toUpperCase();
    const currency = draft.currency.trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(code)) return setErr("Country code must be two letters, e.g. ZM.");
    if (!/^[A-Z]{3}$/.test(currency)) return setErr("Currency must be a three-letter code, e.g. ZMW.");
    if (markets.some((m) => m.code === code)) return setErr(`${code} is already listed.`);
    if (draft.name.trim().length < 2) return setErr("Enter the country name.");
    setErr("");
    save([
      ...markets,
      {
        code,
        name: draft.name.trim(),
        currency,
        locale: draft.locale.trim() || `en-${code}`,
        languages: ["en"],
        shown: false,
        payments: [],
        fxMode: "live",
        fxBufferPct: 2,
        pricing: null,
        taxesConfirmedAt: null,
        roundTo: 1,
      },
    ]);
    setDraft({ code: "", name: "", currency: "", locale: "" });
  }

  return (
    <div className="space-y-6">
      <section className="card p-5 text-sm">
        <h3 className="font-bold text-navy-900">Markets</h3>
        <p className="mt-1 text-slate-600">
          Countries customers can shop from. Switching a market on adds it to the country picker in the site header, with
          prices converted to its currency. Delivered prices appear there only after you enter and confirm its delivery
          rates and import taxes; checkout opens once it has a working payment method. Changes save automatically.
        </p>
        <p className="mt-2 text-xs text-slate-500">
          Live exchange rates: {fx ? `${fx.source}, updated ${new Date(fx.fetchedAt).toLocaleString("en-GB")}` : "feed not reachable right now; markets fall back to rates you entered"}.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="text-left text-xs text-slate-500">
              <tr>
                <th className="py-2">Market</th>
                <th>Shown</th>
                <th>Currency</th>
                <th>1 USD now</th>
                <th>Delivery rates &amp; taxes</th>
                <th>Payment</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {markets.map((m) => {
                const rate = m.fxMode === "live" ? fx?.rates[m.currency] : m.code === HOME_MARKET ? store.settings.usdToKes : m.manualRates?.usd;
                const ready = m.code === HOME_MARKET ? "Pricing tab" : m.pricing && m.taxesConfirmedAt ? "Confirmed" : m.pricing ? "Entered, not confirmed" : "Not set";
                const pays = m.payments.filter((p) => PAYMENT_PROVIDERS[p].built);
                return (
                  <tr key={m.code} className="border-t align-top">
                    <td className="py-2 font-semibold text-navy-900">{m.name} <span className="font-mono text-xs text-slate-400">{m.code}</span></td>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Show ${m.name} to customers`}
                        checked={m.shown}
                        disabled={m.code === HOME_MARKET}
                        onChange={(e) => update(m.code, (x) => ({ ...x, shown: e.target.checked }))}
                      />
                    </td>
                    <td>{m.currency}</td>
                    <td className="tabular-nums">{rate ? `${rate.toFixed(2)} ${m.currency}` : <span className="text-amber-700">No rate</span>}{m.fxMode === "manual" && <span className="text-xs text-slate-400"> (manual)</span>}</td>
                    <td className={ready === "Not set" ? "text-amber-700" : ""}>{ready}</td>
                    <td>{pays.length ? pays.map((p) => PAYMENT_PROVIDERS[p].label).join(", ") : <span className="text-slate-400">None yet</span>}</td>
                    <td className="text-right">
                      <button type="button" className="font-semibold text-brand underline" onClick={() => setOpen(open === m.code ? null : m.code)}>
                        {open === m.code ? "Close" : "Edit"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {open && <MarketEditor key={open} m={markets.find((x) => x.code === open)!} update={(fn) => update(open, fn)} />}

      <form className="card grid gap-3 p-5 text-sm sm:grid-cols-5" onSubmit={addMarket}>
        <h3 className="font-bold text-navy-900 sm:col-span-5">Add a market</h3>
        <input className="input py-2" placeholder="Country code (ZM)" value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value })} aria-label="Country code" />
        <input className="input py-2" placeholder="Country name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} aria-label="Country name" />
        <input className="input py-2" placeholder="Currency (ZMW)" value={draft.currency} onChange={(e) => setDraft({ ...draft, currency: e.target.value })} aria-label="Currency code" />
        <input className="input py-2" placeholder="Locale (en-ZM)" value={draft.locale} onChange={(e) => setDraft({ ...draft, locale: e.target.value })} aria-label="Locale" />
        <button className="btn-primary py-2">Add market</button>
        {err && <p className="text-red-700 sm:col-span-5">{err}</p>}
      </form>
    </div>
  );
}

function MarketEditor({ m, update }: { m: MarketConfig; update: (fn: (m: MarketConfig) => MarketConfig) => void }) {
  const store = useStore();
  const home = m.code === HOME_MARKET;
  const p = m.pricing;
  // Any change to rates or taxes needs a fresh confirmation.
  const upP = (patch: Partial<MarketPricing>) =>
    update((x) => ({ ...x, pricing: { ...(x.pricing ?? blankPricing()), ...patch, carrierRates: {} }, taxesConfirmedAt: null }));
  const upFreight = (c: Country, k: keyof FreightRates, v: number) => p && upP({ freight: { ...p.freight, [c]: { ...p.freight[c], [k]: v } } });
  const upCustoms = (k: CustomsClass, f: "importDuty" | "excise", v: number) => p && upP({ customs: { ...p.customs, [k]: { ...p.customs[k], [f]: v } } });
  const confirm = () =>
    update((x) => {
      const at = new Date().toISOString();
      const rates = Object.fromEntries(
        (["air", "sea"] as ShippingMethod[]).map((meth) => [meth, { carrier: carrierName(store.settings, meth), source: `Entered by owner for ${x.name}`, setAt: at }]),
      );
      return { ...x, taxesConfirmedAt: at, pricing: x.pricing ? { ...x.pricing, carrierRates: rates } : x.pricing };
    });

  return (
    <section className="card space-y-5 p-5 text-sm">
      <h3 className="font-bold text-navy-900">{m.name} ({m.currency})</h3>

      <div className="grid gap-3 sm:grid-cols-4">
        <div>
          <label className="label" htmlFor="mk-fx">Exchange rate</label>
          <select id="mk-fx" className="input py-2" value={m.fxMode} onChange={(e) => update((x) => ({ ...x, fxMode: e.target.value as MarketConfig["fxMode"] }))}>
            <option value="live">Live market rate</option>
            <option value="manual">{home ? "My rates (Pricing tab)" : "My own rates"}</option>
          </select>
        </div>
        <Field label="Currency buffer %" value={m.fxBufferPct} onChange={(v) => update((x) => ({ ...x, fxBufferPct: v }))} />
        {m.fxMode === "manual" && !home && (
          <>
            <Field label={`1 USD in ${m.currency}`} value={m.manualRates?.usd ?? 0} onChange={(v) => update((x) => ({ ...x, manualRates: { usd: v, gbp: x.manualRates?.gbp ?? 0, setAt: new Date().toISOString() } }))} />
            <Field label={`1 GBP in ${m.currency}`} value={m.manualRates?.gbp ?? 0} onChange={(v) => update((x) => ({ ...x, manualRates: { usd: x.manualRates?.usd ?? 0, gbp: v, setAt: new Date().toISOString() } }))} />
          </>
        )}
        <Field label="Round prices up to" value={m.roundTo} onChange={(v) => update((x) => ({ ...x, roundTo: Math.max(1, v) }))} />
      </div>

      <div>
        <div className="label">Languages</div>
        <p className="text-slate-600">
          {m.languages.map((l) => LANGUAGE_NAMES[l] ?? l).join(", ")}. The site is translated into{" "}
          {UI_LANGUAGES.map((l) => LANGUAGE_NAMES[l]).join(", ")} only so far.
        </p>
      </div>

      <div>
        <div className="label">Payment methods</div>
        <div className="mt-1 space-y-1">
          {(Object.keys(PAYMENT_PROVIDERS) as PaymentProvider[]).map((id) => {
            const pp = PAYMENT_PROVIDERS[id];
            const allowed = pp.built && (id !== "mpesa" || home) && (!pp.currencies || pp.currencies.includes(m.currency));
            return (
              <label key={id} className={`flex items-start gap-2 ${allowed ? "" : "text-slate-400"}`}>
                <input
                  type="checkbox"
                  className="mt-1"
                  disabled={!allowed}
                  checked={m.payments.includes(id)}
                  onChange={(e) => update((x) => ({ ...x, payments: e.target.checked ? [...x.payments, id] : x.payments.filter((q) => q !== id) }))}
                />
                <span><b>{pp.label}</b> — {pp.note}</span>
              </label>
            );
          })}
        </div>
      </div>

      {home ? (
        <p className="rounded-lg bg-navy-50 p-3 text-slate-600">Kenya&apos;s delivery rates, taxes and fees are set in the Pricing tab.</p>
      ) : !p ? (
        <div className="rounded-lg bg-amber-50 p-3 text-amber-900">
          No delivery rates or import taxes entered for {m.name}. Customers there see product prices in {m.currency} and
          the item price plus &ldquo;shipping &amp; import taxes&rdquo;, with no delivered price.{" "}
          <button type="button" className="font-semibold underline" onClick={() => upP({})}>Enter rates and taxes</button>
        </div>
      ) : (
        <>
          <div>
            <h4 className="font-bold text-navy-900">Import taxes into {m.name}</h4>
            <p className="text-xs text-slate-500">Enter the rates from {m.name}&apos;s customs authority. Percentages of the customs value (product + freight + insurance).</p>
            <div className="mt-2 grid gap-3 sm:grid-cols-4">
              <Field label="VAT / sales tax %" value={p.vatPct} onChange={(v) => upP({ vatPct: v })} />
              <Field label="Insurance %" value={p.insurancePct} onChange={(v) => upP({ insurancePct: v })} />
            </div>
            <div className="mt-3 space-y-2">
              {p.levies.map((l, i) => (
                <div key={i} className="grid grid-cols-[1fr_120px_auto] items-end gap-2">
                  <div>
                    <label className="label" htmlFor={`lv-${i}`}>Levy name</label>
                    <input id={`lv-${i}`} className="input py-2" value={l.label} onChange={(e) => upP({ levies: p.levies.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
                  </div>
                  <Field label="%" value={l.pct} onChange={(v) => upP({ levies: p.levies.map((x, j) => (j === i ? { ...x, pct: v } : x)) })} />
                  <button type="button" className="pb-2 text-xs text-red-700 underline" onClick={() => upP({ levies: p.levies.filter((_, j) => j !== i) })}>Remove</button>
                </div>
              ))}
              <button type="button" className="text-xs font-semibold text-brand underline" onClick={() => upP({ levies: [...p.levies, { label: "", pct: 0 }] })}>Add a levy</button>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {(Object.keys(p.customs) as CustomsClass[]).map((k) => (
                <div key={k} className="grid grid-cols-[1fr_90px_90px] items-end gap-2">
                  <span className="pb-2 text-xs font-semibold text-slate-600">{p.customs[k].label}</span>
                  <Field label="Duty %" value={p.customs[k].importDuty} onChange={(v) => upCustoms(k, "importDuty", v)} />
                  <Field label="Excise %" value={p.customs[k].excise} onChange={(v) => upCustoms(k, "excise", v)} />
                </div>
              ))}
            </div>
          </div>

          <div>
            <h4 className="font-bold text-navy-900">Fees in {m.currency}</h4>
            <div className="mt-2 grid gap-3 sm:grid-cols-4">
              <Field label="Customs clearance" value={p.clearanceFee} onChange={(v) => upP({ clearanceFee: v })} />
              <Field label="Handling" value={p.handlingFee} onChange={(v) => upP({ handlingFee: v })} />
              <Field label="Minimum service fee" value={p.marginMin} onChange={(v) => upP({ marginMin: v })} />
              <div />
              <Field label="Local delivery: small" value={p.localDelivery.small} onChange={(v) => upP({ localDelivery: { ...p.localDelivery, small: v } })} />
              <Field label="Local delivery: medium" value={p.localDelivery.medium} onChange={(v) => upP({ localDelivery: { ...p.localDelivery, medium: v } })} />
              <Field label="Local delivery: large" value={p.localDelivery.large} onChange={(v) => upP({ localDelivery: { ...p.localDelivery, large: v } })} />
            </div>
          </div>

          {(["US", "UK"] as Country[]).map((c) => (
            <div key={c}>
              <h4 className="font-bold text-navy-900">Freight from {c === "US" ? "the United States" : "the United Kingdom"} to {m.name} ({m.currency})</h4>
              <div className="mt-2 grid gap-3 sm:grid-cols-3">
                {FREIGHT.map(([k, label]) => (
                  <Field key={k} label={label} value={p.freight[c][k]} onChange={(v) => upFreight(c, k, v)} />
                ))}
              </div>
            </div>
          ))}

          <div className="rounded-lg border border-slate-200 p-4">
            {m.taxesConfirmedAt ? (
              <p className="text-emerald-800">
                Confirmed {new Date(m.taxesConfirmedAt).toLocaleString("en-GB")}. Customers in {m.name} now see delivered prices
                {m.payments.length ? " and can check out." : ", but checkout stays closed until a payment method is added."} Editing any figure above
                withdraws the confirmation.
              </p>
            ) : (
              <>
                <p className="text-slate-700">
                  Delivered prices stay hidden in {m.name} until you confirm these figures are the
                  carriers&apos; own rates and {m.name}&apos;s current tax rules.
                </p>
                <button type="button" className="btn-primary mt-2 py-2" onClick={confirm}>
                  I confirm these rates and taxes for {m.name}
                </button>
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}
