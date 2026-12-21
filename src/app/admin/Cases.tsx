"use client";

import { useCallback, useEffect, useState } from "react";
import { CASE_STATUSES, PARTIES, type ProtectionCase } from "@/lib/retailers";
import { useStore } from "@/lib/store";
import { useAdmin } from "./AdminContext";

const when = (iso: string) => new Date(iso).toLocaleString("en-KE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Customer protection cases: evidence, responsible party, replies and outcome. */
export function Cases() {
  const admin = useAdmin();
  const [cases, setCases] = useState<ProtectionCase[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [filter, setFilter] = useState("active");
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    try {
      setCases((await admin.call<{ cases: ProtectionCase[] }>("/api/admin/cases")).cases);
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [admin]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load once when the tab opens
    void load();
  }, [load]);

  const closed = (c: ProtectionCase) => c.status.startsWith("Resolved") || c.status.startsWith("Closed");
  const shown = cases.filter((c) => (filter === "active" ? !closed(c) : filter === "closed" ? closed(c) : true));

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {[["active", "Open cases"], ["closed", "Resolved / closed"], ["all", "All"]].map(([v, l]) => (
          <button key={v} onClick={() => setFilter(v)} className={`pill ${filter === v ? "pill-active" : ""}`}>{l}</button>
        ))}
        <button className="text-xs font-semibold text-brand underline" onClick={load}>Refresh</button>
      </div>
      {err && <p className="text-sm text-red-700">{err}</p>}
      {shown.length === 0 && <p className="text-sm text-slate-500">No cases.</p>}
      <div className="space-y-2">
        {shown.map((c) => (
          <div key={c.id} className="card">
            <button className="flex w-full flex-wrap items-center justify-between gap-2 p-3 text-left" onClick={() => setOpen(open === c.id ? null : c.id)} aria-expanded={open === c.id}>
              <span>
                <b className="font-mono text-navy-900">{c.id}</b> <span className="text-sm">· {c.type}</span>{" "}
                <span className="text-xs text-slate-500">· order {c.orderId} · {when(c.createdAt)}</span>
              </span>
              <span className="text-xs">
                <span className="chip bg-slate-100 text-slate-700">{c.status}</span> <span className="text-slate-500">Responsible: {c.responsible}</span>
              </span>
            </button>
            {open === c.id && <CaseDetail c={c} onChange={(n) => setCases((l) => l.map((x) => (x.id === n.id ? n : x)))} />}
          </div>
        ))}
      </div>
    </div>
  );
}

function CaseDetail({ c, onChange }: { c: ProtectionCase; onChange: (c: ProtectionCase) => void }) {
  const admin = useAdmin();
  const store = useStore();
  const order = store.orders.find((o) => o.id === c.orderId);
  const [f, setF] = useState({ status: c.status as string, responsible: c.responsible as string, reply: "", internal: "", resolution: "" });
  const [msg, setMsg] = useState("");
  const closing = f.status.startsWith("Resolved") || f.status.startsWith("Closed");

  const save = async () => {
    try {
      const body: Record<string, unknown> = { reply: f.reply, internal: f.internal };
      if (f.status !== c.status) Object.assign(body, { status: f.status, resolution: f.resolution });
      if (f.responsible !== c.responsible) body.responsible = f.responsible;
      const j = await admin.call<{ case: ProtectionCase }>(`/api/admin/cases/${c.id}`, { method: "PATCH", body: JSON.stringify(body) });
      onChange(j.case);
      setF({ ...f, reply: "", internal: "", resolution: "" });
      setMsg("Saved.");
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  const openFile = async (id: number, name: string) => {
    const res = await fetch(`/api/admin/cases/${c.id}/files/${id}`, { headers: { Authorization: `Bearer ${admin.token}` } });
    if (!res.ok) return setMsg(`Couldn't open ${name}.`);
    const url = URL.createObjectURL(await res.blob());
    window.open(url, "_blank", "noopener");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  return (
    <div className="grid gap-5 border-t border-slate-200 p-4 text-sm lg:grid-cols-2">
      <div className="space-y-3">
        <div>
          <h4 className="font-bold text-navy-900">Order record</h4>
          {order ? (
            <ul className="mt-1 space-y-1 text-xs text-slate-700">
              <li>{order.customer.name} · {order.customer.phone} · payment {order.payment.status}{order.payment.reference && ` (${order.payment.reference})`}</li>
              {order.lines.map((l) => (
                <li key={l.productId} className={l.productId === c.productId ? "font-semibold" : ""}>
                  {l.qty} × {l.name} · {l.condition ?? "condition not recorded"}{l.grade && ` (${l.grade})`} · {l.retailer ?? "?"} [{l.retailerStatus ?? "status not recorded"}] · {l.returnSummary ?? "return terms not recorded"}
                </li>
              ))}
              {order.returnTermsAcceptedAt && <li>Return terms accepted {when(order.returnTermsAcceptedAt)}</li>}
              {order.procurement?.map((p, i) => <li key={i}>Purchase: {p.status}{p.supplierOrderRef && ` · retailer order ${p.supplierOrderRef}`}</li>)}
              {order.shipments?.map((x) => <li key={x.ref}>Shipment: {x.carrier} {x.ref}</li>)}
              {order.events.map((e, i) => <li key={i}>Tracking: {when(e.at)} · stage {e.stage + 1}{e.reference && ` · ${e.reference}`}</li>)}
            </ul>
          ) : (
            <p className="text-xs text-slate-500">Order {c.orderId} isn&apos;t loaded; use Refresh orders.</p>
          )}
        </div>
        <div>
          <h4 className="font-bold text-navy-900">Evidence ({c.files.length})</h4>
          <ul className="mt-1 text-xs">
            {c.files.map((x) => (
              <li key={x.id}>
                <button className="text-brand underline" onClick={() => openFile(x.id, x.name)}>{x.name}</button> · {(x.size / 1024).toFixed(0)} KB
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="font-bold text-navy-900">Conversation</h4>
          <ul className="mt-1 space-y-1.5 text-xs">
            {c.updates.map((u, i) => (
              <li key={i} className={u.by === "staff" ? "rounded bg-navy-50 p-2" : "rounded border border-slate-200 p-2"}>
                <span className="text-slate-500">{u.by === "staff" ? "You" : "Customer"} · {when(u.at)}</span>
                <p className="whitespace-pre-line text-slate-800">{u.text}</p>
              </li>
            ))}
          </ul>
          {c.internal.length > 0 && (
            <>
              <h4 className="mt-3 font-bold text-navy-900">Internal notes</h4>
              <ul className="text-xs text-slate-600">{c.internal.map((n, i) => <li key={i}>{when(n.at)} · {n.text}</li>)}</ul>
            </>
          )}
        </div>
      </div>
      <div className="space-y-2">
        <label className="block text-xs"><span className="label">Status</span>
          <select className="input py-2" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>{CASE_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        </label>
        <label className="block text-xs"><span className="label">Responsible party</span>
          <select className="input py-2" value={f.responsible} onChange={(e) => setF({ ...f, responsible: e.target.value })}>{PARTIES.map((s) => <option key={s}>{s}</option>)}</select>
        </label>
        {closing && f.status !== c.status && (
          <label className="block text-xs"><span className="label">Outcome, sent to the customer (required)</span>
            <textarea className="input py-2" rows={3} value={f.resolution} onChange={(e) => setF({ ...f, resolution: e.target.value })} />
          </label>
        )}
        <label className="block text-xs"><span className="label">Message to customer</span>
          <textarea className="input py-2" rows={3} value={f.reply} onChange={(e) => setF({ ...f, reply: e.target.value })} />
        </label>
        <label className="block text-xs"><span className="label">Internal note</span>
          <textarea className="input py-2" rows={2} value={f.internal} onChange={(e) => setF({ ...f, internal: e.target.value })} />
        </label>
        <button className="btn-primary" onClick={save}>Save</button>
        {msg && <span className="ml-2 text-xs text-slate-700">{msg}</span>}
      </div>
    </div>
  );
}
