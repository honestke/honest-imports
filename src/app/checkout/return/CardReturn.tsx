"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";

type Result = { outcome: string; order: { id: string; payment: { status: string } } } | { error: string };

/**
 * Paystack sends the customer back here with a reference. This page never
 * decides whether the payment worked: it asks our server, which asks Paystack.
 */
export function CardReturn() {
  const sp = useSearchParams();
  const store = useStore();
  const reference = sp.get("reference") ?? sp.get("trxref") ?? "";
  const [r, setR] = useState<Result | null>(null);

  useEffect(() => {
    if (!reference) return;
    let tries = 0;
    let stop = false;
    const check = async () => {
      try {
        const res = await fetch("/api/payments/paystack/verify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ reference }) });
        const j = await res.json();
        if (stop) return;
        if (!j.ok) return setR({ error: j.reason ?? "We couldn't check the payment yet." });
        // Still processing at Paystack: ask again a few times.
        if (j.outcome === "pending" && ++tries < 5) return void setTimeout(check, 4000);
        setR(j);
        store.set("orders", (os) => os.map((o) => (o.id === j.order.id ? { ...o, payment: { ...o.payment, ...j.order.payment } } : o)));
      } catch {
        if (!stop) setR({ error: "We couldn't reach the server. Your payment will still be confirmed automatically." });
      }
    };
    void check();
    return () => {
      stop = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per reference
  }, [reference]);

  const orderId = r && "order" in r ? r.order.id : reference.split("-").slice(0, 2).join("-");
  let title = "Checking your payment…";
  let body = "Please keep this page open for a moment.";
  if (!reference) {
    title = "No payment to check";
    body = "This page is reached from Paystack after paying by card.";
  } else if (r && "error" in r) {
    title = "We couldn't confirm the payment yet";
    body = `${r.error} If you were charged, the payment is confirmed automatically once Paystack tells us; nothing more is needed from you.`;
  } else if (r) {
    if (r.outcome === "paid") {
      title = "Payment confirmed";
      body = "Paystack has confirmed your card payment. We'll now buy your item from the retailer.";
    } else if (r.outcome === "refund_due") {
      title = "This payment needs to be returned to you";
      body = "Paystack took this payment, but the order was already paid or cancelled. Our team has been told to refund it.";
    } else if (r.outcome === "cancelled") {
      title = "This payment page was closed";
      body = "No payment was taken.";
    } else if (r.outcome === "failed") {
      title = "The card payment didn't go through";
      body = "You haven't been charged for this attempt. You can try again from your order's tracking page or contact us.";
    } else if (r.outcome === "pending") {
      title = "Your payment is still processing";
      body = "Paystack hasn't finished processing it yet. Your order updates automatically when it does.";
    } else {
      title = "We need to check this payment";
      body = "The amount Paystack reported doesn't match your order, so a member of our team will review it and contact you.";
    }
  }

  return (
    <div className="container-x max-w-2xl py-16">
      <div className="card p-8 text-center">
        <h1 className="text-2xl font-extrabold text-navy-900">{title}</h1>
        <p className="mt-2 text-slate-600">{body}</p>
        {orderId && <p className="mt-2 text-sm text-slate-500">Order <b className="font-mono">{orderId}</b></p>}
        <div className="mt-6 flex justify-center gap-3">
          {orderId && <Link href={`/track?order=${orderId}`} className="btn-primary">Track this order</Link>}
          <Link href="/shop" className="btn-outline">Continue shopping</Link>
        </div>
      </div>
    </div>
  );
}
