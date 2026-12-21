import "server-only";
import type { Carrier, Country, Order, Product, ShippingMethod } from "@/lib/types";
import { env, supplierFetch } from "./suppliers/http";
import { saveTest, savedTests } from "./suppliers/registry";
import { SupplierError, statusFromError, type ConnectionStatus, type TestResult } from "./suppliers/types";

/**
 * Phase 4: logistics providers.
 *
 * Three kinds, kept apart so nothing reads as live when it isn't:
 *  - manual: DHL Express (air), DHL Global Forwarding and Maersk (sea) with
 *    rates the owner enters and confirms (Admin → Pricing / Markets). These
 *    are what customer prices use.
 *  - rates API: EasyPost. Live multi-carrier quotes for staff, from the US/UK
 *    warehouse to the customer. Needs EASYPOST_API_KEY.
 *  - tracking API: DHL Shipment Tracking (Unified). Carrier events on the
 *    customer's tracking page. Needs DHL_API_KEY.
 * A provider is "connected" only after a live test with its key passed.
 */

export type ProviderKind = "manual" | "rates_api" | "tracking_api";

export interface LogisticsProvider {
  id: string;
  name: string;
  kind: ProviderKind;
  carriers: string[];
  envKey?: string;
  signupUrl?: string;
  note: string;
}

export const PROVIDERS: LogisticsProvider[] = [
  {
    id: "manual",
    name: "Owner-entered carrier rates",
    kind: "manual",
    carriers: ["DHL Express", "DHL Global Forwarding", "Maersk"],
    note: "Customer prices use these rates once you confirm them per carrier and market (Admin → Pricing and Markets).",
  },
  {
    id: "easypost",
    name: "EasyPost (live rate quotes)",
    kind: "rates_api",
    carriers: ["Carriers on your EasyPost account (e.g. DHL Express, FedEx, UPS)"],
    envKey: "EASYPOST_API_KEY",
    signupUrl: "https://www.easypost.com/signup",
    note: "Quotes warehouse → customer for an order, for staff. International quotes send customs details. Quotes don't change customer prices.",
  },
  {
    id: "dhl-tracking",
    name: "DHL Shipment Tracking",
    kind: "tracking_api",
    carriers: ["DHL Express", "DHL Global Forwarding"],
    envKey: "DHL_API_KEY",
    signupUrl: "https://developer.dhl.com",
    note: "Shows DHL's own scan events on the customer's tracking page. Maersk shipments keep the link to Maersk's tracking page.",
  },
];

const now = () => new Date().toISOString();

/* ---------------- DHL tracking ---------------- */

export interface CarrierEvent {
  at: string;
  description: string;
  location?: string;
}
export interface CarrierTracking {
  ref: string;
  carrier: Carrier;
  status?: string;
  estimatedDelivery?: string;
  events: CarrierEvent[];
  fetchedAt: string;
}

interface DhlEvent {
  timestamp?: string;
  status?: string;
  description?: string;
  location?: { address?: { addressLocality?: string } };
}
interface DhlResponse {
  shipments?: { id?: string; status?: DhlEvent; estimatedTimeOfDelivery?: string; events?: DhlEvent[] }[];
}

const DHL_BASE = "https://api-eu.dhl.com/track/shipments";
const trackCache = new Map<string, { at: number; v: CarrierTracking | null }>();

async function dhlFetch(ref: string) {
  const key = env("DHL_API_KEY");
  if (!key) throw new SupplierError("DHL_API_KEY is not set", "auth");
  return supplierFetch<DhlResponse>(`${DHL_BASE}?${new URLSearchParams({ trackingNumber: ref })}`, {
    label: "DHL tracking",
    headers: { "DHL-API-Key": key, accept: "application/json" },
  });
}

/** DHL's events for one waybill, cached for 30 minutes. null = DHL has no record (yet) or no key. */
export async function dhlTracking(carrier: Carrier, ref: string): Promise<CarrierTracking | null> {
  if (carrier === "Maersk" || !env("DHL_API_KEY")) return null;
  const hit = trackCache.get(ref);
  if (hit && Date.now() - hit.at < 30 * 60_000) return hit.v;
  let v: CarrierTracking | null = null;
  try {
    const s = (await dhlFetch(ref)).shipments?.[0];
    if (s) {
      const ev = (e: DhlEvent): CarrierEvent => ({
        at: e.timestamp ?? "",
        description: e.description || e.status || "Update",
        location: e.location?.address?.addressLocality,
      });
      v = {
        ref,
        carrier,
        status: s.status?.description || s.status?.status,
        estimatedDelivery: s.estimatedTimeOfDelivery,
        events: (s.events ?? []).map(ev).filter((e) => e.at).slice(0, 40),
        fetchedAt: now(),
      };
    }
  } catch (e) {
    if (!(e instanceof SupplierError && e.kind === "not_found")) throw e;
  }
  trackCache.set(ref, { at: Date.now(), v });
  return v;
}

/* ---------------- EasyPost rates ---------------- */

export interface Address {
  name: string;
  street1: string;
  street2?: string;
  city: string;
  state?: string;
  zip?: string;
  country: string;
  phone?: string;
}
export interface LiveRate {
  carrier: string;
  service: string;
  amount: number;
  currency: string;
  days?: number | null;
}

const EP_BASE = "https://api.easypost.com/v2";
const epAuth = () => {
  const key = env("EASYPOST_API_KEY");
  if (!key) throw new SupplierError("EASYPOST_API_KEY is not set", "auth");
  return "Basic " + Buffer.from(`${key}:`).toString("base64");
};

const OZ_PER_KG = 35.274;
const IN_PER_CM = 0.393701;

/** Live quotes for one parcel. Weight in kg and size in cm are converted to EasyPost's ounces and inches. */
export async function easypostRates(
  from: Address,
  to: Address,
  parcel: { weightKg: number; dimsCm: [number, number, number] },
  customs: { description: string; quantity: number; valueUsd: number; originCountry: string; signer: string }[],
): Promise<LiveRate[]> {
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const body = {
    shipment: {
      from_address: from,
      to_address: to,
      parcel: {
        length: r2(parcel.dimsCm[0] * IN_PER_CM),
        width: r2(parcel.dimsCm[1] * IN_PER_CM),
        height: r2(parcel.dimsCm[2] * IN_PER_CM),
        weight: r2(parcel.weightKg * OZ_PER_KG),
      },
      ...(from.country !== to.country && customs.length
        ? {
            customs_info: {
              contents_type: "merchandise",
              customs_certify: true,
              customs_signer: customs[0].signer,
              customs_items: customs.map((c) => ({
                description: c.description.slice(0, 100),
                quantity: c.quantity,
                value: r2(c.valueUsd),
                weight: r2((parcel.weightKg * OZ_PER_KG) / customs.length),
                origin_country: c.originCountry,
              })),
            },
          }
        : {}),
    },
  };
  const j = await supplierFetch<{ rates?: { carrier: string; service: string; rate: string; currency: string; delivery_days?: number | null; est_delivery_days?: number | null }[]; messages?: { message?: string }[] }>(
    `${EP_BASE}/shipments`,
    { label: "EasyPost", method: "POST", headers: { authorization: epAuth(), "content-type": "application/json" }, body: JSON.stringify(body) },
  );
  const rates = (j.rates ?? []).map((r) => ({ carrier: r.carrier, service: r.service, amount: Number(r.rate), currency: r.currency, days: r.delivery_days ?? r.est_delivery_days ?? null }));
  if (!rates.length && j.messages?.length) throw new SupplierError(`EasyPost returned no rates: ${j.messages.map((m) => m.message).filter(Boolean).join("; ")}`, "bad_response");
  return rates.filter((r) => Number.isFinite(r.amount)).sort((a, b) => a.amount - b.amount);
}

/* ---------------- tests and status ---------------- */

const testId = (id: string) => `logistics:${id}`;

export async function testProvider(id: string): Promise<TestResult> {
  const t0 = Date.now();
  const p = PROVIDERS.find((x) => x.id === id);
  let r: TestResult;
  try {
    if (!p || p.kind === "manual") throw new SupplierError("Nothing to test for owner-entered rates.", "bad_response");
    if (!env(p.envKey!)) {
      r = { status: "awaiting_credentials", message: `Set ${p.envKey} in the hosting environment variables.`, checkedAt: now() };
      await saveTest(testId(id), r);
      return r;
    }
    if (id === "easypost") {
      await supplierFetch(`${EP_BASE}/shipments?page_size=1`, { label: "EasyPost", headers: { authorization: epAuth() } });
      r = { status: "connected", message: "EasyPost accepted the API key.", checkedAt: now(), latencyMs: Date.now() - t0 };
    } else {
      // A made-up waybill: "not found" proves the key works; a rejected key fails with auth.
      try {
        await dhlFetch("0000000000");
      } catch (e) {
        if (!(e instanceof SupplierError && e.kind === "not_found")) throw e;
      }
      r = { status: "connected", message: "DHL accepted the API key.", checkedAt: now(), latencyMs: Date.now() - t0 };
    }
  } catch (e) {
    r = { status: statusFromError(e), message: (e as Error).message.slice(0, 300), checkedAt: now(), latencyMs: Date.now() - t0 };
  }
  await saveTest(testId(id), r);
  return r;
}

export async function providerStatuses(): Promise<(LogisticsProvider & { status: ConnectionStatus | "manual"; test?: TestResult; hasKey: boolean })[]> {
  const tests = await savedTests();
  return PROVIDERS.map((p) => {
    if (p.kind === "manual") return { ...p, status: "manual" as const, hasKey: true };
    const hasKey = !!env(p.envKey!);
    const test = tests.get(testId(p.id));
    const status: ConnectionStatus = !hasKey ? "awaiting_credentials" : test?.status ?? "not_connected";
    return { ...p, status, test, hasKey };
  });
}

export async function providerConnected(id: string) {
  return (await providerStatuses()).find((p) => p.id === id)?.status === "connected";
}

/* ---------------- order quotes ---------------- */

export interface Warehouse extends Address {
  /** Which origin's parcels leave from here. */
  origin: Country;
}

/** Live quotes for an order's items from each origin warehouse to the customer. Staff only. */
export async function quoteOrder(o: Order, products: Map<string, Product>, warehouses: Partial<Record<Country, Warehouse>>, fxToUsd: (amount: number, currency: "USD" | "GBP") => number) {
  const to: Address = {
    name: o.customer.name,
    street1: o.customer.address,
    city: o.customer.town,
    state: o.customer.county || undefined,
    zip: o.customer.postcode,
    country: o.customer.country ?? o.market ?? "KE",
    phone: o.customer.phone,
  };
  const groups = new Map<Country, { p: Product; qty: number; method: ShippingMethod }[]>();
  for (const l of o.lines) {
    const p = products.get(l.productId);
    if (p) groups.set(p.country, [...(groups.get(p.country) ?? []), { p, qty: l.qty, method: l.method }]);
  }
  const out: { origin: Country; rates?: LiveRate[]; error?: string; parcel?: { weightKg: number; dimsCm: [number, number, number] } }[] = [];
  for (const [origin, items] of groups) {
    const wh = warehouses[origin];
    if (!wh) {
      out.push({ origin, error: `No ${origin} warehouse address set (Admin → Logistics).` });
      continue;
    }
    const missing = items.filter((i) => !(i.p.weightKg > 0) || i.p.dimsCm.some((d) => !(d > 0)));
    if (missing.length) {
      out.push({ origin, error: `Weight or size missing for ${missing.map((i) => i.p.name).join(", ")}.` });
      continue;
    }
    // One parcel: summed weight, the largest footprint, stacked height. Staff should check real packing.
    const weightKg = items.reduce((n, i) => n + i.p.weightKg * i.qty, 0);
    const dims = items.flatMap((i) => Array(i.qty).fill(i.p.dimsCm) as [number, number, number][]);
    const dimsCm: [number, number, number] = [Math.max(...dims.map((d) => d[0])), Math.max(...dims.map((d) => d[1])), dims.reduce((n, d) => n + d[2], 0)];
    try {
      const rates = await easypostRates(
        { ...wh },
        to,
        { weightKg, dimsCm },
        items.map((i) => ({ description: i.p.name, quantity: i.qty, valueUsd: fxToUsd(i.p.supplierPrice * i.qty, i.p.currency), originCountry: i.p.country === "UK" ? "GB" : "US", signer: wh.name })),
      );
      out.push({ origin, rates, parcel: { weightKg, dimsCm } });
    } catch (e) {
      out.push({ origin, error: (e as Error).message.slice(0, 300) });
    }
  }
  return out;
}
