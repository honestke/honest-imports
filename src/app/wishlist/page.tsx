"use client";

import Link from "next/link";
import { ProductGrid } from "@/components/ProductCard";
import { useStore } from "@/lib/store";

export default function WishlistPage() {
  const { wishlist, product, hydrated } = useStore();
  const items = wishlist.map(product).filter((p) => p !== undefined);
  return (
    <div className="container-x py-10">
      <h1 className="h-section">Wishlist</h1>
      <div className="mt-6">
        {!hydrated ? (
          <p className="text-slate-500">Loading…</p>
        ) : items.length ? (
          <ProductGrid items={items} />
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
