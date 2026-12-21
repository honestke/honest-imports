import { connection } from "next/server";
import { getLiveFx } from "@/server/fx";
import { liveDataByRetailer } from "@/server/suppliers/registry";
import { getCategories, getProducts, getPublicRetailers, getSettings, hasDb } from "@/server/db";

/** Public catalogue: products, categories and the pricing settings prices are calculated from. */
export async function GET() {
  // Always read the live database at request time, never a build-time snapshot.
  await connection();
  if (!hasDb()) return Response.json({ ok: false, reason: "Database not configured." }, { status: 503 });
  try {
    const [products, categories, settings, publicRetailers, fx, live] = await Promise.all([getProducts(), getCategories(), getSettings(), getPublicRetailers(Date.now()), getLiveFx(), liveDataByRetailer()]);
    const retailers = publicRetailers.map((r) => (live[r.id] ? { ...r, liveData: live[r.id] } : r));
    // Which payment providers have their keys set, so checkout only offers ones that can take money now. Never the keys themselves.
    const paymentsReady = { mpesa: true, card: !!process.env.PAYSTACK_SECRET_KEY?.trim() };
    return Response.json({ ok: true, products, categories, settings, retailers, fx, paymentsReady }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[catalog]", e);
    return Response.json({ ok: false, reason: "Catalogue unavailable." }, { status: 500 });
  }
}
