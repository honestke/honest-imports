import { requireAdmin } from "@/server/auth";
import { db, ensureDb } from "@/server/db";

/** Admin: most recent audit entries. */
export async function GET(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  await ensureDb();
  const rows = await db().query(`SELECT at, actor, action, entity, entity_id, detail FROM audit_log ORDER BY id DESC LIMIT 200`);
  return Response.json({ ok: true, entries: rows });
}
