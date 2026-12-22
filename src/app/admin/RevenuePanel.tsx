"use client";

import { useCallback, useEffect, useState } from "react";
import { FULFILMENT_MODELS } from "@/lib/fulfilment";
import { PAYMENT_PROVIDERS } from "@/lib/markets";
import { useStore } from "@/lib/store";
import { useAdmin } from "./AdminContext";

type Kind = "customer_payment" | "owed_retailer" | "pass_through" | "revenue" | "retailer_paid" | "refund" | "refund_due";
interface Due { orderId: string; customer: string; phone: string; ref: string; provider: string; amount: number; currency: string; reason: string; at: string }
interface Total { month: string; currency: string; kind: Kind; amount: number; n: number }
interface Entry { at: string; order_id: string; kind: Kind; amount: number; currency: string; ref: string; note: string | null }

const KIND: Record<Kind, string> = {
  customer_payment: "Received from customers",
  owed_retailer: "Owed to retailers (item prices)",
  retailer_paid: "Paid to retailers",
  pass_through: "Pass-through (freight, taxes, clearance, delivery)",
  revenue: "HONEST IMPORTS revenue (fees, margin)",
  refund: "Refunded to customers",
  refund_due: "Extra payments to return",
};
const ORDER: Kind[] = ["customer_payment", "owed_retailer", "retailer_paid", "pass_through", "revenue", "refund_due", "refund"];
const fmt = (n: number, c: string) => `${c} ${n.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

/** Admin → Revenue: the ledger, with retailer money, pass-through and own revenue kept apart. */
export function RevenuePanel() {
  const store = useStore();
  const { call } = useAdmin();
  const [data, setData] = useState<{ totals: Total[]; recent: Entry[]; refundsDue: Due[]; backfilled: number } | null>(null);
  const [msg, setMsg] = useState("");
  const [refund, setRefund] = useState({ orderId: "", amount: "", ref: "", note: "" });

  const load = useCallback(async () => {
    try {
      setData(await call("/api/admin/ledger"));
    } catch (e) {
      setMsg((e as Error).message);
    }
  }, [call]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time fetch on mount
    void load();
  }, [load]);

  const groups = new Map<string, Total[]>();
  data?.totals.forEach((t) => groups.set(`${t.month} · ${t.currency}`, [...(groups.get(`${t.month} · ${t.currency}`) ?? []), t]));
  const ready = store.paymentsReady;

  return (
    <div className="space-y-5 text-sm">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="card space-y-2 p-4">
          <h3 className="font-bold text-navy-900">Payment providers</h3>
          {(Object.keys(PAYMENT_PROVIDERS) as (keyof typeof PAYMENT_PROVIDERS)[]).map((id) => (
            <p key={id} className="text-xs">
              <b>{PAYMENT_PROVIDERS[id].label}</b>:{" "}
              {!PAYMENT_PROVIDERS[id].built ? "not built" : id === "mpesa" ? "built (prompts need Daraja keys; Paybill fallback otherwise)" : ready[id] ? "key set, taking payments where you've switched it on in Markets" : "built, awaiting PAYSTACK_SECRET_KEY"}
            </p>
          ))}
          <p className="text-[11px] text-slate-500">
            Card payments count only after the server confirms them with Paystack. Webhook URL for the Paystack dashboard:{" "}
            <code>/api/payments/paystack/webhook</code>.
          </p>
        </div>
        <div className="card space-y-2 p-4">
          <h3 className="font-bold text-navy-900">How items are bought</h3>
          {Object.values(FULFILMENT_MODELS).map((m) => (
            <p key={m.label} className="text-xs">
              <b>{m.label}</b> {m.available ? <span className="text-emerald-700">(in use)</span> : <span className="text-slate-400">(not available)</span>}: {m.howMoneyFlows}{" "}
              {!m.available && <span className="text-slate-500">Needs: {m.needs}</span>}
            </p>
          ))}
        </div>
      </div>

      {!!data?.refundsDue.length && (
        <div className="rounded-lg bg-red-50 p-4 text-red-800">
          <h3 className="font-bold">Refunds to make ({data.refundsDue.length})</h3>
          <p className="text-xs">These payments came in for orders already paid or cancelled. Return the money, then record it below.</p>
          <ul className="mt-2 space-y-1 text-xs">
            {data.refundsDue.map((d) => (
              <li key={d.ref}><b className="font-mono">{d.orderId}</b> · {fmt(d.amount, d.currency)} · {d.customer}, {d.phone} · {d.reason} · {d.provider} <span className="font-mono">{d.ref}</span></li>
            ))}
          </ul>
        </div>
      )}
      {msg && <p className="rounded-lg bg-navy-50 px-3 py-2">{msg}</p>}
      {data?.backfilled ? <p className="text-xs text-slate-500">{data.backfilled} paid order(s) from before the ledger were added.</p> : null}

      <div className="card p-4">
        <h3 className="font-bold text-navy-900">Totals by month</h3>
        {!data && <p className="text-slate-500">Loading…</p>}
        {data && !data.totals.length && <p className="mt-1 text-slate-500">No confirmed payments yet, so the ledger is empty.</p>}
        <div className="mt-2 grid gap-3 md:grid-cols-2">
          {[...groups].map(([k, ts]) => (
            <div key={k} className="rounded-lg border p-3">
              <div className="font-semibold text-navy-900">{k}</div>
              <dl className="mt-1 grid grid-cols-[1fr_auto] gap-x-4 text-xs">
                {ORDER.map((kind) => {
                  const t = ts.find((x) => x.kind === kind);
                  return t ? [<dt key={kind + "t"}>{KIND[kind]}</dt>, <dd key={kind + "d"} className="text-right tabular-nums">{fmt(t.amount, t.currency)}</dd>] : null;
                })}
              </dl>
              <p className="mt-1 text-[11px] text-slate-500">Retailer payments are in the retailer&apos;s currency and appear under that currency.</p>
            </div>
          ))}
        </div>
      </div>

      <form
        className="card grid gap-2 p-4 sm:grid-cols-5"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            const j = await call<{ totals: Total[]; recent: Entry[]; refundsDue: Due[] }>("/api/admin/ledger", { method: "POST", body: JSON.stringify({ ...refund, amount: Number(refund.amount) }) });
            setData((d) => ({ backfilled: d?.backfilled ?? 0, ...j }));
            setRefund({ orderId: "", amount: "", ref: "", note: "" });
            setMsg("Refund recorded.");
          } catch (err) {
            setMsg((err as Error).message);
          }
        }}
      >
        <div className="sm:col-span-5">
          <h3 className="font-bold text-navy-900">Record a refund</h3>
          <p className="text-xs text-slate-500">For a refund you have already made in the Paystack dashboard or by M-Pesa. This records it; it doesn&apos;t send money.</p>
        </div>
        <input className="input py-1.5 font-mono" placeholder="Order no." aria-label="Order number" required value={refund.orderId} onChange={(e) => setRefund({ ...refund, orderId: e.target.value })} />
        <input className="input py-1.5" type="number" min="0" step="0.01" placeholder="Amount" aria-label="Refund amount" required value={refund.amount} onChange={(e) => setRefund({ ...refund, amount: e.target.value })} />
        <input className="input py-1.5" placeholder="Refund reference" aria-label="Refund reference" required value={refund.ref} onChange={(e) => setRefund({ ...refund, ref: e.target.value })} />
        <input className="input py-1.5" placeholder="Note (optional)" aria-label="Note" value={refund.note} onChange={(e) => setRefund({ ...refund, note: e.target.value })} />
        <button className="btn-outline">Record refund</button>
      </form>

      {!!data?.recent.length && (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-left text-slate-500"><tr><th className="p-2">When</th><th className="p-2">Order</th><th className="p-2">Entry</th><th className="p-2 text-right">Amount</th><th className="p-2">Reference</th></tr></thead>
            <tbody>
              {data.recent.map((e, i) => (
                <tr key={i} className="border-t">
                  <td className="p-2">{e.at.slice(0, 16)}</td>
                  <td className="p-2 font-mono">{e.order_id}</td>
                  <td className="p-2">{KIND[e.kind]}{e.note ? ` · ${e.note}` : ""}</td>
                  <td className="p-2 text-right tabular-nums">{fmt(e.amount, e.currency)}</td>
                  <td className="p-2 font-mono">{e.ref}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
