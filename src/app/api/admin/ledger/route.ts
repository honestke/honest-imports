import { isPaid } from "@/lib/settlement";
import { requireAdmin } from "@/server/auth";
import { audit } from "@/server/db";
import { backfill, ledgerSummary, recordRefund } from "@/server/ledger";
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
    if (!isPaid(o.payment.status)) throw new OrderError("Only paid orders can have a refund recorded.", 409);
    if (!Number.isFinite(amount) || amount <= 0 || amount > o.total) throw new OrderError("Enter an amount between 0 and the order total.");
    if (!ref) throw new OrderError("Enter the refund reference from Paystack or the M-Pesa statement.");
    await recordRefund(o.id, amount, o.currency ?? "KES", ref, note || "Refund recorded by staff");
    if (amount >= o.total) await mutateOrder(o.id, (x) => ({ ...x, payment: { ...x.payment, status: "Refunded" } }));
    await audit("admin", "refund_recorded", "orders", o.id, { amount, ref });
    return Response.json({ ok: true, ...(await ledgerSummary()) });
  } catch (e) {
    if (e instanceof OrderError) return Response.json({ ok: false, reason: e.message }, { status: e.status });
    throw e;
  }
}
