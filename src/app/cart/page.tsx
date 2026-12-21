"use client";

import Link from "next/link";
import { ProductArt } from "@/components/ProductArt";
import { TrashIcon } from "@/components/Icons";
import { ShippingToggle } from "@/components/Shipping";
import { arrivalWindow } from "@/lib/pricing";
import { useStore, useMoney } from "@/lib/store";
import { Summary, useCartTotals } from "@/components/CartTotals";

export default function CartPage() {
  const kes = useMoney();
  const { hydrated, updateCart, removeFromCart, now, hidden, catalogSource } = useStore();
  const t = useCartTotals();

  if (!hydrated) return <div className="container-x py-16 text-slate-500">Loading cart…</div>;
  if (!t.lines.length)
    return (
      <div className="container-x py-20 text-center">
        <h1 className="h-section">Your cart is empty</h1>
        <p className="mt-2 text-slate-500">Browse the catalogue or import a product from a US or UK store.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/shop" className="btn-primary">Shop products</Link>
          <Link href="/import" className="btn-outline">Import a product</Link>
        </div>
      </div>
    );

  return (
    <div className="container-x py-10">
      <h1 className="h-section">Shopping Cart</h1>
      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
        <ul className="space-y-4">
          {t.lines.map(({ item, p, method, b, air, sea, pending, waiting }) => (
            <li key={p.id} className="card grid gap-4 p-4 sm:grid-cols-[110px_1fr]">
              <Link href={`/product/${p.id}`}><ProductArt product={p} label={false} sizes="96px" className="aspect-square rounded-lg" /></Link>
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Link href={`/product/${p.id}`} className="font-bold text-navy-900 hover:underline">{p.name}</Link>
                    <div className="text-xs text-slate-500">{p.condition} · {p.retailer} · {p.country}</div>
                    {catalogSource === "server" && !p.tags.includes("customer-import") && hidden(p) && (
                      <div className="mt-1 text-xs font-semibold text-amber-700">No longer in the shop: its retailer details couldn&apos;t be confirmed. Please remove it.</div>
                    )}
                  </div>
                  <button onClick={() => removeFromCart(p.id)} aria-label={`Remove ${p.name}`} className="rounded p-1 text-slate-400 hover:text-red-600">
                    <TrashIcon />
                  </button>
                </div>
                <div className="mt-3">
                  <ShippingToggle compact value={method} onChange={(m) => updateCart(p.id, { method: m })} air={air} sea={sea} pending={waiting} />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div className="flex items-center rounded-lg border border-slate-300">
                    <button className="px-3 py-1.5" aria-label="Decrease quantity" onClick={() => item.qty > 1 ? updateCart(p.id, { qty: item.qty - 1 }) : removeFromCart(p.id)}>−</button>
                    <span className="w-8 text-center font-semibold" aria-live="polite">{item.qty}</span>
                    <button className="px-3 py-1.5" aria-label="Increase quantity" onClick={() => updateCart(p.id, { qty: item.qty + 1 })}>+</button>
                  </div>
                  {pending ? (
                    <div className="text-right text-xs font-semibold text-amber-700">Shipping rates not set yet</div>
                  ) : (
                  <div className="text-right">
                    <div className="text-xs text-slate-500">
                      Product {kes(b.supplierKes * item.qty)} · Shipping {kes(b.freight * item.qty)}
                    </div>
                    <div className="font-extrabold text-navy-900">{kes(b.total * item.qty)}</div>
                    <div className="text-xs text-slate-500" suppressHydrationWarning>Arrives ~{arrivalWindow(b.daysMin, b.daysMax, now)}</div>
                  </div>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
        <aside className="card h-fit p-5 lg:sticky lg:top-36">
          <h2 className="mb-4 font-bold text-navy-900">Order summary</h2>
          <Summary t={t} />
          {t.pending ? (
            <button className="btn-gold mt-5 w-full py-3" disabled>Proceed to checkout</button>
          ) : (
            <Link href="/checkout" className="btn-gold mt-5 w-full py-3">Proceed to checkout</Link>
          )}
          <p className="mt-3 text-[11px] text-slate-500">
            All amounts are estimates. We confirm final charges before purchasing from the retailer.
          </p>
        </aside>
      </div>
    </div>
  );
}
