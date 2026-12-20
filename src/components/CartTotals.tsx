"use client";

import { arrivalWindow, kes } from "@/lib/pricing";
import { useStore } from "@/lib/store";

export function useCartTotals() {
  const { cart, product, price } = useStore();
  const lines = cart
    .map((i) => {
      const p = product(i.productId);
      if (!p) return null;
      const method = i.method === "air" && !p.airEligible ? "sea" : i.method === "sea" && !p.seaEligible ? "air" : i.method;
      const b = price(p, method);
      return { item: i, p, method, b, air: p.airEligible ? price(p, "air") : null, sea: p.seaEligible ? price(p, "sea") : null };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
  const sum = (f: (l: (typeof lines)[number]) => number) => lines.reduce((n, l) => n + f(l) * l.item.qty, 0);
  const products = sum((l) => l.b.supplierKes);
  const shipping = sum((l) => l.b.freight + l.b.insurance);
  const taxes = sum((l) => l.b.taxes);
  const fees = sum((l) => l.b.clearance + l.b.handling + l.b.localDelivery + l.b.margin);
  const total = sum((l) => l.b.total);
  const maxDays = Math.max(0, ...lines.map((l) => l.b.daysMax));
  const minDays = Math.max(0, ...lines.map((l) => l.b.daysMin));
  return { lines, products, shipping, taxes, fees, total, minDays, maxDays };
}

export function Summary({ t }: { t: ReturnType<typeof useCartTotals> }) {
  const { now } = useStore();
  return (
    <dl className="space-y-2 text-sm">
      {[
        ["Products", t.products],
        ["International shipping & insurance", t.shipping],
        ["Duties, VAT & levies (est.)", t.taxes],
        ["Clearance, handling, delivery & service", t.fees],
      ].map(([k, v]) => (
        <div key={k as string} className="flex justify-between">
          <dt className="text-slate-600">{k}</dt>
          <dd className="whitespace-nowrap tabular-nums">{kes(v as number)}</dd>
        </div>
      ))}
      <div className="flex justify-between border-t pt-3 text-lg font-extrabold text-navy-900">
        <dt>Estimated total</dt>
        <dd className="tabular-nums">{kes(t.total)}</dd>
      </div>
      {t.lines.length > 0 && (
        <p className="text-xs text-slate-500" suppressHydrationWarning>
          Latest item arrives in about {t.maxDays} days{now !== null && <> (by {arrivalWindow(t.maxDays, t.maxDays, now).split(" – ")[0]})</>}.
        </p>
      )}
    </dl>
  );
}

