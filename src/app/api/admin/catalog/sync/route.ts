import { requireAdmin } from "@/server/auth";
import { recentSyncRuns, syncCatalog } from "@/server/catalogSync";

export const maxDuration = 300;

/** Admin: recent catalogue sync runs. */
export async function GET(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  return Response.json({ ok: true, runs: await recentSyncRuns() });
}

/** Admin: run the catalogue sync now. */
export async function POST(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  try {
    return Response.json({ ok: true, report: await syncCatalog("admin") });
  } catch (e) {
    console.error("[catalog-sync]", e);
    return Response.json({ ok: false, reason: "Sync failed. Try again shortly." }, { status: 500 });
  }
}
