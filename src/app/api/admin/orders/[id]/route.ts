import { isPaid } from "@/lib/settlement";
import { ORDER_STAGES, type Carrier, type Procurement, type ProcurementStatus } from "@/lib/types";
import { requireAdmin } from "@/server/auth";
import { audit, db } from "@/server/db";
import { OrderError, getOrder, mutateOrder } from "@/server/orders";
import { acceptPayment } from "@/server/accept";
import { recordRetailerPaid } from "@/server/ledger";

const CARRIERS: Carrier[] = ["DHL Express", "DHL Global Forwarding", "Maersk"];

const PROC: ProcurementStatus[] = [
  "Ready to buy",
  "Price changed - review",
  "Purchased from supplier",
  "Supplier payment failed",
  "Out of stock at supplier",
  "Cancelled",
];

/**
 * Admin order actions:
 *  { action: "record_payment", receipt }      staff found the payment on the M-Pesa statement
 *  { action: "add_event", stage, note?, reference? }
 *  { action: "procurement", index, status, supplierOrderRef?, paidAmount?, note? }
 *  { action: "add_shipment", carrier, ref }   DHL waybill, or Maersk / DHL booking or container number
 */
export async function PATCH(req: Request, ctx: RouteContext<"/api/admin/orders/[id]">) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const s = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  try {
    let order;
    if (b.action === "record_payment") {
      const receipt = s(b.receipt, 12).toUpperCase();
      if (!/^[A-Z0-9]{10}$/.test(receipt)) throw new OrderError("Enter the 10-character M-Pesa receipt.");
      const dupe = (await db().query(`SELECT order_id FROM payments WHERE receipt = $1`, [receipt])) as { order_id: string }[];
      if (dupe[0]) throw new OrderError(`Receipt ${receipt} is already recorded on order ${dupe[0].order_id}.`, 409);
      const current = await getOrder(id);
      if (!current) throw new OrderError("Order not found.", 404);
      if (isPaid(current.payment.status)) throw new OrderError("This order is already paid.", 409);
      order = (await acceptPayment(id, { ref: receipt, provider: "mpesa (recorded by staff)", note: "M-Pesa payment checked on statement by staff" })).order;
      await db().query(`INSERT INTO payments (order_id, provider, amount, phone, status, receipt) VALUES ($1, 'manual', $2, $3, 'paid', $4)`, [
        id,
        order.total,
        order.customer.phone,
        receipt,
      ]);

    } else if (b.action === "add_event") {
      const stage = Number(b.stage);
      if (!Number.isInteger(stage) || stage < 0 || stage >= ORDER_STAGES.length) throw new OrderError("Unknown stage.");
      order = await mutateOrder(id, (o) => {
        if (stage >= 2 && !isPaid(o.payment.status)) throw new OrderError("Record the payment before moving the order past payment.", 409);
        return { ...o, events: [...o.events, { stage, at: new Date().toISOString(), note: s(b.note, 300) || undefined, reference: s(b.reference, 80) || undefined }] };
      });
    } else if (b.action === "procurement") {
      const index = Number(b.index);
      const status = b.status as ProcurementStatus;
      if (!PROC.includes(status)) throw new OrderError("Unknown status.");
      order = await mutateOrder(id, (o) => {
        const p = o.procurement?.[index];
        if (!p) throw new OrderError("Item not found.", 404);
        if (!isPaid(o.payment.status) && status !== "Cancelled") throw new OrderError("The customer has not paid yet. Do not buy.", 409);
        const next: Procurement = { ...p, status, updatedAt: new Date().toISOString(), note: s(b.note, 300) || p.note };
        if (status === "Purchased from supplier") {
          const ref = s(b.supplierOrderRef, 80);
          const amt = Number(b.paidAmount);
          if (!ref || !Number.isFinite(amt) || amt <= 0) throw new OrderError("Enter the retailer's order number and the amount charged.");
          next.supplierOrderRef = ref;
          next.paid = { amount: Math.round(amt * 100) / 100, currency: p.expected.currency };
        }
        return { ...o, procurement: o.procurement!.map((x, i) => (i === index ? next : x)) };
      });
      const bought = order.procurement?.[index];
      if (status === "Purchased from supplier" && bought?.paid && bought.supplierOrderRef)
        await recordRetailerPaid(id, index, bought.supplierOrderRef, bought.paid.amount, bought.paid.currency, bought.retailer);
    } else if (b.action === "add_shipment") {
      const carrier = b.carrier as Carrier;
      if (!CARRIERS.includes(carrier)) throw new OrderError("Choose DHL Express, DHL Global Forwarding or Maersk.");
      const ref = s(b.ref, 40).toUpperCase().replace(/\s+/g, "");
      if (!/^[A-Z0-9-]{6,30}$/.test(ref)) throw new OrderError("Enter the waybill, booking or container number (letters and digits).");
      order = await mutateOrder(id, (o) => {
        if (!isPaid(o.payment.status)) throw new OrderError("Record the payment before adding a shipment.", 409);
        if (o.shipments?.some((x) => x.carrier === carrier && x.ref === ref)) throw new OrderError("That shipment is already on this order.", 409);
        return { ...o, shipments: [...(o.shipments ?? []), { carrier, ref, addedAt: new Date().toISOString() }] };
      });
    } else {
      throw new OrderError("Unknown action.");
    }
    await audit("admin", String(b.action), "orders", id, b);
    return Response.json({ ok: true, order });
  } catch (e) {
    if (e instanceof OrderError) return Response.json({ ok: false, reason: e.message }, { status: e.status });
    console.error("[admin-order]", e);
    return Response.json({ ok: false, reason: "Update failed." }, { status: 500 });
  }
}
