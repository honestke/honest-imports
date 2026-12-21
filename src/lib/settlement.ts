import type { Currency, MoneySplit, PriceBreakdown, Procurement, Product } from "./types";

export interface SettleLine {
  p: Product;
  qty: number;
  b: PriceBreakdown;
}

/**
 * How one order's money divides, from the same breakdown the customer saw:
 * - supplier: the item price owed to the retailer
 * - pass-through: freight, insurance, duty/VAT/levies, clearance and local delivery paid to third parties
 * - business: handling, service margin and rounding kept by HONEST IMPORTS
 * The three always add up to the order total.
 */
export function computeSplit(lines: SettleLine[]): MoneySplit {
  const sum = (f: (l: SettleLine) => number) => lines.reduce((n, l) => n + f(l) * l.qty, 0);
  const totalKes = sum((l) => l.b.total);
  const supplierKes = sum((l) => l.b.supplierKes);
  const passThroughKes = sum((l) => l.b.freight + l.b.insurance + l.b.taxes + l.b.clearance + l.b.localDelivery);
  const fxRate: Partial<Record<Currency, number>> = {};
  const foreign = new Map<Currency, number>();
  for (const l of lines) {
    fxRate[l.p.currency] = l.b.fxRate;
    foreign.set(l.p.currency, (foreign.get(l.p.currency) ?? 0) + l.p.supplierPrice * l.qty);
  }
  return {
    supplierKes,
    passThroughKes,
    businessKes: totalKes - supplierKes - passThroughKes,
    totalKes,
    fxRate,
    supplierForeign: [...foreign].map(([currency, amount]) => ({ currency, amount: Math.round(amount * 100) / 100 })),
  };
}

export function buildProcurement(lines: SettleLine[], at: string, note?: (p: Product) => string | undefined): Procurement[] {
  return lines.map((l) => ({
    productId: l.p.id,
    retailer: l.p.retailer,
    sourceUrl: l.p.sourceUrl,
    supplierRef: l.p.supplierRef,
    expected: { amount: Math.round(l.p.supplierPrice * l.qty * 100) / 100, currency: l.p.currency },
    status: "Awaiting payment confirmation",
    updatedAt: at,
    note: note?.(l.p),
  }));
}

export const isPaid = (s: string) => s === "Paid" || s === "Confirmed";
