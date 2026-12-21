import { connection } from "next/server";
import { getLiveFx } from "@/server/fx";
import { getCategories, getProducts, getPublicRetailers, getSettings, hasDb } from "@/server/db";

/** Public catalogue: products, categories and the pricing settings prices are calculated from. */
export async function GET() {
  // Always read the live database at request time, never a build-time snapshot.
  await connection();
  if (!hasDb()) return Response.json({ ok: false, reason: "Database not configured." }, { status: 503 });
  try {
    const [products, categories, settings, retailers, fx] = await Promise.all([getProducts(), getCategories(), getSettings(), getPublicRetailers(Date.now()), getLiveFx()]);
    return Response.json({ ok: true, products, categories, settings, retailers, fx }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[catalog]", e);
    return Response.json({ ok: false, reason: "Catalogue unavailable." }, { status: 500 });
  }
}
