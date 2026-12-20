"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Tracker } from "@/components/Tracker";
import { kes } from "@/lib/pricing";
import { useStore } from "@/lib/store";

export function TrackView() {
  const sp = useSearchParams();
  const { orders, hydrated } = useStore();
  const [q, setQ] = useState(sp.get("order") ?? "");
  const [id, setId] = useState(sp.get("order") ?? "");
  const order = orders.find((o) => o.id.toLowerCase() === id.trim().toLowerCase());

  return (
    <div className="container-x max-w-3xl py-10">
      <h1 className="h-section">Track My Order</h1>
      <p className="mt-2 text-slate-600">Enter the order number from your confirmation (e.g. HI-M4X2K9A1).</p>
      <form
        className="mt-5 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setId(q);
        }}
      >
        <input className="input font-mono" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Order number" aria-label="Order number" required />
        <button className="btn-primary px-6">Track</button>
      </form>

      {hydrated && id && !order && (
        <p className="mt-6 rounded-lg bg-amber-50 p-4 text-sm text-amber-900" role="status">
          We couldn&apos;t find order <b className="font-mono">{id}</b>. Check the number, or{" "}
          <Link href="/contact" className="underline">contact us</Link>.
        </p>
      )}

      {order && (
        <div className="fade-up mt-8 grid gap-6 md:grid-cols-[1fr_260px]">
          <div className="card p-6">
            <Tracker order={order} />
          </div>
          <aside className="card h-fit space-y-3 p-5 text-sm">
            <div>
              <div className="text-xs text-slate-500">Order</div>
              <div className="font-mono font-bold">{order.id}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Payment</div>
              <div className="font-semibold">{order.payment.method} · {order.payment.status}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Items</div>
              <ul>
                {order.lines.map((l) => (
                  <li key={l.productId}>{l.qty} × {l.name} <span className="text-slate-500">({l.method})</span></li>
                ))}
              </ul>
            </div>
            <div>
              <div className="text-xs text-slate-500">Estimated total</div>
              <div className="font-bold">{kes(order.total)}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Deliver to</div>
              <div>{order.customer.town}, {order.customer.county}</div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
