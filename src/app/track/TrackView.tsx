"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Tracker } from "@/components/Tracker";
import { ProtectionPanel } from "./ProtectionPanel";
import { kes, trackingUrl } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import type { Order } from "@/lib/types";

export function TrackView() {
  const sp = useSearchParams();
  const store = useStore();
  const initial = sp.get("order") ?? "";
  const local = store.orders.find((o) => o.id.toLowerCase() === initial.toLowerCase());
  const [q, setQ] = useState(initial);
  const [phone, setPhone] = useState("");
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [usedPhone, setUsedPhone] = useState("");

  async function lookup(id: string, ph: string) {
    setBusy(true);
    setError("");
    try {
      const r = await fetch(`/api/orders/${encodeURIComponent(id.trim())}?${new URLSearchParams({ phone: ph })}`);
      const j = await r.json();
      if (!j.ok) {
        setOrder(null);
        setError(j.reason ?? "Order not found.");
        return;
      }
      setOrder(j.order);
      setUsedPhone(ph);
      // keep the customer's own copy current
      store.set("orders", (os) => (os.some((o) => o.id === j.order.id) ? os.map((o) => (o.id === j.order.id ? { ...o, ...j.order } : o)) : os));
    } catch {
      setError("We couldn't reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  // An order placed on this device can be looked up straight away with its saved phone number.
  const autoPhone = local?.customer.phone;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetches server state for the linked order
    if (initial && autoPhone) void lookup(initial, autoPhone);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once for the order in the link
  }, [initial, autoPhone]);

  return (
    <div className="container-x max-w-3xl py-10">
      <h1 className="h-section">Track My Order</h1>
      <p className="mt-2 text-slate-600">Enter your order number (e.g. HI-M4X2K9A1) and the phone number you used at checkout.</p>
      <form
        className="mt-5 grid gap-2 sm:grid-cols-[1fr_1fr_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          void lookup(q, phone);
        }}
      >
        <input className="input font-mono" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Order number" aria-label="Order number" required />
        <input className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone, e.g. 0712 345 678" aria-label="Phone number used at checkout" required={!autoPhone} />
        <button className="btn-primary px-6" disabled={busy}>{busy ? "Checking…" : "Track"}</button>
      </form>

      {error && (
        <p className="mt-6 rounded-lg bg-amber-50 p-4 text-sm text-amber-900" role="status">
          {error} Check the details, or{" "}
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
              <div className="font-semibold">{order.payment.method} · {order.payment.status === "Confirmed" ? "Paid" : order.payment.status}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Items</div>
              <ul>
                {order.lines.map((l) => (
                  <li key={l.productId}>{l.qty} × {l.name} <span className="text-slate-500">({l.method === "air" ? "air" : "sea"})</span></li>
                ))}
              </ul>
            </div>
            {!!order.shipments?.length && (
              <div>
                <div className="text-xs text-slate-500">Shipment tracking</div>
                <ul>
                  {order.shipments.map((x) => (
                    <li key={x.carrier + x.ref}>
                      {x.carrier}:{" "}
                      <a className="font-mono font-semibold text-brand underline" href={trackingUrl(x.carrier, x.ref)} target="_blank" rel="noreferrer">
                        {x.ref}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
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
      {order && usedPhone && <ProtectionPanel key={order.id} order={order} phone={usedPhone} />}
    </div>
  );
}
