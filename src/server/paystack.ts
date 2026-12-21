import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { PAYMENT_PROVIDERS } from "@/lib/markets";
import { isPaid } from "@/lib/settlement";
import type { Order } from "@/lib/types";
import { audit, db, ensureDb } from "./db";
import { recordPaid } from "./ledger";
import { OrderError, applyPaid, getOrder, mutateOrder, setPaymentStatus } from "./orders";

/**
 * Card payments through Paystack's hosted checkout.
 *
 *  - Card details are typed on Paystack's page; this server never sees them.
 *  - An order becomes Paid only after this server asks Paystack directly
 *    (transaction/verify) and the amount and currency match the order
 *    exactly. Nothing the browser sends can mark a payment successful.
 *  - Webhooks are accepted only with a valid x-paystack-signature, and even
 *    then the transaction is verified with Paystack before anything changes.
 *  - Each payment attempt is a row in `payments` (provider 'paystack',
 *    reference in checkout_request_id), settled exactly once.
 */

const API = "https://api.paystack.co";
const secret = () => process.env.PAYSTACK_SECRET_KEY?.trim() || null;
export const paystackConfigured = () => !!secret();

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const key = secret();
  if (!key) throw new OrderError("Card payments aren't switched on yet.", 503);
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json", ...(init?.headers ?? {}) },
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  const j = (await res.json().catch(() => null)) as ({ status?: boolean; message?: string } & T) | null;
  if (!res.ok || !j?.status) throw new OrderError(`Paystack: ${j?.message ?? `error ${res.status}`}`, res.status === 401 ? 503 : 502);
  return j;
}

const SUBUNIT = 100; // KES, NGN, GHS, ZAR and USD are all charged in hundredths.

/** Start a card payment for an order. Returns Paystack's hosted checkout URL. */
export async function startCardPayment(orderId: string, returnUrl: string) {
  await ensureDb();
  const o = await getOrder(orderId);
  if (!o) throw new OrderError("Order not found.", 404);
  if (o.cancelledAt) throw new OrderError("This order was cancelled.", 409);
  if (isPaid(o.payment.status)) throw new OrderError("This order is already paid.", 409);
  if (o.payment.method !== "Card") throw new OrderError("This order is set to be paid another way.", 409);
  const currency = o.currency ?? "KES";
  if (!PAYMENT_PROVIDERS.card.currencies!.includes(currency)) throw new OrderError(`Cards can't be charged in ${currency} here.`, 409);
  const reference = `${o.id}-${randomBytes(4).toString("hex")}`;
  const j = await call<{ data: { authorization_url: string; reference: string } }>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email: o.customer.email,
      amount: Math.round(o.total * SUBUNIT),
      currency,
      reference,
      callback_url: returnUrl,
      channels: ["card"],
      metadata: { orderId: o.id },
    }),
  });
  await db().query(
    `INSERT INTO payments (order_id, provider, checkout_request_id, amount, phone, status) VALUES ($1, 'paystack', $2, $3, $4, 'pending')`,
    [o.id, j.data.reference, o.total, o.customer.phone],
  );
  await mutateOrder(o.id, (x) => (isPaid(x.payment.status) ? x : setPaymentStatus(x, "Payment pending")));
  await audit("customer", "card_payment_started", "orders", o.id, { reference: j.data.reference });
  return { url: j.data.authorization_url, reference: j.data.reference };
}

interface Verify {
  data: { status: string; reference: string; amount: number; currency: string; paid_at?: string; gateway_response?: string };
}

/**
 * Ask Paystack what happened to a payment and apply it once.
 * Returns the order as it stands afterwards.
 */
export async function settleCardPayment(reference: string): Promise<{ order: Order; outcome: string }> {
  await ensureDb();
  const rows = (await db().query(`SELECT order_id, amount, status FROM payments WHERE provider = 'paystack' AND checkout_request_id = $1`, [reference])) as {
    order_id: string;
    amount: number;
    status: string;
  }[];
  const row = rows[0];
  if (!row) throw new OrderError("Unknown payment reference.", 404);
  const order0 = await getOrder(row.order_id);
  if (!order0) throw new OrderError("Order not found.", 404);
  if (row.status !== "pending" && row.status !== "cancelled") return { order: order0, outcome: row.status };

  const v = (await call<Verify>(`/transaction/verify/${encodeURIComponent(reference)}`)).data;

  // The order was cancelled while this checkout page was still open, and the customer paid anyway: flag for a refund.
  if (row.status === "cancelled") {
    if (v.status !== "success") return { order: order0, outcome: "cancelled" };
    const moved = (await db().query(
      `UPDATE payments SET status = 'paid_after_cancel', receipt = $2, raw = $3, updated_at = now() WHERE provider = 'paystack' AND checkout_request_id = $1 AND status = 'cancelled' RETURNING id`,
      [reference, `PSK-${reference}`, JSON.stringify(v)],
    )) as unknown[];
    if (moved.length) await audit("paystack", "paid_after_cancel", "orders", row.order_id, { reference, amount: v.amount, currency: v.currency, action: "refund the customer" });
    return { order: order0, outcome: "paid_after_cancel" };
  }
  const currency = order0.currency ?? "KES";
  let outcome: "paid" | "amount_mismatch" | "failed" | "pending";
  if (v.status === "success") outcome = v.amount === Math.round(row.amount * SUBUNIT) && v.currency === currency ? "paid" : "amount_mismatch";
  else if (v.status === "failed" || v.status === "reversed") outcome = "failed";
  else outcome = "pending"; // ongoing, queued or abandoned (the customer may still finish): check again later

  if (outcome === "pending") return { order: order0, outcome };
  const updated = (await db().query(
    `UPDATE payments SET status = $2, receipt = $3, result_desc = $4, raw = $5, updated_at = now()
     WHERE provider = 'paystack' AND checkout_request_id = $1 AND status = 'pending' RETURNING id`,
    [reference, outcome, outcome === "paid" ? `PSK-${reference}` : null, v.gateway_response ?? v.status, JSON.stringify(v)],
  )) as unknown[];
  if (!updated.length) return { order: (await getOrder(row.order_id))!, outcome }; // a concurrent check got there first

  let order = order0;
  if (outcome === "paid") {
    order = await mutateOrder(row.order_id, (o) => applyPaid(o, reference, "Card payment confirmed by Paystack"));
    await recordPaid(order, reference, "paystack", v.paid_at);
  } else if (outcome === "amount_mismatch") {
    // Money arrived but not the expected amount or currency: staff must review, never auto-confirm.
    order = await mutateOrder(row.order_id, (o) => setPaymentStatus(o, "Payment pending"));
  } else {
    const open = (await db().query(`SELECT 1 FROM payments WHERE order_id = $1 AND status IN ('pending', 'amount_mismatch')`, [row.order_id])) as unknown[];
    if (!open.length) order = await mutateOrder(row.order_id, (o) => setPaymentStatus(o, "Failed"));
  }
  await audit("paystack", `payment_${outcome}`, "orders", row.order_id, { reference, amount: v.amount, currency: v.currency });
  return { order, outcome };
}

/** Webhook signature: HMAC-SHA512 of the raw body with the secret key. */
export function validSignature(raw: string, signature: string | null) {
  const key = secret();
  if (!key || !signature) return false;
  const want = Buffer.from(createHmac("sha512", key).update(raw).digest("hex"));
  const got = Buffer.from(signature);
  return want.length === got.length && timingSafeEqual(want, got);
}

/**
 * Before a customer cancels: settle open card attempts with Paystack. Attempts
 * Paystack reports as unpaid and older than 30 minutes are closed as
 * "cancelled"; if one is paid later anyway, settleCardPayment flags it for a refund.
 * Returns true when no card attempt is still open.
 */
export async function closeOpenCardAttempts(orderId: string) {
  if (!paystackConfigured()) {
    const open = (await db().query(`SELECT 1 FROM payments WHERE order_id = $1 AND provider = 'paystack' AND status = 'pending'`, [orderId])) as unknown[];
    return !open.length;
  }
  await settlePending(orderId);
  await db().query(
    `UPDATE payments SET status = 'cancelled', updated_at = now() WHERE order_id = $1 AND provider = 'paystack' AND status = 'pending' AND created_at < now() - interval '30 minutes'`,
    [orderId],
  );
  const open = (await db().query(`SELECT 1 FROM payments WHERE order_id = $1 AND provider = 'paystack' AND status = 'pending'`, [orderId])) as unknown[];
  return !open.length;
}

/** Settle any card attempts on an order that are still pending. */
export async function settlePending(orderId: string) {
  if (!paystackConfigured()) return;
  const rows = (await db().query(`SELECT checkout_request_id FROM payments WHERE order_id = $1 AND provider = 'paystack' AND status = 'pending'`, [orderId])) as {
    checkout_request_id: string;
  }[];
  for (const r of rows) {
    try {
      await settleCardPayment(r.checkout_request_id);
    } catch {
      /* Paystack unreachable: leave pending */
    }
  }
}
