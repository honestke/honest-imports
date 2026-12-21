import { requireAdmin } from "@/server/auth";
import { allPlugins, describe, recentLogs } from "@/server/suppliers/registry";

/** Admin: every retailer integration with its tested status. No credential values are returned. */
export async function GET(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const suppliers = await Promise.all((await allPlugins()).map((p) => describe(p)));
  return Response.json({ ok: true, suppliers, logs: recentLogs(), checkedAt: new Date().toISOString() });
}
