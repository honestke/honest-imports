"use client";

import { arrivalWindow } from "@/lib/pricing";
import { useStore, useMoney } from "@/lib/store";

export function useCartTotals() {
  const { cart, product, price, ships } = useStore();
  const lines = cart
    .map((i) => {
      const p = product(i.productId);
      if (!p) return null;
      const air = ships(p, "air") ? price(p, "air") : null;
      const sea = ships(p, "sea") ? price(p, "sea") : null;
      const method = i.method === "air" && !air && sea ? "sea" : i.method === "sea" && !sea && air ? "air" : i.method;
      // No carrier rates set for this item yet: it stays in the bag but cannot be priced or ordered.
      const pending = !air && !sea;
      const b = price(p, method);
      return { item: i, p, method, b, air, sea, pending, waiting: { air: p.airEligible && !air, sea: p.seaEligible && !sea } };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
  const sum = (f: (l: (typeof lines)[number]) => number) => lines.reduce((n, l) => n + (l.pending ? 0 : f(l) * l.item.qty), 0);
  const pending = lines.filter((l) => l.pending).length;
  const products = sum((l) => l.b.supplierKes);
  const shipping = sum((l) => l.b.freight + l.b.insurance);
  const taxes = sum((l) => l.b.taxes);
  const fees = sum((l) => l.b.clearance + l.b.handling + l.b.localDelivery + l.b.margin);
  const total = sum((l) => l.b.total);
  const priced = lines.filter((l) => !l.pending);
  const maxDays = Math.max(0, ...priced.map((l) => l.b.daysMax));
  const minDays = Math.max(0, ...priced.map((l) => l.b.daysMin));
  return { lines, products, shipping, taxes, fees, total, minDays, maxDays, pending };
}

export function Summary({ t }: { t: ReturnType<typeof useCartTotals> }) {
  const kes = useMoney();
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
      {t.pending > 0 && (
        <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-800">
          {t.pending === 1 ? "One item can't" : `${t.pending} items can't`} be priced yet because our shipping rates for it
          aren&apos;t set. Remove {t.pending === 1 ? "it" : "them"} to check out, or ask us for a quote.
        </p>
      )}
      {t.lines.length > t.pending && (
        <p className="text-xs text-slate-500" suppressHydrationWarning>
          Latest item arrives in about {t.maxDays} days{now !== null && <> (by {arrivalWindow(t.maxDays, t.maxDays, now).split(" – ")[0]})</>}.
        </p>
      )}
    </dl>
  );
}

