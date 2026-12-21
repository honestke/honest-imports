/**
 * Address and phone formats per market, so checkout asks for what a delivery
 * address looks like in each country. Markets added later without an entry
 * get the generic form.
 */

export interface AddressFormat {
  /** Label for the first-level area: County, State, Province… Empty = not asked. */
  region: string;
  regionOptional?: boolean;
  postcode: "required" | "optional" | "none";
  postcodeLabel: string;
  postcodePattern?: RegExp;
  postcodeExample?: string;
  /** International dialling code without "+". */
  dial: string;
  phoneExample: string;
}

const generic: AddressFormat = { region: "Region", regionOptional: true, postcode: "optional", postcodeLabel: "Postcode", dial: "", phoneExample: "+<country code> …" };

export const ADDRESS_FORMATS: Record<string, AddressFormat> = {
  KE: { region: "County", postcode: "optional", postcodeLabel: "Postal code", dial: "254", phoneExample: "0712 345 678" },
  UG: { region: "District", postcode: "none", postcodeLabel: "", dial: "256", phoneExample: "+256 712 345678" },
  TZ: { region: "Region", postcode: "optional", postcodeLabel: "Postcode", dial: "255", phoneExample: "+255 712 345 678" },
  RW: { region: "District", postcode: "none", postcodeLabel: "", dial: "250", phoneExample: "+250 788 123 456" },
  ET: { region: "Region", postcode: "optional", postcodeLabel: "Postal code", dial: "251", phoneExample: "+251 91 123 4567" },
  NG: { region: "State", postcode: "optional", postcodeLabel: "Postal code", dial: "234", phoneExample: "+234 803 123 4567" },
  GH: { region: "Region", postcode: "optional", postcodeLabel: "Digital address / postcode", dial: "233", phoneExample: "+233 24 123 4567" },
  ZA: { region: "Province", postcode: "required", postcodeLabel: "Postal code", postcodePattern: /^\d{4}$/, postcodeExample: "2196", dial: "27", phoneExample: "+27 82 123 4567" },
  AE: { region: "Emirate", postcode: "none", postcodeLabel: "", dial: "971", phoneExample: "+971 50 123 4567" },
  GB: { region: "County", regionOptional: true, postcode: "required", postcodeLabel: "Postcode", postcodePattern: /^[A-Za-z]{1,2}\d[A-Za-z\d]?\s*\d[A-Za-z]{2}$/, postcodeExample: "SW1A 1AA", dial: "44", phoneExample: "+44 7700 900123" },
  US: { region: "State", postcode: "required", postcodeLabel: "ZIP code", postcodePattern: /^\d{5}(-\d{4})?$/, postcodeExample: "10001", dial: "1", phoneExample: "+1 212 555 0123" },
  CA: { region: "Province", postcode: "required", postcodeLabel: "Postal code", postcodePattern: /^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/, postcodeExample: "M5V 2T6", dial: "1", phoneExample: "+1 416 555 0123" },
};

export const addressFormat = (market: string) => ADDRESS_FORMATS[market] ?? generic;

/** Kenyan mobile number as 2547XXXXXXXX / 2541XXXXXXXX (what M-Pesa needs), or null. */
export function kenyanMsisdn(p: string) {
  const d = p.replace(/\D/g, "");
  if (/^0[17]\d{8}$/.test(d)) return "254" + d.slice(1);
  if (/^254[17]\d{8}$/.test(d)) return d;
  if (/^[17]\d{8}$/.test(d)) return "254" + d;
  return null;
}

/**
 * Any phone number in international form (digits only, with country code), or null.
 * Kenyan local formats are accepted as before; other numbers need their country code.
 * With `market`, a local number (no + or 00) is read with that market's dialling code.
 */
export function intlPhone(p: string, market?: string) {
  const ke = kenyanMsisdn(p);
  const raw = p.trim();
  const intl = /^(\+|00)/.test(raw);
  let d = raw.replace(/\D/g, "");
  if (intl) d = d.replace(/^00/, "");
  else if (ke && (!market || market === "KE")) return ke;
  else {
    const dial = market ? addressFormat(market).dial : "";
    if (!dial) return ke;
    d = dial + d.replace(/^0/, "");
  }
  if (d.startsWith("254")) return kenyanMsisdn(d);
  return /^\d{8,15}$/.test(d) ? d : null;
}

const lc = (s: string) => s.replace(/^[A-Z][a-z]/, (m) => m.toLowerCase());

/** Problems with an address for a market, as customer-facing messages. Empty = fine. */
export function addressProblems(market: string, a: { phone: string; county: string; postcode?: string }) {
  const f = addressFormat(market);
  const out: string[] = [];
  if (market === "KE" ? !kenyanMsisdn(a.phone) : !intlPhone(a.phone, market)) out.push(`Enter a valid mobile number, e.g. ${f.phoneExample}.`);
  if (f.region && !f.regionOptional && !a.county.trim()) out.push(`Enter your ${lc(f.region)}.`);
  const pc = (a.postcode ?? "").trim();
  if (f.postcode === "required" && !pc) out.push(`Enter your ${lc(f.postcodeLabel)}.`);
  if (pc && f.postcodePattern && !f.postcodePattern.test(pc)) out.push(`Check your ${lc(f.postcodeLabel)}${f.postcodeExample ? `, e.g. ${f.postcodeExample}` : ""}.`);
  return out;
}
