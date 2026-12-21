"use client";

import Link from "next/link";
import { RetailerStatusChip, TrustLabels } from "@/components/Trust";
import { RETAILER_STATUSES, isVerifiedStatus } from "@/lib/retailers";
import { useStore } from "@/lib/store";

export function RetailersView() {
  const { retailers } = useStore();
  const order = (s: string) => RETAILER_STATUSES.indexOf(s as never);
  const sorted = [...retailers].sort((a, b) => Number(isVerifiedStatus(b.status)) - Number(isVerifiedStatus(a.status)) || order(a.status) - order(b.status) || a.name.localeCompare(b.name));
  const verified = retailers.filter((r) => isVerifiedStatus(r.status)).length;
  return (
    <div className="container-x py-10">
      <h1 className="h-section">Our retailer network</h1>
      <p className="mt-2 max-w-3xl text-slate-600">
        We only call a retailer verified after we have reviewed it ourselves: who the business is, whether its products are genuine,
        how it ships and handles returns, and whether it allows the way we buy from it. A well-known name is not enough on its own.
        Reviews expire and are repeated, because policies and owners change.
      </p>
      <p className="mt-3 text-sm font-semibold text-navy-900">
        {verified === 0 ? "No retailer has completed our review yet." : `${verified} of ${retailers.length} retailers have completed our review.`}
      </p>
      <div className="mt-6 grid gap-3 md:grid-cols-2">
        {sorted.map((r) => (
          <Link key={r.id} href={`/retailers/${r.id}`} className="card block p-4 transition hover:-translate-y-px hover:shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <b className="text-navy-900">{r.name}</b>
              <RetailerStatusChip status={r.status} />
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {r.categories.join(", ") || "—"} · sourcing from {r.countriesServed.join(" & ") || "—"}
            </p>
            <div className="mt-2"><TrustLabels r={r} /></div>
          </Link>
        ))}
      </div>
    </div>
  );
}
