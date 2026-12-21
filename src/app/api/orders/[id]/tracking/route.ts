import { rateLimit } from "@/server/auth";
import { dhlTracking, type CarrierTracking } from "@/server/logistics";
import { getOrder, samePhone } from "@/server/orders";

/** Carrier scan events for an order's shipments. Same check as tracking: order number + checkout phone. */
export async function GET(req: Request, ctx: RouteContext<"/api/orders/[id]/tracking">) {
  const limited = rateLimit(req, "carrier-track", 20, 60_000);
  if (limited) return limited;
  const { id } = await ctx.params;
  const phone = (new URL(req.url).searchParams.get("phone") ?? "").slice(0, 30);
  const order = phone.trim() ? await getOrder(id.toUpperCase().slice(0, 20)) : null;
  if (!order || !samePhone(order, phone)) return Response.json({ ok: false, reason: "No order matches that order number and phone number." }, { status: 404 });
  const results: CarrierTracking[] = [];
  const unavailable: string[] = [];
  for (const s of order.shipments ?? []) {
    try {
      const t = await dhlTracking(s.carrier, s.ref);
      if (t) results.push(t);
    } catch {
      unavailable.push(s.ref);
    }
  }
  return Response.json({ ok: true, tracking: results, unavailable });
}
