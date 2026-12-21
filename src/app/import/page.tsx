"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { LinkIcon } from "@/components/Icons";
import { CostBreakdown, ShippingToggle } from "@/components/Shipping";
import { priceProduct, ships } from "@/lib/pricing";
import { newId, useStore } from "@/lib/store";
import { STORES, identifyStore, type StoreDef } from "@/lib/stores";
import type { Condition, CustomsClass, Product, ShippingMethod } from "@/lib/types";

type ApiResult = {
  ok: boolean;
  stage: "identify" | "retrieve" | "extracted";
  reason?: string;
  store?: StoreDef;
  data?: { name?: string; brand?: string; model?: string; image?: string; price?: number; currency?: string; condition?: Condition; availability?: string; description?: string };
  missing?: string[];
  currencyMismatch?: boolean;
  expectedCurrency?: string;
  classification?: { customsClass: CustomsClass; label: string };
};

const STEPS = ["Identify store", "Retrieve details", "Confirm & price"];

export default function ImportPage() {
  const store = useStore();
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<ApiResult | null>(null);
  const [method, setMethod] = useState<ShippingMethod>("air");
  const [d, setD] = useState({
    name: "",
    brand: "",
    model: "",
    price: "",
    condition: "Brand New" as Condition,
    weightKg: "",
    l: "",
    w: "",
    h: "",
    customsClass: "general" as CustomsClass,
  });
  const live = identifyStore(url);

  function analyse(e: React.FormEvent) {
    e.preventDefault();
    run(url);
  }

  async function run(url: string) {
    setBusy(true);
    setRes(null);
    try {
      const r = await fetch("/api/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const j = (await r.json()) as ApiResult;
      setRes(j);
      setD((x) => ({
        ...x,
        name: j.data?.name ?? "",
        brand: j.data?.brand ?? "",
        model: j.data?.model ?? "",
        price: j.data?.price !== undefined && !j.currencyMismatch ? String(j.data.price) : "",
        condition: j.data?.condition ?? "Brand New",
        customsClass: j.classification?.customsClass ?? "general",
      }));
      if (store.account && j.store) {
        store.set("account", (a) => (a && !a.savedLinks.includes(url) ? { ...a, savedLinks: [url, ...a.savedLinks] } : a));
      }
    } catch {
      setRes({ ok: false, stage: "retrieve", reason: "Network error. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  // Links pasted on the home page arrive as ?url=… and are analysed straight away.
  useEffect(() => {
    const incoming = new URLSearchParams(window.location.search).get("url");
    if (incoming) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the incoming link
      setUrl(incoming);
      run(incoming);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on arrival
  }, []);

  const st = res?.store ?? live;
  const complete = st && d.name && Number(d.price) > 0 && Number(d.weightKg) > 0 && Number(d.l) > 0 && Number(d.w) > 0 && Number(d.h) > 0;

  const draft: Product | null = useMemo(() => {
    if (!complete || !st) return null;
    return {
      id: newId("IMP").toLowerCase(),
      name: d.name,
      brand: d.brand || "—",
      model: d.model || "—",
      category: "imported",
      subcategory: "Imported",
      condition: d.condition,
      country: st.country,
      retailer: st.name,
      sellerType: "Unverified Seller",
      verifiedAt: null,
      supplierPrice: Number(d.price),
      currency: st.country === "US" ? "USD" : "GBP",
      isSample: false,
      priceCheckedAt: new Date().toISOString().slice(0, 10),
      weightKg: Number(d.weightKg),
      dimsCm: [Number(d.l), Number(d.w), Number(d.h)],
      customsClass: d.customsClass,
      airEligible: Number(d.weightKg) <= 30,
      seaEligible: true,
      availability: "On Request",
      description: res?.data?.description ?? "Customer-imported product. Details supplied by the customer and confirmed by our team before purchase.",
      specs: {},
      warranty: "As offered by the source retailer.",
      image: res?.data?.image,
      sourceUrl: url,
      tags: ["customer-import"],
      addedAt: new Date().toISOString(),
    };
  }, [complete, st, d, res, url]);

  const air = draft && ships(store.settings, draft, "air") ? priceProduct(store.settings, draft, "air") : null;
  const sea = draft && ships(store.settings, draft, "sea") ? priceProduct(store.settings, draft, "sea") : null;
  const b = method === "air" && air ? air : sea;

  function addToCart() {
    if (!draft || !b) return;
    store.set("products", (ps) => [...ps, draft]);
    store.addToCart(draft.id, b.method);
    router.push("/cart");
  }

  function requestHelp() {
    store.set("requests", (r) => [
      {
        id: newId("REQ"),
        createdAt: new Date().toISOString(),
        url,
        name: d.name || "(from link)",
        country: st?.country ?? "Either",
        description: res?.reason ?? "Import Anything could not read this page.",
        method: "Either",
        info: "",
        contact: store.account?.email ?? "",
        status: "New",
      },
      ...r,
    ]);
    router.push("/request?sent=1");
  }

  const step = !res ? 0 : res.stage === "identify" ? 0 : res.stage === "retrieve" ? 1 : 2;
  const field = (k: keyof typeof d, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label className="label" htmlFor={`d-${k}`}>{label}</label>
      <input id={`d-${k}`} className="input" value={d[k]} onChange={(e) => setD((x) => ({ ...x, [k]: e.target.value }))} {...props} />
    </div>
  );

  return (
    <div className="container-x py-10">
      <div className="max-w-3xl">
        <span className="chip bg-gold-100 text-gold-600">Universal Product Import</span>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-navy-900 sm:text-4xl">Import Anything</h1>
        <p className="mt-2 text-slate-600">
          Paste a product link from a supported US or UK store. We identify the store, read the
          details the page publishes, and estimate the full landed cost in KSh with air and sea options.
        </p>
      </div>

      <form onSubmit={analyse} className="mt-6 flex max-w-3xl flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <LinkIcon className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
          <input
            className="input py-3.5 pl-10"
            type="url"
            required
            placeholder="https://www.amazon.co.uk/…"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            aria-label="Product URL"
          />
        </div>
        <button className="btn-primary px-6 py-3.5" disabled={busy}>{busy ? "Analysing…" : "Get price"}</button>
      </form>
      {url && (
        <p className="mt-2 text-xs text-slate-500">
          {live ? <>Recognised: <b>{live.name}</b> ({live.country === "US" ? "United States" : "United Kingdom"})</> : "Store not recognised yet — you can still submit it for a manual quote."}
        </p>
      )}

      <ol className="mt-6 flex max-w-3xl gap-2 text-xs font-semibold">
        {STEPS.map((s, i) => (
          <li key={s} className={`flex-1 rounded-lg px-3 py-2 ${res && i <= step ? "bg-navy-900 text-white" : "bg-slate-100 text-slate-500"}`}>
            {i + 1}. {s}
          </li>
        ))}
      </ol>

      {res && (
        <div className="fade-up mt-6 grid gap-8 lg:grid-cols-[1fr_400px]">
          <div className="space-y-4">
            {res.reason && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="status">
                {res.reason}
              </div>
            )}
            {res.ok && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                Found product details on {res.store?.name}.{" "}
                {res.missing?.length ? `Not published on the page: ${res.missing.join(", ")}.` : ""}{" "}
                {res.currencyMismatch && `The page showed a ${res.data?.currency} price; please enter the ${res.expectedCurrency} price.`}
              </div>
            )}
            {res.stage !== "identify" && (
              <div className="card grid gap-4 p-5 sm:grid-cols-2">
                <h2 className="font-bold text-navy-900 sm:col-span-2">Confirm product details</h2>
                <div className="sm:col-span-2">{field("name", "Product name", { required: true })}</div>
                {field("brand", "Brand")}
                {field("model", "Model")}
                {field("price", `Supplier price (${st?.country === "US" ? "USD $" : "GBP £"})`, { inputMode: "decimal" })}
                <div>
                  <label className="label" htmlFor="d-cond">Condition</label>
                  <select id="d-cond" className="input" value={d.condition} onChange={(e) => setD((x) => ({ ...x, condition: e.target.value as Condition }))}>
                    {["Brand New", "Open Box", "Refurbished", "Used"].map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
                {field("weightKg", "Shipping weight (kg)", { inputMode: "decimal", placeholder: "e.g. 2.5" })}
                <div>
                  <span className="label">Package size (cm)</span>
                  <div className="flex gap-2">
                    {(["l", "w", "h"] as const).map((k) => (
                      <input key={k} aria-label={k === "l" ? "Length" : k === "w" ? "Width" : "Height"} placeholder={k.toUpperCase()} className="input" inputMode="decimal" value={d[k]} onChange={(e) => setD((x) => ({ ...x, [k]: e.target.value }))} />
                    ))}
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="d-class">Likely customs classification</label>
                  <select id="d-class" className="input" value={d.customsClass} onChange={(e) => setD((x) => ({ ...x, customsClass: e.target.value as CustomsClass }))}>
                    {Object.entries(store.settings.customs).map(([k, v]) => <option key={k} value={k}>{v.label} (duty {v.importDuty}%)</option>)}
                  </select>
                  <p className="mt-1 text-[11px] text-slate-500">Suggested automatically; our team confirms it before shipping.</p>
                </div>
                <p className="text-xs text-slate-500 sm:col-span-2">
                  Weight and box size are rarely shown on product pages. Use the retailer&apos;s
                  &quot;shipping weight&quot; if listed, or a careful estimate — we re-measure at our warehouse.
                </p>
              </div>
            )}
            <button onClick={requestHelp} className="btn-outline">Can&apos;t complete this? Ask our team for a quote</button>
          </div>
          <aside className="space-y-4">
            {draft && b ? (
              <>
                <ShippingToggle value={b.method} onChange={setMethod} air={air} sea={sea} />
                <CostBreakdown b={b} />
                <button className="btn-gold w-full py-3" onClick={addToCart}>Add to cart</button>
              </>
            ) : (
              <div className="card p-5 text-sm text-slate-500">
                Fill in the supplier price, weight and package size to see air and sea prices.
              </div>
            )}
          </aside>
        </div>
      )}

      <section className="mt-14">
        <h2 className="text-lg font-bold text-navy-900">Recognised stores</h2>
        <p className="mt-1 text-sm text-slate-500">
          We read the public product information these stores publish. Some block automated reading;
          when that happens you can enter details yourself. Official API integrations are added store by store.
        </p>
        <div className="mt-4 grid gap-6 md:grid-cols-2">
          {(["UK", "US"] as const).map((c) => (
            <div key={c} className="card p-5">
              <h3 className="font-bold text-navy-900">{c === "UK" ? "United Kingdom" : "United States"}</h3>
              <ul className="mt-3 flex flex-wrap gap-2">
                {STORES.filter((s) => s.country === c).map((s) => (
                  <li key={s.id} className="chip bg-slate-100 py-1 text-xs text-slate-700">{s.name}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm">
          Store not listed? <Link href="/request" className="font-semibold text-navy-700 underline">Request a product</Link>.
        </p>
      </section>
    </div>
  );
}
