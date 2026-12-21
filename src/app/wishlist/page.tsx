"use client";

import Link from "next/link";
import { ProductGrid } from "@/components/ProductCard";
import { useStore } from "@/lib/store";

export default function WishlistPage() {
  const { wishlist, product, hydrated, hidden } = useStore();
  const saved = wishlist.map(product).filter((p) => p !== undefined);
  const items = saved.filter((p) => !hidden(p));
  const gone = saved.length - items.length;
  return (
    <div className="container-x py-10">
      <h1 className="h-section">Wishlist</h1>
      <div className="mt-6">
        {!hydrated ? (
          <p className="text-slate-500">Loading…</p>
        ) : items.length ? (
          <>
            <ProductGrid items={items} />
            {gone > 0 && <p className="mt-4 text-sm text-slate-500">{gone} saved item{gone === 1 ? " is" : "s are"} no longer in the shop because the retailer details couldn&apos;t be confirmed.</p>}
          </>
        ) : (
          <div className="rounded-xl border border-dashed p-12 text-center text-slate-500">
            Nothing saved yet. Tap the heart on any product to save it.
            <div className="mt-4"><Link href="/shop" className="btn-primary">Browse products</Link></div>
          </div>
        )}
      </div>
    </div>
  );
}
