import type { Country } from "@/lib/types";
import { requireAdmin } from "@/server/auth";
import { audit, getConfig, setConfig } from "@/server/db";
import { PROVIDERS, providerStatuses, testProvider, type Warehouse } from "@/server/logistics";

/** Admin: logistics providers (status only, never key values) and warehouse addresses. */
export async function GET(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  return Response.json({ ok: true, providers: await providerStatuses(), warehouses: (await getConfig<Partial<Record<Country, Warehouse>>>("warehouses")) ?? {} });
}

const str = (v: unknown, n = 120) => (typeof v === "string" ? v.trim().slice(0, n) : "");

export async function POST(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  if (b.action === "test") {
    const id = str(b.id, 40);
    if (!PROVIDERS.some((p) => p.id === id)) return Response.json({ ok: false, reason: "Unknown provider." }, { status: 404 });
    const test = await testProvider(id);
    await audit("admin", "logistics_tested", "logistics", id, { status: test.status });
    return Response.json({ ok: true, test, providers: await providerStatuses() });
  }
  if (b.action === "warehouses") {
    const input = (b.warehouses ?? {}) as Record<string, Record<string, unknown>>;
    const out: Partial<Record<Country, Warehouse>> = {};
    for (const origin of ["US", "UK"] as Country[]) {
      const w = input[origin];
      if (!w || !str(w.street1)) continue;
      const wh: Warehouse = { origin, name: str(w.name), street1: str(w.street1), street2: str(w.street2) || undefined, city: str(w.city, 60), state: str(w.state, 40) || undefined, zip: str(w.zip, 20), country: origin === "UK" ? "GB" : "US", phone: str(w.phone, 30) || undefined };
      if (!wh.name || !wh.city || !wh.zip) return Response.json({ ok: false, reason: `${origin} warehouse needs a name, street, city and postcode.` }, { status: 400 });
      out[origin] = wh;
    }
    await setConfig("warehouses", out);
    await audit("admin", "warehouses_saved", "logistics", null, { origins: Object.keys(out) });
    return Response.json({ ok: true, warehouses: out });
  }
  return Response.json({ ok: false, reason: "Unknown action." }, { status: 400 });
}
