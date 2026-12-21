"use client";

import { useState } from "react";
import { useStore } from "@/lib/store";
import { CONDITIONS, type Availability, type Condition, type ConditionInfo, type CustomsClass, type Product, type VerificationLevel } from "@/lib/types";

export const blankProduct = (): Product => ({
  id: "",
  name: "",
  brand: "",
  model: "",
  category: "electronics",
  subcategory: "Accessories",
  condition: "Brand New",
  country: "UK",
  retailer: "",
  sellerType: "Authorized Retailer",
  verifiedAt: null,
  supplierPrice: 0,
  currency: "GBP",
  isSample: false,
  priceCheckedAt: new Date().toISOString().slice(0, 10),
  // Entered from the retailer's listing; nothing is shipped until weight and size are filled in.
  weightKg: 0,
  dimsCm: [0, 0, 0],
  customsClass: "general",
  airEligible: true,
  seaEligible: true,
  availability: "In Stock",
  description: "",
  specs: {},
  warranty: "",
  tags: [],
  addedAt: new Date().toISOString().slice(0, 10),
});

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

export function ProductEditor({ initial, onClose }: { initial: Product; onClose: () => void }) {
  const store = useStore();
  const [p, setP] = useState<Product>(initial);
  const [specText, setSpecText] = useState(Object.entries(initial.specs).map(([k, v]) => `${k}: ${v}`).join("\n"));
  const isNew = !initial.id;
  const cat = store.categories.find((c) => c.id === p.category);
  const up = <K extends keyof Product>(k: K, v: Product[K]) => setP((x) => ({ ...x, [k]: v }));
  const txt = (k: "name" | "brand" | "model" | "retailer" | "warranty" | "description" | "image" | "sourceUrl", label: string, wide = false) => (
    <div className={wide ? "sm:col-span-2" : ""}>
      <label className="label" htmlFor={`pe-${k}`}>{label}</label>
      <input id={`pe-${k}`} className="input" value={p[k] ?? ""} onChange={(e) => up(k, e.target.value)} />
    </div>
  );

  function save(e: React.FormEvent) {
    e.preventDefault();
    const specs = Object.fromEntries(
      specText.split("\n").map((l) => l.split(":")).filter((x) => x.length >= 2 && x[0].trim()).map(([k, ...v]) => [k.trim(), v.join(":").trim()]),
    );
    let id = p.id || slug(`${p.name}-${p.country}`);
    if (isNew && store.products.some((x) => x.id === id)) id = `${id}-${Date.now().toString(36)}`;
    const next: Product = { ...p, id, specs, currency: p.country === "US" ? "USD" : "GBP" };
    if (next.supplierPrice !== initial.supplierPrice) next.priceCheckedAt = new Date().toISOString().slice(0, 10);
    store.set("products", (ps) => (isNew ? [next, ...ps] : ps.map((x) => (x.id === initial.id ? next : x))));
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-navy-950/50 p-4" role="dialog" aria-modal="true" aria-label={isNew ? "Add product" : "Edit product"}>
      <form onSubmit={save} className="fade-up my-8 w-full max-w-3xl rounded-2xl bg-white p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-navy-900">{isNew ? "Add product" : `Edit: ${initial.name}`}</h2>
          <button type="button" onClick={onClose} className="text-slate-500 hover:text-navy-900">Close</button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {txt("name", "Product name", true)}
          {txt("brand", "Brand")}
          {txt("model", "Model")}
          <div>
            <label className="label" htmlFor="pe-cat">Category</label>
            <select id="pe-cat" className="input" value={p.category} onChange={(e) => { const c = store.categories.find((x) => x.id === e.target.value); setP((x) => ({ ...x, category: e.target.value, subcategory: c?.subcategories[0] ?? "" })); }}>
              {store.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="pe-sub">Subcategory</label>
            <input id="pe-sub" className="input" list="pe-subs" value={p.subcategory} onChange={(e) => up("subcategory", e.target.value)} />
            <datalist id="pe-subs">{cat?.subcategories.map((s) => <option key={s} value={s} />)}</datalist>
          </div>
          <div>
            <label className="label" htmlFor="pe-cond">Condition</label>
            <select id="pe-cond" className="input" value={p.condition} onChange={(e) => up("condition", e.target.value as Condition)}>
              {CONDITIONS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          {p.condition !== "Brand New" && (
            <div>
              <label className="label" htmlFor="pe-grade">Supplier grade (as the supplier states it)</label>
              <input id="pe-grade" className="input" list="pe-grades" value={p.grade ?? ""} placeholder="e.g. Excellent" onChange={(e) => up("grade", e.target.value || undefined)} />
              <datalist id="pe-grades">{["Excellent", "Very Good", "Good", "Fair", "Grade A", "Grade B", "Grade C"].map((g) => <option key={g} value={g} />)}</datalist>
            </div>
          )}
          <fieldset className="sm:col-span-2 rounded-lg border border-slate-200 p-3">
            <legend className="px-1 text-xs font-bold text-slate-600">Condition details, as the seller states them (leave blank if not stated)</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {(p.condition === "Brand New"
                ? ([["packaging", "Packaging (e.g. sealed in original box)"], ["regionalModel", "Regional model / variant"]] as const)
                : ([["refurbisher", "Refurbisher (if not the retailer)"], ["testing", "Testing done"], ["batteryHealth", "Battery health"], ["cosmetic", "Cosmetic condition"], ["accessories", "Included accessories"]] as const)
              ).map(([k, label]) => (
                <div key={k}>
                  <label className="label" htmlFor={`pe-ci-${k}`}>{label}</label>
                  <input id={`pe-ci-${k}`} className="input py-2" value={p.conditionInfo?.[k as keyof ConditionInfo] ?? ""} onChange={(e) => up("conditionInfo", { ...p.conditionInfo, [k]: e.target.value || undefined })} />
                </div>
              ))}
              <label className="flex items-center gap-2 text-xs sm:col-span-2">
                <input type="checkbox" checked={!!p.conditionInfo?.checkedAt} onChange={(e) => up("conditionInfo", { ...p.conditionInfo, checkedAt: e.target.checked ? new Date().toISOString() : undefined })} />
                I compared these details with the retailer&apos;s listing
              </label>
            </div>
          </fieldset>
          <div>
            <label className="label" htmlFor="pe-group">Model group (for comparing options)</label>
            <input id="pe-group" className="input" value={p.modelGroup ?? ""} placeholder="e.g. iphone-17-pro-256" onChange={(e) => up("modelGroup", e.target.value.trim().toLowerCase() || undefined)} />
          </div>
          <fieldset className="grid gap-3 rounded-lg border border-slate-200 p-3 sm:col-span-2 sm:grid-cols-4">
            <legend className="px-1 text-xs font-semibold text-slate-500">Variant (customers switch between products with the same family and condition)</legend>
            <div>
              <label className="label" htmlFor="pe-family">Family</label>
              <input id="pe-family" className="input" value={p.family ?? ""} placeholder="e.g. iphone-17-pro" onChange={(e) => up("family", e.target.value.trim().toLowerCase() || undefined)} />
            </div>
            {(["storage", "colour", "size"] as const).map((k) => (
              <div key={k}>
                <label className="label capitalize" htmlFor={`pe-v-${k}`}>{k}</label>
                <input id={`pe-v-${k}`} className="input" value={p.variant?.[k] ?? ""} placeholder={k === "storage" ? p.phone?.storage ?? "" : k === "colour" ? p.phone?.colour ?? "" : ""}
                  onChange={(e) => { const v = { ...p.variant, [k]: e.target.value || undefined }; up("variant", Object.values(v).some(Boolean) ? v : undefined); }} />
              </div>
            ))}
          </fieldset>
          <div>
            <label className="label" htmlFor="pe-avail">Availability</label>
            <select id="pe-avail" className="input" value={p.availability} onChange={(e) => up("availability", e.target.value as Availability)}>
              {["In Stock", "Limited", "On Request", "Unavailable"].map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="pe-country">Source country</label>
            <select id="pe-country" className="input" value={p.country} onChange={(e) => up("country", e.target.value as "US" | "UK")}>
              <option value="UK">United Kingdom (GBP)</option>
              <option value="US">United States (USD)</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="pe-price">Supplier price ({p.country === "US" ? "USD" : "GBP"})</label>
            <input id="pe-price" className="input" type="number" min={0} step="0.01" value={p.supplierPrice} onChange={(e) => up("supplierPrice", Number(e.target.value))} />
          </div>
          {txt("retailer", "Supplier / retailer")}
          <div>
            <label className="label" htmlFor="pe-seller">Seller type</label>
            <select id="pe-seller" className="input" value={p.sellerType} onChange={(e) => up("sellerType", e.target.value as VerificationLevel)}>
              {["Official Manufacturer", "Authorized Retailer", "Verified Marketplace Seller", "Unverified Seller"].map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          {txt("sourceUrl", "Supplier product URL", true)}
          <div>
            <label className="label" htmlFor="pe-weight">Shipping weight (kg)</label>
            <input id="pe-weight" className="input" type="number" min={0} step="0.1" value={p.weightKg} onChange={(e) => up("weightKg", Number(e.target.value))} />
          </div>
          <div>
            <span className="label">Package L × W × H (cm)</span>
            <div className="flex gap-2">
              {[0, 1, 2].map((i) => (
                <input key={i} aria-label={["Length", "Width", "Height"][i]} className="input" type="number" min={1} value={p.dimsCm[i]} onChange={(e) => { const d = [...p.dimsCm] as [number, number, number]; d[i] = Number(e.target.value); up("dimsCm", d); }} />
              ))}
            </div>
          </div>
          <div>
            <label className="label" htmlFor="pe-class">Customs classification</label>
            <select id="pe-class" className="input" value={p.customsClass} onChange={(e) => up("customsClass", e.target.value as CustomsClass)}>
              {Object.entries(store.settings.customs).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </div>
          <div className="flex items-end gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={p.airEligible} onChange={(e) => up("airEligible", e.target.checked)} /> Air</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={p.seaEligible} onChange={(e) => up("seaEligible", e.target.checked)} /> Sea</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={p.isSample} onChange={(e) => up("isSample", e.target.checked)} /> Sample price</label>
          </div>
          {txt("image", "Main image URL (supplier photo)", true)}
          <div className="sm:col-span-2">
            <label className="label" htmlFor="pe-images">More photos — other angles (one URL per line)</label>
            <textarea
              id="pe-images"
              className="input min-h-16 font-mono text-xs"
              value={(p.images ?? []).join("\n")}
              onChange={(e) => up("images", e.target.value.split("\n").map((x) => x.trim()).filter(Boolean))}
            />
            <p className="mt-1 text-[11px] text-slate-500">Use the supplier&apos;s own product photos for this exact item. Customers can zoom into each.</p>
          </div>
          {txt("warranty", "Warranty", true)}
          <div className="sm:col-span-2">
            <label className="label" htmlFor="pe-desc">Description</label>
            <textarea id="pe-desc" className="input min-h-20" value={p.description} onChange={(e) => up("description", e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="pe-specs">Specifications (one per line, &quot;Key: Value&quot;)</label>
            <textarea id="pe-specs" className="input min-h-20 font-mono text-xs" value={specText} onChange={(e) => setSpecText(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="pe-tags">Tags (comma separated: trending, deal-us, deal-uk, refurb, new)</label>
            <input id="pe-tags" className="input" value={p.tags.join(", ")} onChange={(e) => up("tags", e.target.value.split(",").map((t) => t.trim()).filter(Boolean))} />
          </div>
          <div className="rounded-lg bg-navy-50 p-3 text-sm sm:col-span-2">
            <label className="flex items-center gap-2 font-semibold">
              <input type="checkbox" checked={!!p.verifiedAt} onChange={(e) => up("verifiedAt", e.target.checked ? new Date().toISOString().slice(0, 10) : null)} />
              I have checked this source and seller — show the Verified badge
            </label>
            <p className="mt-1 text-xs text-slate-500">Only tick after actually confirming the retailer, seller identity and listing.</p>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn-primary">{isNew ? "Add product" : "Save changes"}</button>
        </div>
      </form>
    </div>
  );
}
