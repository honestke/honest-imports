"use client";

import Link from "next/link";
import { useState } from "react";
import { Summary, useCartTotals } from "@/components/CartTotals";
import { KENYA_COUNTIES } from "@/data/counties";
import { kes } from "@/lib/pricing";
import { newId, useStore } from "@/lib/store";
import type { Order } from "@/lib/types";

type Pay = { state: "idle" | "sending" | "sent" | "manual" | "error"; msg?: string };

export default function CheckoutPage() {
  const store = useStore();
  const t = useCartTotals();
  const a = store.account;
  const [form, setForm] = useState({
    name: a?.name ?? "",
    phone: a?.phone ?? "",
    email: a?.email ?? "",
    address: a?.addresses[0]?.address ?? "",
    county: a?.addresses[0]?.county ?? "Nairobi",
    town: a?.addresses[0]?.town ?? "",
    deliveryMethod: "Door delivery",
  });
  const [placed, setPlaced] = useState<Order | null>(null);
  const [pay, setPay] = useState<Pay>({ state: "idle" });
  const [error, setError] = useState("");
  const f = (k: keyof typeof form) => ({
    value: form[k],
    onChange: (e: { target: { value: string } }) => setForm((x) => ({ ...x, [k]: e.target.value })),
  });

  async function requestStk(order: Order) {
    setPay({ state: "sending" });
    try {
      const res = await fetch("/api/mpesa/stkpush", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phone: order.customer.phone, amount: order.total, orderId: order.id }),
      });
      const data = await res.json();
      if (res.status === 503) setPay({ state: "manual" });
      else if (data.ok) setPay({ state: "sent", msg: "Check your phone and enter your M-Pesa PIN to pay." });
      else setPay({ state: "error", msg: data.reason ?? data.data?.errorMessage ?? "M-Pesa request failed." });
    } catch {
      setPay({ state: "manual" });
    }
  }

  function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!/^(?:\+?254|0)?[17]\d{8}$/.test(form.phone.replace(/\s/g, ""))) {
      setError("Enter a valid Kenyan mobile number, e.g. 0712 345 678.");
      return;
    }
    setError("");
    const order: Order = {
      id: newId("HI"),
      createdAt: new Date().toISOString(),
      customer: form,
      lines: t.lines.map((l) => ({
        productId: l.p.id,
        name: l.p.name,
        qty: l.item.qty,
        method: l.method,
        unitEstimate: l.b.total,
      })),
      total: t.total,
      payment: { method: "M-Pesa", status: "Awaiting payment" },
      events: [{ stage: 0, at: new Date().toISOString(), note: "Order placed online" }],
    };
    store.set("orders", (o) => [order, ...o]);
    store.set("cart", []);
    if (!store.customers.some((c) => c.email === form.email) && !a) {
      // Guest checkout: record the customer for the admin customer list.
      store.set("customers", (c) => [...c, { name: form.name, email: form.email, phone: form.phone, addresses: [], savedLinks: [] }]);
    }
    setPlaced(order);
    window.scrollTo({ top: 0 });
    requestStk(order);
  }

  if (placed)
    return (
      <div className="container-x max-w-2xl py-16">
        <div className="card p-8 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-50 text-2xl text-emerald-600">✓</div>
          <h1 className="mt-4 text-2xl font-extrabold text-navy-900">Order received</h1>
          <p className="mt-1 text-slate-600">
            Order number <b className="font-mono">{placed.id}</b> · Estimated total <b>{kes(placed.total)}</b>
          </p>
          <div className="mt-6 rounded-xl bg-navy-50 p-5 text-left text-sm">
            <h2 className="font-bold text-navy-900">Pay with M-Pesa</h2>
            {pay.state === "sending" && <p className="mt-2">Sending payment request to {placed.customer.phone}…</p>}
            {pay.state === "sent" && <p className="mt-2 text-emerald-700">{pay.msg}</p>}
            {pay.state === "error" && (
              <p className="mt-2 text-red-700">
                {pay.msg}{" "}
                <button className="font-semibold underline" onClick={() => requestStk(placed)}>Try again</button>
              </p>
            )}
            {pay.state === "manual" && (
              <p className="mt-2 text-slate-700">
                Online M-Pesa prompts aren&apos;t switched on yet. Our team will confirm your final
                total and send Paybill payment details to <b>{placed.customer.phone}</b> and{" "}
                <b>{placed.customer.email}</b>. Use <b className="font-mono">{placed.id}</b> as the account number.
              </p>
            )}
            <p className="mt-3 text-xs text-slate-500">
              We only buy your item from the retailer after payment is confirmed.
            </p>
          </div>
          <div className="mt-6 flex justify-center gap-3">
            <Link href={`/track?order=${placed.id}`} className="btn-primary">Track this order</Link>
            <Link href="/shop" className="btn-outline">Continue shopping</Link>
          </div>
        </div>
      </div>
    );

  if (store.hydrated && !t.lines.length)
    return (
      <div className="container-x py-20 text-center">
        <h1 className="h-section">Nothing to check out</h1>
        <Link href="/shop" className="btn-primary mt-6">Shop products</Link>
      </div>
    );

  return (
    <div className="container-x py-10">
      <h1 className="h-section">Checkout</h1>
      <form onSubmit={placeOrder} className="mt-6 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <fieldset className="card grid gap-4 p-5 sm:grid-cols-2">
            <legend className="px-1 font-bold text-navy-900">Your details</legend>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="c-name">Full name</label>
              <input id="c-name" className="input" required autoComplete="name" {...f("name")} />
            </div>
            <div>
              <label className="label" htmlFor="c-phone">Phone (M-Pesa)</label>
              <input id="c-phone" className="input" required type="tel" autoComplete="tel" placeholder="0712 345 678" {...f("phone")} />
            </div>
            <div>
              <label className="label" htmlFor="c-email">Email</label>
              <input id="c-email" className="input" required type="email" autoComplete="email" {...f("email")} />
            </div>
          </fieldset>
          <fieldset className="card grid gap-4 p-5 sm:grid-cols-2">
            <legend className="px-1 font-bold text-navy-900">Delivery</legend>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="c-addr">Delivery address</label>
              <input id="c-addr" className="input" required autoComplete="street-address" placeholder="Building, street, estate" {...f("address")} />
            </div>
            <div>
              <label className="label" htmlFor="c-county">County</label>
              <select id="c-county" className="input" {...f("county")}>
                {KENYA_COUNTIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="c-town">Town</label>
              <input id="c-town" className="input" required {...f("town")} />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="c-dm">Preferred delivery method</label>
              <select id="c-dm" className="input" {...f("deliveryMethod")}>
                <option>Door delivery</option>
                <option>Pickup at Nairobi office</option>
                <option>Courier to upcountry town</option>
              </select>
            </div>
          </fieldset>
          <div className="card p-5">
            <h2 className="font-bold text-navy-900">Shipping preference</h2>
            <ul className="mt-3 space-y-1 text-sm">
              {t.lines.map((l) => (
                <li key={l.p.id} className="flex justify-between gap-3">
                  <span>{l.item.qty} × {l.p.name}</span>
                  <span className="font-semibold">{l.method === "air" ? "✈ Air" : "⛴ Sea"} · {l.b.daysMin}–{l.b.daysMax} days</span>
                </li>
              ))}
            </ul>
            <Link href="/cart" className="mt-2 inline-block text-xs font-semibold text-navy-700 hover:underline">Change shipping in cart</Link>
          </div>
        </div>
        <aside className="card h-fit p-5 lg:sticky lg:top-36">
          <h2 className="mb-4 font-bold text-navy-900">Order summary</h2>
          <Summary t={t} />
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
            Payment: M-Pesa
          </div>
          {error && <p className="mt-3 text-sm text-red-700" role="alert">{error}</p>}
          <button className="btn-gold mt-4 w-full py-3" disabled={!t.lines.length}>Place order</button>
          <p className="mt-3 text-[11px] text-slate-500">
            By placing an order you agree that the total is an estimate. We confirm final charges
            before purchasing from the retailer.
          </p>
        </aside>
      </form>
    </div>
  );
}
