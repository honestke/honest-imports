import { rateLimit } from "@/server/auth";
import { allPlugins, countSync, liveSearchPlugins, log } from "@/server/suppliers/registry";
import type { NormalizedOffer } from "@/server/suppliers/types";

/**
 * Live retailer search. Queries only integrations whose last connection test
 * passed; reports which retailers were searched and which failed so the page
 * never implies wider coverage than it has.
 */
const cache = new Map<string, { at: number; body: unknown }>();
const TTL = 10 * 60_000;

export async function GET(req: Request) {
  const limited = rateLimit(req, "search", 20, 60_000);
  if (limited) return limited;
  const u = new URL(req.url);
  const q = (u.searchParams.get("q") ?? "").trim().slice(0, 80);
  const cond = u.searchParams.get("condition");
  const condition = cond === "new" || cond === "refurbished" || cond === "used" ? cond : undefined;
  if (q.length < 2) return Response.json({ ok: false, reason: "Type at least 2 characters." }, { status: 400 });

  const key = `${q.toLowerCase()}|${condition ?? ""}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return Response.json(hit.body);

  const plugins = await liveSearchPlugins();
  const results = await Promise.allSettled(plugins.map((p) => p.search!(q, { limit: 12, condition })));
  const offers: NormalizedOffer[] = [];
  const searched: { id: string; name: string; ok: boolean; count: number }[] = [];
  results.forEach((r, i) => {
    const p = plugins[i];
    if (r.status === "fulfilled") {
      offers.push(...r.value);
      countSync(p.id, r.value.length);
      searched.push({ id: p.id, name: p.name, ok: true, count: r.value.length });
    } else {
      log(p.id, "error", `Search failed: ${(r.reason as Error).message}`);
      searched.push({ id: p.id, name: p.name, ok: false, count: 0 });
    }
  });
  const body = {
    ok: true,
    q,
    fetchedAt: new Date().toISOString(),
    searched,
    notSearched: (await allPlugins()).filter((p) => !plugins.some((x) => x.id === p.id)).map((p) => p.name),
    offers,
  };
  if (searched.some((s) => s.ok)) cache.set(key, { at: Date.now(), body });
  if (cache.size > 300) cache.delete(cache.keys().next().value!);
  return Response.json(body);
}
