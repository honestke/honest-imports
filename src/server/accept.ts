import "server-only";
import { isPaid } from "@/lib/settlement";
import type { Order } from "@/lib/types";
import { audit } from "./db";
import { recordExtraPayment, recordPaid } from "./ledger";
import { applyPaid, mutateOrder } from "./orders";

/**
 * The one way confirmed money reaches an order, whichever provider it came
 * from. The first payment on an open order pays it. Money that arrives for an
 * order already paid, refunded or cancelled never counts as a sale: it is
 * listed on the order as a refund due.
 *
 * Safe to repeat with the same reference, so an interrupted confirmation can
 * simply be run again.
 */
export async function acceptPayment(orderId: string, p: { ref: string; provider: string; note: string; at?: string }): Promise<{ order: Order; outcome: "paid" | "refund_due" }> {
  const order = await mutateOrder(orderId, (o) => {
    if (o.payment.reference === p.ref || o.refundsDue?.some((r) => r.ref === p.ref)) return o; // already applied
    const reason = o.cancelledAt ? "Paid after the order was cancelled" : isPaid(o.payment.status) || o.payment.status === "Refunded" ? "Order was already paid" : null;
    if (!reason) return applyPaid(o, p.ref, p.note);
    return {
      ...o,
      refundsDue: [...(o.refundsDue ?? []), { ref: p.ref, provider: p.provider, amount: o.total, currency: o.currency ?? "KES", reason, at: p.at ?? new Date().toISOString() }],
    };
  });
  const due = order.refundsDue?.find((r) => r.ref === p.ref);
  if (due) {
    await recordExtraPayment(order, p.ref, p.provider, due.reason, p.at);
    await audit(p.provider, "refund_due", "orders", orderId, { ref: p.ref, reason: due.reason });
    return { order, outcome: "refund_due" };
  }
  await recordPaid(order, p.ref, p.provider, p.at);
  return { order, outcome: "paid" };
}
