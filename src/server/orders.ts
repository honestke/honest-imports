import "server-only";
import { randomBytes } from "node:crypto";
import { carrierName, priceProduct, ships } from "@/lib/pricing";
import { HOME_MARKET, marketView, type PaymentProvider } from "@/lib/markets";
import { hiddenReason } from "@/lib/catalog";
import { addressProblems, intlPhone, kenyanMsisdn } from "@/lib/address";
import { BLOCKED_STATUSES, retailerFor, returnSummary, toPublic } from "@/lib/retailers";
import { buildProcurement, computeSplit, isPaid } from "@/lib/settlement";
import type { Order, PaymentStatus, Procurement, Product, ShippingMethod, TrackingEvent } from "@/lib/types";
import { audit, db, ensureDb, getProductsById, getRetailers, getSettings } from "./db";
import { getLiveFx } from "./fx";
import { findPlugin, isEnabled } from "./suppliers/registry";

export class OrderError extends Error {
  constructor(message: string, public status = 400, public extra?: unknown) {
    super(message);
  }
}

export const newOrderId = () => "HI-" + randomBytes(6).toString("base64url").replace(/[-_]/g, "X").toUpperCase().slice(0, 8);

/** Kenyan mobile number for M-Pesa (2547…), or null. */
export const normalisePhone = kenyanMsisdn;

/** Does a phone number someone typed match the one on the order? Read with the order's market dialling code. */
export const samePhone = (o: Order, typed: string) => {
  const a = intlPhone(typed, o.market ?? HOME_MARKET);
  return !!a && a === intlPhone(o.customer.phone, o.market ?? HOME_MARKET);
};

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export interface NewOrderInput {
  items: { productId: string; qty: number; method: ShippingMethod }[];
  customer: Order["customer"];
  /** Customer ticked that they read each item's return terms. */
  acceptedReturnTerms?: boolean;
  /** Market (country code) the customer is buying for. Defaults to Kenya. */
  market?: string;
  /** "mpesa" (default in Kenya) or "card". Must be offered in the market. */
  paymentMethod?: string;
}

type Recheck = { productId: string; name: string; status: "changed" | "gone"; from?: number; to?: number; currency: string };

/** Re-check live supplier prices for linked products, straight from the supplier API. */
async function recheckLive(products: Product[]) {
  const moved: Recheck[] = [];
  const checked = new Set<string>();
  await Promise.all(
    products.map(async (p) => {
      const ref = p.supplierRef;
      const plugin = ref ? await findPlugin(ref.supplierId) : undefined;
      if (!ref || !plugin?.getOffer || !isEnabled(plugin) || !plugin.hasCredentials()) return;
      try {
        const offer = await plugin.getOffer(ref.externalId);
        checked.add(p.id);
        if (!offer || offer.stock === "out_of_stock") moved.push({ productId: p.id, name: p.name, status: "gone", currency: p.currency });
        else if (offer.price !== p.supplierPrice)
          moved.push({ productId: p.id, name: p.name, status: "changed", from: p.supplierPrice, to: offer.price, currency: p.currency });
      } catch {
        /* supplier unreachable: treated as not re-checked */
      }
    }),
  );
  return { moved, checked };
}

export async function createOrder(input: NewOrderInput, idempotencyKey: string | null): Promise<Order> {
  await ensureDb();
  const sql = db();

  if (idempotencyKey) {
    const prior = (await sql.query(`SELECT data FROM orders WHERE idempotency_key = $1`, [idempotencyKey])) as { data: Order }[];
    if (prior[0]) return prior[0].data;
  }

  // Market: prices, taxes and payment options are those of the customer's country.
  const settings = marketView(await getSettings(), str(input.market, 2).toUpperCase() || HOME_MARKET, await getLiveFx());
  const mk = settings.market!;
  if (!mk.payments.length)
    throw new OrderError(`Checkout for ${mk.name} isn't open yet: no payment method is available there. Ask us for a quote instead.`, 409);
  if (!mk.hasRate) throw new OrderError("Exchange rates are unavailable right now. Please try again shortly.", 503);
  const pm = (str(input.paymentMethod, 12) || mk.payments[0]) as PaymentProvider;
  if (!mk.payments.includes(pm)) throw new OrderError(`That payment method isn't offered for ${mk.name}.`, 409);
  if (pm === "card" && !process.env.PAYSTACK_SECRET_KEY?.trim()) throw new OrderError("Card payments aren't switched on yet. Please choose another payment method.", 409);

  // validate customer
  const c = input.customer ?? ({} as Order["customer"]);
  const customer: Order["customer"] = {
    name: str(c.name, 120),
    phone: str(c.phone, 20),
    email: str(c.email, 160),
    address: str(c.address, 240),
    county: str(c.county, 60),
    town: str(c.town, 80),
    deliveryMethod: str(c.deliveryMethod, 60),
    country: mk.code,
    postcode: str(c.postcode, 20) || undefined,
  };
  if (!customer.name || !customer.address || !customer.town) throw new OrderError("Please complete your name and delivery address.");
  const problems = addressProblems(mk.code, customer);
  if (problems.length) throw new OrderError(problems[0]);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) throw new OrderError("Enter a valid email address.");
  if (input.acceptedReturnTerms !== true) throw new OrderError("Please confirm you have read the return terms for each item.");

  // validate items
  const items = (input.items ?? []).slice(0, 30).filter((i) => i && typeof i.productId === "string");
  if (!items.length) throw new OrderError("Your bag is empty.");
  const products = await getProductsById(items.map((i) => i.productId));
  const now = Date.now();
  const network = (await getRetailers()).map((r) => toPublic(r, now));

  const lines = items.map((i) => {
    const p = products.get(i.productId);
    if (!p) throw new OrderError("An item in your bag is no longer in our catalogue. Please remove it.", 409);
    if (hiddenReason(p, settings, now))
      throw new OrderError(`${p.name} isn't in our shop right now because its retailer details couldn't be confirmed. Please remove it or ask us for a quote.`, 409);
    if (p.availability === "Unavailable") throw new OrderError(`${p.name} is currently unavailable.`, 409);
    const retailer = retailerFor(network, p);
    if (retailer && BLOCKED_STATUSES.includes(retailer.status))
      throw new OrderError(`We are not buying from ${retailer.name} at the moment, so ${p.name} can't be ordered. Please remove it.`, 409);
    const qty = Math.max(1, Math.min(10, Math.floor(Number(i.qty) || 1)));
    const can = (m: ShippingMethod) => ships(settings, p, m);
    const method: ShippingMethod | null = i.method === "air" && can("air") ? "air" : i.method === "sea" && can("sea") ? "sea" : can("air") ? "air" : can("sea") ? "sea" : null;
    if (!method) throw new OrderError(`We can't ship ${p.name} yet because our shipping rates for it aren't set. Please remove it or ask us for a quote.`, 409);
    return { p, qty, method, retailer };
  });

  const { moved, checked } = await recheckLive(lines.map((l) => l.p));
  if (moved.length) {
    const at = new Date().toISOString();
    for (const m of moved) {
      const p = products.get(m.productId)!;
      const next: Product = m.status === "gone" ? { ...p, availability: "Unavailable", priceCheckedAt: at } : { ...p, supplierPrice: m.to!, priceCheckedAt: at, isSample: false };
      await sql.query(`UPDATE products SET data = $2, updated_at = now() WHERE id = $1`, [p.id, JSON.stringify(next)]);
    }
    await audit("system", "live_price_changed", "products", null, moved);
    throw new OrderError("A retailer's price or stock changed. Please review your bag before paying.", 409, { moved });
  }

  const at = new Date().toISOString();
  const priced = lines.map((l) => ({ ...l, b: priceProduct(settings, l.p, l.method) }));
  const settle = priced.map((l) => ({ p: l.p, qty: l.qty, b: l.b }));
  const split = computeSplit(settle);
  const order: Order = {
    id: newOrderId(),
    createdAt: at,
    market: mk.code,
    currency: mk.currency,
    customer,
    lines: priced.map((l) => ({
      productId: l.p.id,
      name: l.p.name,
      qty: l.qty,
      method: l.method,
      unitEstimate: l.b.total,
      fulfilment: "assisted",
      condition: l.p.condition,
      grade: l.p.grade,
      retailer: l.p.retailer,
      retailerStatus: l.retailer?.status ?? "Not in retailer network",
      returnSummary: returnSummary(l.retailer),
      carrier: carrierName(settings, l.method),
    })),
    returnTermsAcceptedAt: at,
    total: split.totalKes,
    payment: { method: pm === "card" ? "Card" : "M-Pesa", status: "Awaiting payment" },
    split,
    procurement: buildProcurement(settle, at, (p) =>
      checked.has(p.id)
        ? `Live price re-checked at checkout ${at.slice(0, 16).replace("T", " ")} UTC`
        : `Price not re-checked live (${p.isSample ? "sample listing" : "no live connection"}); confirm on the retailer before buying`,
    ),
    events: [{ stage: 0, at, note: "Order placed online" }],
  };

  await sql.query(
    `INSERT INTO orders (id, phone, email, total, payment_status, idempotency_key, data) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [order.id, intlPhone(customer.phone, mk.code), customer.email.toLowerCase(), order.total, order.payment.status, idempotencyKey, JSON.stringify(order)],
  );
  await audit("customer", "order_created", "orders", order.id, { total: order.total, lines: order.lines.length });
  return order;
}

/** What a customer may see: no internal money split or buying notes. */
export function publicView(o: Order) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { split, procurement, refundsDue, ...rest } = o;
  return rest;
}

export async function getOrder(id: string): Promise<Order | null> {
  await ensureDb();
  const r = (await db().query(`SELECT data FROM orders WHERE id = $1`, [id])) as { data: Order }[];
  return r[0]?.data ?? null;
}

/**
 * Read-modify-write with an optimistic check, so two staff edits (or a staff
 * edit and an M-Pesa callback) can't silently overwrite each other.
 */
export async function mutateOrder(id: string, f: (o: Order) => Order, attempts = 3): Promise<Order> {
  await ensureDb();
  const sql = db();
  for (let i = 0; i < attempts; i++) {
    const r = (await sql.query(`SELECT data, updated_at::text AS updated_at FROM orders WHERE id = $1`, [id])) as { data: Order; updated_at: string }[];
    if (!r[0]) throw new OrderError("Order not found.", 404);
    const next = f(r[0].data);
    const done = (await sql.query(
      `UPDATE orders SET data = $2, payment_status = $3, total = $4, updated_at = now() WHERE id = $1 AND updated_at = $5::timestamptz RETURNING id`,
      [id, JSON.stringify(next), next.payment.status, next.total, r[0].updated_at],
    )) as unknown[];
    if (done.length) return next;
  }
  throw new OrderError("The order was changed at the same time. Please try again.", 409);
}

/** Marks an order paid (from the M-Pesa callback, or staff recording a statement entry). */
export function applyPaid(o: Order, receipt: string, note: string): Order {
  if (isPaid(o.payment.status)) return o;
  const at = new Date().toISOString();
  const events: TrackingEvent[] = o.events.some((e) => e.stage === 1) ? o.events : [...o.events, { stage: 1, at, reference: receipt, note }];
  return {
    ...o,
    payment: { ...o.payment, status: "Paid", reference: receipt },
    procurement: o.procurement?.map((p): Procurement => (p.status === "Awaiting payment confirmation" ? { ...p, status: "Ready to buy", updatedAt: at } : p)),
    events,
  };
}

/** Never downgrades a paid, refunded or cancelled order. */
export const setPaymentStatus = (o: Order, status: PaymentStatus): Order =>
  isPaid(o.payment.status) || o.payment.status === "Refunded" || o.cancelledAt ? o : { ...o, payment: { ...o.payment, status } };
