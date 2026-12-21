"use client";

import Link from "next/link";
import { CheckIcon } from "@/components/Icons";
import { useRef, useState } from "react";
import { Summary, useCartTotals } from "@/components/CartTotals";
import { ConditionBadge } from "@/components/Badges";
import { RetailerStatusChip, ReturnLine, checkReturn } from "@/components/Trust";
import { KENYA_COUNTIES } from "@/data/counties";
import { addressFormat, addressProblems } from "@/lib/address";

import { useStore, useMoney } from "@/lib/store";
import type { Order } from "@/lib/types";

type Pay = { state: "idle" | "sending" | "sent" | "manual" | "error"; msg?: string };

export default function CheckoutPage() {
  const kes = useMoney();
  const store = useStore();
  const t = useCartTotals();
  const a = store.account;
  const [form, setForm] = useState({
    name: a?.name ?? "",
    phone: a?.phone ?? "",
    email: a?.email ?? "",
    address: a?.addresses[0]?.address ?? "",
    county: a?.addresses[0]?.county ?? "",
    town: a?.addresses[0]?.town ?? "",
    postcode: "",
    deliveryMethod: "Door delivery",
  });
  const mkCode = store.view.market?.code ?? "KE";
  const isKE = mkCode === "KE";
  const af = addressFormat(mkCode);
  // Only methods offered in this market whose keys are set on the server.
  const methods = (store.view.market?.payments ?? []).filter((p) => store.paymentsReady[p]);
  const [chosen, setChosen] = useState<string | null>(null);
  const payMethod = chosen && methods.includes(chosen as never) ? chosen : methods[0];
  const [placed, setPlaced] = useState<Order | null>(null);
  const [pay, setPay] = useState<Pay>({ state: "idle" });
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const [termsOk, setTermsOk] = useState(false);
  // One key per checkout visit: a double-click or retry returns the same order.
  const idem = useRef<string | null>(null);
  const f = (k: keyof typeof form) => ({
    value: form[k],
    onChange: (e: { target: { value: string } }) => setForm((x) => ({ ...x, [k]: e.target.value })),
  });

  async function requestStk(order: Order) {
    setPay({ state: "sending" });
    try {
      // The server takes the amount and phone from the stored order.
      const res = await fetch("/api/mpesa/stkpush", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ orderId: order.id }),
      });
      const data = await res.json();
      if (res.status === 503) setPay({ state: "manual" });
      else if (data.ok) setPay({ state: "sent", msg: "Check your phone and enter your M-Pesa PIN to pay. We confirm the order once Safaricom confirms the payment." });
      else setPay({ state: "error", msg: data.reason ?? "M-Pesa request failed." });
    } catch {
      setPay({ state: "manual" });
    }
  }

  async function startCard(order: Order) {
    setPay({ state: "sending" });
    try {
      const res = await fetch("/api/payments/paystack/start", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ orderId: order.id }) });
      const data = await res.json();
      if (data.ok && /^https:\/\//.test(data.url)) window.location.href = data.url;
      else setPay({ state: "error", msg: data.reason ?? "We couldn't start the card payment." });
    } catch {
      setPay({ state: "error", msg: "We couldn't reach the server." });
    }
  }

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    const problems = addressProblems(mkCode, { ...form, county: isKE ? form.county || "Nairobi" : form.county });
    if (problems.length) {
      setError(problems.join(" "));
      return;
    }
    setError("");
    setChecking(true);
    idem.current ??= crypto.randomUUID();
    const idemKey = idem.current;
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json", "Idempotency-Key": idemKey },
        body: JSON.stringify({
          customer: { ...form, county: isKE ? form.county || "Nairobi" : form.county },
          items: t.lines.map((l) => ({ productId: l.p.id, qty: l.item.qty, method: l.method })),
          acceptedReturnTerms: termsOk,
          market: store.view.market?.code,
          paymentMethod: payMethod,
        }),
      });
      const j = await res.json();
      if (!j.ok) {
        if (j.moved) {
          // Live price or stock changed at the retailer: refresh prices, let the customer review.
          await store.reloadCatalog();
          setError(
            (j.moved as { name: string; status: string; from?: number; to?: number; currency: string }[])
              .map((m) =>
                m.status === "gone"
                  ? `${m.name} is no longer available from the retailer. Please remove it from your bag.`
                  : `The retailer's price for ${m.name} changed from ${m.from} to ${m.to} ${m.currency}. Your total has been updated; please review it.`,
              )
              .join(" "),
          );
        } else setError(j.reason ?? "We couldn't place the order.");
        return;
      }
      const order = j.order as Order;
      store.set("orders", (o) => [order, ...o.filter((x) => x.id !== order.id)]);
      store.set("cart", []);
      if (!store.customers.some((c) => c.email === form.email) && !a) {
        store.set("customers", (c) => [...c, { name: form.name, email: form.email, phone: form.phone, addresses: [], savedLinks: [] }]);
      }
      setPlaced(order);
      window.scrollTo({ top: 0 });
      if (order.payment.method === "Card") void startCard(order);
      else void requestStk(order);
    } catch {
      setError("We couldn't reach the server. Please check your connection and try again.");
    } finally {
      setChecking(false);
    }
  }

  if (placed)
    return (
      <div className="container-x max-w-2xl py-16">
        <div className="card p-8 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-50 text-2xl text-emerald-600"><CheckIcon width={26} height={26} /></div>
          <h1 className="mt-4 text-2xl font-extrabold text-navy-900">Order received</h1>
          <p className="mt-1 text-slate-600">
            Order number <b className="font-mono">{placed.id}</b> · Estimated total <b>{kes(placed.total)}</b>
          </p>
          {placed.payment.method === "Card" ? (
          <div className="mt-6 rounded-xl bg-navy-50 p-5 text-left text-sm">
            <h2 className="font-bold text-navy-900">Pay by card</h2>
            {pay.state === "sending" && <p className="mt-2">Taking you to Paystack&apos;s secure payment page…</p>}
            {pay.state === "error" && (
              <p className="mt-2 text-red-700">
                {pay.msg}{" "}
                <button className="font-semibold underline" onClick={() => startCard(placed)}>Try again</button>
              </p>
            )}
            <p className="mt-3 text-xs text-slate-500">You type your card details on Paystack&apos;s page, not ours. We only buy your item after Paystack confirms the payment to us.</p>
          </div>
          ) : (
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
          )}
          <div className="mt-6 flex justify-center gap-3">
            <Link href={`/track?order=${placed.id}`} className="btn-primary">Track this order</Link>
            <Link href="/shop" className="btn-outline">Continue shopping</Link>
          </div>
        </div>
      </div>
    );

  // Checkout opens per market once a payment method exists there.
  const mk = store.view.market!;
  if (!methods.length)
    return (
      <div className="container-x max-w-2xl py-16">
        <div className="card p-8">
          <h1 className="text-2xl font-extrabold text-navy-900">Checkout for {mk.name} isn&apos;t open yet</h1>
          <p className="mt-2 text-slate-600">
            You can browse prices in {mk.currency}, but we can&apos;t take payment for delivery to {mk.name} yet
            {mk.pricingReady ? "." : ", and our delivery rates and import taxes for it aren't confirmed."} Send us the
            items you want and we&apos;ll reply with a full quote.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/request" className="btn-primary">Ask for a quote</Link>
            <Link href="/cart" className="btn-outline">Back to bag</Link>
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
              <label className="label" htmlFor="c-phone">{isKE ? "Phone (M-Pesa)" : "Mobile phone (with country code)"}</label>
              <input id="c-phone" className="input" required type="tel" autoComplete="tel" placeholder={af.phoneExample} {...f("phone")} />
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
              <label className="label" htmlFor="c-town">{isKE ? "Town" : "Town / city"}</label>
              <input id="c-town" className="input" required autoComplete="address-level2" {...f("town")} />
            </div>
            {af.region && (
              <div>
                <label className="label" htmlFor="c-county">{af.region}{af.regionOptional ? " (optional)" : ""}</label>
                {isKE ? (
                  <select id="c-county" className="input" value={form.county || "Nairobi"} onChange={(e) => setForm((x) => ({ ...x, county: e.target.value }))}>
                    {KENYA_COUNTIES.map((c) => <option key={c}>{c}</option>)}
                  </select>
                ) : (
                  <input id="c-county" className="input" autoComplete="address-level1" required={!af.regionOptional} {...f("county")} />
                )}
              </div>
            )}
            {af.postcode !== "none" && (
              <div>
                <label className="label" htmlFor="c-postcode">{af.postcodeLabel}{af.postcode === "optional" ? " (optional)" : ""}</label>
                <input id="c-postcode" className="input" autoComplete="postal-code" required={af.postcode === "required"} placeholder={af.postcodeExample} {...f("postcode")} />
              </div>
            )}
            <div className="sm:col-span-2">
              <label className="label" htmlFor="c-dm">Preferred delivery method</label>
              <select id="c-dm" className="input" {...f("deliveryMethod")}>
                <option>Door delivery</option>
                {isKE && <option>Pickup at Nairobi office</option>}
                {isKE && <option>Courier to upcountry town</option>}
              </select>
            </div>
            <p className="text-xs text-slate-500 sm:col-span-2">Delivering to {store.view.market?.name}. Change the country at the top of the page.</p>
          </fieldset>
          {methods.length > 1 && (
            <fieldset className="card space-y-2 p-5 text-sm">
              <legend className="px-1 font-bold text-navy-900">Payment method</legend>
              {methods.map((m) => (
                <label key={m} className="flex items-center gap-2">
                  <input type="radio" name="pay" checked={payMethod === m} onChange={() => setChosen(m)} />
                  {m === "mpesa" ? "M-Pesa (prompt on your phone)" : "Card (Visa, Mastercard and others, on Paystack's secure page)"}
                </label>
              ))}
            </fieldset>
          )}
          <div className="card p-5">
            <h2 className="font-bold text-navy-900">Shipping preference</h2>
            <ul className="mt-3 space-y-1 text-sm">
              {t.lines.map((l) => (
                <li key={l.p.id} className="flex justify-between gap-3">
                  <span>{l.item.qty} × {l.p.name}</span>
                  <span className="font-semibold">{l.pending ? "Rates not set yet" : <>{store.carrier(l.method)} · {l.b.daysMin}–{l.b.daysMax} days</>}</span>
                </li>
              ))}
            </ul>
            <Link href="/cart" className="mt-2 inline-block text-xs font-semibold text-navy-700 hover:underline">Change shipping in cart</Link>
          </div>
          <div className="card p-5">
            <h2 className="font-bold text-navy-900">Return terms check</h2>
            <p className="mt-1 text-xs text-slate-500">
              Returns are set by each retailer, not by HONEST IMPORTS. Check each item before you pay.
            </p>
            <ul className="mt-3 space-y-3 text-sm">
              {t.lines.map((l) => {
                const r = store.retailer(l.p);
                return (
                  <li key={l.p.id} className="rounded-lg border border-slate-200 p-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <b className="text-navy-900">{l.p.name}</b>
                      <ConditionBadge c={l.p.condition} />
                      {l.p.grade && <span className="text-xs text-slate-600">Grade: {l.p.grade}</span>}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                      {l.p.retailer} <RetailerStatusChip status={r?.status ?? "Not in network"} />
                    </div>
                    <div className="mt-1.5 text-[13px]"><ReturnLine c={checkReturn(r)} /></div>
                    <Link href={`/product/${l.p.id}#returns`} className="text-xs font-semibold text-brand hover:underline">Full terms</Link>
                  </li>
                );
              })}
            </ul>
            <label className="mt-4 flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={termsOk} onChange={(e) => setTermsOk(e.target.checked)} required />
              <span>I have read the return terms for each item and understand they are the retailer&apos;s terms.</span>
            </label>
          </div>
        </div>
        <aside className="card h-fit p-5 lg:sticky lg:top-36">
          <h2 className="mb-4 font-bold text-navy-900">Order summary</h2>
          <Summary t={t} />
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
            Payment: M-Pesa
          </div>
          {error && <p className="mt-3 text-sm text-red-700" role="alert">{error}</p>}
          <button className="btn-gold mt-4 w-full py-3" disabled={!t.lines.length || t.pending > 0 || !termsOk || checking}>{checking ? "Placing order…" : "Place order"}</button>
          <p className="mt-3 text-[11px] text-slate-500">
            By placing an order you agree that the total is an estimate. We confirm final charges
            before purchasing from the retailer.
          </p>
        </aside>
      </form>
    </div>
  );
}
