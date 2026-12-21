"use client";

import Link from "next/link";
import { CASE_TYPES, RESPONSIBILITY } from "@/lib/retailers";
import { useStore } from "@/lib/store";

export function ProtectionView() {
  const { settings } = useStore();
  return (
    <div className="container-x max-w-4xl py-10">
      <h1 className="h-section">Customer protection</h1>
      <p className="mt-2 text-slate-600">
        Buying across borders involves several parties. This page explains who is responsible at each stage, what we keep on
        record for every order, and how to report a problem.
      </p>

      <h2 className="mt-8 text-xl font-bold text-navy-900">Who is responsible at each stage</h2>
      <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-white text-sm">
        <table className="w-full">
          <thead className="bg-navy-50 text-left text-xs text-slate-500">
            <tr><th className="px-4 py-2">Stage</th><th className="px-4 py-2">Responsible</th><th className="px-4 py-2">What that covers</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {RESPONSIBILITY.map((r) => (
              <tr key={r.stage}>
                <td className="px-4 py-2 font-semibold text-navy-900">{r.stage}</td>
                <td className="px-4 py-2">{r.party}</td>
                <td className="px-4 py-2 text-slate-600">{r.covers}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mt-8 text-xl font-bold text-navy-900">Retailer terms and our terms are separate</h2>
      <p className="mt-2 text-slate-600">
        Returns, refunds and warranty are first set by the retailer or manufacturer. We show each retailer&apos;s recorded terms on the
        product page and ask you to confirm them at checkout. Where a retailer&apos;s terms haven&apos;t been recorded yet, we say so.
      </p>
      <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-5 text-sm">
        <h3 className="font-bold text-navy-900">HONEST IMPORTS protection terms</h3>
        {settings.protectionPolicy?.trim() ? (
          <p className="mt-1 whitespace-pre-line text-slate-700">{settings.protectionPolicy}</p>
        ) : (
          <p className="mt-1 text-slate-600">Not published yet.</p>
        )}
      </div>

      <h2 className="mt-8 text-xl font-bold text-navy-900">What we keep on record for every order</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-700">
        <li>The retailer and its verification status when you ordered</li>
        <li>The product&apos;s condition, grade and the return terms you confirmed</li>
        <li>Your payment confirmation and our purchase confirmation from the retailer</li>
        <li>Carrier waybill or container numbers and the full tracking history</li>
        <li>Delivery confirmation, and any refund history</li>
      </ul>

      <h2 className="mt-8 text-xl font-bold text-navy-900">Report a problem</h2>
      <p className="mt-2 text-slate-600">
        Open a case from your order&apos;s tracking page with your order number and phone number. You can attach up to three photos
        or PDFs. We can help with: {CASE_TYPES.join(", ").toLowerCase()}.
      </p>
      <Link href="/track" className="btn-primary mt-4">Go to order tracking</Link>
    </div>
  );
}
