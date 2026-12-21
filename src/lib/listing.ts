import type { Product } from "./types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "21 Dec 2026" from an ISO date, identical on server and client (no locale data). */
export function fmtDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export const countryName = (c: Product["country"]) => (c === "US" ? "United States" : "United Kingdom");

/** Specifications grouped, each key shown once (case-insensitive). */
export function specGroups(p: Product): { title: string; rows: [string, string][] }[] {
  const seen = new Set<string>();
  const take = (rows: [string, string | undefined][]) =>
    rows.filter((r): r is [string, string] => {
      const k = r[0].toLowerCase();
      if (!r[1] || seen.has(k)) return false;
      seen.add(k);
      return true;
    });

  const device = take([
    ["Brand", p.brand],
    ["Model", p.model],
    ["Condition", p.condition],
    ["Storage", p.phone?.storage],
    ["Colour", p.phone?.colour],
    ...Object.entries(p.specs),
  ]);
  const network = p.phone
    ? take([
        ["Network", p.phone.network],
        ["SIM", p.phone.sim],
        ["Lock status", `${p.phone.locked} (as listed by the seller)`],
      ])
    : [];
  const shipping = take([
    ["Shipping weight", `${p.weightKg} kg (boxed)`],
    ["Package size", `${p.dimsCm.join(" × ")} cm`],
    ["Ships by", [p.airEligible && "Air (DHL Express)", p.seaEligible && "Sea"].filter(Boolean).join(" or ")],
  ]);
  return [
    { title: "Device", rows: device },
    ...(network.length ? [{ title: "Network & SIM", rows: network }] : []),
    { title: "Shipping", rows: shipping },
  ];
}

export interface CompatNote {
  title: string;
  body: string;
  tone: "info" | "warn" | "ok";
}

/** Regional notes for Kenyan buyers. Statements are general rules, not per-model claims. */
export function compatibility(p: Product): CompatNote[] {
  const out: CompatNote[] = [];
  if (p.phone) {
    const esimOnly = /esim only/i.test(p.phone.sim);
    out.push(
      esimOnly
        ? {
            title: "eSIM only — no SIM card slot",
            body: `This ${countryName(p.country)} model has no physical SIM tray. You'll need an eSIM from your Kenyan network, so check that your provider offers eSIM on your line before ordering.`,
            tone: "warn",
          }
        : {
            title: p.phone.sim,
            body: "Takes a standard nano-SIM from any Kenyan network, and also supports eSIM.",
            tone: "ok",
          },
    );
    out.push({
      title: "Kenyan network bands",
      body: "Before buying, we check this exact model's 4G and 5G bands against Safaricom, Airtel and Telkom and tell you of any gaps.",
      tone: "info",
    });
    out.push({
      title: p.phone.locked === "Unlocked" ? "Unlocked (as listed)" : "Carrier locked",
      body:
        p.phone.locked === "Unlocked"
          ? "The seller lists it as unlocked. We confirm this with the seller before purchase."
          : "Locked to a foreign carrier, so it won't work on Kenyan networks without an official unlock.",
      tone: p.phone.locked === "Unlocked" ? "info" : "warn",
    });
  } else if (["electronics", "gaming", "home", "computers"].includes(p.category)) {
    out.push(
      p.country === "UK"
        ? {
            title: "UK plug and voltage",
            body: "UK products use 230V and the three-pin Type G plug, the same standard used in Kenya.",
            tone: "ok",
          }
        : {
            title: "US plug and voltage",
            body: "US products use two-pin plugs and are often 110–120V. Many chargers and laptop adapters are dual-voltage; appliances may need a transformer. Check the rating label.",
            tone: "warn",
          },
    );
  }
  return out;
}

export function warrantyNote(p: Product) {
  if (p.condition === "Used") return "Used items carry the seller's return window only, with no manufacturer warranty.";
  return `Warranty is issued in ${countryName(p.country)}. Manufacturers may require warranty repairs in that country, so service in Kenya isn't guaranteed. Ask us before ordering if this matters to you.`;
}
