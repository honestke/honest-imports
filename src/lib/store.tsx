"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CATEGORIES, SAMPLE_PRODUCTS } from "@/data/catalog";
import { SEED_RETAILERS } from "@/data/retailers";
import { retailerFor, toPublic, type PublicRetailer } from "./retailers";
import { DEFAULT_SETTINGS, priceProduct, ships, carrierName } from "./pricing";
import { hiddenReason } from "./catalog";
import { HOME_MARKET, fmtMoney, marketView, shownMarkets, type LiveFx, type PaymentProvider } from "./markets";
import type {
  Account,
  CartItem,
  Order,
  PricingSettings,
  Product,
  ProductRequest,
  ShippingMethod,
  SupportTicket,
  PriceWatch,
} from "./types";

/**
 * Client-side data layer. Everything persists in this browser's localStorage
 * so the whole storefront and admin work end-to-end without a server.
 * Each slice maps 1:1 to a future PostgreSQL table behind a REST API;
 * swap these setters for fetch calls when the backend lands.
 */

export type SourceFilter = "ALL" | "US" | "UK";
export type Category = { id: string; name: string; blurb: string; subcategories: string[] };

interface State {
  products: Product[];
  categories: Category[];
  settings: PricingSettings;
  /** Public view of the retailer network, from the database. */
  retailers: PublicRetailer[];
  cart: CartItem[];
  wishlist: string[];
  /** Products picked for side-by-side comparison (up to 4). */
  compare: string[];
  orders: Order[];
  requests: ProductRequest[];
  tickets: SupportTicket[];
  priceWatches: PriceWatch[];
  account: Account | null;
  customers: Account[];
  source: SourceFilter;
  /** Country the customer is shopping for (ISO code). */
  market: string;
  /** Latest live exchange rates from the server, if the feed was reachable. */
  fx: LiveFx | null;
  /** Payment providers whose keys are set on the server (never the keys). */
  paymentsReady: Partial<Record<PaymentProvider, boolean>>;
}

const initial: State = {
  products: SAMPLE_PRODUCTS,
  categories: CATEGORIES,
  settings: DEFAULT_SETTINGS,
  retailers: SEED_RETAILERS.map((r) => toPublic(r, 0)),
  cart: [],
  wishlist: [],
  compare: [],
  orders: [],
  requests: [],
  tickets: [],
  priceWatches: [],
  account: null,
  customers: [],
  source: "ALL",
  market: HOME_MARKET,
  fx: null,
  paymentsReady: { mpesa: true },
};

const KEY = "honest-imports:v1";

const SEED = new Map(SAMPLE_PRODUCTS.map((p) => [p.id, p]));
/**
 * Earlier sample phones carried unchecked network-band claims and repeated
 * storage/colour in specs. Refresh just those fields from the current seed.
 */
function migrateSample(p: Product): Product {
  const seed = SEED.get(p.id);
  if (!seed?.phone || !p.phone || !p.isSample || !/LTE bands \(B/.test(p.phone.network)) return p;
  return { ...p, description: seed.description, phone: { ...p.phone, network: seed.phone.network }, specs: seed.specs };
}

interface Ctx extends State {
  hydrated: boolean;
  /** "server" once the catalogue, categories and pricing settings have loaded from the database. */
  catalogSource: "local" | "server";
  reloadCatalog: () => Promise<void>;
  /** Client clock, set after mount (null during prerender). */
  now: number | null;
  set: <K extends keyof State>(k: K, v: State[K] | ((prev: State[K]) => State[K])) => void;
  product: (id: string) => Product | undefined;
  /** Products customers can see: real retailer data, recently checked. Admin works with `products`. */
  listed: Product[];
  /** Why a product is hidden from customers, or null when it is listed. */
  hidden: (p: Product) => string | null;
  addToCart: (id: string, method: ShippingMethod, qty?: number) => void;
  updateCart: (id: string, patch: Partial<CartItem>) => void;
  removeFromCart: (id: string) => void;
  toggleWishlist: (id: string) => void;
  /** Add or remove a product from the comparison (max 4; the oldest drops off). */
  toggleCompare: (id: string) => void;
  price: (p: Product, m: ShippingMethod) => ReturnType<typeof priceProduct>;
  /** Product fits the method and that carrier's rates are confirmed. */
  ships: (p: Product, m: ShippingMethod) => boolean;
  /** Pricing settings for the customer's market (currency, rates, taxes). Admin edits `settings`. */
  view: PricingSettings;
  /** Amount formatted in the customer's market currency. */
  fmt: (n: number) => string;
  setMarket: (code: string) => void;
  /** Carrier name for a method, e.g. "DHL Express" or "Maersk". */
  carrier: (m: ShippingMethod) => string;
  /** The network record behind a product's listed retailer, if there is one. */
  retailer: (p: Product) => PublicRetailer | undefined;
  resetDemo: () => void;
  toast: string | null;
  notify: (msg: string) => void;
}

const StoreContext = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(initial);
  const [hydrated, setHydrated] = useState(false);
  const [now, setNow] = useState<number | null>(null);
  const [catalogSource, setCatalogSource] = useState<"local" | "server">("local");
  const loaded = useRef(false);

  /** The database is the source of truth for products, categories and pricing settings. */
  const reloadCatalog = useCallback(async () => {
    try {
      const r = await fetch("/api/catalog", { cache: "no-store" });
      const j = await r.json();
      if (!j.ok) return;
      setState((s) => ({ ...s, products: j.products, categories: j.categories, settings: { ...s.settings, ...j.settings }, retailers: j.retailers ?? s.retailers, fx: j.fx ?? s.fx, paymentsReady: j.paymentsReady ?? s.paymentsReady }));
      setCatalogSource("server");
    } catch {
      /* offline: keep the cached copy */
    }
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<State>;
        if (saved.products) saved.products = saved.products.map(migrateSample);
        saved.compare ??= [];
        // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time load from localStorage after mount
        setState((s) => ({ ...s, ...saved, settings: { ...s.settings, ...saved.settings } }));
      }
    } catch {
      /* corrupt storage: start fresh */
    }
    loaded.current = true;
    setHydrated(true);
    setNow(Date.now());
    void reloadCatalog();
  }, [reloadCatalog]);

  useEffect(() => {
    if (!loaded.current) return;
    localStorage.setItem(KEY, JSON.stringify(state));
  }, [state]);

  const set: Ctx["set"] = useCallback((k, v) => {
    setState((s) => ({
      ...s,
      [k]: typeof v === "function" ? (v as (p: unknown) => unknown)(s[k]) : v,
    }));
  }, []);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  // A market the owner has since switched off falls back to Kenya.
  const view = useMemo(() => {
    const code = shownMarkets(state.settings).some((m) => m.code === state.market) ? state.market : HOME_MARKET;
    return marketView(state.settings, code, state.fx);
  }, [state.settings, state.market, state.fx]);

  const value = useMemo<Ctx>(() => {
    const byId = new Map(state.products.map((p) => [p.id, p]));
    const hidden = (p: Product) => hiddenReason(p, state.settings, now);
    const listed = state.products.filter((p) => !hidden(p));
    return {
      ...state,
      hydrated,
      catalogSource,
      reloadCatalog,
      now,
      set,
      toast,
      notify,
      product: (id) => byId.get(id),
      listed,
      hidden,
      addToCart: (id, method, qty = 1) => {
        set("cart", (c) => {
          const found = c.find((i) => i.productId === id);
          if (found)
            return c.map((i) => (i.productId === id ? { ...i, qty: i.qty + qty, method } : i));
          return [...c, { productId: id, qty, method }];
        });
        const p = byId.get(id);
        if (p) notify(`${p.name} added to your bag`);
      },
      updateCart: (id, patch) =>
        set("cart", (c) => c.map((i) => (i.productId === id ? { ...i, ...patch } : i))),
      removeFromCart: (id) => set("cart", (c) => c.filter((i) => i.productId !== id)),
      toggleCompare: (id) =>
        set("compare", (c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id].slice(-4))),
      toggleWishlist: (id) =>
        set("wishlist", (w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id])),
      price: (p, m) => priceProduct(view, p, m),
      ships: (p, m) => view.market!.hasRate && ships(view, p, m),
      carrier: (m) => carrierName(view, m),
      view,
      fmt: (n) => fmtMoney(n, view),
      setMarket: (code) => set("market", code),
      retailer: (p) => retailerFor(state.retailers, p),
      resetDemo: () => {
        localStorage.removeItem(KEY);
        setState(initial);
      },
    };
  }, [state, view, hydrated, catalogSource, reloadCatalog, now, set, toast, notify]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const c = useContext(StoreContext);
  if (!c) throw new Error("useStore outside StoreProvider");
  return c;
}

export const newId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36).toUpperCase()}${Math.floor(Math.random() * 1296)
    .toString(36)
    .toUpperCase()
    .padStart(2, "0")}`;

/** Formats an amount in the customer's market currency. */
export const useMoney = () => useStore().fmt;
