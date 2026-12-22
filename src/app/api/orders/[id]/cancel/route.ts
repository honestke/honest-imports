import { isPaid } from "@/lib/settlement";
import type { Procurement } from "@/lib/types";
import { rateLimit } from "@/server/auth";
import { audit, db } from "@/server/db";
import { OrderError, getOrder, mutateOrder, publicView, samePhone } from "@/server/orders";
import { closeOpenCardAttempts } from "@/server/paystack";

/**
 * Customer cancels an unpaid order (order number + checkout phone).
 * Refused once anything was paid, or while an M-Pesa prompt is still open or
 * under review, so a payment can never land on a cancelled order unnoticed.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/orders/[id]/cancel">) {
  const limited = rateLimit(req, "cancel", 5, 60_000);
  if (limited) return limited;
  const { id } = await ctx.params;
  const { phone = "" } = (await req.json().catch(() => ({}))) as { phone?: string };
  const order = String(phone).trim() ? await getOrder(id.toUpperCase().slice(0, 20)) : null;
  if (!order || !samePhone(order, String(phone).slice(0, 30)))
    return Response.json({ ok: false, reason: "No order matches that order number and phone number." }, { status: 404 });
  if (order.cancelledAt) return Response.json({ ok: true, order: publicView(order) });
  if (!(await closeOpenCardAttempts(order.id)))
    return Response.json({ ok: false, reason: "A card payment for this order was started in the last 30 minutes. Please wait, or finish paying, before cancelling." }, { status: 409 });
  const open = (await db().query(`SELECT 1 FROM payments WHERE order_id = $1 AND status IN ('pending', 'paid', 'amount_mismatch')`, [order.id])) as unknown[];
  if (isPaid(order.payment.status) || order.payment.status === "Refunded" || open.length)
    return Response.json({ ok: false, reason: "This order has a payment that is paid or still being processed, so it can't be cancelled here. Please contact us." }, { status: 409 });
  try {
    const at = new Date().toISOString();
    const next = await mutateOrder(order.id, (o) => {
      if (isPaid(o.payment.status)) throw new OrderError("This order has been paid, so it can't be cancelled here. Please contact us.", 409);
      return {
        ...o,
        cancelledAt: at,
        payment: { ...o.payment, status: "Cancelled" },
        procurement: o.procurement?.map((p): Procurement => ({ ...p, status: "Cancelled", updatedAt: at })),
      };
    });
    await audit("customer", "order_cancelled", "orders", order.id);
    return Response.json({ ok: true, order: publicView(next) });
  } catch (e) {
    if (e instanceof OrderError) return Response.json({ ok: false, reason: e.message }, { status: e.status });
    throw e;
  }
}
