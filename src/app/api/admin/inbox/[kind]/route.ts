import { requireAdmin } from "@/server/auth";
import { listInbox } from "@/server/inbox";

export async function GET(req: Request, ctx: RouteContext<"/api/admin/inbox/[kind]">) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const { kind } = await ctx.params;
  if (kind !== "requests" && kind !== "tickets") return Response.json({ ok: false }, { status: 404 });
  return Response.json({ ok: true, items: await listInbox(kind) });
}
