import { timingSafeEqual } from "node:crypto";
import { syncCatalog } from "@/server/catalogSync";

export const maxDuration = 300;

/**
 * Scheduled catalogue sync (vercel.json crons). Vercel sends
 * "Authorization: Bearer $CRON_SECRET"; without that secret set on the
 * server, the route refuses to run.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || secret.length < 16) return Response.json({ ok: false, reason: "CRON_SECRET is not configured." }, { status: 503 });
  const got = Buffer.from((req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, ""));
  const want = Buffer.from(secret);
  if (got.length !== want.length || !timingSafeEqual(got, want)) return Response.json({ ok: false, reason: "Not authorised." }, { status: 401 });
  try {
    const r = await syncCatalog("cron");
    return Response.json({ ok: true, feeds: r.feeds.length, linked: r.linked, sources: r.sources });
  } catch (e) {
    console.error("[cron catalog-sync]", e);
    return Response.json({ ok: false, reason: "Sync failed." }, { status: 500 });
  }
}
