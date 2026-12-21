import type { PricingSettings } from "./types";

/**
 * Markets: the countries HONEST IMPORTS sells into. Each has its own currency,
 * language, payment options, delivery rates and tax rules. Kenya is the first
 * market; its rates and taxes are the original pricing settings, so nothing
 * that works today changes. Every other market starts switched off with no
 * rates or taxes: they are never invented, the owner enters and confirms them.
 */

export type PaymentProvider = "mpesa" | "card" | "bank_transfer";

/**
 * `built` = the integration exists in code. Going live still needs the owner's account keys.
 * `currencies` = the currencies the provider can charge in (omitted = any the market uses).
 */
export const PAYMENT_PROVIDERS: Record<PaymentProvider, { label: string; built: boolean; note: string; currencies?: string[] }> = {
  mpesa: { label: "M-Pesa", built: true, note: "Safaricom Daraja STK Push, Kenya only. Needs your Daraja keys to take real payments.", currencies: ["KES"] },
  card: {
    label: "Card (Paystack)",
    built: true,
    note: "Paystack's hosted checkout: card details are typed on Paystack's page, never ours. Charges in KES, NGN, GHS, ZAR or USD only. Needs PAYSTACK_SECRET_KEY.",
    currencies: ["KES", "NGN", "GHS", "ZAR", "USD"],
  },
  bank_transfer: { label: "Bank transfer", built: false, note: "Not built yet (payments phase)." },
};

export interface Levy {
  label: string;
  pct: number;
}

/** A market's own pricing, in its own currency. */
export type MarketPricing = Pick<
  PricingSettings,
  "freight" | "carrierRates" | "insurancePct" | "vatPct" | "customs" | "clearanceFee" | "handlingFee" | "localDelivery" | "marginMin"
> & {
  /** Further import charges charged on the customs value (CIF), e.g. Kenya's IDF and RDL. */
  levies: Levy[];
};

export interface MarketConfig {
  /** ISO 3166-1 alpha-2 country code. */
  code: string;
  name: string;
  /** ISO 4217 currency code. */
  currency: string;
  /** For number and date formatting, e.g. "en-KE". */
  locale: string;
  /** Languages offered to customers in this market. The site is English-only today. */
  languages: string[];
  /** Owner's choice to offer this market on the site. */
  shown: boolean;
  payments: PaymentProvider[];
  /** "live": follow the market mid-rate feed. "manual": use the rates the owner entered. */
  fxMode: "live" | "manual";
  fxBufferPct: number;
  manualRates?: { usd: number; gbp: number; setAt: string };
  /** Kenya uses the main pricing settings; other markets have their own once entered. */
  pricing: MarketPricing | null;
  /** When the owner confirmed this market's tax rules. Until then no delivered price is shown. */
  taxesConfirmedAt: string | null;
  /** Rounding step for delivered prices in this currency. */
  roundTo: number;
}

export const HOME_MARKET = "KE";

const m = (code: string, name: string, currency: string, locale: string, roundTo = 1): MarketConfig => ({
  code,
  name,
  currency,
  locale,
  languages: ["en"],
  shown: false,
  payments: [],
  fxMode: "live",
  fxBufferPct: 2,
  pricing: null,
  taxesConfirmedAt: null,
  roundTo,
});

/** Starting list. Only Kenya is switched on; the owner turns others on in Admin → Markets. */
export const DEFAULT_MARKETS: MarketConfig[] = [
  { ...m("KE", "Kenya", "KES", "en-KE", 50), shown: true, payments: ["mpesa"], taxesConfirmedAt: "home" },
  m("UG", "Uganda", "UGX", "en-UG", 500),
  m("TZ", "Tanzania", "TZS", "en-TZ", 500),
  m("RW", "Rwanda", "RWF", "en-RW", 100),
  m("ET", "Ethiopia", "ETB", "en-ET", 10),
  m("NG", "Nigeria", "NGN", "en-NG", 100),
  m("GH", "Ghana", "GHS", "en-GH"),
  m("ZA", "South Africa", "ZAR", "en-ZA"),
  m("AE", "United Arab Emirates", "AED", "en-AE"),
  m("GB", "United Kingdom", "GBP", "en-GB"),
  m("US", "United States", "USD", "en-US"),
  m("CA", "Canada", "CAD", "en-CA"),
];

export const LANGUAGE_NAMES: Record<string, string> = { en: "English", sw: "Kiswahili", fr: "French", ar: "Arabic" };
/** Languages the interface is actually translated into. */
export const UI_LANGUAGES = ["en"];

export const marketsOf = (s: Pick<PricingSettings, "markets">): MarketConfig[] => {
  const saved = s.markets ?? [];
  // Keep any saved market; add presets that were introduced later.
  return [...saved, ...DEFAULT_MARKETS.filter((d) => !saved.some((x) => x.code === d.code))];
};
export const marketFor = (s: Pick<PricingSettings, "markets">, code: string) =>
  marketsOf(s).find((x) => x.code === code) ?? marketsOf(s).find((x) => x.code === HOME_MARKET)!;
export const shownMarkets = (s: Pick<PricingSettings, "markets">) => marketsOf(s).filter((x) => x.shown);

/** Live mid-market rates: units of each currency per 1 USD. */
export interface LiveFx {
  rates: Record<string, number>;
  fetchedAt: string;
  source: string;
}

/** Payment providers that can take an order in this market today (built in code). */
export const paymentsBuilt = (mk: MarketConfig) =>
  mk.payments.filter((p) => PAYMENT_PROVIDERS[p].built && (!PAYMENT_PROVIDERS[p].currencies || PAYMENT_PROVIDERS[p].currencies!.includes(mk.currency)));

/**
 * The pricing settings as seen by a customer in one market: rates, taxes and
 * fees in that market's currency. Prices for a market without confirmed rates
 * and taxes show "on request" (carrierRates is empty, so nothing ships).
 */
export function marketView(s: PricingSettings, code: string, fx: LiveFx | null): PricingSettings {
  const mk = marketFor(s, code);
  const home = mk.code === HOME_MARKET;
  const live = mk.fxMode === "live" && fx?.rates[mk.currency] && fx.rates.GBP ? fx : null;
  let usd: number | undefined, gbp: number | undefined, fxSource: string, fxUpdatedAt: string;
  if (live) {
    usd = live.rates[mk.currency];
    gbp = live.rates[mk.currency] / live.rates.GBP;
    fxSource = `${live.source} market mid-rate`;
    fxUpdatedAt = live.fetchedAt;
  } else if (home) {
    usd = s.usdToKes;
    gbp = s.gbpToKes;
    fxSource = s.fxSource;
    fxUpdatedAt = s.fxUpdatedAt;
  } else {
    usd = mk.manualRates?.usd;
    gbp = mk.manualRates?.gbp;
    fxSource = mk.manualRates ? "Entered by staff" : "No exchange rate yet";
    fxUpdatedAt = mk.manualRates?.setAt ?? s.fxUpdatedAt;
  }
  const base = home
    ? { ...s, levies: [] as Levy[] }
    : {
        ...s,
        ...(mk.pricing ?? {}),
        levies: mk.pricing?.levies ?? [],
        idfPct: 0,
        rdlPct: 0,
        marginPct: s.marginPct,
        carrierRates: mk.pricing && mk.taxesConfirmedAt ? mk.pricing.carrierRates : {},
      };
  return {
    ...base,
    usdToKes: usd ?? 0,
    gbpToKes: gbp ?? 0,
    fxBufferPct: home && !live ? s.fxBufferPct : mk.fxBufferPct,
    fxSource,
    fxUpdatedAt,
    market: {
      code: mk.code,
      name: mk.name,
      currency: mk.currency,
      locale: mk.locale,
      roundTo: mk.roundTo,
      hasRate: !!usd && !!gbp,
      pricingReady: home || (!!mk.pricing && !!mk.taxesConfirmedAt),
      payments: paymentsBuilt(mk),
    },
  };
}

/** Amount in the market's currency, e.g. "KSh 12,350" or "USh 450,000". */
export function fmtMoney(n: number, s: Pick<PricingSettings, "market">) {
  const mk = s.market;
  if (!mk || mk.currency === "KES") return "KSh " + Math.round(n).toLocaleString("en-KE", { maximumFractionDigits: 0 });
  try {
    return new Intl.NumberFormat(mk.locale, { style: "currency", currency: mk.currency, maximumFractionDigits: mk.roundTo >= 1 ? 0 : 2 }).format(n);
  } catch {
    return `${mk.currency} ${Math.round(n).toLocaleString()}`;
  }
}
