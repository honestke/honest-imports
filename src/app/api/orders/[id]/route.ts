import { rateLimit } from "@/server/auth";
import { getOrder, publicView, samePhone } from "@/server/orders";

/** Order tracking: needs the order number and the phone number used at checkout. */
export async function GET(req: Request, ctx: RouteContext<"/api/orders/[id]">) {
  const limited = rateLimit(req, "track", 30, 60_000);
  if (limited) return limited;
  const { id } = await ctx.params;
  const phone = (new URL(req.url).searchParams.get("phone") ?? "").slice(0, 30);
  const order = phone.trim() ? await getOrder(id.toUpperCase().slice(0, 20)) : null;
  if (!order || !samePhone(order, phone)) {
    return Response.json({ ok: false, reason: "No order matches that order number and phone number." }, { status: 404 });
  }
  return Response.json({ ok: true, order: publicView(order) });
}
