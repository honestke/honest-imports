"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConditionBadge, SampleTag } from "@/components/Badges";
import { ConditionDetails, RetailerLink, RetailerStatusChip, ReturnLine, ReturnTerms, TrustLabels, checkReturn } from "@/components/Trust";
import { isVerifiedStatus, type PublicRetailer } from "@/lib/retailers";
import { CheckIcon, HeartIcon, InfoIcon, PinIcon, ShieldIcon, TruckIcon, UserIcon } from "@/components/Icons";
import { ProductCard } from "@/components/ProductCard";
import { ProductGallery } from "@/components/ProductGallery";
import { CostBreakdown, ShippingToggle, WeightExplainer } from "@/components/Shipping";
import { compatibility, countryName, fmtDate, specGroups, warrantyNote } from "@/lib/listing";
import { arrivalWindow, defaultMethod, money } from "@/lib/pricing";
import { variantChoices } from "@/lib/catalog";
import { sendTicket } from "@/lib/inbox";
import { useStore, useMoney } from "@/lib/store";
import { type PriceBreakdown, type Product, type ShippingMethod, availabilityLabel } from "@/lib/types";

export function ProductView({ id }: { id: string }) {
  const kes = useMoney();
  const store = useStore();
  const router = useRouter();
  const p = store.product(id);
  const now = store.now;
  const [method, setMethod] = useState<ShippingMethod | null>(null);
  const [qty, setQty] = useState(1);
  const hiddenWhy = p && !p.tags.includes("customer-import") ? store.hidden(p) : null;

  if (hiddenWhy && store.catalogSource !== "server") return <div className="container-x py-20 text-center text-slate-500">Loading product…</div>;
  if (p && hiddenWhy) {
    return (
      <div className="container-x py-20 text-center">
        <h1 className="h-section">{p.name} isn&apos;t in the shop right now</h1>
        <p className="mx-auto mt-2 max-w-xl text-slate-500">
          We only list products whose price, stock and details we have loaded from the retailer and checked recently. This one
          hasn&apos;t been, so we won&apos;t show a price for it. We can still check it for you.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href={`/request?name=${encodeURIComponent(p.name)}`} className="btn-primary">Ask us to source it</Link>
          <Link href="/shop" className="btn-outline">Back to shop</Link>
        </div>
      </div>
    );
  }
  if (!p) {
    return (
      <div className="container-x py-20 text-center">
        <h1 className="h-section">Product not found</h1>
        <p className="mt-2 text-slate-500">It may have been removed from the catalogue.</p>
        <Link href="/shop" className="btn-primary mt-6">Back to shop</Link>
      </div>
    );
  }
  const s = store.view;
  const air = store.ships(p, "air") ? store.price(p, "air") : null;
  const sea = store.ships(p, "sea") ? store.price(p, "sea") : null;
  const waiting = { air: p.airEligible && !air, sea: p.seaEligible && !sea };
  const m = method ?? defaultMethod(p, s);
  const b = (m === "air" ? air : sea) ?? air ?? sea;
  // Product price in KSh and the exchange rate do not depend on shipping, so they show even before rates are set.
  const base = b ?? store.price(p, defaultMethod(p, s));
  const loved = store.hydrated && store.wishlist.includes(p.id);
  const rt = store.retailer(p);
  const cat = store.categories.find((c) => c.id === p.category);
  const unavailable = p.availability === "Unavailable";
  const arrival = (x: PriceBreakdown) => arrivalWindow(x.daysMin, x.daysMax, now);
  const similar = store.listed
    .filter((x) => x.id !== p.id && x.category === p.category && !x.tags.includes("customer-import") && x.availability !== "Unavailable")
    .sort((a, c) => Number(c.subcategory === p.subcategory) - Number(a.subcategory === p.subcategory))
    .slice(0, 3);
  const marketRate = p.currency === "USD" ? s.usdToKes : s.gbpToKes;

  return (
    <div className="container-x py-8">
      <nav className="text-xs text-slate-500" aria-label="Breadcrumb">
        <Link href="/shop" className="hover:underline">Shop</Link> /{" "}
        <Link href={`/shop?cat=${p.category}`} className="hover:underline">{cat?.name ?? p.category}</Link> /{" "}
        <span className="text-slate-700">{p.name}</span>
      </nav>

      <div className="mt-5 grid gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
        {/* 1 · Product showcase */}
        <div className="lg:sticky lg:top-6 lg:self-start">
          <ProductGallery p={p} />
        </div>

        {/* 2 · Purchase panel */}
        <div className="fade-up">
          <div className="flex flex-wrap items-center gap-1.5">
            <ConditionBadge c={p.condition} />
            <span className="chip bg-white text-slate-700 ring-1 ring-slate-200">
              <PinIcon width={12} height={12} /> From {countryName(p.country)}
            </span>
            {p.isSample && <SampleTag />}
          </div>
          <h1 className="mt-3 text-[30px] leading-tight font-extrabold tracking-tight text-navy-900 sm:text-[34px]">{p.name}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {p.brand} · Model {p.model}
          </p>

          {variantChoices(p, store.listed).length > 0 ? (
            <Variants p={p} listed={store.listed} />
          ) : p.phone && (
            <div className="mt-4 flex flex-wrap gap-2 text-sm">
              <Option k="Storage" v={p.phone.storage} />
              <Option k="Colour" v={p.phone.colour} />
              <Option k="Version" v={`${p.country} model`} />
            </div>
          )}

          <ListingStatus p={p} r={store.retailer(p)} />
          <ConditionDetails p={p} />

          <div className="mt-5 rounded-2xl border border-slate-200 p-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <div className="text-xs text-slate-500">Price at {p.retailer}</div>
                <div className="text-lg font-bold text-navy-900">{money(p.supplierPrice, p.currency)}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">In {s.market?.currency === "KES" ? "Kenyan shillings" : s.market?.currency}</div>
                <div className="text-lg font-bold text-navy-900">{kes(base.supplierKes)}</div>
              </div>
            </div>
            <p className="mt-3 border-t border-slate-200 pt-3 text-[12px] text-slate-600">
              Exchange rate used: <b>1 {p.currency} = {s.market?.currency === "KES" ? "KSh" : s.market?.currency} {base.fxRate.toFixed(2)}</b>
              <span className="text-slate-500">
                {" "}
                (rate {marketRate.toFixed(2)} + {s.fxBufferPct}% currency buffer)
              </span>
              <br />
              <span className="text-slate-500">
                Rates last updated {fmtDate(s.fxUpdatedAt)} · {s.fxSource}
              </span>
            </p>
          </div>

          {/* 3 · Shipping calculator */}
          <h2 className="mt-6 mb-2 text-sm font-bold text-navy-900">Choose shipping</h2>
          <ShippingToggle value={b?.method ?? m} onChange={setMethod} air={air} sea={sea} arrival={arrival} pending={waiting} />
          {air && sea && (
            <p className="mt-2 text-xs text-slate-500">
              {air.total > sea.total
                ? `Sea is ${kes(air.total - sea.total)} cheaper; air arrives about ${sea.daysMin - air.daysMax}+ days sooner.`
                : air.total < sea.total
                  ? `Air is ${kes(sea.total - air.total)} cheaper for this small item, and faster.`
                  : "Air and sea cost the same for this item; air is faster."}
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-end justify-between gap-4 rounded-2xl bg-navy-50 p-4">
            {!b ? (
              <div>
                <div className="text-xs text-slate-500">Item price{p.isSample ? " (sample price)" : ""}</div>
                <div className="text-xl font-extrabold text-navy-900 tabular-nums">
                  {kes(base.supplierKes * qty)} <span className="text-sm font-semibold text-slate-600">+ shipping &amp; import taxes</span>
                </div>
                <div className="max-w-sm text-sm text-slate-600">
                  Our {[waiting.air && store.carrier("air"), waiting.sea && store.carrier("sea")].filter(Boolean).join(" and ")} shipping
                  rates aren&apos;t set yet, so shipping and import taxes are added in your quote. Ask us below.
                </div>
              </div>
            ) : (
            <div key={b.method} className="fade-up">
              <div className="text-xs text-slate-500">
                Estimated delivered price · {store.carrier(b.method)}{qty > 1 ? ` · ${qty} items` : ""}
              </div>
              <div className="text-[34px] leading-tight font-extrabold text-navy-900 tabular-nums">{kes(b.total * qty)}</div>
              <div className="text-sm text-slate-600" suppressHydrationWarning>
                Estimated delivery: <b>{arrival(b)}</b>
              </div>
              <div className="text-[11px] text-slate-500">Estimate if ordered today. We confirm dates once the retailer ships.</div>
            </div>
            )}
            <div className="text-sm">
              <span className="label">Qty</span>
              <div className="flex items-center rounded-xl border border-slate-200 bg-white">
                <button type="button" className="px-3 py-2 text-lg" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease quantity">−</button>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={qty}
                  aria-label="Quantity"
                  onChange={(e) => setQty(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                  className="w-10 bg-transparent text-center font-bold [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                />
                <button type="button" className="px-3 py-2 text-lg" onClick={() => setQty((q) => Math.min(20, q + 1))} aria-label="Increase quantity">+</button>
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-[1fr_1fr_auto] gap-2">
            <button className="btn-outline" disabled={unavailable || !b} onClick={() => b && store.addToCart(p.id, b.method, qty)}>
              Add to Cart
            </button>
            <button
              className="btn-primary"
              disabled={unavailable || !b}
              onClick={() => {
                if (!b) return;
                store.addToCart(p.id, b.method, qty);
                router.push("/checkout");
              }}
            >
              Buy Now
            </button>
            <button
              className="btn-outline px-3"
              onClick={() => {
                store.toggleWishlist(p.id);
                store.notify(loved ? "Removed from your wishlist" : "Saved to your wishlist");
              }}
              aria-pressed={loved}
              aria-label={loved ? "Remove from wishlist" : "Save to wishlist"}
              title={loved ? "Saved — click to remove" : "Save to wishlist"}
            >
              <HeartIcon width={20} height={20} className={loved ? "fill-red-500 stroke-red-500" : ""} />
            </button>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Nothing is charged until you confirm checkout. We confirm the final amount before buying from the retailer.
          </p>
          {b && <PriceWatchBox p={p} b={b} />}
        </div>
      </div>

      {/* 4 · Transparent landed cost */}
      {b && (
      <section className="mt-12 grid gap-6 lg:grid-cols-[1.25fr_1fr]">
        <div>
          <h2 className="h-section mb-4 text-[24px]">What you pay, line by line</h2>
          <CostBreakdown air={air} sea={sea} selected={b.method} onSelect={setMethod} qty={qty} />
        </div>
        <div className="space-y-4 lg:pt-[52px]">
          <WeightExplainer b={b} dimsCm={p.dimsCm} showAir={!!air} showSea={!!sea} />
          <DeliveryJourney b={b} />
        </div>
      </section>
      )}

      {/* 5 · Trust */}
      <section className="mt-12">
        <h2 className="h-section mb-4 text-[24px]">Buying with confidence</h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <TrustCard icon={ShieldIcon} title="Warranty">
            <p>{p.warranty}</p>
            <p className="mt-2 text-slate-500">{warrantyNote(p)}</p>
          </TrustCard>
          <TrustCard icon={UserIcon} title="Seller">
            <p>
              <RetailerLink r={rt} name={p.retailer} /> · {p.sellerType} · {countryName(p.country)}
            </p>
            <div className="mt-2 flex flex-wrap gap-1">
              <RetailerStatusChip status={rt?.status ?? "Not in network"} />
              {rt && <TrustLabels r={rt} />}
            </div>
            <p className="mt-2 text-slate-500">
              {rt && isVerifiedStatus(rt.status)
                ? `Retailer reviewed ${fmtDate(rt.lastVerifiedAt!)}; next review due ${fmtDate(rt.nextReviewAt!)}.`
                : "This retailer has not completed our verification review. We check the seller and listing before placing your order and tell you if anything differs."}
            </p>
            {rt?.conditions && <p className="mt-1 text-amber-800">Conditions: {rt.conditions}</p>}
            {p.sourceUrl && (
              <a href={p.sourceUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block font-semibold text-brand hover:underline">
                View on {p.retailer} ↗
              </a>
            )}
          </TrustCard>
          <TrustCard icon={TruckIcon} title="Returns">
            <ReturnLine c={checkReturn(rt)} />
            <a href="#returns" className="mt-2 inline-block text-xs font-semibold text-brand hover:underline">Full return &amp; refund terms ↓</a>
          </TrustCard>
          <TrustCard icon={TruckIcon} title="Shipping & tracking">
            <p>
              {[air && `${store.carrier("air")} (air)`, sea && `${store.carrier("sea")} (sea)`].filter(Boolean).join(" or ") || "No shipping option available yet"}
            </p>
            <p className="mt-2 text-slate-500">
              {b ? `Estimated delivery ${arrival(b)}. ` : ""}Tracked through our 11 stages; once shipped you also get the carrier&apos;s own tracking number.
            </p>
          </TrustCard>
          {compatibility(p).map((c) => (
            <TrustCard key={c.title} icon={c.tone === "ok" ? CheckIcon : InfoIcon} title={c.title} tone={c.tone}>
              <p>{c.body}</p>
            </TrustCard>
          ))}
          <TrustCard icon={ShieldIcon} title="Order protection">
            <ul className="list-disc space-y-1 pl-4">
              <li>You approve the final total before we buy.</li>
              <li>M-Pesa payment is matched to your order number.</li>
              <li>Track 11 stages from purchase to your door.</li>
              <li>Report a problem with evidence from your tracking page.</li>
            </ul>
          </TrustCard>
        </div>
        <div id="returns" className="mt-4 scroll-mt-32 rounded-2xl border border-slate-200 bg-white p-5">
          <ReturnTerms r={rt} retailerName={p.retailer} />
        </div>
      </section>

      <BuyingOptions p={p} />

      <section className="mt-12 grid gap-10 lg:grid-cols-2">
        <div>
          <h2 className="text-xl font-bold text-navy-900">About this product</h2>
          <p className="mt-3 leading-relaxed text-slate-700">{p.description}</p>
          <Enquiry p={p} />
        </div>
        <div>
          <h2 className="text-xl font-bold text-navy-900">Specifications</h2>
          <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200 text-sm">
            {specGroups(p).map((g) => (
              <div key={g.title}>
                <div className="bg-navy-50 px-4 py-2 text-[11px] font-bold tracking-wider text-slate-500 uppercase">{g.title}</div>
                <dl className="divide-y divide-slate-100">
                  {g.rows.map(([k, v]) => (
                    <div key={k} className="grid grid-cols-[140px_1fr] gap-3 px-4 py-2.5">
                      <dt className="text-slate-500">{k}</dt>
                      <dd className="text-slate-800">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </div>
      </section>

      {similar.length > 0 && <Compare p={p} others={similar} />}
    </div>
  );
}

/** Other storage sizes, colours or sizes of the same product, in the same condition. */
function Variants({ p, listed }: { p: Product; listed: Product[] }) {
  return (
    <div className="mt-4 space-y-3 text-sm">
      {variantChoices(p, listed).map((c) => (
        <div key={c.key}>
          <div className="mb-1 text-[11px] font-bold tracking-wide text-slate-500 uppercase">{c.key}</div>
          <div className="flex flex-wrap gap-2">
            {c.options.map((o) =>
              o.current ? (
                <span key={o.value} aria-current="true" className="rounded-xl border-2 border-brand bg-[#eef3ff] px-3 py-1.5 font-semibold text-navy-900 dark:bg-[#15244a]">{o.value}</span>
              ) : (
                <Link key={o.value} href={`/product/${o.productId}`} className="rounded-xl border-2 border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:border-brand">{o.value}</Link>
              ),
            )}
          </div>
        </div>
      ))}
      <p className="text-[11px] text-slate-500">Each option is a separate listing with its own price and stock, all in {p.condition} condition.</p>
    </div>
  );
}

function Option({ k, v }: { k: string; v: string }) {
  return (
    <span className="rounded-xl border-2 border-brand bg-[#eef3ff] px-3 py-1.5 dark:bg-[#15244a]">
      <span className="block text-[10px] font-bold tracking-wide text-slate-500 uppercase">{k}</span>
      <span className="font-semibold text-navy-900">{v}</span>
    </span>
  );
}

/** Four separate statuses, so nothing reads as verified when it hasn't been. */
function ListingStatus({ p, r }: { p: Product; r: PublicRetailer | undefined }) {
  const retailerOk = !!r && isVerifiedStatus(r.status);
  const rows: { k: string; v: string; note: string; tone: "ok" | "wait" | "info" }[] = [
    { k: "Source", v: `${p.retailer} · ${p.sellerType}`, note: "Who sells it, as listed. Not a verification.", tone: "info" },
    {
      k: "Retailer",
      v: r ? r.status : "Not yet reviewed",
      note: retailerOk ? `Passed our retailer review ${fmtDate(r!.lastVerifiedAt!)}.` : "Has not completed our retailer verification.",
      tone: retailerOk ? "ok" : "wait",
    },
    p.verifiedAt && retailerOk
      ? { k: "Verification", v: `Listing verified ${fmtDate(p.verifiedAt)}`, note: "Our team checked this listing.", tone: "ok" }
      : { k: "Verification", v: "Listing not yet verified", note: "We check the seller and listing before buying.", tone: "wait" },
    {
      k: "Availability",
      v: p.isSample ? `${availabilityLabel(p.availability)} (sample data)` : `${availabilityLabel(p.availability)} as of ${fmtDate(p.priceCheckedAt)}`,
      note: "Not a live stock feed. We confirm stock when you order.",
      tone: p.availability === "Unavailable" ? "wait" : "info",
    },
    {
      k: "Price",
      v: p.isSample ? "Sample price, for illustration" : `Checked ${fmtDate(p.priceCheckedAt)}`,
      note: p.isSample ? "Not a live retailer price." : "Retailer prices change; we re-check before buying.",
      tone: p.isSample ? "wait" : "info",
    },
  ];
  const dot = { ok: "bg-emerald-500", wait: "bg-amber-500", info: "bg-slate-400" };
  return (
    <dl className="mt-5 grid gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 sm:grid-cols-2">
      {rows.map((r) => (
        <div key={r.k} className="bg-white px-3.5 py-2.5">
          <dt className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">{r.k}</dt>
          <dd className="mt-0.5 flex items-center gap-1.5 text-[13px] font-semibold text-navy-900">
            <span className={`h-2 w-2 shrink-0 rounded-full ${dot[r.tone]}`} aria-hidden="true" />
            {r.k === "Verification" && r.tone === "ok" && <ShieldIcon width={13} height={13} />}
            {r.v}
          </dd>
          <dd className="text-[11px] text-slate-500">{r.note}</dd>
        </div>
      ))}
    </dl>
  );
}

function PriceWatchBox({ p, b }: { p: Product; b: PriceBreakdown }) {
  const kes = useMoney();
  const store = useStore();
  if (!store.hydrated) return null;
  const w = store.priceWatches.find((x) => x.productId === p.id);
  const current = w ? store.price(p, w.method).total : 0;
  const diff = w ? current - w.total : 0;
  return (
    <div className="mt-4 rounded-xl border border-dashed border-slate-300 px-3.5 py-3 text-[13px]">
      {w ? (
        <>
          {diff === 0 ? (
            <p className="text-slate-700">
              Watching the price. No change since {fmtDate(w.at)} ({kes(w.total)}, {w.method}).
            </p>
          ) : (
            <p className={diff < 0 ? "font-semibold text-emerald-700" : "font-semibold text-amber-700"}>
              Price {diff < 0 ? "dropped" : "rose"} by {kes(Math.abs(diff))} since {fmtDate(w.at)}: was {kes(w.total)}, now{" "}
              {kes(current)} ({w.method}).
            </p>
          )}
          <button
            className="mt-1 text-xs font-semibold text-slate-500 hover:text-navy-900"
            onClick={() => store.set("priceWatches", (ws) => ws.filter((x) => x.productId !== p.id))}
          >
            Stop watching
          </button>
        </>
      ) : (
        <button
          className="font-semibold text-brand hover:underline"
          onClick={() => {
            store.set("priceWatches", (ws) => [...ws, { productId: p.id, method: b.method, total: b.total, at: new Date().toISOString() }]);
            store.notify("We'll show you here if this price changes");
          }}
        >
          Tell me if this price changes
        </button>
      )}
      <p className="mt-1 text-[11px] text-slate-500">For now, changes show on this page on this device. Email and SMS alerts will come with customer accounts.</p>
    </div>
  );
}

function DeliveryJourney({ b }: { b: PriceBreakdown }) {
  const { carrier, view } = useStore();
  const mk = view.market!;
  const steps = [
    ["Order & payment", mk.payments.includes("mpesa") ? "You confirm the final total and pay by M-Pesa." : "You confirm the final total before paying."],
    ["We buy it", "We buy from the retailer and it ships to our warehouse."],
    ["Warehouse check", "We check and repack the item."],
    [b.method === "air" ? `DHL Express flight to ${mk.name}` : `${carrier(b.method)} sea shipment`, `${b.daysMin}–${b.daysMax} days door to door in total.`],
    ["Customs clearance", mk.code === "KE" ? "We clear it with KRA and pay the duties shown." : "We clear it through customs and pay the duties shown."],
    ["Delivered", "Delivered to you or ready for pickup, tracked at every stage."],
  ];
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <h3 className="text-sm font-bold text-navy-900">How your order gets to you</h3>
      <ol className="mt-3 space-y-3">
        {steps.map(([t, d], i) => (
          <li key={t} className="flex gap-3">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-[11px] font-bold text-[#fff]">{i + 1}</span>
            <div className="text-[13px]">
              <b className="text-navy-900">{t}</b>
              <span className="block text-slate-500">{d}</span>
            </div>
          </li>
        ))}
      </ol>
      <Link href="/track" className="mt-3 inline-block text-xs font-semibold text-brand hover:underline">
        See all 11 tracking stages →
      </Link>
    </div>
  );
}

function TrustCard({ icon: Icon, title, tone, children }: { icon: (p: React.SVGProps<SVGSVGElement>) => React.ReactNode; title: string; tone?: "info" | "warn" | "ok"; children: React.ReactNode }) {
  const box = tone === "warn" ? "border-amber-300 bg-amber-50/60 dark:bg-[#2a2210]" : "border-slate-200 bg-white";
  return (
    <div className={`rounded-2xl border p-4 text-[13px] text-slate-700 transition hover:shadow-soft ${box}`}>
      <h3 className="mb-1.5 flex items-center gap-2 text-sm font-bold text-navy-900">
        <Icon width={16} height={16} className={tone === "warn" ? "text-amber-600" : "text-brand"} />
        {title}
      </h3>
      {children}
    </div>
  );
}

function Enquiry({ p }: { p: Product }) {
  const store = useStore();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [contact, setContact] = useState("");
  if (sent)
    return (
      <p className="mt-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
        Thanks. Your question is logged as <b>{sent}</b> and our team will reply to {contact}.
      </p>
    );
  return (
    <div className="mt-5 rounded-2xl border border-slate-200 p-4">
      {!open ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm">
            <b className="text-navy-900">Questions about this item?</b>
            <span className="block text-slate-500">Ask about compatibility, warranty, colours or delivery.</span>
          </div>
          <button className="btn-outline" onClick={() => setOpen(true)}>Ask a question</button>
        </div>
      ) : (
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const t = await sendTicket({ subject: `Product enquiry: ${p.name} (${p.id})`, message: q, contact });
              store.set("tickets", (ts) => [t, ...ts]);
              setSent(t.id);
            } catch (err) {
              store.notify((err as Error).message);
            }
          }}
        >
          <label className="block">
            <span className="label">Your question about {p.name}</span>
            <textarea className="input min-h-20" required value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <label className="block">
            <span className="label">Email or phone for our reply</span>
            <input className="input" required value={contact} onChange={(e) => setContact(e.target.value)} />
          </label>
          <div className="flex gap-2">
            <button className="btn-primary">Send question</button>
            <button type="button" className="btn-outline" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
}

function Compare({ p, others }: { p: Product; others: Product[] }) {
  const kes = useMoney();
  const store = useStore();
  const all = [p, ...others];
  const cheapest = (x: Product) =>
    Math.min(store.ships(x, "air") ? store.price(x, "air").total : Infinity, store.ships(x, "sea") ? store.price(x, "sea").total : Infinity);
  const rows: [string, (x: Product) => React.ReactNode][] = [
    ["Delivered from", (x) => (Number.isFinite(cheapest(x)) ? kes(cheapest(x)) : `${kes(store.price(x, defaultMethod(x, store.view)).supplierKes)} + shipping`)],
    ["Condition", (x) => x.condition],
    ["From", (x) => `${x.retailer}, ${x.country}`],
    ["Storage", (x) => x.phone?.storage ?? x.specs.Storage ?? "—"],
    ["SIM", (x) => x.phone?.sim ?? "—"],
    ["Verification", (x) => (x.verifiedAt ? `Verified ${fmtDate(x.verifiedAt)}` : "Not yet verified")],
    ["Price data", (x) => (x.isSample ? "Sample" : `Checked ${fmtDate(x.priceCheckedAt)}`)],
  ];
  const visible = rows.filter(([k]) => !(["Storage", "SIM"].includes(k) && all.every((x) => !x.phone)));
  return (
    <section className="mt-14">
      <h2 className="h-section">Compare similar products</h2>
      <div className="mt-5 overflow-x-auto rounded-2xl border border-slate-200">
        <table className="w-full min-w-[640px] text-[13px]">
          <thead>
            <tr className="border-b border-slate-200">
              <th className="w-[140px]" />
              {all.map((x) => (
                <th key={x.id} className={`p-3 text-left align-top ${x.id === p.id ? "bg-[#eef3ff] dark:bg-[#15244a]" : ""}`}>
                  {x.id === p.id ? (
                    <span className="font-bold text-navy-900">
                      {x.name}
                      <span className="block text-[11px] font-normal text-brand">This item</span>
                    </span>
                  ) : (
                    <Link href={`/product/${x.id}`} className="font-bold text-navy-900 hover:text-brand">{x.name}</Link>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map(([k, f]) => (
              <tr key={k} className="border-b border-slate-100 last:border-0">
                <td className="px-3 py-2.5 text-slate-500">{k}</td>
                {all.map((x) => (
                  <td key={x.id} className={`px-3 py-2.5 text-slate-800 ${x.id === p.id ? "bg-[#eef3ff] font-semibold dark:bg-[#15244a]" : ""}`}>
                    {f(x)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3">
        {others.map((r) => (
          <ProductCard key={r.id} p={r} />
        ))}
      </div>
    </section>
  );
}

/** The same model from other retailers and in other conditions, side by side. */
function BuyingOptions({ p }: { p: Product }) {
  const kes = useMoney();
  const store = useStore();
  const key = (x: Product) => (x.modelGroup || `${x.brand} ${x.name}`).trim().toLowerCase();
  const options = store.listed.filter((x) => key(x) === key(p) && !x.tags.includes("customer-import"));
  if (options.length < 2) return null;
  const price = (x: Product) => {
    const m = [store.ships(x, "air") && "air", store.ships(x, "sea") && "sea"].filter(Boolean) as ("air" | "sea")[];
    return m.length ? Math.min(...m.map((mm) => store.price(x, mm).total)) : null;
  };
  return (
    <section className="mt-12">
      <h2 className="h-section mb-1 text-[24px]">Other ways to buy this model</h2>
      <p className="mb-4 text-sm text-slate-500">
        Each option is a separate listing with its own condition, seller, warranty and return terms. A lower price isn&apos;t
        automatically the better deal.
      </p>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full min-w-[720px] text-[13px]">
          <thead className="bg-navy-50 text-left text-xs text-slate-500">
            <tr>
              {["Condition", "Retailer", "Warranty", "Returns", "Delivered price", ""].map((h) => (
                <th key={h} className="px-3 py-2 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {options.map((x) => {
              const r = store.retailer(x);
              const t = price(x);
              return (
                <tr key={x.id} className={x.id === p.id ? "bg-[#eef3ff] dark:bg-[#15244a]" : ""}>
                  <td className="px-3 py-2">
                    <ConditionBadge c={x.condition} /> {x.grade && <span className="text-xs text-slate-600">{x.grade}</span>}
                  </td>
                  <td className="px-3 py-2">
                    {x.retailer} ({x.country})
                    <div className="mt-0.5"><RetailerStatusChip status={r?.status ?? "Not in network"} /></div>
                  </td>
                  <td className="px-3 py-2 text-slate-700">{x.warranty || "Not stated"}</td>
                  <td className="px-3 py-2"><ReturnLine c={checkReturn(r)} /></td>
                  <td className="px-3 py-2 font-bold whitespace-nowrap text-navy-900">
                    {t != null ? kes(t) : <>{kes(store.price(x, defaultMethod(x, store.view)).supplierKes)} <span className="text-[11px] font-normal text-slate-600">+ shipping</span></>}
                    {x.isSample && <span className="block text-[10px] font-normal text-gold-600">Sample price</span>}
                  </td>
                  <td className="px-3 py-2">
                    {x.id === p.id ? <span className="text-xs text-slate-500">Viewing</span> : <Link href={`/product/${x.id}`} className="text-xs font-semibold text-brand hover:underline">View</Link>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
