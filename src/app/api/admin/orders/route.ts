import { requireAdmin } from "@/server/auth";
import { db, ensureDb } from "@/server/db";
import type { Order } from "@/lib/types";

/** Admin: all orders with payment attempts. */
export async function GET(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  await ensureDb();
  const sql = db();
  const orders = ((await sql.query(`SELECT data FROM orders ORDER BY created_at DESC LIMIT 500`)) as { data: Order }[]).map((r) => r.data);
  const payments = await sql.query(
    `SELECT order_id, provider, status, amount, receipt, result_desc, created_at, updated_at FROM payments ORDER BY created_at DESC LIMIT 1000`,
  );
  return Response.json({ ok: true, orders, payments });
}
