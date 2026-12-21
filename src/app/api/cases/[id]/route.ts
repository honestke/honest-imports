import { rateLimit } from "@/server/auth";
import { customerReply, customerView } from "@/server/cases";
import { OrderError } from "@/server/orders";

/** Customer replies on their case: { orderId, phone, text }. */
export async function POST(req: Request, ctx: RouteContext<"/api/cases/[id]">) {
  const limited = rateLimit(req, "case-reply", 10, 10 * 60_000);
  if (limited) return limited;
  const { id } = await ctx.params;
  try {
    const c = await customerReply(id, (await req.json().catch(() => ({}))) as Record<string, unknown>);
    return Response.json({ ok: true, case: customerView(c) });
  } catch (e) {
    if (e instanceof OrderError) return Response.json({ ok: false, reason: e.message }, { status: e.status });
    console.error("[case reply]", e);
    return Response.json({ ok: false, reason: "Could not send your message." }, { status: 500 });
  }
}
