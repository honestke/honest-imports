import { requireAdmin } from "@/server/auth";
import { countSync, describe, findPlugin, log } from "@/server/suppliers/registry";
import type { NormalizedOffer } from "@/server/suppliers/types";

/**
 * Admin actions on one integration.
 *   { action: "test" }                      live connection test
 *   { action: "sync", ids: ["…"] }          re-fetch live prices for linked products
 */
export async function POST(req: Request, ctx: RouteContext<"/api/admin/suppliers/[id]">) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  const p = await findPlugin(id);
  if (!p) return Response.json({ ok: false, reason: "Unknown supplier." }, { status: 404 });
  let body: { action?: string; ids?: string[] } = {};
  try {
    body = await req.json();
  } catch {}

  if (body.action === "test") {
    return Response.json({ ok: true, supplier: await describe(p, true) });
  }

  if (body.action === "sync") {
    const { status } = (await describe(p)) as { status: string };
    if (status !== "connected" || !p.getOffer) {
      return Response.json({ ok: false, reason: `${p.name} is not connected, so there is nothing to sync.` }, { status: 409 });
    }
    const ids = (body.ids ?? []).slice(0, 25);
    const offers: Record<string, NormalizedOffer | null> = {};
    const errors: Record<string, string> = {};
    for (const x of ids) {
      try {
        offers[x] = await p.getOffer(x);
      } catch (e) {
        errors[x] = (e as Error).message;
      }
    }
    const got = Object.values(offers).filter(Boolean).length;
    countSync(p.id, got);
    log(p.id, Object.keys(errors).length ? "error" : "info", `Manual sync: ${got}/${ids.length} items refreshed${Object.keys(errors).length ? `, ${Object.keys(errors).length} failed` : ""}.`);
    return Response.json({ ok: true, offers, errors, syncedAt: new Date().toISOString() });
  }

  return Response.json({ ok: false, reason: "Unknown action." }, { status: 400 });
}
