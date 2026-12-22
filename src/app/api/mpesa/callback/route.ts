import { timingSafeEqual } from "node:crypto";
import { audit, db, ensureDb } from "@/server/db";
import { acceptPayment } from "@/server/accept";
import { mutateOrder, setPaymentStatus } from "@/server/orders";

/**
 * Daraja posts the STK result here. This is the only automatic path that can
 * mark an order Paid, and only when:
 *  - the request carries our secret (?key=MPESA_CALLBACK_SECRET in the callback URL),
 *  - the CheckoutRequestID matches a payment request we created and is still pending,
 *  - the amount paid equals the amount requested.
 * Repeated callbacks are ignored (the pending → final update happens once).
 */
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function POST(request: Request) {
  const ok = () => Response.json({ ResultCode: 0, ResultDesc: "Accepted" });
  const expected = process.env.MPESA_CALLBACK_SECRET ?? "";
  const got = new URL(request.url).searchParams.get("key") ?? "";
  if (!expected || !same(got, expected)) {
    console.warn("[mpesa-callback] rejected: missing or wrong key");
    return Response.json({ ResultCode: 1, ResultDesc: "Rejected" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const cb = body?.Body?.stkCallback;
  if (!cb?.CheckoutRequestID) return ok();
  await ensureDb();
  const sql = db();

  const items: { Name: string; Value?: string | number }[] = cb.CallbackMetadata?.Item ?? [];
  const meta = Object.fromEntries(items.map((i) => [i.Name, i.Value]));
  const code = Number(cb.ResultCode);
  const receipt = code === 0 ? String(meta.MpesaReceiptNumber ?? "") : null;
  const paidAmount = Number(meta.Amount);

  const pending = (await sql.query(`SELECT order_id, amount FROM payments WHERE checkout_request_id = $1 AND status = 'pending'`, [cb.CheckoutRequestID])) as {
    order_id: string;
    amount: number;
  }[];
  if (!pending[0]) {
    // A repeat of a payment already marked paid: make sure the order got it (harmless if it did).
    const done = (await sql.query(`SELECT order_id, receipt FROM payments WHERE checkout_request_id = $1 AND status = 'paid'`, [cb.CheckoutRequestID])) as { order_id: string; receipt: string }[];
    if (done[0]) await acceptPayment(done[0].order_id, { ref: done[0].receipt, provider: "mpesa", note: "M-Pesa payment received" });
    await audit("mpesa", "callback_unmatched_or_repeat", "payments", cb.CheckoutRequestID, { code });
    return ok();
  }
  const { order_id, amount } = pending[0];

  let status: "paid" | "failed" | "cancelled" | "amount_mismatch";
  if (code === 0 && receipt && paidAmount === amount) status = "paid";
  else if (code === 0) status = "amount_mismatch";
  else status = code === 1032 ? "cancelled" : "failed";

  const updated = (await sql.query(
    `UPDATE payments SET status = $2, receipt = $3, result_code = $4, result_desc = $5, raw = $6, updated_at = now()
     WHERE checkout_request_id = $1 AND status = 'pending' RETURNING id`,
    [cb.CheckoutRequestID, status, receipt, code, String(cb.ResultDesc ?? ""), JSON.stringify(cb)],
  )) as unknown[];
  if (!updated.length) return ok(); // a concurrent duplicate got there first

  if (status === "paid") {
    await acceptPayment(order_id, { ref: receipt!, provider: "mpesa", note: "M-Pesa payment received" });
  } else if (status === "amount_mismatch") {
    // money arrived but not the expected amount: staff must review, never auto-confirm
    await mutateOrder(order_id, (o) => setPaymentStatus(o, "Payment pending"));
  } else {
    // A failed or cancelled prompt must not hide another attempt that is still open or needs review.
    const open = (await sql.query(`SELECT 1 FROM payments WHERE order_id = $1 AND status IN ('pending', 'amount_mismatch')`, [order_id])) as unknown[];
    if (!open.length) await mutateOrder(order_id, (o) => setPaymentStatus(o, status === "cancelled" ? "Cancelled" : "Failed"));
  }
  await audit("mpesa", `payment_${status}`, "orders", order_id, { receipt, paidAmount, expected: amount, code });
  return ok();
}
