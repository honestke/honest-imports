"use client";

import { useCallback, useEffect, useState } from "react";
import { CASE_TYPES, type ProtectionCase } from "@/lib/retailers";
import type { Order } from "@/lib/types";

const when = (iso: string) => new Date(iso).toLocaleString("en-KE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** The customer's protection cases for this order, and a form to open one with evidence. */
export function ProtectionPanel({ order, phone }: { order: Order; phone: string }) {
  const [cases, setCases] = useState<ProtectionCase[]>([]);
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const r = await fetch(`/api/cases?${new URLSearchParams({ orderId: order.id, phone })}`);
    const j = await r.json().catch(() => ({ ok: false }));
    if (j.ok) setCases(j.cases);
  }, [order.id, phone]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load this order's cases
    void load();
  }, [load]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const files = fd.getAll("files").filter((f) => f instanceof File && f.size > 0) as File[];
    if (files.length > 3) return setMsg("Attach up to 3 files.");
    if (files.some((f) => f.size > 2 * 1024 * 1024)) return setMsg("Each file must be 2 MB or smaller.");
    fd.set("orderId", order.id);
    fd.set("phone", phone);
    setBusy(true);
    setMsg("");
    try {
      const r = await fetch("/api/cases", { method: "POST", body: fd });
      const j = await r.json();
      if (!j.ok) return setMsg(j.reason ?? "Could not open the case.");
      form.reset();
      setShow(false);
      setMsg(`Case ${j.case.id} opened. We'll reply here and by phone or email.`);
      await load();
    } catch {
      setMsg("We couldn't reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function sendReply(id: string) {
    const text = (reply[id] ?? "").trim();
    if (!text) return;
    const r = await fetch(`/api/cases/${id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ orderId: order.id, phone, text }) });
    const j = await r.json().catch(() => ({ ok: false }));
    if (!j.ok) return setMsg(j.reason ?? "Could not send.");
    setReply({ ...reply, [id]: "" });
    await load();
  }

  return (
    <section className="card mt-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold text-navy-900">Problem with this order?</h2>
        {!show && <button className="btn-outline py-2 text-sm" onClick={() => setShow(true)}>Report a problem</button>}
      </div>
      {msg && <p className="mt-2 text-sm text-slate-700" role="status">{msg}</p>}
      {show && (
        <form className="mt-4 space-y-3 text-sm" onSubmit={submit}>
          <label className="block"><span className="label">What went wrong</span>
            <select name="type" className="input" required defaultValue="">
              <option value="" disabled>Choose…</option>
              {CASE_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
          {order.lines.length > 1 && (
            <label className="block"><span className="label">Which item</span>
              <select name="productId" className="input">
                <option value="">The whole order</option>
                {order.lines.map((l) => <option key={l.productId} value={l.productId}>{l.name}</option>)}
              </select>
            </label>
          )}
          <label className="block"><span className="label">Describe the problem</span>
            <textarea name="description" className="input" rows={4} minLength={20} required placeholder="What you received or what happened, and when." />
          </label>
          <label className="block"><span className="label">Photos or documents (up to 3, 2 MB each: JPG, PNG, WebP or PDF)</span>
            <input name="files" type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf" className="block text-sm" />
          </label>
          <div className="flex gap-2">
            <button className="btn-primary" disabled={busy}>{busy ? "Sending…" : "Open case"}</button>
            <button type="button" className="btn-outline" onClick={() => setShow(false)}>Cancel</button>
          </div>
        </form>
      )}
      {cases.length > 0 && (
        <ul className="mt-5 space-y-4">
          {cases.map((c) => (
            <li key={c.id} className="rounded-lg border border-slate-200 p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <b className="font-mono text-navy-900">{c.id}</b>
                <span className="chip bg-slate-100 text-slate-700">{c.status}</span>
              </div>
              <p className="text-xs text-slate-500">{c.type} · opened {when(c.createdAt)} · responsible: {c.responsible}</p>
              <ul className="mt-2 space-y-1.5 text-[13px]">
                {c.updates.map((u, i) => (
                  <li key={i} className={u.by === "staff" ? "rounded bg-navy-50 p-2" : "p-2"}>
                    <span className="text-xs text-slate-500">{u.by === "staff" ? "HONEST IMPORTS" : "You"} · {when(u.at)}</span>
                    <p className="whitespace-pre-line">{u.text}</p>
                  </li>
                ))}
              </ul>
              {c.files.length > 0 && <p className="mt-1 text-xs text-slate-500">{c.files.length} file{c.files.length > 1 ? "s" : ""} attached</p>}
              {!c.status.startsWith("Resolved") && !c.status.startsWith("Closed") && (
                <div className="mt-2 flex gap-2">
                  <input className="input py-2" aria-label={`Reply on ${c.id}`} placeholder="Add a message" value={reply[c.id] ?? ""} onChange={(e) => setReply({ ...reply, [c.id]: e.target.value })} />
                  <button className="btn-outline py-2" onClick={() => sendReply(c.id)}>Send</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
