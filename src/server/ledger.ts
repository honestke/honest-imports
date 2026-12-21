import "server-only";
import { isPaid } from "@/lib/settlement";
import type { Order } from "@/lib/types";
import { db, ensureDb } from "./db";

/**
 * Money ledger. Each entry is one fact about one order, written once
 * (unique on order, kind and reference), so a repeated callback can't
 * double-count. Retailer money, pass-through costs and HONEST IMPORTS'
 * own revenue are separate kinds and are never netted against each other.
 *
 *  customer_payment  money received from the customer (order currency)
 *  owed_retailer     item price owed to the retailer, from the checkout breakdown
 *  pass_through      freight, insurance, duty/VAT/levies, clearance, local delivery
 *  revenue           handling, service fee and rounding kept by HONEST IMPORTS
 *  retailer_paid     what staff actually paid the retailer (retailer currency)
 *  refund            money returned to the customer (negative)
 */
export type LedgerKind = "customer_payment" | "owed_retailer" | "pass_through" | "revenue" | "retailer_paid" | "refund";

export interface LedgerEntry {
  at: string;
  order_id: string;
  kind: LedgerKind;
  amount: number;
  currency: string;
  ref: string;
  note: string | null;
}

async function add(orderId: string, kind: LedgerKind, amount: number, currency: string, ref: string, note?: string, at?: string) {
  await db().query(
    `INSERT INTO ledger_entries (order_id, kind, amount, currency, ref, note, at) VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7::timestamptz, now()))
     ON CONFLICT (order_id, kind, ref) DO NOTHING`,
    [orderId, kind, Math.round(amount * 100) / 100, currency, ref, note ?? null, at ?? null],
  );
}

const orderCurrency = (o: Order) => o.currency ?? "KES";

/** A confirmed payment: what came in and how it divides. */
export async function recordPaid(o: Order, ref: string, provider: string, at?: string) {
  await ensureDb();
  const c = orderCurrency(o);
  await add(o.id, "customer_payment", o.total, c, ref, provider, at);
  if (o.split) {
    await add(o.id, "owed_retailer", o.split.supplierKes, c, ref, undefined, at);
    await add(o.id, "pass_through", o.split.passThroughKes, c, ref, undefined, at);
    await add(o.id, "revenue", o.split.businessKes, c, ref, undefined, at);
  }
}

/** Staff bought an item from the retailer. */
export async function recordRetailerPaid(orderId: string, retailerOrderRef: string, amount: number, currency: string, retailer: string) {
  await ensureDb();
  await add(orderId, "retailer_paid", amount, currency, retailerOrderRef, retailer);
}

export async function recordRefund(orderId: string, amount: number, currency: string, ref: string, note: string) {
  await ensureDb();
  await add(orderId, "refund", -Math.abs(amount), currency, ref, note);
}

/** Paid orders from before the ledger existed get their entries once (idempotent). */
export async function backfill() {
  await ensureDb();
  const rows = (await db().query(
    `SELECT o.data FROM orders o WHERE o.payment_status IN ('Paid', 'Confirmed')
       AND NOT EXISTS (SELECT 1 FROM ledger_entries l WHERE l.order_id = o.id AND l.kind = 'customer_payment')`,
  )) as { data: Order }[];
  for (const { data: o } of rows) {
    if (!isPaid(o.payment.status)) continue;
    const paidAt = o.events.find((e) => e.stage === 1)?.at;
    await recordPaid(o, o.payment.reference ?? "unrecorded", "backfill", paidAt);
  }
  return rows.length;
}

export async function ledgerSummary() {
  await ensureDb();
  const totals = (await db().query(
    `SELECT to_char(date_trunc('month', at), 'YYYY-MM') AS month, currency, kind, sum(amount)::float AS amount, count(*)::int AS n
     FROM ledger_entries GROUP BY 1, 2, 3 ORDER BY 1 DESC, 2, 3`,
  )) as { month: string; currency: string; kind: LedgerKind; amount: number; n: number }[];
  const recent = (await db().query(`SELECT at::text, order_id, kind, amount::float, currency, ref, note FROM ledger_entries ORDER BY at DESC, id DESC LIMIT 60`)) as LedgerEntry[];
  return { totals, recent };
}
