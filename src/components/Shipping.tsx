"use client";


import { useStore, useMoney } from "@/lib/store";
import type { PriceBreakdown, ShippingMethod } from "@/lib/types";
import { PlaneIcon, ShipIcon } from "./Icons";

export function ShippingToggle({
  value,
  onChange,
  air,
  sea,
  compact = false,
  arrival,
  pending,
}: {
  value: ShippingMethod;
  onChange: (m: ShippingMethod) => void;
  air: PriceBreakdown | null;
  sea: PriceBreakdown | null;
  compact?: boolean;
  /** Optional formatter for the estimated arrival window. */
  arrival?: (b: PriceBreakdown) => string;
  /** Methods the item fits but whose carrier rates are not set yet. */
  pending?: Partial<Record<ShippingMethod, boolean>>;
}) {
  const kes = useMoney();
  const { carrier } = useStore();
  const opt = (m: ShippingMethod, b: PriceBreakdown | null) => {
    const Icon = m === "air" ? PlaneIcon : ShipIcon;
    const active = value === m;
    return (
      <button
        type="button"
        disabled={!b}
        onClick={() => onChange(m)}
        aria-pressed={active}
        className={`flex-1 rounded-xl border text-left transition duration-150 ${compact ? "p-2" : "p-3.5"} ${
          active
            ? "border-brand bg-[#eef3ff] ring-1 ring-brand dark:bg-[#15244a]"
            : "border-slate-200 hover:-translate-y-px hover:border-slate-400"
        } disabled:cursor-not-allowed disabled:opacity-40`}
      >
        <span className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-sm font-bold text-navy-900">
            <Icon width={16} height={16} /> {carrier(m)}
          </span>
          {!compact && (
            <span
              aria-hidden="true"
              className={`grid h-4 w-4 place-items-center rounded-full border-2 ${active ? "border-brand" : "border-slate-300"}`}
            >
              {active && <span className="h-1.5 w-1.5 rounded-full bg-brand" />}
            </span>
          )}
        </span>
        {b ? (
          <>
            <span className={`mt-1 block font-extrabold text-navy-900 tabular-nums ${compact ? "text-xs" : "text-base"}`}>
              {kes(b.total)}
            </span>
            <span className="block text-xs text-slate-500" suppressHydrationWarning>
              {arrival ? arrival(b) : `${b.daysMin}–${b.daysMax} days`}
            </span>
          </>
        ) : (
          <span className="mt-0.5 block text-xs text-slate-500">
            {pending?.[m] ? "Rates not set yet" : "Not available for this item"}
          </span>
        )}
      </button>
    );
  };
  return (
    <div className="flex gap-2" role="group" aria-label="Shipping method">
      {opt("air", air)}
      {opt("sea", sea)}
    </div>
  );
}

function MethodLabel({ m }: { m: ShippingMethod }) {
  const { carrier } = useStore();
  const Icon = m === "air" ? PlaneIcon : ShipIcon;
  return (
    <span className="inline-flex items-center gap-1">
      <Icon width={13} height={13} /> {carrier(m)}
    </span>
  );
}

/** optional rows are hidden when they are zero in every column (taxes a market doesn't have). */
type Row = { k: string; get: (b: PriceBreakdown) => number; hint?: (b: PriceBreakdown) => string; group?: string; optional?: boolean };

const ROWS: Row[] = [
  { k: "Product price (converted)", get: (b) => b.supplierKes, group: "Product" },
  { k: "International freight", get: (b) => b.freight, hint: (b) => b.chargeableLabel, group: "Shipping" },
  { k: "Cargo insurance", get: (b) => b.insurance },
  { k: "Import duty", get: (b) => b.importDuty, group: "Import taxes (estimated)" },
  { k: "Excise duty", get: (b) => b.excise },
  { k: "VAT", get: (b) => b.vat },
  { k: "Import Declaration Fee (IDF)", get: (b) => b.idf, optional: true },
  { k: "Railway Development Levy", get: (b) => b.rdl, optional: true },
  { k: "Other import levies", get: (b) => (b.levies ?? []).reduce((a, l) => a + l.amount, 0), hint: (b) => (b.levies ?? []).map((l) => l.label).join(", "), optional: true },
  { k: "Customs clearance", get: (b) => b.clearance, group: "Clearance & delivery" },
  { k: "Handling", get: (b) => b.handling },
  { k: "Local delivery", get: (b) => b.localDelivery },
  { k: "HONEST IMPORTS service fee", get: (b) => b.margin },
  { k: "Rounded up", get: (b) => b.rounding, group: "" },
];

/**
 * Complete landed-cost breakdown. With both methods available it shows air and
 * sea side by side, each column worked out on its own and adding up exactly.
 */
export function CostBreakdown({
  b,
  air,
  sea,
  selected,
  onSelect,
  qty = 1,
}: {
  b?: PriceBreakdown;
  air?: PriceBreakdown | null;
  sea?: PriceBreakdown | null;
  selected?: ShippingMethod;
  onSelect?: (m: ShippingMethod) => void;
  qty?: number;
}) {
  const kes = useMoney();
  const cols = (b ? [b] : [air, sea].filter(Boolean)) as PriceBreakdown[];
  const sel = selected ?? cols[0]?.method;
  const two = cols.length > 1;
  const cell = (m: ShippingMethod) =>
    `px-2 py-1.5 text-right tabular-nums sm:px-3 ${two && m === sel ? "bg-[#eef3ff] font-semibold text-navy-900 dark:bg-[#15244a]" : "text-slate-700"}`;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <h3 className="text-sm font-bold text-navy-900">
          Landed cost breakdown{qty > 1 ? " · per item" : ""}
        </h3>
        <span className="chip bg-gold-100 text-gold-600">Estimate</span>
      </div>
      <table className="w-full text-[13px]">
        <thead>
          <tr className="text-xs text-slate-500">
            <th className="px-4 py-2 text-left font-medium">Charge</th>
            {cols.map((c) => (
              <th key={c.method} className={`${cell(c.method)} font-bold`}>
                {onSelect && two ? (
                  <button type="button" onClick={() => onSelect(c.method)} className="underline-offset-2 hover:underline">
                    <MethodLabel m={c.method} />
                  </button>
                ) : (
                  <MethodLabel m={c.method} />
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.filter((r) => !r.optional || cols.some((c) => r.get(c) !== 0)).map((r) => (
            <BreakdownRow key={r.k} r={r} cols={cols} cell={cell} />
          ))}
          <tr className="border-t-2 border-slate-300 text-[15px] font-extrabold text-navy-900">
            <td className="px-4 py-2.5">Estimated total</td>
            {cols.map((c) => (
              <td key={c.method} className={`${cell(c.method)} py-2.5 text-[15px] font-extrabold`}>
                {kes(c.total)}
              </td>
            ))}
          </tr>
          {qty > 1 && (
            <tr className="font-bold text-navy-900">
              <td className="px-4 pb-2.5">× {qty} items</td>
              {cols.map((c) => (
                <td key={c.method} className={`${cell(c.method)} pb-2.5`}>
                  {kes(c.total * qty)}
                </td>
              ))}
            </tr>
          )}
        </tbody>
      </table>
      <p className="border-t border-slate-200 px-4 py-3 text-[11px] leading-relaxed text-slate-500">
        Every line is in whole shillings and each column adds up to its total. Taxes are estimated from the
        product&apos;s likely customs classification; KRA sets the final duty at clearance. We confirm the final
        amount before buying from the retailer.
      </p>
    </div>
  );
}

function BreakdownRow({ r, cols, cell }: { r: Row; cols: PriceBreakdown[]; cell: (m: ShippingMethod) => string }) {
  const kes = useMoney();
  // hide rows that are zero in every column (e.g. excise on laptops)
  if (cols.every((c) => r.get(c) === 0)) return null;
  return (
    <>
      {r.group && (
        <tr>
          <td colSpan={cols.length + 1} className="px-4 pt-3 pb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
            {r.group}
          </td>
        </tr>
      )}
      <tr className={r.group === "" ? "border-t border-slate-200" : ""}>
        <td className="px-4 py-1.5 text-slate-600">
          {r.k}
          {r.hint && cols.length === 1 && <span className="block text-[11px] text-slate-400">{r.hint(cols[0])}</span>}
        </td>
        {cols.map((c) => (
          <td key={c.method} className={cell(c.method)}>
            {kes(r.get(c))}
            {r.hint && cols.length > 1 && <span className="block text-[10px] font-normal text-slate-400">{r.hint(c)}</span>}
          </td>
        ))}
      </tr>
    </>
  );
}

const kg = (n: number) => `${n.toFixed(n < 1 ? 2 : 1)} kg`;

/** Plain-language explanation of actual, volumetric, chargeable and billed weight. */
export function WeightExplainer({
  b,
  dimsCm,
  showSea,
  showAir,
}: {
  b: PriceBreakdown;
  dimsCm: [number, number, number];
  showAir: boolean;
  showSea: boolean;
}) {
  const kes = useMoney();
  const { carrier } = useStore();
  const w = b.basis;
  const volCm3 = dimsCm[0] * dimsCm[1] * dimsCm[2];
  const steps: [string, string, string][] = [
    ["Actual weight", kg(w.actualKg), "The boxed item on the scale."],
    ["Volumetric weight", kg(w.volumetricKg), `Space it takes up: ${dimsCm.join(" × ")} cm ÷ ${w.volumetricDivisor.toLocaleString()}.`],
    ["Chargeable weight", kg(w.chargeableKg), "DHL charges whichever of the two is higher."],
    ["Billed weight", kg(w.billedKg), "Chargeable weight rounded up to the next 0.5 kg."],
  ];
  return (
    <details className="group rounded-2xl border border-slate-200 bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-bold text-navy-900">
        How shipping weight is charged
        <span className="text-slate-400 transition group-open:rotate-180">⌄</span>
      </summary>
      <div className="space-y-4 border-t border-slate-200 px-4 py-4 text-[13px]">
        {showAir && (
          <div>
            <p className="mb-2 flex items-center gap-1.5 font-semibold text-navy-900"><PlaneIcon width={15} height={15} /> {carrier("air")} (air)</p>
            <ol className="space-y-1.5">
              {steps.map(([k, v, note]) => (
                <li key={k} className="grid grid-cols-[1fr_auto] gap-x-3">
                  <span className="text-slate-700">{k}</span>
                  <span className="font-semibold text-navy-900 tabular-nums">{v}</span>
                  <span className="col-span-2 text-[11px] text-slate-500">{note}</span>
                </li>
              ))}
            </ol>
            <p className="mt-2 rounded-lg bg-navy-50 px-3 py-2 text-[12px] text-slate-700">
              {w.billedKg.toFixed(1)} kg × {kes(w.ratePerKg)}/kg = {kes(w.billedKg * w.ratePerKg)}
              {w.minChargeApplied ? (
                <>
                  , which is below the DHL Express minimum of <b>{kes(w.minCharge)}</b> per shipment, so the minimum
                  applies.
                </>
              ) : (
                "."
              )}
            </p>
          </div>
        )}
        {showSea && (
          <div>
            <p className="mb-1 flex items-center gap-1.5 font-semibold text-navy-900"><ShipIcon width={15} height={15} /> {carrier("sea")} (sea)</p>
            <p className="text-slate-600">
              Sea freight shares a container and is charged by volume. This item measures{" "}
              {(volCm3 / 1_000_000).toFixed(3)} CBM; the minimum is {w.minCbm} CBM, so it is billed as{" "}
              <b>
                {w.cbm.toFixed(3)} CBM × {kes(w.ratePerCbm)}
              </b>
              .
            </p>
          </div>
        )}
      </div>
    </details>
  );
}
