import { requireAdmin } from "@/server/auth";
import { staffUpdate } from "@/server/cases";
import { OrderError } from "@/server/orders";

/** { status?, resolution?, responsible?, reply?, internal? } */
export async function PATCH(req: Request, ctx: RouteContext<"/api/admin/cases/[id]">) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  try {
    const c = await staffUpdate(id, (await req.json().catch(() => ({}))) as Record<string, unknown>);
    return Response.json({ ok: true, case: c });
  } catch (e) {
    if (e instanceof OrderError) return Response.json({ ok: false, reason: e.message }, { status: e.status });
    console.error("[case update]", e);
    return Response.json({ ok: false, reason: "Could not update the case." }, { status: 500 });
  }
}
