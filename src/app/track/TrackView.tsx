"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Tracker } from "@/components/Tracker";
import { ProtectionPanel } from "./ProtectionPanel";
import { kes, trackingUrl } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import { isPaid } from "@/lib/settlement";
import type { Order } from "@/lib/types";

/** Mirrors CarrierTracking on the server. */
interface CarrierTracking {
  ref: string;
  carrier: string;
  status?: string;
  estimatedDelivery?: string;
  events: { at: string; description: string; location?: string }[];
  fetchedAt: string;
}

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
  const [carrierEvents, setCarrierEvents] = useState<CarrierTracking[]>([]);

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
      setCarrierEvents([]);
      if ((j.order as Order).shipments?.length) {
        fetch(`/api/orders/${encodeURIComponent(id.trim())}/tracking?${new URLSearchParams({ phone: ph })}`)
          .then((r) => r.json())
          .then((t) => t.ok && setCarrierEvents(t.tracking))
          .catch(() => {});
      }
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
        <input className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone used at checkout" aria-label="Phone number used at checkout" required={!autoPhone} />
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
          <div className="space-y-6">
            <div className="card p-6">
              <Tracker order={order} />
            </div>
            {carrierEvents.map((t) => (
              <div key={t.ref} className="card p-6 text-sm">
                <h2 className="font-bold text-navy-900">{t.carrier} · <span className="font-mono">{t.ref}</span></h2>
                {t.status && <p className="mt-1">Carrier status: <b>{t.status}</b></p>}
                {t.estimatedDelivery && <p className="text-slate-600">Carrier&apos;s estimated delivery: {new Date(t.estimatedDelivery).toLocaleDateString()}</p>}
                <ol className="mt-3 space-y-2 border-l-2 border-slate-200 pl-4">
                  {t.events.map((e, i) => (
                    <li key={i}>
                      <div className="text-xs text-slate-500">{new Date(e.at).toLocaleString()}{e.location ? ` · ${e.location}` : ""}</div>
                      <div>{e.description}</div>
                    </li>
                  ))}
                  {!t.events.length && <li className="text-slate-500">No scans from the carrier yet.</li>}
                </ol>
                <p className="mt-3 text-[11px] text-slate-500">From {t.carrier}&apos;s tracking system, checked {new Date(t.fetchedAt).toLocaleString()}.</p>
              </div>
            ))}
          </div>
          <aside className="card h-fit space-y-3 p-5 text-sm">
            <div>
              <div className="text-xs text-slate-500">Order</div>
              <div className="font-mono font-bold">{order.id}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Payment</div>
              <div className="font-semibold">{order.cancelledAt ? "Order cancelled" : `${order.payment.method} · ${order.payment.status === "Confirmed" ? "Paid" : order.payment.status}`}</div>
            </div>
            {order.cancelledAt && <p className="rounded-lg bg-slate-100 p-2 text-xs">You cancelled this order on {new Date(order.cancelledAt).toLocaleDateString()}. Nothing was charged.</p>}
            {!order.cancelledAt && !isPaid(order.payment.status) && order.payment.status !== "Refunded" && order.payment.method === "Card" && (
              <button
                className="btn-primary w-full py-2 text-xs"
                onClick={async () => {
                  const r = await fetch("/api/payments/paystack/start", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ orderId: order.id }) });
                  const j = await r.json().catch(() => ({ ok: false, reason: "We couldn't reach the server." }));
                  if (j.ok && /^https:\/\//.test(j.url)) window.location.href = j.url;
                  else setError(j.reason);
                }}
              >
                Pay by card
              </button>
            )}
            {!order.cancelledAt && !isPaid(order.payment.status) && order.payment.status !== "Refunded" && usedPhone && (
              <button
                className="text-xs font-semibold text-red-700 underline"
                onClick={async () => {
                  if (!confirm(`Cancel order ${order.id}? This can't be undone.`)) return;
                  const r = await fetch(`/api/orders/${order.id}/cancel`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone: usedPhone }) });
                  const j = await r.json().catch(() => ({ ok: false, reason: "We couldn't reach the server." }));
                  if (j.ok) {
                    setOrder(j.order);
                    store.set("orders", (os) => os.map((o) => (o.id === j.order.id ? { ...o, ...j.order } : o)));
                  } else setError(j.reason);
                }}
              >
                Cancel this unpaid order
              </button>
            )}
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
              <div className="font-bold">{!order.currency || order.currency === "KES" ? kes(order.total) : new Intl.NumberFormat(undefined, { style: "currency", currency: order.currency, maximumFractionDigits: 0 }).format(order.total)}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Deliver to</div>
              <div>{order.customer.town}{order.customer.county ? `, ${order.customer.county}` : ""}</div>
            </div>
          </aside>
        </div>
      )}
      {order && usedPhone && <ProtectionPanel key={order.id} order={order} phone={usedPhone} />}
    </div>
  );
}
