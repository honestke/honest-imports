import { requireAdmin } from "@/server/auth";
import { importOffers } from "@/server/catalogSync";
import type { CustomsClass } from "@/lib/types";

/** Admin: import offers from a connected feed or API into the catalogue. */
export async function POST(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const str = (v: unknown, max = 120) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const supplierId = str(b.supplierId);
  const ids = Array.isArray(b.ids) ? b.ids.filter((x): x is string => typeof x === "string" && !!x).slice(0, 100) : [];
  const category = str(b.category, 60);
  if (!supplierId || !ids.length || !category) return Response.json({ ok: false, reason: "Choose a source, at least one product and a category." }, { status: 400 });
  const r = await importOffers(supplierId, ids, { category, subcategory: str(b.subcategory, 60), customsClass: (str(b.customsClass, 40) || "general") as CustomsClass });
  return Response.json(r, { status: r.ok ? 200 : 409 });
}
