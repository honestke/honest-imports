"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ConditionBadge } from "@/components/Badges";
import { kes, money, trackingUrl } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import { ORDER_STAGES, type Order, type Product } from "@/lib/types";
import { isPaid } from "@/lib/settlement";
import { FULFILMENT_MODELS } from "@/lib/fulfilment";
import { DEFAULT_MAX_PRICE_AGE_DAYS, hasShippingDetails } from "@/lib/catalog";
import { AdminProvider, useAdmin } from "./AdminContext";
import { BuyingQueue } from "./BuyingQueue";
import { Integrations } from "./Integrations";
import { MarketsPanel } from "./MarketsPanel";
import { PricingPanel } from "./PricingPanel";
import { ProductEditor, blankProduct } from "./ProductEditor";
import { RetailerNetwork } from "./RetailerNetwork";
import { Cases } from "./Cases";
import { ImportFromRetailers, SyncRuns } from "./CatalogImport";
import { LogisticsPanel, OrderQuotes } from "./LogisticsPanel";
import { RevenuePanel } from "./RevenuePanel";

const TABS = ["Overview", "Products", "Pricing", "Markets", "Logistics", "Orders", "Revenue", "Buying queue", "Verified Retailer Network", "Protection cases", "Retailer integrations", "Customers", "Requests", "Support", "Catalogue sync"] as const;
type Tab = (typeof TABS)[number];

/** An order amount in the order's own currency (older orders: KSh). */
const om = (o: Order, n: number) => (!o.currency || o.currency === "KES" ? kes(n) : `${o.currency} ${Math.round(n).toLocaleString()}`);

const stageOf = (o: Order) => Math.max(...o.events.map((e) => e.stage));

function Stat({ k, v, sub }: { k: string; v: string | number; sub?: string }) {
  return (
    <div className="card p-4">
      <div className="text-xs font-semibold text-slate-500">{k}</div>
      <div className="mt-1 text-xl font-extrabold whitespace-nowrap text-navy-900 tabular-nums">{v}</div>
      {sub && <div className="text-[11px] text-slate-400">{sub}</div>}
    </div>
  );
}

function Overview() {
  const { orders, requests, products, price, product } = useStore();
  const paid = orders.filter((o) => isPaid(o.payment.status));
  const breakdown = (o: Order) =>
    o.lines.map((l) => {
      const p = product(l.productId);
      return p ? { b: price(p, l.method), qty: l.qty } : null;
    }).filter((x) => x !== null);
  const sum = (os: Order[], f: (b: ReturnType<typeof price>) => number) =>
    os.reduce((n, o) => n + breakdown(o).reduce((m, x) => m + f(x.b) * x.qty, 0), 0);
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat k="Total sales (paid)" v={kes(paid.reduce((n, o) => n + o.total, 0))} />
        <Stat k="Total orders" v={orders.length} />
        <Stat k="Pending orders" v={orders.filter((o) => o.payment.status === "Awaiting payment").length} sub="awaiting payment" />
        <Stat k="Products sold" v={paid.reduce((n, o) => n + o.lines.reduce((m, l) => m + l.qty, 0), 0)} />
        <Stat k="Import requests" v={requests.filter((r) => r.status === "New").length} sub="new" />
        <Stat k="Total revenue (all orders)" v={kes(orders.reduce((n, o) => n + o.total, 0))} sub="incl. unpaid" />
        <Stat k="Estimated margins" v={kes(sum(paid, (b) => b.margin))} sub="paid orders, current rates" />
        <Stat k="Shipping revenue" v={kes(sum(paid, (b) => b.freight))} sub="paid orders" />
        <Stat k="Orders in transit" v={orders.filter((o) => { const s = stageOf(o); return s >= 6 && s <= 9; }).length} />
        <Stat k="Awaiting warehouse" v={orders.filter((o) => { const s = stageOf(o); return s >= 2 && s <= 3; }).length} />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat k="Catalogue products" v={products.filter((p) => !p.tags.includes("customer-import")).length} />
        <Stat k="Verified listings" v={products.filter((p) => p.verifiedAt).length} />
        <Stat k="Sample-price listings" v={products.filter((p) => p.isSample).length} sub="replace with live prices" />
      </div>
      <div className="card p-5">
        <h3 className="font-bold text-navy-900">Recent orders</h3>
        <ul className="mt-3 divide-y text-sm">
          {orders.slice(0, 6).map((o) => (
            <li key={o.id} className="flex justify-between py-2"><span className="font-mono">{o.id}</span><span>{ORDER_STAGES[stageOf(o)]}</span><span className="font-semibold">{kes(o.total)}</span></li>
          ))}
          {!orders.length && <li className="py-2 text-slate-500">No orders yet.</li>}
        </ul>
      </div>
    </div>
  );
}

/** Owner's controls over which products customers see. */
function ShopVisibility() {
  const store = useStore();
  const cat = store.settings.catalog ?? {};
  const items = store.products.filter((p) => !p.tags.includes("customer-import"));
  const shown = items.filter((p) => !store.hidden(p)).length;
  const set = (patch: typeof cat) => store.set("settings", (s) => ({ ...s, catalog: { ...s.catalog, ...patch } }));
  return (
    <div className="card space-y-3 p-4 text-sm">
      <div>
        <b className="text-navy-900">{shown} of {items.length} products are shown to customers.</b>{" "}
        <span className="text-slate-600">
          The shop lists only products whose retailer details have actually loaded: a real price (not sample data), a retailer product
          link, and a price check within the limit below. Hidden products stay here and can&apos;t be ordered.
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={!!cat.showSamples} onChange={(e) => set({ showSamples: e.target.checked })} />
          Also show sample listings (labelled as sample prices)
        </label>
        <label className="flex items-center gap-2">
          Hide a product if its price hasn&apos;t been re-checked for
          <input type="number" min={0} max={365} className="input w-20 py-1" value={cat.maxPriceAgeDays ?? DEFAULT_MAX_PRICE_AGE_DAYS}
            onChange={(e) => set({ maxPriceAgeDays: Math.max(0, Math.min(365, Math.floor(Number(e.target.value) || 0))) })} />
          days (0 = never)
        </label>
      </div>
    </div>
  );
}

function Products() {
  const store = useStore();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Product | null>(null);
  const [url, setUrl] = useState("");
  const [msg, setMsg] = useState("");
  const [newCat, setNewCat] = useState("");
  const list = store.products.filter((p) => `${p.name} ${p.brand} ${p.model} ${p.retailer}`.toLowerCase().includes(q.toLowerCase()));

  async function importUrl(e: React.FormEvent) {
    e.preventDefault();
    setMsg("Reading product page…");
    const r = await fetch("/api/import", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url }) });
    const j = await r.json();
    if (!j.store) return setMsg(j.reason);
    const p = blankProduct();
    setEditing({
      ...p,
      name: j.data?.name ?? "",
      brand: j.data?.brand ?? "",
      model: j.data?.model ?? "",
      supplierPrice: j.currencyMismatch ? 0 : (j.data?.price ?? 0),
      image: j.data?.image,
      description: j.data?.description ?? "",
      condition: j.data?.condition ?? "Brand New",
      country: j.store.country,
      currency: j.store.country === "US" ? "USD" : "GBP",
      retailer: j.store.name,
      sourceUrl: url,
      customsClass: j.classification?.customsClass ?? "general",
    });
    setMsg(j.reason ?? (j.missing?.length ? `Not found on page: ${j.missing.join(", ")} — fill these in.` : "Details loaded — check weight and size."));
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <input className="input max-w-xs py-2" placeholder="Search products" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search products" />
        <button className="btn-primary" onClick={() => setEditing(blankProduct())}>+ Add product</button>
        <form onSubmit={importUrl} className="flex flex-1 gap-2">
          <input className="input py-2" type="url" required placeholder="Import from supplier URL" value={url} onChange={(e) => setUrl(e.target.value)} aria-label="Supplier URL" />
          <button className="btn-outline">Import</button>
        </form>
      </div>
      {msg && <p className="text-sm text-slate-600">{msg}</p>}

      <ShopVisibility />

      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs text-slate-500">
            <tr><th className="p-3">Product</th><th className="p-3">Source</th><th className="p-3">Supplier price</th><th className="p-3">Landed (air/sea)</th><th className="p-3">Availability</th><th className="p-3">Verified</th><th className="p-3" /></tr>
          </thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id} className="border-t align-top">
                <td className="p-3">
                  <Link href={`/product/${p.id}`} className="font-semibold text-navy-900 hover:underline">{p.name}</Link>
                  <div className="mt-1 flex flex-wrap items-center gap-1 text-xs text-slate-500"><ConditionBadge c={p.condition} /> {p.brand} · {p.category}{p.tags.includes("customer-import") && " · customer import"}</div>
                  {!p.tags.includes("customer-import") && (store.hidden(p)
                    ? <div className="mt-1 text-[11px] font-semibold text-amber-700">Hidden from shop: {store.hidden(p)}</div>
                    : <div className="mt-1 text-[11px] font-semibold text-emerald-700">Shown in shop</div>)}
                </td>
                <td className="p-3">{p.retailer}<div className="text-xs text-slate-500">{p.country} · {p.sellerType}</div></td>
                <td className="p-3 tabular-nums">{money(p.supplierPrice, p.currency)}{p.isSample && <div className="text-[11px] text-gold-600">sample</div>}<div className="text-[11px] text-slate-400">checked {p.priceCheckedAt.slice(0, 10)}</div></td>
                <td className="p-3 tabular-nums">{!hasShippingDetails(p) ? <span className="text-xs text-amber-700">Needs weight &amp; size</span> : <>{p.airEligible ? kes(store.price(p, "air").total) : "—"}<br />{p.seaEligible ? kes(store.price(p, "sea").total) : "—"}</>}</td>
                <td className="p-3">
                  <select aria-label={`Availability of ${p.name}`} className="input w-auto py-1 text-xs" value={p.availability} onChange={(e) => store.set("products", (ps) => ps.map((x) => (x.id === p.id ? { ...x, availability: e.target.value as Product["availability"] } : x)))}>
                    {["In Stock", "Limited", "On Request", "Unavailable"].map((a) => <option key={a}>{a}</option>)}
                  </select>
                </td>
                <td className="p-3 text-xs">{p.verifiedAt ? <span className="text-emerald-700">✓ {p.verifiedAt}</span> : <span className="text-slate-400">No</span>}</td>
                <td className="p-3 whitespace-nowrap">
                  <button className="text-navy-700 hover:underline" onClick={() => setEditing(p)}>Edit</button>{" "}
                  <button className="ml-2 text-red-700 hover:underline" onClick={() => { if (confirm(`Remove ${p.name} from the catalogue?`)) store.set("products", (ps) => ps.filter((x) => x.id !== p.id)); }}>Remove</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card p-5">
        <h3 className="font-bold text-navy-900">Categories</h3>
        <ul className="mt-3 flex flex-wrap gap-2 text-sm">
          {store.categories.map((c) => <li key={c.id} className="chip bg-navy-50 py-1 text-navy-700">{c.name} · {store.products.filter((p) => p.category === c.id).length}</li>)}
        </ul>
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); const id = newCat.toLowerCase().replace(/[^a-z0-9]+/g, "-"); if (!id || store.categories.some((c) => c.id === id)) return; store.set("categories", (cs) => [...cs, { id, name: newCat.trim(), blurb: "", subcategories: [newCat.trim()] }]); setNewCat(""); }}>
          <input className="input max-w-xs py-2" placeholder="New category name" value={newCat} onChange={(e) => setNewCat(e.target.value)} aria-label="New category name" />
          <button className="btn-outline">Add category</button>
        </form>
      </div>

      {editing && <ProductEditor initial={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function Orders() {
  const store = useStore();
  const admin = useAdmin();
  const [open, setOpen] = useState<string | null>(null);
  const [ev, setEv] = useState({ stage: 1, note: "", reference: "" });

  return (
    <div className="space-y-3">
      {!store.orders.length && <p className="text-sm text-slate-500">No orders yet. Place one from the storefront to see it here.</p>}
      {store.orders.map((o) => {
        const s = stageOf(o);
        return (
          <div key={o.id} className="card p-4">
            <button className="flex w-full flex-wrap items-center justify-between gap-3 text-left text-sm" onClick={() => { setOpen(open === o.id ? null : o.id); setEv({ stage: Math.min(s + 1, 10), note: "", reference: "" }); }} aria-expanded={open === o.id}>
              <span className="font-mono font-bold">{o.id}</span>
              <span>{o.customer.name} · {o.customer.phone}</span>
              <span className={`chip ${isPaid(o.payment.status) ? "bg-emerald-50 text-emerald-700" : o.cancelledAt ? "bg-slate-100 text-slate-600" : "bg-amber-50 text-amber-800"}`}>{o.cancelledAt ? "Cancelled by customer" : isPaid(o.payment.status) ? "Paid" : o.payment.status}</span>
              {o.refundsDue?.some((r) => !r.refundedAt) && <span className="chip bg-red-50 text-red-700">Refund due</span>}
              <span className="text-slate-600">{ORDER_STAGES[s]}</span>
              <span className="font-semibold">{om(o, o.total)}</span>
            </button>
            {open === o.id && (
              <div className="mt-4 grid gap-5 border-t pt-4 text-sm md:grid-cols-2">
                <div>
                  <h4 className="font-bold text-navy-900">Items</h4>
                  <ul className="mt-1">{o.lines.map((l) => <li key={l.productId}>{l.qty} × {l.name} ({l.method}) — {om(o, l.unitEstimate)} each <span className="text-xs text-slate-500">· {FULFILMENT_MODELS[l.fulfilment ?? "assisted"].label}</span></li>)}</ul>
                  <p className="mt-1 text-xs text-slate-500">Payment: {o.payment.method}{o.currency && o.currency !== "KES" ? ` · ${o.currency}` : ""}</p>
                  {o.split && (
                    <>
                      <h4 className="mt-3 font-bold text-navy-900">Where the money goes</h4>
                      <dl className="mt-1 grid grid-cols-[1fr_auto] gap-x-4 text-xs">
                        <dt>Retailer (item price{o.split.supplierForeign.map((f) => ` ${money(f.amount, f.currency)}`).join(" +")})</dt><dd className="text-right tabular-nums">{om(o, o.split.supplierKes)}</dd>
                        <dt>Freight, insurance, taxes, clearance, delivery</dt><dd className="text-right tabular-nums">{om(o, o.split.passThroughKes)}</dd>
                        <dt>HONEST IMPORTS (handling, service, rounding)</dt><dd className="text-right tabular-nums">{om(o, o.split.businessKes)}</dd>
                        <dt className="font-semibold">Total</dt><dd className="text-right font-semibold tabular-nums">{om(o, o.split.totalKes)}</dd>
                      </dl>
                    </>
                  )}
                  {admin.payments.some((pa) => pa.order_id === o.id) && (
                    <>
                      <h4 className="mt-3 font-bold text-navy-900">Payment attempts</h4>
                      <ul className="mt-1 space-y-0.5 text-xs">
                        {admin.payments.filter((pa) => pa.order_id === o.id).map((pa, i) => (
                          <li key={i} className={pa.status === "amount_mismatch" ? "font-semibold text-red-700" : pa.status === "paid" ? "text-emerald-700" : "text-slate-600"}>
                            {pa.created_at.slice(0, 16).replace("T", " ")} · {pa.provider === "manual" ? "recorded by staff" : pa.provider === "paystack" ? "Card (Paystack)" : "M-Pesa prompt"} · {pa.status === "amount_mismatch" ? "WRONG AMOUNT, check statement" : pa.status} · {om(o, pa.amount)}{pa.receipt && ` · ${pa.receipt}`}
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                  <h4 className="mt-3 font-bold text-navy-900">Deliver to</h4>
                  <p>{o.customer.address}, {o.customer.town}{o.customer.county ? `, ${o.customer.county}` : ""}{o.customer.postcode ? ` ${o.customer.postcode}` : ""}{o.customer.country && o.customer.country !== "KE" ? ` · ${o.customer.country}` : ""} · {o.customer.deliveryMethod}<br />{o.customer.email}</p>
                  {!!o.shipments?.length && (
                    <>
                      <h4 className="mt-3 font-bold text-navy-900">Shipments</h4>
                      <ul className="text-xs">
                        {o.shipments.map((x) => (
                          <li key={x.carrier + x.ref}>
                            {x.carrier} · <a className="font-mono text-brand underline" href={trackingUrl(x.carrier, x.ref)} target="_blank" rel="noreferrer">{x.ref}</a>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                  <h4 className="mt-3 font-bold text-navy-900">History</h4>
                  <ul className="text-xs text-slate-600">{o.events.map((e, i) => <li key={i}>{new Date(e.at).toLocaleString("en-KE")} — {ORDER_STAGES[e.stage]}{e.reference && ` · ${e.reference}`}{e.note && ` · ${e.note}`}</li>)}</ul>
                </div>
                <div className="space-y-4">
                  {!isPaid(o.payment.status) && (
                    <form className="rounded-lg bg-emerald-50 p-3" onSubmit={async (e) => { e.preventDefault(); const ref = String(new FormData(e.currentTarget).get("ref")).toUpperCase(); try { await admin.orderAction(o.id, { action: "record_payment", receipt: ref }); store.notify("Payment recorded"); } catch (err) { store.notify((err as Error).message); } }}>
                      <label className="label" htmlFor={`ref-${o.id}`}>Record payment found on the M-Pesa statement</label>
                      <div className="flex gap-2"><input id={`ref-${o.id}`} name="ref" className="input py-2 font-mono" required pattern="[A-Z0-9]{10}" title="10-character M-Pesa receipt, e.g. SLK4H7XQ2P" placeholder="e.g. SLK4H7XQ2P" /><button className="btn-primary">Record</button></div>
                      <p className="mt-1 text-[11px] text-slate-600">Only after checking the receipt and amount ({om(o, o.total)}) on the business M-Pesa statement. Online M-Pesa payments are confirmed by Safaricom&apos;s callback instead.</p>
                    </form>
                  )}
                  <OrderQuotes orderId={o.id} />
                  {isPaid(o.payment.status) && (
                    <form className="rounded-lg bg-navy-50 p-3" onSubmit={async (e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); const form = e.currentTarget; try { await admin.orderAction(o.id, { action: "add_shipment", carrier: fd.get("carrier"), ref: fd.get("ref") }); form.reset(); store.notify("Shipment added"); } catch (err) { store.notify((err as Error).message); } }}>
                      <span className="label">Add shipment</span>
                      <div className="flex flex-wrap gap-2">
                        <select name="carrier" aria-label="Carrier" className="input w-auto py-2" defaultValue={o.lines.some((l) => l.method === "air") ? "DHL Express" : store.carrier("sea")}>
                          <option>DHL Express</option>
                          <option>DHL Global Forwarding</option>
                          <option>Maersk</option>
                        </select>
                        <input name="ref" aria-label="Waybill, booking or container number" className="input min-w-0 flex-1 py-2 font-mono" required placeholder="Waybill / booking / container no." />
                        <button className="btn-primary">Add</button>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-600">The customer sees it on their tracking page with a link to the carrier&apos;s own tracking.</p>
                    </form>
                  )}
                  <form className="rounded-lg bg-navy-50 p-3" onSubmit={async (e) => { e.preventDefault(); try { await admin.orderAction(o.id, { action: "add_event", stage: ev.stage, note: ev.note, reference: ev.reference }); setEv({ stage: Math.min(ev.stage + 1, 10), note: "", reference: "" }); } catch (err) { store.notify((err as Error).message); } }}>
                    <span className="label">Add tracking update</span>
                    <select aria-label="Stage" className="input py-2" value={ev.stage} onChange={(e) => setEv({ ...ev, stage: Number(e.target.value) })}>
                      {ORDER_STAGES.map((st, i) => <option key={st} value={i}>{i + 1}. {st}</option>)}
                    </select>
                    <div className="mt-2 flex gap-2">
                      <input aria-label="Tracking reference" className="input py-2" placeholder="Reference (AWB, B/L, supplier order no.)" value={ev.reference} onChange={(e) => setEv({ ...ev, reference: e.target.value })} />
                    </div>
                    <input aria-label="Note" className="input mt-2 py-2" placeholder="Note for customer (optional)" value={ev.note} onChange={(e) => setEv({ ...ev, note: e.target.value })} />
                    <button className="btn-primary mt-2">Add update</button>
                  </form>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Customers() {
  const { orders } = useStore();
  // Customers are derived from orders in the database (one row per email).
  const customers = [...new Map(orders.map((o) => [o.customer.email.toLowerCase(), { name: o.customer.name, email: o.customer.email, phone: o.customer.phone }])).values()];
  return (
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left text-xs text-slate-500"><tr><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Phone</th><th className="p-3">Orders</th><th className="p-3">Paid</th></tr></thead>
        <tbody>
          {customers.map((c) => {
            const os = orders.filter((o) => o.customer.email.toLowerCase() === c.email.toLowerCase());
            return (
              <tr key={c.email} className="border-t"><td className="p-3 font-semibold">{c.name}</td><td className="p-3">{c.email}</td><td className="p-3">{c.phone}</td><td className="p-3">{os.length}</td><td className="p-3">{kes(os.filter((o) => isPaid(o.payment.status)).reduce((n, o) => n + o.total, 0))}</td></tr>
            );
          })}
          {!customers.length && <tr><td colSpan={5} className="p-3 text-slate-500">No customers yet.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

function Requests() {
  const store = useStore();
  const admin = useAdmin();
  return (
    <div className="space-y-3">
      {store.requests.map((r) => (
        <div key={r.id} className="card grid gap-3 p-4 text-sm md:grid-cols-[1fr_260px]">
          <div>
            <div className="flex flex-wrap items-center gap-2"><b>{r.name}</b><span className="chip bg-navy-50 text-navy-700">{r.status}</span><span className="text-xs text-slate-500">{r.id} · {new Date(r.createdAt).toLocaleDateString("en-KE")}</span></div>
            {r.url && <a href={r.url} target="_blank" rel="noreferrer noopener" className="block truncate text-navy-700 underline">{r.url}</a>}
            <p className="text-slate-600">{r.description}</p>
            <p className="text-xs text-slate-500">Country: {r.country} · Shipping: {r.method} · Contact: {r.contact} {r.info && `· ${r.info}`}</p>
          </div>
          <form className="flex items-end gap-2" onSubmit={async (e) => { e.preventDefault(); const q = Number(new FormData(e.currentTarget).get("q")); try { await admin.inboxAction("requests", r.id, { quote: q, status: "Quoted" }); store.notify("Quote saved"); } catch (err) { store.notify((err as Error).message); } }}>
            <div className="flex-1"><label className="label" htmlFor={`q-${r.id}`}>Quotation (KSh)</label><input id={`q-${r.id}`} name="q" type="number" min={1} className="input py-2" defaultValue={r.quote} required /></div>
            <button className="btn-primary">Send</button>
          </form>
        </div>
      ))}
      {!store.requests.length && <p className="text-sm text-slate-500">No product requests yet.</p>}
    </div>
  );
}

function Support() {
  const store = useStore();
  const admin = useAdmin();
  return (
    <div className="space-y-3">
      {store.tickets.map((t) => (
        <div key={t.id} className="card p-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <b>{t.subject}</b>
            <select aria-label="Ticket status" className="input w-auto py-1 text-xs" value={t.status} onChange={(e) => admin.inboxAction("tickets", t.id, { status: e.target.value }).catch((err) => store.notify((err as Error).message))}>
              {["Open", "Answered", "Closed"].map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div className="text-xs text-slate-500">{t.id} · {new Date(t.createdAt).toLocaleString("en-KE")}</div>
          <p className="mt-2 whitespace-pre-wrap text-slate-700">{t.message}</p>
        </div>
      ))}
      {!store.tickets.length && <p className="text-sm text-slate-500">No support requests.</p>}
    </div>
  );
}

function Sync() {
  const store = useStore();
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
  const catalogue = store.products.filter((p) => !p.tags.includes("customer-import"));
  const key = (p: Product) => `${p.brand}|${p.model}`.toLowerCase();
  const groups = new Map<string, Product[]>();
  catalogue.forEach((p) => groups.set(key(p), [...(groups.get(key(p)) ?? []), p]));
  const dupes = [...groups.values()].filter((g) => g.length > 1);
  const [now] = useState(() => Date.now());
  const maxAge = store.settings.catalog?.maxPriceAgeDays ?? DEFAULT_MAX_PRICE_AGE_DAYS;
  const stale = maxAge > 0 ? catalogue.filter((p) => !p.isSample && (now - new Date(p.priceCheckedAt).getTime()) / 86400000 > Math.max(1, maxAge - 7)) : [];

  return (
    <div className="space-y-5">
      <div className="card p-5 text-sm">
        <h3 className="font-bold text-navy-900">Where catalogue data comes from</h3>
        <p className="mt-1 text-slate-600">
          Connections (product feeds, eBay, Best Buy) are managed under Retailer integrations. Products imported from a connection
          stay linked and are refreshed by the daily sync. Other prices update only when an administrator edits a product, imports it
          from a URL, or uploads a catalogue file below. Landed prices recalculate whenever supplier prices, exchange rates or freight
          rates change.
        </p>
      </div>
      <SyncRuns />
      <ImportFromRetailers />
      <div className="grid gap-5 md:grid-cols-2">
        <div className="card p-5 text-sm">
          <h3 className="font-bold text-navy-900">Price checks due ({stale.length})</h3>
          <p className="text-xs text-slate-500">Real listings within a week of leaving the shop (price checks older than {maxAge} days are hidden).</p>
          <ul className="mt-2 max-h-60 space-y-1 overflow-y-auto">{stale.map((p) => <li key={p.id} className="flex justify-between gap-2"><span className="truncate">{p.name}</span><span className="text-slate-500">{p.priceCheckedAt.slice(0, 10)}</span></li>)}</ul>
          {!stale.length && <p className="mt-2 text-emerald-700">No real listing is close to the limit.</p>}
        </div>
        <div className="card p-5 text-sm">
          <h3 className="font-bold text-navy-900">Possible duplicates ({dupes.length})</h3>
          <p className="text-xs text-slate-500">Same brand and model from different sources — useful for showing the cheapest verified supplier.</p>
          <ul className="mt-2 space-y-2">{dupes.map((g) => <li key={key(g[0])}>{g.map((p) => `${p.name} (${p.retailer}, ${money(p.supplierPrice, p.currency)})`).join(" · ")}</li>)}</ul>
          {!dupes.length && <p className="mt-2 text-emerald-700">No duplicates found.</p>}
        </div>
      </div>
      <div className="card p-5 text-sm">
        <h3 className="font-bold text-navy-900">Manual catalogue upload</h3>
        <p className="mt-1 text-slate-600">Download the catalogue as JSON, edit it, and upload it again. Products are matched by id.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn-outline" onClick={() => { const blob = new Blob([JSON.stringify(catalogue, null, 2)], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "honest-imports-catalogue.json"; a.click(); }}>Download catalogue</button>
          <button className="btn-outline" onClick={() => file.current?.click()}>Upload catalogue file</button>
          <input ref={file} type="file" accept="application/json" className="hidden" onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
              const rows = JSON.parse(await f.text()) as Product[];
              if (!Array.isArray(rows) || rows.some((r) => !r.id || !r.name || typeof r.supplierPrice !== "number")) throw new Error("each product needs id, name and supplierPrice");
              store.set("products", (ps) => { const m = new Map(ps.map((p) => [p.id, p])); rows.forEach((r) => m.set(r.id, { ...m.get(r.id), ...r })); return [...m.values()]; });
              setMsg(`Imported ${rows.length} products.`);
            } catch (err) { setMsg(`Upload failed: ${(err as Error).message}`); }
            e.target.value = "";
          }} />
          <button className="btn-outline" onClick={() => void store.reloadCatalog()}>Reload from database</button>
        </div>
        {msg && <p className="mt-2">{msg}</p>}
      </div>
    </div>
  );
}

function AdminBar() {
  const admin = useAdmin();
  const { catalogSource } = useStore();
  const label =
    admin.saveState === "saving" ? "Saving changes…" : admin.saveState === "error" ? `Not saved: ${admin.saveError}` : admin.saveState === "saved" ? "All changes saved to the database" : "Connected to the database";
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-navy-50 px-3 py-2 text-xs">
      <span className={admin.saveState === "error" ? "text-red-700" : "text-slate-600"}>
        {catalogSource === "server" ? label : "Catalogue not loaded from the database; edits will not be saved."}
      </span>
      <span className="flex gap-3">
        <button className="font-semibold text-brand" onClick={() => void admin.reload()}>Refresh orders</button>
        <button className="font-semibold text-slate-600" onClick={admin.signOut}>Sign out</button>
      </span>
    </div>
  );
}

export default function AdminPage() {
  const { hydrated } = useStore();
  const [tab, setTab] = useState<Tab>("Overview");
  return (
    <div className="container-x py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h-section">Administration</h1>
          <p className="text-sm text-slate-500">Products, pricing, orders, customers and catalogue management.</p>
        </div>
      </div>
      <nav className="mt-6 flex gap-1 overflow-x-auto border-b border-slate-200 [scrollbar-width:none]" aria-label="Admin sections">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold whitespace-nowrap ${tab === t ? "border-navy-900 text-navy-900" : "border-transparent text-slate-500 hover:text-navy-900"}`}>
            {t}
          </button>
        ))}
      </nav>
      <div className="mt-6">
        {!hydrated ? <p className="text-slate-500">Loading…</p> : (
          <AdminProvider>
            <AdminBar />
            {tab === "Overview" && <Overview />}
            {tab === "Products" && <Products />}
            {tab === "Pricing" && <PricingPanel />}
            {tab === "Markets" && <MarketsPanel />}
            {tab === "Orders" && <Orders />}
            {tab === "Buying queue" && <BuyingQueue />}
            {tab === "Verified Retailer Network" && <RetailerNetwork />}
            {tab === "Protection cases" && <Cases />}
            {tab === "Retailer integrations" && <Integrations />}
            {tab === "Customers" && <Customers />}
            {tab === "Requests" && <Requests />}
            {tab === "Support" && <Support />}
            {tab === "Catalogue sync" && <Sync />}
            {tab === "Logistics" && <LogisticsPanel />}
            {tab === "Revenue" && <RevenuePanel />}
          </AdminProvider>
        )}
      </div>
    </div>
  );
}
