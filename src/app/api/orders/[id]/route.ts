import { rateLimit } from "@/server/auth";
import { getOrder, normalisePhone, publicView } from "@/server/orders";

/** Order tracking: needs the order number and the phone number used at checkout. */
export async function GET(req: Request, ctx: RouteContext<"/api/orders/[id]">) {
  const limited = rateLimit(req, "track", 30, 60_000);
  if (limited) return limited;
  const { id } = await ctx.params;
  const phone = normalisePhone(new URL(req.url).searchParams.get("phone") ?? "");
  const order = phone ? await getOrder(id.toUpperCase().slice(0, 20)) : null;
  if (!order || normalisePhone(order.customer.phone) !== phone) {
    return Response.json({ ok: false, reason: "No order matches that order number and phone number." }, { status: 404 });
  }
  return Response.json({ ok: true, order: publicView(order) });
}
