import { Suspense } from "react";
import { RequestForm } from "./RequestForm";

export const metadata = { title: "Request a Product" };

export default function RequestPage() {
  return (
    <Suspense fallback={<div className="container-x py-10 text-slate-500">Loading…</div>}>
      <RequestForm />
    </Suspense>
  );
}
