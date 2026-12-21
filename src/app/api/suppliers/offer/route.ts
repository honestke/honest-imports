import { rateLimit } from "@/server/auth";
import { findPlugin, isEnabled, log } from "@/server/suppliers/registry";

/** Re-check one offer's live price and stock straight from the supplier (used at checkout). */
export async function GET(req: Request) {
  const limited = rateLimit(req, "offer", 30, 60_000);
  if (limited) return limited;
  const u = new URL(req.url);
  const p = await findPlugin(u.searchParams.get("supplier") ?? "");
  const id = (u.searchParams.get("id") ?? "").slice(0, 80);
  if (!p || !id) return Response.json({ ok: false, reason: "Unknown supplier or item." }, { status: 400 });
  if (!p.getOffer || !isEnabled(p) || !p.hasCredentials()) {
    return Response.json({ ok: false, reason: `${p.name} has no live connection, so this price can't be re-checked automatically.` }, { status: 409 });
  }
  try {
    const offer = await p.getOffer(id);
    if (!offer) return Response.json({ ok: false, reason: "The supplier no longer lists this item." }, { status: 404 });
    return Response.json({ ok: true, offer });
  } catch (e) {
    log(p.id, "error", `Price re-check failed: ${(e as Error).message}`);
    return Response.json({ ok: false, reason: `${p.name} could not be reached to re-check the price.` }, { status: 502 });
  }
}
