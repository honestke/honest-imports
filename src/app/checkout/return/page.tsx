import { Suspense } from "react";
import { CardReturn } from "./CardReturn";

export const metadata = { title: "Card payment" };

export default function CardReturnPage() {
  return (
    <Suspense fallback={<div className="container-x py-16 text-slate-500">Checking your payment…</div>}>
      <CardReturn />
    </Suspense>
  );
}
