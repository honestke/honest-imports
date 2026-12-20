/**
 * Current mid-market rates for the admin pricing screen, via the free
 * open.er-api.com feed (no key). Admins review and apply them; prices never
 * change automatically.
 */
export async function GET() {
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/KES", { signal: AbortSignal.timeout(8000) });
    const j = await res.json();
    if (j.result !== "success") throw new Error("rate feed unavailable");
    return Response.json({
      ok: true,
      source: "open.er-api.com",
      date: j.time_last_update_utc,
      usd: 1 / j.rates.USD,
      gbp: 1 / j.rates.GBP,
    });
  } catch (e) {
    return Response.json({ ok: false, reason: (e as Error).message }, { status: 502 });
  }
}
