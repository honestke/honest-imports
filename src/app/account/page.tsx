"use client";

import Link from "next/link";
import { useState } from "react";
import { ProductGrid } from "@/components/ProductCard";
import { Tracker } from "@/components/Tracker";
import { KENYA_COUNTIES } from "@/data/counties";
import { kes } from "@/lib/pricing";
import { sendTicket } from "@/lib/inbox";
import { useStore } from "@/lib/store";
import { ORDER_STAGES, type Account } from "@/lib/types";

const TABS = ["Overview", "Orders", "Tracking", "Payments", "Notifications", "Addresses", "Wishlist", "Saved links", "Requests", "Support", "Profile"] as const;
type Tab = (typeof TABS)[number];

function AuthForms() {
  const { set, customers } = useStore();
  const [mode, setMode] = useState<"login" | "register">("register");
  const [form, setForm] = useState({ name: "", email: "", phone: "" });
  const [err, setErr] = useState("");
  return (
    <div className="container-x max-w-md py-14">
      <div className="card p-6">
        <div className="flex rounded-lg bg-slate-100 p-1 text-sm font-semibold">
          {(["register", "login"] as const).map((m) => (
            <button key={m} onClick={() => setMode(m)} className={`flex-1 rounded-md py-2 ${mode === m ? "bg-white shadow-sm" : "text-slate-500"}`}>
              {m === "register" ? "Create account" : "Sign in"}
            </button>
          ))}
        </div>
        <form
          className="mt-5 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const email = form.email.trim().toLowerCase();
            if (mode === "login") {
              const found = customers.find((c) => c.email === email);
              if (!found) return setErr("No account with that email on this device. Create one instead.");
              set("account", found);
              return;
            }
            const acc: Account = { name: form.name, email, phone: form.phone, addresses: [], savedLinks: [] };
            set("customers", (c) => [...c.filter((x) => x.email !== email), acc]);
            set("account", acc);
          }}
        >
          {mode === "register" && (
            <div>
              <label className="label" htmlFor="a-name">Full name</label>
              <input id="a-name" className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
          )}
          <div>
            <label className="label" htmlFor="a-email">Email</label>
            <input id="a-email" type="email" className="input" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          {mode === "register" && (
            <div>
              <label className="label" htmlFor="a-phone">Phone</label>
              <input id="a-phone" type="tel" className="input" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
          )}
          {err && <p className="text-sm text-red-700" role="alert">{err}</p>}
          <button className="btn-primary w-full">{mode === "register" ? "Create account" : "Sign in"}</button>
          <p className="text-[11px] text-slate-500">
            Preview mode: accounts are stored on this device only. Secure sign-in with passwords and
            one-time codes arrives with the backend.
          </p>
        </form>
      </div>
    </div>
  );
}

export default function AccountPage() {
  const store = useStore();
  const [tab, setTab] = useState<Tab>("Overview");
  const [addr, setAddr] = useState({ label: "Home", address: "", county: "Nairobi", town: "" });
  const [ticket, setTicket] = useState({ subject: "", message: "" });
  const a = store.account;

  if (!store.hydrated) return <div className="container-x py-16 text-slate-500">Loading…</div>;
  if (!a) return <AuthForms />;

  const orders = store.orders.filter((o) => o.customer.email.toLowerCase() === a.email);
  const requests = store.requests.filter((r) => r.contact.toLowerCase() === a.email);
  const notifications = orders
    .flatMap((o) => o.events.map((e) => ({ o, e })))
    .sort((x, y) => y.e.at.localeCompare(x.e.at));
  const updateAccount = (next: Account) => {
    store.set("account", next);
    store.set("customers", (c) => c.map((x) => (x.email === next.email ? next : x)));
  };

  return (
    <div className="container-x py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="h-section">Hello, {a.name.split(" ")[0]}</h1>
          <p className="text-sm text-slate-500">{a.email} · {a.phone}</p>
        </div>
        <button className="btn-outline" onClick={() => store.set("account", null)}>Sign out</button>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[200px_1fr]">
        <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="Account sections">
          {TABS.map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`rounded-lg px-3 py-2 text-left text-sm font-semibold whitespace-nowrap ${tab === t ? "bg-navy-900 text-white" : "text-slate-600 hover:bg-navy-50"}`}>
              {t}
            </button>
          ))}
        </nav>

        <section className="min-w-0">
          {tab === "Overview" && (
            <div className="grid gap-4 sm:grid-cols-3">
              {[
                ["Orders", orders.length],
                ["In transit", orders.filter((o) => { const s = Math.max(...o.events.map((e) => e.stage)); return s >= 6 && s < 10; }).length],
                ["Wishlist", store.wishlist.length],
              ].map(([k, v]) => (
                <div key={k} className="card p-5"><div className="text-xs text-slate-500">{k}</div><div className="text-2xl font-extrabold text-navy-900">{v}</div></div>
              ))}
            </div>
          )}

          {(tab === "Orders" || tab === "Overview") && (
            <div className={tab === "Overview" ? "mt-6" : ""}>
              <h2 className="mb-3 font-bold text-navy-900">Order history</h2>
              {orders.length ? (
                <div className="overflow-x-auto rounded-xl border">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-left text-xs text-slate-500"><tr><th className="p-3">Order</th><th className="p-3">Date</th><th className="p-3">Items</th><th className="p-3">Status</th><th className="p-3 text-right">Total</th></tr></thead>
                    <tbody>
                      {orders.map((o) => (
                        <tr key={o.id} className="border-t">
                          <td className="p-3 font-mono"><Link href={`/track?order=${o.id}`} className="text-navy-700 underline">{o.id}</Link></td>
                          <td className="p-3">{new Date(o.createdAt).toLocaleDateString("en-KE")}</td>
                          <td className="p-3">{o.lines.reduce((n, l) => n + l.qty, 0)}</td>
                          <td className="p-3">{ORDER_STAGES[Math.max(...o.events.map((e) => e.stage))]}</td>
                          <td className="p-3 text-right font-semibold">{kes(o.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className="text-sm text-slate-500">No orders yet. <Link href="/shop" className="underline">Start shopping</Link>.</p>}
            </div>
          )}

          {tab === "Tracking" && (
            <div className="space-y-6">
              {orders.length ? orders.map((o) => (
                <div key={o.id} className="card p-5">
                  <div className="mb-4 font-mono text-sm font-bold">{o.id}</div>
                  <Tracker order={o} />
                </div>
              )) : <p className="text-sm text-slate-500">No shipments to track yet.</p>}
            </div>
          )}

          {tab === "Payments" && (
            <div className="overflow-x-auto rounded-xl border">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs text-slate-500"><tr><th className="p-3">Order</th><th className="p-3">Method</th><th className="p-3">Status</th><th className="p-3">Reference</th><th className="p-3 text-right">Amount</th></tr></thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id} className="border-t">
                      <td className="p-3 font-mono">{o.id}</td><td className="p-3">{o.payment.method}</td><td className="p-3">{o.payment.status}</td><td className="p-3 font-mono">{o.payment.reference ?? "—"}</td><td className="p-3 text-right">{kes(o.total)}</td>
                    </tr>
                  ))}
                  {!orders.length && <tr><td className="p-3 text-slate-500" colSpan={5}>No payments yet.</td></tr>}
                </tbody>
              </table>
            </div>
          )}

          {tab === "Notifications" && (
            <ul className="space-y-2">
              {notifications.map(({ o, e }) => (
                <li key={o.id + e.stage + e.at} className="card p-4 text-sm">
                  <b>{ORDER_STAGES[e.stage]}</b> — order <span className="font-mono">{o.id}</span>
                  <div className="text-xs text-slate-500">{new Date(e.at).toLocaleString("en-KE")}{e.note ? ` · ${e.note}` : ""}</div>
                </li>
              ))}
              {!notifications.length && <p className="text-sm text-slate-500">No notifications yet.</p>}
            </ul>
          )}

          {tab === "Addresses" && (
            <div className="space-y-4">
              {a.addresses.map((x, i) => (
                <div key={i} className="card flex items-start justify-between p-4 text-sm">
                  <div><b>{x.label}</b><div className="text-slate-600">{x.address}, {x.town}, {x.county}</div></div>
                  <button className="text-red-700 hover:underline" onClick={() => updateAccount({ ...a, addresses: a.addresses.filter((_, j) => j !== i) })}>Remove</button>
                </div>
              ))}
              <form className="card grid gap-3 p-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); updateAccount({ ...a, addresses: [...a.addresses, addr] }); setAddr({ label: "Home", address: "", county: "Nairobi", town: "" }); }}>
                <h3 className="font-bold text-navy-900 sm:col-span-2">Add delivery address</h3>
                <input aria-label="Label" className="input" placeholder="Label (Home, Office)" value={addr.label} onChange={(e) => setAddr({ ...addr, label: e.target.value })} required />
                <input aria-label="Town" className="input" placeholder="Town" value={addr.town} onChange={(e) => setAddr({ ...addr, town: e.target.value })} required />
                <input aria-label="Address" className="input sm:col-span-2" placeholder="Building, street, estate" value={addr.address} onChange={(e) => setAddr({ ...addr, address: e.target.value })} required />
                <select aria-label="County" className="input" value={addr.county} onChange={(e) => setAddr({ ...addr, county: e.target.value })}>
                  {KENYA_COUNTIES.map((c) => <option key={c}>{c}</option>)}
                </select>
                <button className="btn-primary">Save address</button>
              </form>
            </div>
          )}

          {tab === "Wishlist" && <ProductGrid items={store.wishlist.map(store.product).filter((p) => p !== undefined)} />}

          {tab === "Saved links" && (
            <ul className="space-y-2 text-sm">
              {a.savedLinks.map((l) => (
                <li key={l} className="card flex items-center justify-between gap-3 p-3">
                  <a href={l} target="_blank" rel="noreferrer noopener" className="truncate text-navy-700 underline">{l}</a>
                  <button className="shrink-0 text-red-700 hover:underline" onClick={() => updateAccount({ ...a, savedLinks: a.savedLinks.filter((x) => x !== l) })}>Remove</button>
                </li>
              ))}
              {!a.savedLinks.length && <p className="text-slate-500">Links you check with <Link href="/import" className="underline">Import Anything</Link> are saved here.</p>}
            </ul>
          )}

          {tab === "Requests" && (
            <ul className="space-y-2 text-sm">
              {requests.map((r) => (
                <li key={r.id} className="card p-4">
                  <div className="flex justify-between"><b>{r.name}</b><span className="chip bg-navy-50 text-navy-700">{r.status}</span></div>
                  <div className="text-slate-600">{r.description}</div>
                  {r.quote && <div className="mt-1 font-semibold">Quotation: {kes(r.quote)}</div>}
                </li>
              ))}
              {!requests.length && <p className="text-slate-500">No product requests. <Link href="/request" className="underline">Request a product</Link>.</p>}
            </ul>
          )}

          {tab === "Support" && (
            <div className="space-y-4">
              <form className="card grid gap-3 p-4" onSubmit={async (e) => { e.preventDefault(); try { const t = await sendTicket({ subject: ticket.subject, message: `${ticket.message}\n\n— ${a.name} (${a.email})`, contact: a.email }); store.set("tickets", (ts) => [t, ...ts]); setTicket({ subject: "", message: "" }); } catch (err) { store.notify((err as Error).message); } }}>
                <h3 className="font-bold text-navy-900">New support request</h3>
                <input aria-label="Subject" className="input" placeholder="Subject" required value={ticket.subject} onChange={(e) => setTicket({ ...ticket, subject: e.target.value })} />
                <textarea aria-label="Message" className="input min-h-24" placeholder="How can we help?" required value={ticket.message} onChange={(e) => setTicket({ ...ticket, message: e.target.value })} />
                <button className="btn-primary w-fit">Send</button>
              </form>
              {store.tickets.filter((t) => t.message.includes(a.email)).map((t) => (
                <div key={t.id} className="card p-4 text-sm"><div className="flex justify-between"><b>{t.subject}</b><span className="chip bg-navy-50 text-navy-700">{t.status}</span></div><div className="text-xs text-slate-500">{t.id}</div></div>
              ))}
            </div>
          )}

          {tab === "Profile" && (
            <form className="card grid max-w-lg gap-3 p-5" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); updateAccount({ ...a, name: String(fd.get("name")), phone: String(fd.get("phone")) }); }}>
              <label className="label" htmlFor="p-name">Name</label>
              <input id="p-name" name="name" className="input" defaultValue={a.name} required />
              <label className="label" htmlFor="p-phone">Phone</label>
              <input id="p-phone" name="phone" className="input" defaultValue={a.phone} required />
              <button className="btn-primary mt-2 w-fit">Save</button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
