import { requireAdmin } from "@/server/auth";
import { listFeeds, publicFeed } from "@/server/suppliers/feed";
import { FeedInputError, createFeed } from "@/server/suppliers/feedAdmin";

/** Product feeds. Feed URLs (which may hold access keys) are never returned, only their host. */
export async function GET(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  return Response.json({ ok: true, feeds: (await listFeeds()).map(publicFeed) });
}

export async function POST(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  try {
    const f = await createFeed((await req.json().catch(() => ({}))) as Record<string, unknown>);
    return Response.json({ ok: true, feed: publicFeed(f) });
  } catch (e) {
    if (e instanceof FeedInputError) return Response.json({ ok: false, reason: e.message }, { status: 400 });
    console.error("[feeds]", e);
    return Response.json({ ok: false, reason: "Could not add the feed." }, { status: 500 });
  }
}
