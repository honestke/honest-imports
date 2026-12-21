import { rateLimit } from "@/server/auth";
import { OrderError } from "@/server/orders";
import { startCardPayment } from "@/server/paystack";

/** Start a card payment. The amount, currency and email come from the stored order, never the browser. */
export async function POST(req: Request) {
  const limited = rateLimit(req, "card-start", 5, 60_000);
  if (limited) return limited;
  const { orderId } = (await req.json().catch(() => ({}))) as { orderId?: string };
  if (!orderId) return Response.json({ ok: false, reason: "Missing order." }, { status: 400 });
  try {
    const origin = new URL(req.url).origin;
    const r = await startCardPayment(String(orderId).slice(0, 20), `${origin}/checkout/return`);
    return Response.json({ ok: true, url: r.url });
  } catch (e) {
    if (e instanceof OrderError) return Response.json({ ok: false, reason: e.message }, { status: e.status });
    console.error("[paystack start]", e);
    return Response.json({ ok: false, reason: "We couldn't start the card payment. Please try again." }, { status: 500 });
  }
}
