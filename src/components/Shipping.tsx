"use client";

import { kes } from "@/lib/pricing";
import type { PriceBreakdown, ShippingMethod } from "@/lib/types";
import { PlaneIcon, ShipIcon } from "./Icons";

export function ShippingToggle({
  value,
  onChange,
  air,
  sea,
  compact = false,
}: {
  value: ShippingMethod;
  onChange: (m: ShippingMethod) => void;
  air: PriceBreakdown | null;
  sea: PriceBreakdown | null;
  compact?: boolean;
}) {
  const opt = (m: ShippingMethod, b: PriceBreakdown | null) => {
    const Icon = m === "air" ? PlaneIcon : ShipIcon;
    const active = value === m;
    return (
      <button
        type="button"
        disabled={!b}
        onClick={() => onChange(m)}
        aria-pressed={active}
        className={`flex-1 rounded-lg border text-left transition ${compact ? "p-2" : "p-3"} ${
          active ? "border-navy-900 bg-navy-50 ring-1 ring-navy-900" : "border-slate-200 hover:border-slate-400"
        } disabled:cursor-not-allowed disabled:opacity-40`}
      >
        <span className="flex items-center gap-1.5 text-sm font-bold text-navy-900">
          <Icon width={16} height={16} /> {m === "air" ? "Air freight" : "Sea freight"}
        </span>
        {b ? (
          <span className="mt-0.5 block text-xs text-slate-600">
            {kes(b.total)} · {b.daysMin}–{b.daysMax} days
          </span>
        ) : (
          <span className="mt-0.5 block text-xs text-slate-500">Not available for this item</span>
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

export function CostBreakdown({ b, qty = 1 }: { b: PriceBreakdown; qty?: number }) {
  const rows: [string, number, string?][] = [
    ["Product (converted to KSh)", b.supplierKes],
    [`International freight — ${b.method === "air" ? "air" : "sea"}`, b.freight, b.chargeableLabel],
    ["Cargo insurance", b.insurance],
    ["Import duty", b.importDuty],
    ["Excise duty", b.excise],
    ["VAT", b.vat],
    ["IDF & Railway levies", b.idf + b.rdl],
    ["Customs clearance", b.clearance],
    ["Handling", b.handling],
    ["Local delivery", b.localDelivery],
    ["HONEST IMPORTS service fee", b.margin],
  ];
  return (
    <div className="rounded-xl border border-slate-200 bg-navy-50/50 p-4">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-bold text-navy-900">Estimated cost breakdown</h3>
        <span className="chip bg-gold-100 text-gold-600">Estimate</span>
      </div>
      <dl className="space-y-1.5 text-sm">
        {rows.map(([k, v, hint]) => (
          <div key={k} className="flex justify-between gap-3">
            <dt className="text-slate-600">
              {k}
              {hint && <span className="block text-[11px] text-slate-400">{hint}</span>}
            </dt>
            <dd className="font-medium tabular-nums">{kes(v * qty)}</dd>
          </div>
        ))}
        <div className="mt-2 flex justify-between border-t border-slate-300 pt-2 text-base font-extrabold text-navy-900">
          <dt>Estimated total{qty > 1 ? ` (×${qty})` : ""}</dt>
          <dd className="tabular-nums">{kes(b.total * qty)}</dd>
        </div>
      </dl>
      <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
        Taxes are estimated from the product&apos;s likely customs classification. Final duty is set by
        KRA at clearance. Charges marked as estimates become confirmed charges only once your order
        is reviewed and confirmed.
      </p>
    </div>
  );
}
