import { requireAdmin } from "@/server/auth";
import { audit } from "@/server/db";
import { deleteFeed, getFeed, publicFeed, testFeed } from "@/server/suppliers/feed";
import { FeedInputError, updateFeed } from "@/server/suppliers/feedAdmin";
import { log } from "@/server/suppliers/registry";

/**
 * One feed.
 *   POST { action: "test" }  download and parse; nothing stored
 *   POST { action: "sync" }  download, parse and replace the stored products
 *   PATCH { url?, mapping?, currency? }   clears the last result
 *   DELETE                   removes the feed and its stored products
 */
export async function POST(req: Request, ctx: RouteContext<"/api/admin/feeds/[id]">) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  const f = await getFeed(id);
  if (!f) return Response.json({ ok: false, reason: "Feed not found." }, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as { action?: string };
  if (body.action !== "test" && body.action !== "sync") return Response.json({ ok: false, reason: "Unknown action." }, { status: 400 });
  const { feed, sample } = await testFeed(f, { store: body.action === "sync" });
  const t = feed.lastTest!;
  log(f.id, t.status === "connected" ? "info" : "error", `${body.action === "sync" ? "Sync" : "Test"}: ${t.message}`);
  await audit("admin", `feed_${body.action}`, "feeds", f.id, { status: t.status, offers: t.offers ?? 0 });
  return Response.json({ ok: true, feed: publicFeed(feed), sample });
}

export async function PATCH(req: Request, ctx: RouteContext<"/api/admin/feeds/[id]">) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  try {
    const f = await updateFeed(id, (await req.json().catch(() => ({}))) as Record<string, unknown>);
    return Response.json({ ok: true, feed: publicFeed(f) });
  } catch (e) {
    if (e instanceof FeedInputError) return Response.json({ ok: false, reason: e.message }, { status: 400 });
    throw e;
  }
}

export async function DELETE(req: Request, ctx: RouteContext<"/api/admin/feeds/[id]">) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  await deleteFeed(id);
  await audit("admin", "feed_removed", "feeds", id);
  return Response.json({ ok: true });
}
