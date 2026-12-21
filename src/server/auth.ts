import "server-only";
import { timingSafeEqual } from "node:crypto";

/**
 * Admin API guard. Requests must send "Authorization: Bearer <ADMIN_TOKEN>".
 * If ADMIN_TOKEN is not configured, admin APIs stay closed.
 */
export function requireAdmin(req: Request): Response | null {
  const expected = process.env.ADMIN_TOKEN?.trim();
  if (!expected || expected.length < 16) {
    return Response.json({ ok: false, reason: "Admin access is not configured on the server (ADMIN_TOKEN)." }, { status: 503 });
  }
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const a = Buffer.from(got);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return Response.json({ ok: false, reason: "Not authorised." }, { status: 401 });
  }
  return null;
}

/* Simple fixed-window rate limiter per client IP (per server instance). */
const hits = new Map<string, { n: number; reset: number }>();
export function rateLimit(req: Request, key: string, limit: number, windowMs: number): Response | null {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  const k = `${key}:${ip}`;
  const now = Date.now();
  const h = hits.get(k);
  if (!h || h.reset < now) {
    hits.set(k, { n: 1, reset: now + windowMs });
    if (hits.size > 5000) for (const [kk, v] of hits) if (v.reset < now) hits.delete(kk);
    return null;
  }
  if (++h.n > limit) {
    return Response.json(
      { ok: false, reason: "Too many requests. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(Math.ceil((h.reset - now) / 1000)) } },
    );
  }
  return null;
}
