import { Suspense } from "react";
import { ShopView } from "./ShopView";

export const metadata = { title: "Shop All" };

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="container-x py-10 text-slate-500">Loading catalogue…</div>}>
      <ShopView />
    </Suspense>
  );
}
