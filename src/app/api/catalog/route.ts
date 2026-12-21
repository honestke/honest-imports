import { getCategories, getProducts, getSettings, hasDb } from "@/server/db";

/** Public catalogue: products, categories and the pricing settings prices are calculated from. */
export async function GET() {
  if (!hasDb()) return Response.json({ ok: false, reason: "Database not configured." }, { status: 503 });
  try {
    const [products, categories, settings] = await Promise.all([getProducts(), getCategories(), getSettings()]);
    return Response.json({ ok: true, products, categories, settings }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[catalog]", e);
    return Response.json({ ok: false, reason: "Catalogue unavailable." }, { status: 500 });
  }
}
