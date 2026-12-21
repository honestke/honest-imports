import { rateLimit } from "@/server/auth";
import { OrderError, publicView } from "@/server/orders";
import { settleCardPayment } from "@/server/paystack";

/**
 * After Paystack's page sends the customer back. The browser only passes the
 * reference; the server asks Paystack what happened and applies it.
 */
export async function POST(req: Request) {
  const limited = rateLimit(req, "card-verify", 20, 60_000);
  if (limited) return limited;
  const { reference } = (await req.json().catch(() => ({}))) as { reference?: string };
  if (!reference || !/^[A-Za-z0-9-]{6,60}$/.test(reference)) return Response.json({ ok: false, reason: "Missing payment reference." }, { status: 400 });
  try {
    const { order, outcome } = await settleCardPayment(reference);
    return Response.json({ ok: true, outcome, order: { id: order.id, total: order.total, currency: order.currency, payment: publicView(order).payment } });
  } catch (e) {
    if (e instanceof OrderError) return Response.json({ ok: false, reason: e.message }, { status: e.status });
    console.error("[paystack verify]", e);
    return Response.json({ ok: false, reason: "We couldn't check the payment yet. It will be confirmed automatically." }, { status: 500 });
  }
}
