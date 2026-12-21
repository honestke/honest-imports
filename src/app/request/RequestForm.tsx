"use client";

import Link from "next/link";
import { CheckIcon } from "@/components/Icons";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { sendRequest } from "@/lib/inbox";
import { useStore } from "@/lib/store";
import type { ProductRequest } from "@/lib/types";

export function RequestForm() {
  const sp = useSearchParams();
  const store = useStore();
  const [sent, setSent] = useState(sp.get("sent") === "1");
  const [form, setForm] = useState({
    url: sp.get("url") ?? "",
    name: sp.get("name") ?? "",
    country: (["US", "UK"].includes(sp.get("country") ?? "") ? sp.get("country") : "Either") as ProductRequest["country"],
    description: "",
    method: "Either" as ProductRequest["method"],
    info: "",
    contact: store.account?.email ?? "",
  });
  const f = (k: keyof typeof form) => ({
    value: form[k],
    onChange: (e: { target: { value: string } }) => setForm((x) => ({ ...x, [k]: e.target.value })),
  });

  if (sent)
    return (
      <div className="container-x max-w-xl py-20 text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-50 text-2xl text-emerald-600"><CheckIcon width={26} height={26} /></div>
        <h1 className="mt-4 text-2xl font-extrabold text-navy-900">Request received</h1>
        <p className="mt-2 text-slate-600">
          Our sourcing team will review it and send a quotation. You can follow your requests from your account.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/account" className="btn-primary">My account</Link>
          <button className="btn-outline" onClick={() => setSent(false)}>Request another</button>
        </div>
      </div>
    );

  return (
    <div className="container-x max-w-2xl py-10">
      <h1 className="h-section">Request a Product</h1>
      <p className="mt-2 text-slate-600">
        Can&apos;t find it in our catalogue? Tell us what you&apos;re looking for and we&apos;ll source it from
        the US or UK and send you a quotation.
      </p>
      <form
        className="card mt-6 grid gap-4 p-6 sm:grid-cols-2"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            const r = await sendRequest(form);
            store.set("requests", (rs) => [r, ...rs]);
            setSent(true);
          } catch (err) {
            store.notify((err as Error).message);
          }
        }}
      >
        <div className="sm:col-span-2">
          <label className="label" htmlFor="r-url">Product URL (optional)</label>
          <input id="r-url" type="url" className="input" placeholder="https://" {...f("url")} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="r-name">Product name</label>
          <input id="r-name" className="input" required {...f("name")} />
        </div>
        <div>
          <label className="label" htmlFor="r-country">Preferred country</label>
          <select id="r-country" className="input" {...f("country")}>
            <option>Either</option>
            <option value="US">United States</option>
            <option value="UK">United Kingdom</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="r-method">Preferred shipping</label>
          <select id="r-method" className="input" {...f("method")}>
            <option>Either</option>
            <option value="air">Air (DHL Express)</option>
            <option value="sea">Sea freight</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="r-desc">Product description</label>
          <textarea id="r-desc" className="input min-h-24" required placeholder="Model, size, colour, condition…" {...f("description")} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="r-info">Additional information</label>
          <textarea id="r-info" className="input min-h-20" placeholder="Budget, deadline, quantity…" {...f("info")} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="r-contact">Your email or phone</label>
          <input id="r-contact" className="input" required {...f("contact")} />
        </div>
        <button className="btn-gold sm:col-span-2">Submit request</button>
      </form>
    </div>
  );
}
