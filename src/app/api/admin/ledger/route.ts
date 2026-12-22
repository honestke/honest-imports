import { isPaid } from "@/lib/settlement";
import { requireAdmin } from "@/server/auth";
import { audit } from "@/server/db";
import { backfill, ledgerSummary, recordRefund, refundable } from "@/server/ledger";
import { OrderError, getOrder, mutateOrder } from "@/server/orders";

/** Admin: money ledger totals and recent entries. Paid orders from before the ledger are added once. */
export async function GET(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const added = await backfill();
  return Response.json({ ok: true, backfilled: added, ...(await ledgerSummary()) });
}

/**
 * Record a refund already made outside the site (Paystack dashboard, M-Pesa
 * reversal). This records it; it does not move money.
 */
export async function POST(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const orderId = typeof b.orderId === "string" ? b.orderId.trim().toUpperCase().slice(0, 20) : "";
  const amount = Number(b.amount);
  const ref = typeof b.ref === "string" ? b.ref.trim().slice(0, 60) : "";
  const note = typeof b.note === "string" ? b.note.trim().slice(0, 200) : "";
  try {
    const o = await getOrder(orderId);
    if (!o) throw new OrderError("Order not found.", 404);
    if (!ref) throw new OrderError("Enter the refund reference from Paystack or the M-Pesa statement.");
    if (!Number.isFinite(amount) || amount <= 0) throw new OrderError("Enter the amount refunded.");
    const currency = o.currency ?? "KES";
    const due = o.refundsDue?.find((r) => !r.refundedAt);
    if (due) {
      // An extra payment is returned in full, and the order itself (if paid) stays paid.
      if (amount !== due.amount) throw new OrderError(`This order has an extra payment of ${due.currency} ${due.amount} to return first. Record that amount.`, 409);
    } else if (!isPaid(o.payment.status)) throw new OrderError("There is no payment on this order to refund.", 409);
    const left = await refundable(o.id, currency);
    if (amount > left) throw new OrderError(`Only ${currency} ${left} is left to refund on this order.`, 409);
    await recordRefund(o.id, amount, currency, ref, note || "Refund recorded by staff");
    const leftAfter = await refundable(o.id, currency);
    if (leftAfter === left) throw new OrderError("That refund reference is already recorded on this order.", 409);
    if (due) {
      await mutateOrder(o.id, (x) => ({ ...x, refundsDue: x.refundsDue?.map((r) => (r.ref === due.ref ? { ...r, refundedAt: new Date().toISOString(), refundRef: ref } : r)) }));
    } else if (leftAfter <= 0) await mutateOrder(o.id, (x) => ({ ...x, payment: { ...x.payment, status: "Refunded" } }));
    await audit("admin", "refund_recorded", "orders", o.id, { amount, ref });
    return Response.json({ ok: true, ...(await ledgerSummary()) });
  } catch (e) {
    if (e instanceof OrderError) return Response.json({ ok: false, reason: e.message }, { status: e.status });
    throw e;
  }
}
