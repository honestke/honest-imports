import { requireAdmin } from "@/server/auth";
import { OrderError } from "@/server/orders";
import { updateRetailer } from "@/server/retailers";

/**
 * Retailer review actions:
 *  { action: "save", patch }                     edit review fields (approved records return to review on material edits)
 *  { action: "add_evidence", label, url?, note? }
 *  { action: "start_review" | "reverify" }
 *  { action: "approve" | "approve_with_conditions", nextReviewAt, note? }   only when the review is complete
 *  { action: "suspend" | "reject", note }
 */
export async function PATCH(req: Request, ctx: RouteContext<"/api/admin/retailers/[id]">) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  try {
    const retailer = await updateRetailer(id, (await req.json().catch(() => ({}))) as Record<string, unknown>);
    return Response.json({ ok: true, retailer });
  } catch (e) {
    if (e instanceof OrderError) return Response.json({ ok: false, reason: e.message }, { status: e.status });
    console.error("[retailer]", e);
    return Response.json({ ok: false, reason: "Could not update the retailer." }, { status: 500 });
  }
}
