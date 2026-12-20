"use client";

import Link from "next/link";
import { useState } from "react";
import { newId, useStore } from "@/lib/store";

export default function ContactPage() {
  const store = useStore();
  const [sent, setSent] = useState<string | null>(null);
  const [form, setForm] = useState({ name: store.account?.name ?? "", contact: store.account?.email ?? "", subject: "", message: "" });
  const f = (k: keyof typeof form) => ({
    value: form[k],
    onChange: (e: { target: { value: string } }) => setForm((x) => ({ ...x, [k]: e.target.value })),
  });

  return (
    <div className="container-x py-10">
      <h1 className="h-section">Contact</h1>
      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_360px]">
        {sent ? (
          <div className="card p-8">
            <h2 className="text-xl font-bold text-navy-900">Message sent</h2>
            <p className="mt-2 text-slate-600">
              Your reference is <b className="font-mono">{sent}</b>. We&apos;ll reply to {form.contact}.
            </p>
            <button className="btn-outline mt-5" onClick={() => setSent(null)}>Send another message</button>
          </div>
        ) : (
          <form
            className="card grid gap-4 p-6 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              const id = newId("SUP");
              store.set("tickets", (t) => [
                { id, createdAt: new Date().toISOString(), subject: form.subject, message: `${form.message}\n\n— ${form.name} (${form.contact})`, status: "Open" },
                ...t,
              ]);
              setSent(id);
            }}
          >
            <div>
              <label className="label" htmlFor="ct-name">Name</label>
              <input id="ct-name" className="input" required {...f("name")} />
            </div>
            <div>
              <label className="label" htmlFor="ct-contact">Email or phone</label>
              <input id="ct-contact" className="input" required {...f("contact")} />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="ct-subject">Subject</label>
              <select id="ct-subject" className="input" required {...f("subject")}>
                <option value="">Choose a topic</option>
                <option>Question about a product</option>
                <option>Existing order</option>
                <option>Import quotation</option>
                <option>Business / bulk (FCL) shipping</option>
                <option>Other</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="ct-msg">Message</label>
              <textarea id="ct-msg" className="input min-h-36" required {...f("message")} />
            </div>
            <button className="btn-primary sm:col-span-2">Send message</button>
          </form>
        )}
        <aside className="space-y-4 text-sm">
          <div className="card p-5">
            <h2 className="font-bold text-navy-900">Office</h2>
            <p className="mt-1 text-slate-600">Nairobi, Kenya</p>
          </div>
          <div className="card p-5">
            <h2 className="font-bold text-navy-900">Quick help</h2>
            <ul className="mt-2 space-y-1">
              <li><Link className="text-navy-700 hover:underline" href="/track">Track an order</Link></li>
              <li><Link className="text-navy-700 hover:underline" href="/import">Get an import price</Link></li>
              <li><Link className="text-navy-700 hover:underline" href="/request">Request a product</Link></li>
              <li><Link className="text-navy-700 hover:underline" href="/#faq">FAQs</Link></li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
