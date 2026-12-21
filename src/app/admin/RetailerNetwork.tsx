"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { RetailerStatusChip } from "@/components/Trust";
import {
  CARRIERS,
  CARRIER_DIMENSIONS,
  CHECKS,
  PILLARS,
  RETAILER_CATEGORIES,
  RETAILER_STATUSES,
  TRUST_DIMENSIONS,
  approvalGaps,
  defaultCarrierQuality,
  effectiveStatus,
  trustLabels,
  type CarrierDimension,
  type CheckResult,
  type Pillar,
  type PillarDecision,
  type RetailerRecord,
  type TrustDimension,
  type TrustRating,
} from "@/lib/retailers";
import { useStore } from "@/lib/store";
import type { Carrier, Country } from "@/lib/types";
import { useAdmin } from "./AdminContext";

type Suggestion = { host: string; requests: number };
const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" }) : "—");

export function RetailerNetwork() {
  const admin = useAdmin();
  const store = useStore();
  const [list, setList] = useState<RetailerRecord[]>([]);
  const [now, setNow] = useState(0);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [filter, setFilter] = useState<string>("");
  const [open, setOpen] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [view, setView] = useState<"retailers" | "add" | "logistics">("retailers");

  const load = useCallback(async () => {
    try {
      const j = await admin.call<{ retailers: RetailerRecord[]; suggestions: Suggestion[]; now: number }>("/api/admin/retailers");
      setList(j.retailers);
      setSuggestions(j.suggestions);
      setNow(j.now);
      setErr("");
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [admin]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load once when the tab opens
    void load();
  }, [load]);

  const act = async (id: string, body: Record<string, unknown>) => {
    const j = await admin.call<{ retailer: RetailerRecord }>(`/api/admin/retailers/${id}`, { method: "PATCH", body: JSON.stringify(body) });
    setList((l) => l.map((r) => (r.id === id ? j.retailer : r)));
    void store.reloadCatalog();
    return j.retailer;
  };

  const shown = useMemo(() => list.filter((r) => !filter || effectiveStatus(r, now) === filter), [list, filter, now]);
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const r of list) c[effectiveStatus(r, now)] = (c[effectiveStatus(r, now)] ?? 0) + 1;
    return c;
  }, [list, now]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        {(["retailers", "add", "logistics"] as const).map((v) => (
          <button key={v} onClick={() => setView(v)} className={`pill ${view === v ? "pill-active" : ""}`}>
            {v === "retailers" ? "Retailers" : v === "add" ? `Waiting list & discovery${suggestions.length ? ` (${suggestions.length})` : ""}` : "Logistics providers"}
          </button>
        ))}
      </div>
      {err && <p className="mb-3 text-sm text-red-700">{err}</p>}

      {view === "retailers" && (
        <>
          <p className="mb-3 text-sm text-slate-600">
            A retailer only shows as verified after a completed review: all four areas assessed, all checks done, evidence stored,
            return policy recorded from its own page, and a next review date set. Approvals past their review date show as expired.
          </p>
          <div className="mb-3 flex flex-wrap gap-1.5 text-xs">
            <button onClick={() => setFilter("")} className={`pill ${!filter ? "pill-active" : ""}`}>All ({list.length})</button>
            {RETAILER_STATUSES.map((s) => (
              <button key={s} onClick={() => setFilter(s)} className={`pill ${filter === s ? "pill-active" : ""}`}>
                {s} ({counts[s] ?? 0})
              </button>
            ))}
          </div>
          <div className="space-y-2">
            {shown.map((r) => (
              <div key={r.id} className="card">
                <button className="flex w-full flex-wrap items-center justify-between gap-2 p-3 text-left" onClick={() => setOpen(open === r.id ? null : r.id)} aria-expanded={open === r.id}>
                  <span>
                    <b className="text-navy-900">{r.name}</b>{" "}
                    <span className="text-xs text-slate-500">
                      {r.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")} · {r.countriesServed.join(", ") || "—"} · {r.categories.join(", ") || "no category"}
                    </span>
                  </span>
                  <span className="flex items-center gap-2 text-xs text-slate-500">
                    {r.nextReviewAt && <>Next review {fmt(r.nextReviewAt)}</>}
                    <RetailerStatusChip status={effectiveStatus(r, now)} />
                  </span>
                </button>
                {open === r.id && <RetailerEditor r={r} now={now} act={act} />}
              </div>
            ))}
          </div>
        </>
      )}

      {view === "add" && <AddRetailer suggestions={suggestions} onAdded={load} />}
      {view === "logistics" && <Logistics />}
    </div>
  );
}

function Field({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <label className={`block text-xs ${wide ? "sm:col-span-2" : ""}`}>
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

function RetailerEditor({ r, now, act }: { r: RetailerRecord; now: number; act: (id: string, b: Record<string, unknown>) => Promise<RetailerRecord> }) {
  const store = useStore();
  const [d, setD] = useState<RetailerRecord>(r);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [ev, setEv] = useState({ label: "", url: "", note: "" });
  const [decision, setDecision] = useState({ note: "", nextReviewAt: "" });
  const dirty = JSON.stringify(d) !== JSON.stringify(r);
  const status = effectiveStatus(r, now);
  const up = (patch: Partial<RetailerRecord>) => setD((x) => ({ ...x, ...patch }));
  const t = (k: keyof RetailerRecord) => ({ value: (d[k] as string) ?? "", onChange: (e: { target: { value: string } }) => up({ [k]: e.target.value } as Partial<RetailerRecord>) });

  const run = async (body: Record<string, unknown>, ok: string) => {
    setBusy(true);
    setMsg("");
    try {
      const next = await act(r.id, body);
      setD(next);
      setMsg(ok);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const save = () =>
    run(
      {
        action: "save",
        patch: {
          name: d.name, website: d.website, aliases: d.aliases, countryOfRegistration: d.countryOfRegistration, countriesServed: d.countriesServed,
          categories: d.categories, conditions: d.conditions, publicSummary: d.publicSummary, identityVerification: d.identityVerification,
          shippingPartners: d.shippingPartners, deliveryCoverage: d.deliveryCoverage, averageDelivery: d.averageDelivery, supportDetails: d.supportDetails,
          notes: d.notes, policy: d.policy, commercial: d.commercial, pillars: d.pillars, checks: d.checks, trust: d.trust,
        },
      },
      "Saved.",
    );
  const gaps = approvalGaps(d, d.pillars && Object.values(d.pillars).includes("Pass with conditions"));
  const products = store.products.filter((p) => [r.name, ...r.aliases].some((n) => n.toLowerCase() === p.retailer.toLowerCase()));

  return (
    <div className="space-y-5 border-t border-slate-200 p-4 text-sm">
      <p className="text-xs text-slate-500">
        {products.length} catalogue listing{products.length === 1 ? "" : "s"} · source: {r.source || "—"} · last verified {fmt(r.lastVerifiedAt)}
      </p>

      <section>
        <h4 className="mb-2 font-bold text-navy-900">Identity & coverage</h4>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Retailer name"><input className="input py-2" {...t("name")} /></Field>
          <Field label="Official website"><input className="input py-2" {...t("website")} /></Field>
          <Field label="Names used on listings (comma separated)" wide>
            <input className="input py-2" value={d.aliases.join(", ")} onChange={(e) => up({ aliases: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })} />
          </Field>
          <Field label="Country of registration"><input className="input py-2" {...t("countryOfRegistration")} placeholder="From the company registry" /></Field>
          <Field label="Countries we source from">
            <div className="flex gap-3 pt-2">
              {(["US", "UK"] as Country[]).map((c) => (
                <label key={c} className="flex items-center gap-1">
                  <input type="checkbox" checked={d.countriesServed.includes(c)} onChange={(e) => up({ countriesServed: e.target.checked ? [...d.countriesServed, c] : d.countriesServed.filter((x) => x !== c) })} /> {c}
                </label>
              ))}
            </div>
          </Field>
          <Field label="Categories" wide>
            <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1">
              {RETAILER_CATEGORIES.map((c) => (
                <label key={c} className="flex items-center gap-1">
                  <input type="checkbox" checked={d.categories.includes(c)} onChange={(e) => up({ categories: e.target.checked ? [...d.categories, c] : d.categories.filter((x) => x !== c) })} /> {c}
                </label>
              ))}
            </div>
          </Field>
          <Field label="Business identity verification (registry number, how confirmed)" wide><textarea className="input py-2" rows={2} {...t("identityVerification")} /></Field>
          <Field label="Shipping partners"><input className="input py-2" {...t("shippingPartners")} /></Field>
          <Field label="Delivery coverage"><input className="input py-2" {...t("deliveryCoverage")} /></Field>
          <Field label="Average delivery to our US/UK address"><input className="input py-2" {...t("averageDelivery")} /></Field>
          <Field label="Customer support details"><input className="input py-2" {...t("supportDetails")} /></Field>
        </div>
      </section>

      <section>
        <h4 className="mb-2 font-bold text-navy-900">Return, refund & warranty policy (from the retailer&apos;s own page)</h4>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Returns accepted">
            <select className="input py-2" value={d.policy.eligible} onChange={(e) => up({ policy: { ...d.policy, eligible: e.target.value as RetailerRecord["policy"]["eligible"] } })}>
              {["Not recorded", "Yes", "Some items", "No"].map((o) => <option key={o}>{o}</option>)}
            </select>
          </Field>
          <Field label="Return window (days)">
            <input className="input py-2" type="number" min={0} value={d.policy.windowDays ?? ""} onChange={(e) => up({ policy: { ...d.policy, windowDays: e.target.value === "" ? null : Number(e.target.value) } })} />
          </Field>
          <Field label="Return shipping paid by">
            <select className="input py-2" value={d.policy.returnShipping} onChange={(e) => up({ policy: { ...d.policy, returnShipping: e.target.value as RetailerRecord["policy"]["returnShipping"] } })}>
              {["Not recorded", "Retailer pays", "Customer pays", "Depends on reason"].map((o) => <option key={o}>{o}</option>)}
            </select>
          </Field>
          <Field label="Restocking fee"><input className="input py-2" value={d.policy.restockingFee} onChange={(e) => up({ policy: { ...d.policy, restockingFee: e.target.value } })} /></Field>
          {(["refundConditions", "internationalReturns", "warranty", "refundProcessing"] as const).map((k) => (
            <Field key={k} label={{ refundConditions: "Refund conditions", internationalReturns: "International return restrictions", warranty: "Warranty", refundProcessing: "Refund processing time/method" }[k]}>
              <input className="input py-2" value={d.policy[k]} onChange={(e) => up({ policy: { ...d.policy, [k]: e.target.value } })} />
            </Field>
          ))}
          <Field label="Policy page (link) — required to record the policy" wide>
            <input className="input py-2" value={d.policy.sourceUrl} placeholder="https://…" onChange={(e) => up({ policy: { ...d.policy, sourceUrl: e.target.value } })} />
          </Field>
        </div>
        <p className="mt-1 text-xs text-slate-500">{d.policy.recordedAt ? `Recorded ${fmt(d.policy.recordedAt)}. Customers see this on product pages and at checkout.` : "Not recorded yet. Customers are told the terms are not recorded."}</p>
      </section>

      <section>
        <h4 className="mb-2 font-bold text-navy-900">Commercial integration permissions</h4>
        <p className="mb-2 text-xs text-slate-500">Assessed separately: a legitimate retailer may still not allow product sync, direct supplier payment or international dropshipping.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Integration method">
            <select className="input py-2" value={d.commercial.method} onChange={(e) => up({ commercial: { ...d.commercial, method: e.target.value as RetailerRecord["commercial"]["method"] } })}>
              {["Not assessed", "Official API", "Affiliate feed", "Approved commercial agreement", "Manual purchasing only"].map((o) => <option key={o}>{o}</option>)}
            </select>
          </Field>
          {(["productSync", "directSupplierPayment", "internationalDropship"] as const).map((k) => (
            <Field key={k} label={{ productSync: "Third-party product sync allowed", directSupplierPayment: "Direct supplier payment possible", internationalDropship: "International dropshipping allowed" }[k]}>
              <select className="input py-2" value={d.commercial[k]} onChange={(e) => up({ commercial: { ...d.commercial, [k]: e.target.value } })}>
                {["Unknown", "Yes", "No"].map((o) => <option key={o}>{o}</option>)}
              </select>
            </Field>
          ))}
          <Field label="Notes (terms, programme name, contact)" wide><input className="input py-2" value={d.commercial.notes} onChange={(e) => up({ commercial: { ...d.commercial, notes: e.target.value } })} /></Field>
        </div>
      </section>

      <section>
        <h4 className="mb-2 font-bold text-navy-900">Verification checks</h4>
        {(Object.entries(PILLARS) as [Pillar, string][]).map(([pk, pl]) => (
          <div key={pk} className="mb-3 rounded-lg border border-slate-200 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <b className="text-navy-900">{pl}</b>
              <select aria-label={`${pl} decision`} className="input w-auto py-1.5 text-xs" value={d.pillars[pk]} onChange={(e) => up({ pillars: { ...d.pillars, [pk]: e.target.value as PillarDecision } })}>
                {["Not assessed", "Pass", "Pass with conditions", "Fail"].map((o) => <option key={o}>{o}</option>)}
              </select>
            </div>
            <div className="mt-2 space-y-1.5">
              {CHECKS.filter((c) => c.pillar === pk).map((c) => (
                <div key={c.key} className="grid gap-2 sm:grid-cols-[1fr_140px_1.3fr]">
                  <span className="text-xs text-slate-700">{c.label}</span>
                  <select aria-label={c.label} className="input py-1 text-xs" value={d.checks[c.key]?.result ?? "Not checked"} onChange={(e) => up({ checks: { ...d.checks, [c.key]: { ...d.checks[c.key], result: e.target.value as CheckResult } } })}>
                    {["Not checked", "Satisfactory", "Concern", "Not applicable"].map((o) => <option key={o}>{o}</option>)}
                  </select>
                  <input aria-label={`${c.label} note`} className="input py-1 text-xs" placeholder="What you found" value={d.checks[c.key]?.note ?? ""} onChange={(e) => up({ checks: { ...d.checks, [c.key]: { ...d.checks[c.key], note: e.target.value } } })} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      <section>
        <h4 className="mb-1 font-bold text-navy-900">Trust & logistics assessment</h4>
        <p className="mb-2 text-xs text-slate-500">A rating only counts with a note of the evidence behind it. Public labels come only from these: {trustLabels(d).join(", ") || "none yet (customers see Not Yet Assessed)"}.</p>
        <div className="space-y-1.5">
          {(Object.entries(TRUST_DIMENSIONS) as [TrustDimension, string][]).map(([k, label]) => (
            <div key={k} className="grid gap-2 sm:grid-cols-[1fr_140px_1.3fr]">
              <span className="text-xs text-slate-700">{label}</span>
              <select aria-label={label} className="input py-1 text-xs" value={d.trust[k]?.rating ?? "Not yet assessed"} onChange={(e) => up({ trust: { ...d.trust, [k]: { ...d.trust[k], rating: e.target.value as TrustRating } } })}>
                {["Not yet assessed", "Strong", "Adequate", "Weak"].map((o) => <option key={o}>{o}</option>)}
              </select>
              <input aria-label={`${label} evidence`} className="input py-1 text-xs" placeholder="Evidence (required for the rating to count)" value={d.trust[k]?.note ?? ""} onChange={(e) => up({ trust: { ...d.trust, [k]: { ...d.trust[k], note: e.target.value } } })} />
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <Field label="Public explanation of approval (shown on the retailer page)" wide><textarea className="input py-2" rows={2} {...t("publicSummary")} /></Field>
        <Field label="Conditions (shown to customers if approved with conditions)" wide><input className="input py-2" {...t("conditions")} /></Field>
        <Field label="Internal notes (never shown to customers)" wide><textarea className="input py-2" rows={2} {...t("notes")} /></Field>
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <button className="btn-primary" disabled={!dirty || busy} onClick={save}>Save review</button>
        {dirty && <span className="text-xs text-amber-700">Unsaved changes</span>}
        {msg && <span className="text-xs text-slate-700">{msg}</span>}
      </div>

      <section className="rounded-lg bg-navy-50 p-3">
        <h4 className="font-bold text-navy-900">Verification evidence ({r.evidence.length})</h4>
        <ul className="mt-1 space-y-1 text-xs">
          {r.evidence.map((e) => (
            <li key={e.id}>
              {fmt(e.at)} · <b>{e.label}</b>
              {e.url && <> · <a className="text-brand underline" href={e.url} target="_blank" rel="noreferrer">link</a></>}
              {e.note && <> · {e.note}</>}
            </li>
          ))}
        </ul>
        <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
          <input aria-label="Evidence" className="input py-1.5 text-xs" placeholder="What it is (e.g. Companies House entry)" value={ev.label} onChange={(e) => setEv({ ...ev, label: e.target.value })} />
          <input aria-label="Evidence link" className="input py-1.5 text-xs" placeholder="https://…" value={ev.url} onChange={(e) => setEv({ ...ev, url: e.target.value })} />
          <input aria-label="Evidence note" className="input py-1.5 text-xs" placeholder="Note" value={ev.note} onChange={(e) => setEv({ ...ev, note: e.target.value })} />
          <button className="btn-outline py-1.5 text-xs" disabled={busy || ev.label.trim().length < 3} onClick={() => run({ action: "add_evidence", ...ev }, "Evidence stored.").then(() => setEv({ label: "", url: "", note: "" }))}>Add</button>
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 p-3">
        <h4 className="font-bold text-navy-900">Decision · currently <RetailerStatusChip status={status} /></h4>
        {status === "Under Review" && (dirty ? <p className="mt-1 text-xs text-amber-700">Save the review before deciding.</p> : gaps.length > 0 && (
          <ul className="mt-1 list-disc pl-4 text-xs text-amber-800">{gaps.map((g) => <li key={g}>{g}</li>)}</ul>
        ))}
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <input aria-label="Decision note" className="input py-1.5 text-xs" placeholder="Reason / note (required to suspend or reject)" value={decision.note} onChange={(e) => setDecision({ ...decision, note: e.target.value })} />
          {status === "Under Review" && (
            <label className="flex items-center gap-2 text-xs">
              Next review
              <input type="date" className="input py-1.5 text-xs" value={decision.nextReviewAt} onChange={(e) => setDecision({ ...decision, nextReviewAt: e.target.value })} />
            </label>
          )}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {status !== "Under Review" && (
            <button className="btn-outline py-1.5 text-xs" disabled={busy || dirty} onClick={() => run({ action: status === "Pending Verification" ? "start_review" : "reverify", note: decision.note }, "Review started.")}>
              {status === "Pending Verification" ? "Start review" : "Reverify"}
            </button>
          )}
          {status === "Under Review" && (
            <>
              <button className="btn-primary py-1.5 text-xs" disabled={busy || dirty} onClick={() => run({ action: "approve", ...decision }, "Approved.")}>Approve</button>
              <button className="btn-outline py-1.5 text-xs" disabled={busy || dirty} onClick={() => run({ action: "approve_with_conditions", ...decision }, "Approved with conditions.")}>Approve with conditions</button>
            </>
          )}
          {status !== "Temporarily Suspended" && status !== "Rejected" && (
            <button className="btn-outline py-1.5 text-xs text-red-700" disabled={busy} onClick={() => run({ action: "suspend", note: decision.note }, "Suspended. Its products can't be ordered.")}>Suspend</button>
          )}
          {status !== "Rejected" && (
            <button className="btn-outline py-1.5 text-xs text-red-700" disabled={busy} onClick={() => run({ action: "reject", note: decision.note }, "Rejected.")}>Reject</button>
          )}
        </div>
        <ul className="mt-3 space-y-0.5 text-[11px] text-slate-500">
          {[...r.history].reverse().map((h, i) => (
            <li key={i}>{new Date(h.at).toLocaleString("en-KE")} · {h.action} → {h.status}{h.note && ` · ${h.note}`}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function AddRetailer({ suggestions, onAdded }: { suggestions: Suggestion[]; onAdded: () => Promise<void> }) {
  const admin = useAdmin();
  const [f, setF] = useState({ name: "", website: "", categories: [] as string[], countriesServed: [] as Country[], source: "" });
  const [msg, setMsg] = useState("");
  const add = async () => {
    try {
      await admin.call("/api/admin/retailers", { method: "POST", body: JSON.stringify(f) });
      setMsg(`${f.name} added as Pending Verification.`);
      setF({ name: "", website: "", categories: [], countriesServed: [], source: "" });
      await onAdded();
    } catch (e) {
      setMsg((e as Error).message);
    }
  };
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="card space-y-3 p-4 text-sm">
        <h3 className="font-bold text-navy-900">Add a retailer to the waiting list</h3>
        <p className="text-xs text-slate-500">New retailers always start as Pending Verification and are never promoted until approved.</p>
        <input className="input py-2" placeholder="Retailer name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-label="Retailer name" />
        <input className="input py-2" placeholder="Official website, https://…" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} aria-label="Official website" />
        <input className="input py-2" placeholder="How you found it (optional)" value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} aria-label="Source" />
        <div className="flex gap-3 text-xs">
          {(["US", "UK"] as Country[]).map((c) => (
            <label key={c} className="flex items-center gap-1">
              <input type="checkbox" checked={f.countriesServed.includes(c)} onChange={(e) => setF({ ...f, countriesServed: e.target.checked ? [...f.countriesServed, c] : f.countriesServed.filter((x) => x !== c) })} /> {c}
            </label>
          ))}
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
          {RETAILER_CATEGORIES.map((c) => (
            <label key={c} className="flex items-center gap-1">
              <input type="checkbox" checked={f.categories.includes(c)} onChange={(e) => setF({ ...f, categories: e.target.checked ? [...f.categories, c] : f.categories.filter((x) => x !== c) })} /> {c}
            </label>
          ))}
        </div>
        <button className="btn-primary" disabled={f.name.trim().length < 2 || !f.website} onClick={add}>Add to waiting list</button>
        {msg && <p className="text-xs text-slate-700">{msg}</p>}
      </div>
      <div className="card p-4 text-sm">
        <h3 className="font-bold text-navy-900">Discovered from customer requests</h3>
        <p className="mt-1 text-xs text-slate-500">Websites customers asked us to buy from that aren&apos;t in the network yet. Nothing is added automatically.</p>
        {suggestions.length === 0 ? (
          <p className="mt-3 text-slate-500">None yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {suggestions.map((s) => (
              <li key={s.host} className="flex items-center justify-between gap-2 py-2">
                <span>{s.host} <span className="text-xs text-slate-500">· {s.requests} request{s.requests === 1 ? "" : "s"}</span></span>
                <button className="text-xs font-semibold text-brand underline" onClick={() => setF({ ...f, website: `https://${s.host}`, source: `Customer requests (${s.requests})` })}>Use</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Carrier assessment, coverage and suspension. Stored with the pricing settings. */
function Logistics() {
  const store = useStore();
  const s = store.settings;
  const q = (c: Carrier) => s.carrierQuality?.[c] ?? defaultCarrierQuality();
  const set = (c: Carrier, v: ReturnType<typeof defaultCarrierQuality>) =>
    store.set("settings", (x) => ({ ...x, carrierQuality: { ...x.carrierQuality, [c]: v }, updatedAt: new Date().toISOString() }));
  const [reason, setReason] = useState<Record<string, string>>({});
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        Carriers are judged on more than advertised speed. A suspended carrier, or one not set up for an origin, is not offered to
        customers. Changes save to the database automatically.
      </p>
      {CARRIERS.map((c) => {
        const v = q(c);
        return (
          <div key={c} className="card p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-navy-900">{c}</h3>
              {v.suspended ? (
                <span className="chip bg-red-50 text-red-700 ring-1 ring-red-200">Suspended {fmt(v.suspended.at)} · {v.suspended.reason}</span>
              ) : (
                <span className="chip bg-slate-100 text-slate-600">Active</span>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
              Collects from:
              {(["US", "UK"] as Country[]).map((o) => (
                <label key={o} className="flex items-center gap-1">
                  <input type="checkbox" checked={v.origins.includes(o)} onChange={(e) => set(c, { ...v, origins: e.target.checked ? [...v.origins, o] : v.origins.filter((x) => x !== o) })} /> {o}
                </label>
              ))}
              <span className="text-slate-400">Destination: Kenya</span>
            </div>
            <div className="mt-3 space-y-1.5">
              {(Object.entries(CARRIER_DIMENSIONS) as [CarrierDimension, string][]).map(([k, label]) => {
                const a = v.assessment[k] ?? { rating: "Not yet assessed" as TrustRating, note: "", at: "" };
                return (
                  <div key={k} className="grid gap-2 sm:grid-cols-[1fr_140px_1.3fr]">
                    <span className="text-xs text-slate-700">{label}</span>
                    <select aria-label={`${c} ${label}`} className="input py-1 text-xs" value={a.rating} onChange={(e) => set(c, { ...v, assessment: { ...v.assessment, [k]: { ...a, rating: e.target.value as TrustRating, at: new Date().toISOString() } } })}>
                      {["Not yet assessed", "Strong", "Adequate", "Weak"].map((o) => <option key={o}>{o}</option>)}
                    </select>
                    <input aria-label={`${c} ${label} evidence`} className="input py-1 text-xs" placeholder="Evidence" value={a.note} onChange={(e) => set(c, { ...v, assessment: { ...v.assessment, [k]: { ...a, note: e.target.value, at: new Date().toISOString() } } })} />
                  </div>
                );
              })}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {v.suspended ? (
                <button className="btn-outline py-1.5 text-xs" onClick={() => set(c, { ...v, suspended: null })}>Reinstate</button>
              ) : (
                <>
                  <input aria-label={`Reason to suspend ${c}`} className="input w-64 py-1.5 text-xs" placeholder="Reason for suspension" value={reason[c] ?? ""} onChange={(e) => setReason({ ...reason, [c]: e.target.value })} />
                  <button className="btn-outline py-1.5 text-xs text-red-700" disabled={(reason[c] ?? "").trim().length < 3} onClick={() => set(c, { ...v, suspended: { at: new Date().toISOString(), reason: reason[c].trim() } })}>Suspend</button>
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
