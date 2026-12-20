import { Suspense } from "react";
import { SAMPLE_PRODUCTS } from "@/data/catalog";
import { ProductView } from "./ProductView";

export function generateStaticParams() {
  return SAMPLE_PRODUCTS.map((p) => ({ id: p.id }));
}

async function Resolve({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProductView id={id} />;
}

export default function ProductPage(props: PageProps<"/product/[id]">) {
  return (
    <Suspense fallback={<div className="container-x py-16 text-slate-500">Loading product…</div>}>
      <Resolve params={props.params} />
    </Suspense>
  );
}
