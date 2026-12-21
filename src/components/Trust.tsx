"use client";

import Link from "next/link";
import { NOT_ASSESSED, isVerifiedStatus, type PublicRetailer, type RetailerStatus } from "@/lib/retailers";
import { useStore } from "@/lib/store";
import { isRefurb, type Product } from "@/lib/types";
import { CheckIcon, InfoIcon, ShieldIcon } from "./Icons";

const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });

const TONE: Record<RetailerStatus, string> = {
  "Verified Retailer": "bg-navy-900 text-white",
  "Verified with Conditions": "bg-navy-900 text-white",
  "Pending Verification": "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
  "Under Review": "bg-sky-50 text-sky-700 ring-1 ring-sky-200",
  "Temporarily Suspended": "bg-red-50 text-red-700 ring-1 ring-red-200",
  "Verification Expired": "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
  Rejected: "bg-red-50 text-red-700 ring-1 ring-red-200",
};

/** Retailer verification status, exactly as recorded. Never inferred from brand popularity. */
export function RetailerStatusChip({ status }: { status: RetailerStatus | "Not in network" }) {
  if (status === "Not in network") return <span className="chip bg-slate-100 text-slate-600 ring-1 ring-slate-200">Retailer not yet reviewed</span>;
  return (
    <span className={`chip ${TONE[status]}`}>
      {isVerifiedStatus(status) && <ShieldIcon width={12} height={12} />} {status}
    </span>
  );
}

export function TrustLabels({ r }: { r: PublicRetailer }) {
  if (!r.labels.length) return <span className="chip bg-slate-100 text-slate-600 ring-1 ring-slate-200">{NOT_ASSESSED}</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {r.labels.map((l) => (
        <span key={l} className={`chip ${l.startsWith("Limited") || l.startsWith("Restricted") ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200" : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"}`}>
          {l}
        </span>
      ))}
    </span>
  );
}

const NS = "Not stated by seller";

/** Condition details as the seller states them. Missing details are said to be missing. */
export function ConditionDetails({ p }: { p: Product }) {
  const i = p.conditionInfo ?? {};
  const rows: [string, string][] =
    p.condition === "Brand New"
      ? [
          ["Packaging", i.packaging || NS],
          ["Regional model", i.regionalModel || `${p.country} listing${p.model ? ` · model ${p.model}` : ""}`],
          ["Manufacturer warranty", p.warranty || NS],
          ["Seller", `${p.retailer} · ${p.sellerType}`],
        ]
      : [
          ...(isRefurb(p.condition) || p.grade ? ([["Grade", p.grade ? `${p.grade} (seller's own grading)` : NS]] as [string, string][]) : []),
          ["Seller / refurbisher", i.refurbisher ? `${p.retailer} · refurbished by ${i.refurbisher}` : p.retailer],
          ["Testing", i.testing || NS],
          ...(p.category === "phones" || p.category === "computers" ? ([["Battery health", i.batteryHealth || NS]] as [string, string][]) : []),
          ["Cosmetic condition", i.cosmetic || NS],
          ["Included accessories", i.accessories || NS],
          ["Warranty", p.warranty || NS],
        ];
  return (
    <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 text-[13px]">
      <h2 className="flex items-center justify-between text-sm font-bold text-navy-900">
        Condition: {p.condition}
        <span className="text-[11px] font-normal text-slate-500">
          {i.checkedAt ? `Checked against the listing ${fmt(i.checkedAt)}` : "Condition not yet checked by our team"}
        </span>
      </h2>
      <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-[150px_1fr]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-slate-500">{k}</dt>
            <dd className={v === NS ? "text-slate-400" : "text-slate-800"}>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export type ReturnCheck = { state: "ok" | "partial" | "no" | "unknown"; text: string };

/** Return eligibility from the retailer's recorded policy. */
export function checkReturn(r: PublicRetailer | undefined): ReturnCheck {
  if (!r || !r.policy.recordedAt || r.policy.eligible === "Not recorded")
    return { state: "unknown", text: "Return terms not yet recorded. We'll tell you them before buying, and you can cancel then." };
  const p = r.policy;
  if (p.eligible === "No") return { state: "no", text: `${r.name} does not accept returns on this.` };
  const window = p.windowDays != null ? ` within ${p.windowDays} days` : "";
  const intl = p.internationalReturns ? ` International: ${p.internationalReturns}` : "";
  return {
    state: p.eligible === "Yes" ? "ok" : "partial",
    text: `${p.eligible === "Yes" ? "Returnable" : "Some items returnable"}${window} under ${r.name}'s policy.${intl}`,
  };
}

const ICON = { ok: CheckIcon, partial: InfoIcon, no: InfoIcon, unknown: InfoIcon };
const COLOR = { ok: "text-emerald-700", partial: "text-amber-700", no: "text-red-700", unknown: "text-amber-700" };

export function ReturnLine({ c }: { c: ReturnCheck }) {
  const Icon = ICON[c.state];
  return (
    <span className={`flex items-start gap-1.5 ${COLOR[c.state]}`}>
      <Icon width={14} height={14} className="mt-0.5 shrink-0" /> <span>{c.text}</span>
    </span>
  );
}

/** The retailer's own return and refund terms, kept apart from HONEST IMPORTS' terms. */
export function ReturnTerms({ r, retailerName }: { r: PublicRetailer | undefined; retailerName: string }) {
  const { settings } = useStore();
  const p = r?.policy;
  const rec = !!p?.recordedAt && p.eligible !== "Not recorded";
  const v = (s: string | null | undefined) => (s ? s : "Not recorded");
  const rows: [string, string][] = rec
    ? [
        ["Return eligibility", p!.eligible],
        ["Return window", p!.windowDays != null ? `${p!.windowDays} days` : "Not recorded"],
        ["Refund conditions", v(p!.refundConditions)],
        ["Restocking fee", v(p!.restockingFee)],
        ["Return shipping", p!.returnShipping],
        ["International returns", v(p!.internationalReturns)],
        ["Warranty", v(p!.warranty)],
        ["Refund processing", v(p!.refundProcessing)],
      ]
    : [];
  return (
    <div className="space-y-3 text-[13px]">
      <div>
        <h3 className="font-bold text-navy-900">{retailerName}&apos;s return &amp; refund terms</h3>
        {rec ? (
          <>
            <dl className="mt-1 grid gap-x-3 gap-y-0.5 sm:grid-cols-[150px_1fr]">
              {rows.map(([k, val]) => (
                <div key={k} className="contents">
                  <dt className="text-slate-500">{k}</dt>
                  <dd className={val === "Not recorded" ? "text-slate-400" : "text-slate-800"}>{val}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-1 text-[11px] text-slate-500">
              Recorded {fmt(p!.recordedAt!)} from{" "}
              <a href={p!.sourceUrl} target="_blank" rel="noreferrer" className="underline">
                the retailer&apos;s policy page
              </a>
              . Retailers can change their terms; we re-check before buying.
            </p>
          </>
        ) : (
          <p className="mt-1 text-slate-600">
            Not yet recorded. Cross-border returns often aren&apos;t possible once an item has left its country. We tell
            you the exact terms before buying, and you can cancel at that point.
          </p>
        )}
      </div>
      <div className="border-t border-slate-200 pt-3">
        <h3 className="font-bold text-navy-900">HONEST IMPORTS customer protection</h3>
        {settings.protectionPolicy?.trim() ? (
          <p className="mt-1 whitespace-pre-line text-slate-700">{settings.protectionPolicy}</p>
        ) : (
          <p className="mt-1 text-slate-600">Our own protection terms are not published yet.</p>
        )}
        <Link href="/protection" className="mt-1 inline-block text-xs font-semibold text-brand hover:underline">
          Who is responsible at each stage →
        </Link>
      </div>
    </div>
  );
}

/** Link to the retailer's public network page, or plain name if it's not in the network. */
export function RetailerLink({ r, name }: { r: PublicRetailer | undefined; name: string }) {
  if (!r) return <b>{name}</b>;
  return (
    <Link href={`/retailers/${r.id}`} className="font-bold text-navy-900 underline-offset-2 hover:underline">
      {name}
    </Link>
  );
}

export { fmt as fmtTrustDate };
