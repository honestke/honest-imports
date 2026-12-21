"use client";

import Link from "next/link";
import { ProductGrid } from "@/components/ProductCard";
import { RetailerStatusChip, ReturnTerms, TrustLabels, fmtTrustDate } from "@/components/Trust";
import { isVerifiedStatus, retailerFor } from "@/lib/retailers";
import { useStore } from "@/lib/store";

const EXPLAIN: Record<string, string> = {
  "Pending Verification": "On our waiting list. We have not reviewed this retailer yet, so we make no claims about it.",
  "Under Review": "We are reviewing this retailer now. Nothing is confirmed until the review is complete.",
  "Verified Retailer": "This retailer passed our review.",
  "Verified with Conditions": "This retailer passed our review with the conditions below.",
  "Temporarily Suspended": "We have paused buying from this retailer while we look into an issue. Its products can't be ordered.",
  "Verification Expired": "Our last review is past its renewal date. We are not treating it as verified until we review it again.",
  Rejected: "This retailer did not pass our review. We don't buy from it.",
};

export function RetailerView({ id }: { id: string }) {
  const store = useStore();
  const r = store.retailers.find((x) => x.id === id);
  if (!r)
    return (
      <div className="container-x py-20 text-center">
        <h1 className="h-section">Retailer not found</h1>
        <Link href="/retailers" className="btn-primary mt-6">See the retailer network</Link>
      </div>
    );
  const verified = isVerifiedStatus(r.status);
  const products = store.products.filter((p) => retailerFor([r], p) && !p.tags.includes("customer-import"));
  return (
    <div className="container-x py-10">
      <Link href="/retailers" className="text-sm text-slate-500 hover:underline">← Retailer network</Link>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="h-section">{r.name}</h1>
        <RetailerStatusChip status={r.status} />
      </div>
      <p className="mt-2 max-w-3xl text-slate-700">{EXPLAIN[r.status]}</p>
      {verified && r.publicSummary && <p className="mt-2 max-w-3xl text-slate-700">{r.publicSummary}</p>}
      {r.conditions && <p className="mt-2 max-w-3xl font-semibold text-amber-800">Conditions: {r.conditions}</p>}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="card space-y-2 p-5 text-sm">
          <h2 className="font-bold text-navy-900">About this retailer</h2>
          <dl className="grid grid-cols-[150px_1fr] gap-y-1">
            <dt className="text-slate-500">Official website</dt>
            <dd>{r.website ? <a href={r.website} target="_blank" rel="noreferrer" className="text-brand underline">{r.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</a> : "—"}</dd>
            <dt className="text-slate-500">Registered in</dt><dd>{r.countryOfRegistration || "Not yet recorded"}</dd>
            <dt className="text-slate-500">We source from</dt><dd>{r.countriesServed.join(" & ") || "—"}</dd>
            <dt className="text-slate-500">Categories</dt><dd>{r.categories.join(", ") || "—"}</dd>
            <dt className="text-slate-500">Shipping partners</dt><dd>{r.shippingPartners || "Not yet recorded"}</dd>
            <dt className="text-slate-500">Delivery to our US/UK address</dt><dd>{r.averageDelivery || "Not yet recorded"}</dd>
            <dt className="text-slate-500">Customer support</dt><dd>{r.supportDetails || "Not yet recorded"}</dd>
            <dt className="text-slate-500">Live product data</dt>
            <dd>
              {r.liveData?.some((l) => l.connected)
                ? r.liveData.filter((l) => l.connected).map((l) => `${l.kind === "feed" ? "Product feed" : "Official API"}, last checked ${l.at ? fmtTrustDate(l.at) : "—"}`).join("; ")
                : "Not connected. Prices are checked by hand and dated."}
              <span className="block text-[11px] text-slate-500">Separate from verification: a connection means we receive this retailer&apos;s product data, not that we have reviewed it.</span>
            </dd>
            <dt className="text-slate-500">Last reviewed</dt><dd>{r.lastVerifiedAt ? fmtTrustDate(r.lastVerifiedAt) : "Not yet reviewed"}</dd>
            {verified && r.nextReviewAt && (<><dt className="text-slate-500">Next review due</dt><dd>{fmtTrustDate(r.nextReviewAt)}</dd></>)}
          </dl>
          <div className="pt-2">
            <span className="text-xs font-bold tracking-wider text-slate-500 uppercase">Trust profile</span>
            <div className="mt-1"><TrustLabels r={r} /></div>
            <p className="mt-1 text-[11px] text-slate-500">Labels appear only where our assessment is backed by evidence. Our review documents stay private.</p>
          </div>
        </div>
        <div className="card p-5">
          <ReturnTerms r={r} retailerName={r.name} />
        </div>
      </div>

      {products.length > 0 && (
        <section className="mt-10">
          <h2 className="h-section mb-4 text-[22px]">Listings from {r.name}</h2>
          <ProductGrid items={products} />
        </section>
      )}
    </div>
  );
}
