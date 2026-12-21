"use client";

import { useState } from "react";
import { kes, money } from "@/lib/pricing";
import { isPaid } from "@/lib/settlement";
import { useStore } from "@/lib/store";
import { useAdmin } from "./AdminContext";
import type { Currency, Order, Procurement, ProcurementStatus } from "@/lib/types";

const TONE: Partial<Record<ProcurementStatus, string>> = {
  "Ready to buy": "bg-[#eef4ff] text-brand",
  "Purchased from supplier": "bg-emerald-50 text-emerald-700",
  "Price changed - review": "bg-amber-50 text-amber-800",
  "Supplier payment failed": "bg-red-50 text-red-700",
  "Out of stock at supplier": "bg-red-50 text-red-700",
};

/**
 * Manual buying queue. HONEST IMPORTS pays retailers itself (no retailer here
 * offers automated ordering to us yet); staff record the retailer's order
 * number and the amount actually charged, so the books show what was really paid.
 */
export function BuyingQueue() {
  const store = useStore();
  const [filter, setFilter] = useState<"open" | "all">("open");
  const product = (id: string) => store.product(id);

  const admin = useAdmin();
  const update = (orderId: string, idx: number, patch: Partial<Procurement>) =>
    admin
      .orderAction(orderId, { action: "procurement", index: idx, status: patch.status, supplierOrderRef: patch.supplierOrderRef, paidAmount: patch.paid?.amount })
      .catch((e) => store.notify((e as Error).message));

  const rows = store.orders.flatMap((o) => (o.procurement ?? []).map((p, idx) => ({ o, p, idx })));
  const open = rows.filter(({ p }) => !["Purchased from supplier", "Cancelled"].includes(p.status));
  const shown = filter === "open" ? open : rows;

  // finance summary
  const paidOrders = store.orders.filter((o) => isPaid(o.payment.status));
  const collected = paidOrders.reduce((n, o) => n + o.total, 0);
  const split = paidOrders.reduce(
    (m, o) => (o.split ? { s: m.s + o.split.supplierKes, t: m.t + o.split.passThroughKes, b: m.b + o.split.businessKes } : m),
    { s: 0, t: 0, b: 0 },
  );
  const spent = new Map<Currency, number>();
  const owed = new Map<Currency, number>();
  for (const { o, p } of rows) {
    if (p.status === "Purchased from supplier" && p.paid) spent.set(p.paid.currency, (spent.get(p.paid.currency) ?? 0) + p.paid.amount);
    else if (isPaid(o.payment.status) && p.status !== "Cancelled") owed.set(p.expected.currency, (owed.get(p.expected.currency) ?? 0) + p.expected.amount);
  }
  const fmt = (m: Map<Currency, number>) => (m.size ? [...m].map(([c, n]) => money(Math.round(n * 100) / 100, c)).join(" + ") : "None");

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Box k="Collected from customers" v={kes(collected)} sub={`${paidOrders.length} paid orders`} />
        <Box k="Supplier share (item prices)" v={kes(split.s)} sub="owed to retailers" />
        <Box k="Freight, taxes & delivery" v={kes(split.t)} sub="paid to shippers, KRA, couriers" />
        <Box k="HONEST IMPORTS share" v={kes(split.b)} sub="handling, service fee, rounding" />
        <Box k="Still to buy from retailers" v={fmt(owed)} sub="paid orders not yet purchased" />
        <Box k="Paid to retailers" v={fmt(spent)} sub="as recorded by staff" />
      </div>
      <p className="rounded-lg bg-navy-50 px-4 py-3 text-xs text-slate-600">
        Customer payments go to the HONEST IMPORTS M-Pesa account. Retailers are paid by staff when each item is
        bought; nothing here pays a retailer automatically, and an item is only marked purchased once staff enter the
        retailer&apos;s order number and the amount actually charged.
      </p>

      <div className="flex items-center justify-between">
        <h3 className="font-bold text-navy-900">Items to buy ({open.length} open)</h3>
        <div className="flex gap-1 text-xs">
          {(["open", "all"] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)} className={`pill ${filter === f ? "pill-active" : ""}`}>
              {f === "open" ? "Open" : "All"}
            </button>
          ))}
        </div>
      </div>

      {!shown.length && <p className="text-sm text-slate-500">Nothing in the queue. Items appear here when customers place orders.</p>}
      <div className="space-y-3">
        {shown.map(({ o, p, idx }) => (
          <QueueItem key={`${o.id}-${idx}`} o={o} p={p} name={product(p.productId)?.name ?? p.productId} onUpdate={(patch) => update(o.id, idx, patch)} />
        ))}
      </div>
    </div>
  );
}

function Box({ k, v, sub }: { k: string; v: string; sub: string }) {
  return (
    <div className="card p-4">
      <div className="text-xs font-semibold text-slate-500">{k}</div>
      <div className="mt-1 text-lg font-extrabold text-navy-900 tabular-nums">{v}</div>
      <div className="text-[11px] text-slate-400">{sub}</div>
    </div>
  );
}

function QueueItem({ o, p, name, onUpdate }: { o: Order; p: Procurement; name: string; onUpdate: (patch: Partial<Procurement>) => void }) {
  const paid = isPaid(o.payment.status);
  const [ref, setRef] = useState("");
  const [amount, setAmount] = useState(String(p.expected.amount));
  const status: ProcurementStatus = p.status === "Awaiting payment confirmation" && paid ? "Ready to buy" : p.status;

  return (
    <div className="card p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <b className="text-navy-900">{name}</b>
          <div className="text-xs text-slate-500">
            Order <span className="font-mono">{o.id}</span> · {p.retailer} · expected {money(p.expected.amount, p.expected.currency)}
          </div>
        </div>
        <span className={`chip ${TONE[status] ?? "bg-slate-100 text-slate-600"}`}>{status}</span>
      </div>
      {p.note && <p className="mt-2 text-xs text-slate-500">{p.note}</p>}
      {p.supplierOrderRef && (
        <p className="mt-2 text-xs text-emerald-700">
          Retailer order {p.supplierOrderRef}
          {p.paid && ` · paid ${money(p.paid.amount, p.paid.currency)}`} · {p.updatedAt.slice(0, 10)}
        </p>
      )}
      {!paid && status === "Awaiting payment confirmation" && (
        <p className="mt-2 text-xs text-amber-800">Waiting for the customer&apos;s M-Pesa payment. Do not buy yet.</p>
      )}
      {paid && !["Purchased from supplier", "Cancelled"].includes(status) && (
        <div className="mt-3 flex flex-wrap items-end gap-2 border-t pt-3">
          {p.sourceUrl && (
            <a href={p.sourceUrl} target="_blank" rel="noreferrer" className="btn-outline px-3 py-1.5 text-xs">
              Open at {p.retailer}
            </a>
          )}
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              onUpdate({ status: "Purchased from supplier", supplierOrderRef: ref.trim(), paid: { amount: Number(amount), currency: p.expected.currency } });
            }}
          >
            <label className="text-xs">
              <span className="label">Retailer order no.</span>
              <input className="input py-1.5" required value={ref} onChange={(e) => setRef(e.target.value)} />
            </label>
            <label className="text-xs">
              <span className="label">Amount charged ({p.expected.currency})</span>
              <input className="input w-28 py-1.5" type="number" step="0.01" min={0} required value={amount} onChange={(e) => setAmount(e.target.value)} />
            </label>
            <button className="btn-primary px-3 py-1.5 text-xs">Mark purchased</button>
          </form>
          <select
            aria-label="Set problem status"
            className="input w-auto py-1.5 text-xs"
            value=""
            onChange={(e) => e.target.value && onUpdate({ status: e.target.value as ProcurementStatus })}
          >
            <option value="">Report a problem…</option>
            <option>Price changed - review</option>
            <option>Out of stock at supplier</option>
            <option>Supplier payment failed</option>
            <option>Cancelled</option>
          </select>
        </div>
      )}
    </div>
  );
}
