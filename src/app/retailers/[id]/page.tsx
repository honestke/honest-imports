import { Suspense } from "react";
import { SEED_RETAILERS } from "@/data/retailers";
import { RetailerView } from "./RetailerView";

export function generateStaticParams() {
  return SEED_RETAILERS.map((r) => ({ id: r.id }));
}

async function Resolve({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RetailerView id={id} />;
}

export default function RetailerPage(props: PageProps<"/retailers/[id]">) {
  return (
    <Suspense fallback={<div className="container-x py-16 text-slate-500">Loading…</div>}>
      <Resolve params={props.params} />
    </Suspense>
  );
}
