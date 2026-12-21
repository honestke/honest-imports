import type { PricingSettings, Product } from "@/lib/types";
import { requireAdmin } from "@/server/auth";
import { audit, db, ensureDb } from "@/server/db";

/**
 * Admin: save catalogue changes.
 *  { products: { upsert?: Product[], remove?: string[] }, categories?: [...], settings?: {...} }
 */
export async function PUT(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  await ensureDb();
  const sql = db();
  const b = (await req.json().catch(() => ({}))) as {
    products?: { upsert?: Product[]; remove?: string[] };
    categories?: unknown[];
    settings?: PricingSettings;
  };
  const upsert = (b.products?.upsert ?? []).filter((p) => p && typeof p.id === "string" && p.id && typeof p.name === "string" && typeof p.supplierPrice === "number");
  for (const p of upsert) {
    await sql.query(`INSERT INTO products (id, data) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`, [
      p.id,
      JSON.stringify(p),
    ]);
  }
  const remove = (b.products?.remove ?? []).filter((x) => typeof x === "string");
  if (remove.length) await sql.query(`DELETE FROM products WHERE id = ANY($1)`, [remove]);
  if (Array.isArray(b.categories)) await sql.query(`UPDATE categories SET data = $1, updated_at = now() WHERE id = 1`, [JSON.stringify(b.categories)]);
  if (b.settings && typeof b.settings === "object") await sql.query(`UPDATE settings SET data = $1, updated_at = now() WHERE id = 1`, [JSON.stringify(b.settings)]);

  await audit("admin", "catalog_saved", "catalog", null, {
    upserted: upsert.map((p) => ({ id: p.id, price: p.supplierPrice })),
    removed: remove,
    categories: Array.isArray(b.categories),
    settings: !!b.settings,
  });
  return Response.json({ ok: true, upserted: upsert.length, removed: remove.length });
}
