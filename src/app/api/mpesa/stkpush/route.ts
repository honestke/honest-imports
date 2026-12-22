import { rateLimit } from "@/server/auth";
import { audit, db } from "@/server/db";
import { getOrder, mutateOrder, normalisePhone, setPaymentStatus } from "@/server/orders";
import { isPaid } from "@/lib/settlement";

/**
 * M-Pesa Daraja STK Push (Lipa na M-Pesa Online).
 * The amount and phone come from the stored order, never from the browser.
 * Without credentials this answers 503 and the storefront shows manual Paybill
 * instructions; it never pretends a payment happened.
 */
const env = () => ({
  key: process.env.MPESA_CONSUMER_KEY,
  secret: process.env.MPESA_CONSUMER_SECRET,
  shortcode: process.env.MPESA_SHORTCODE,
  passkey: process.env.MPESA_PASSKEY,
  callback: process.env.MPESA_CALLBACK_URL,
  base: process.env.MPESA_ENV === "production" ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke",
});

export async function POST(request: Request) {
  const limited = rateLimit(request, "stk", 5, 60_000);
  if (limited) return limited;
  const c = env();
  if (!c.key || !c.secret || !c.shortcode || !c.passkey || !c.callback) {
    return Response.json({ ok: false, configured: false, reason: "M-Pesa is not configured on this server yet." }, { status: 503 });
  }
  const { orderId } = (await request.json().catch(() => ({}))) as { orderId?: string };
  const order = orderId ? await getOrder(String(orderId).slice(0, 20)) : null;
  if (!order) return Response.json({ ok: false, reason: "Order not found." }, { status: 404 });
  if (order.payment.method === "Card") return Response.json({ ok: false, reason: "This order is paid by card." }, { status: 409 });
  if (order.payment.status === "Refunded") return Response.json({ ok: false, reason: "This order was refunded." }, { status: 409 });
  if (order.cancelledAt) return Response.json({ ok: false, reason: "This order was cancelled." }, { status: 409 });
  if (isPaid(order.payment.status)) return Response.json({ ok: false, reason: "This order is already paid." }, { status: 409 });
  const msisdn = normalisePhone(order.customer.phone);
  if (!msisdn) return Response.json({ ok: false, reason: "The order's phone number is not a valid M-Pesa number." }, { status: 400 });
  if (order.currency && order.currency !== "KES") return Response.json({ ok: false, reason: "M-Pesa can only take payment for orders priced in Kenyan shillings." }, { status: 400 });

  const auth = await fetch(`${c.base}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { authorization: "Basic " + Buffer.from(`${c.key}:${c.secret}`).toString("base64") },
    signal: AbortSignal.timeout(10_000),
  });
  if (!auth.ok) return Response.json({ ok: false, reason: "M-Pesa authentication failed." }, { status: 502 });
  const { access_token } = (await auth.json()) as { access_token: string };
  const ts = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
  const res = await fetch(`${c.base}/mpesa/stkpush/v1/processrequest`, {
    method: "POST",
    headers: { authorization: `Bearer ${access_token}`, "content-type": "application/json" },
    signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({
      BusinessShortCode: c.shortcode,
      Password: Buffer.from(`${c.shortcode}${c.passkey}${ts}`).toString("base64"),
      Timestamp: ts,
      TransactionType: "CustomerPayBillOnline",
      Amount: order.total,
      PartyA: msisdn,
      PartyB: c.shortcode,
      PhoneNumber: msisdn,
      CallBackURL: c.callback,
      AccountReference: order.id.slice(0, 12),
      TransactionDesc: "Honest Imports order",
    }),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, string>;
  if (!res.ok || data.ResponseCode !== "0") {
    await audit("system", "stk_failed", "orders", order.id, { status: res.status, data });
    return Response.json({ ok: false, reason: data.errorMessage ?? data.ResponseDescription ?? "M-Pesa request failed." }, { status: 502 });
  }
  await db().query(
    `INSERT INTO payments (order_id, checkout_request_id, merchant_request_id, amount, phone, status) VALUES ($1, $2, $3, $4, $5, 'pending')`,
    [order.id, data.CheckoutRequestID, data.MerchantRequestID, order.total, msisdn],
  );
  await mutateOrder(order.id, (o) => setPaymentStatus(o, "Payment pending"));
  await audit("system", "stk_sent", "orders", order.id, { checkoutRequestId: data.CheckoutRequestID, amount: order.total });
  return Response.json({ ok: true, configured: true });
}
