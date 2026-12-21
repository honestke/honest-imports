import { requireAdmin } from "@/server/auth";
import { patchInbox } from "@/server/inbox";

/** Admin: update a request (status, quote) or ticket (status). */
export async function PATCH(req: Request, ctx: RouteContext<"/api/admin/inbox/[kind]/[id]">) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const { kind, id } = await ctx.params;
  if (kind !== "requests" && kind !== "tickets") return Response.json({ ok: false }, { status: 404 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const patch: Record<string, unknown> = {};
  const allowed = kind === "requests" ? ["New", "Quoted", "Closed"] : ["Open", "Answered", "Closed"];
  if (typeof b.status === "string" && allowed.includes(b.status)) patch.status = b.status;
  if (kind === "requests" && typeof b.quote === "number" && b.quote > 0) patch.quote = Math.round(b.quote);
  if (!Object.keys(patch).length) return Response.json({ ok: false, reason: "Nothing to update." }, { status: 400 });
  const item = await patchInbox(kind, id, patch);
  return item ? Response.json({ ok: true, item }) : Response.json({ ok: false, reason: "Not found." }, { status: 404 });
}
