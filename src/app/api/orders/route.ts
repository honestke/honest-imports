import { rateLimit } from "@/server/auth";
import { OrderError, createOrder, publicView, type NewOrderInput } from "@/server/orders";

/**
 * Place an order. The server prices every line from the database catalogue and
 * settings; amounts sent by the browser are ignored. An Idempotency-Key header
 * makes retries return the same order instead of creating a duplicate.
 */
export async function POST(req: Request) {
  const limited = rateLimit(req, "orders", 10, 60_000);
  if (limited) return limited;
  let body: NewOrderInput;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, reason: "Invalid request." }, { status: 400 });
  }
  const key = req.headers.get("idempotency-key")?.slice(0, 80) ?? null;
  try {
    const order = await createOrder(body, key);
    return Response.json({ ok: true, order: publicView(order) });
  } catch (e) {
    if (e instanceof OrderError) return Response.json({ ok: false, reason: e.message, ...(e.extra as object) }, { status: e.status });
    console.error("[orders]", e);
    return Response.json({ ok: false, reason: "We couldn't place the order. Please try again." }, { status: 500 });
  }
}
