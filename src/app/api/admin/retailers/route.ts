import { requireAdmin } from "@/server/auth";
import { getRetailers } from "@/server/db";
import { OrderError } from "@/server/orders";
import { createRetailer, discoverySuggestions } from "@/server/retailers";

/** Full retailer records (with evidence and internal notes) plus discovery suggestions. Staff only. */
export async function GET(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const retailers = await getRetailers();
  return Response.json({ ok: true, retailers, suggestions: await discoverySuggestions(retailers), now: Date.now() });
}

/** Add a retailer to the waiting list (Pending Verification). */
export async function POST(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  try {
    const retailer = await createRetailer((await req.json().catch(() => ({}))) as Record<string, unknown>);
    return Response.json({ ok: true, retailer });
  } catch (e) {
    if (e instanceof OrderError) return Response.json({ ok: false, reason: e.message }, { status: e.status });
    console.error("[retailers]", e);
    return Response.json({ ok: false, reason: "Could not add the retailer." }, { status: 500 });
  }
}
