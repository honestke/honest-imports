"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useStore, type SourceFilter } from "@/lib/store";
import { CartIcon, CloseIcon, HeartIcon, MenuIcon, SearchIcon, UserIcon } from "./Icons";
import { Logo } from "./Logo";

export const NAV = [
  { href: "/", label: "Home" },
  { href: "/shop", label: "Shop All" },
  { href: "/phones", label: "New & Verified Phones" },
  { href: "/shop?cat=electronics", label: "Electronics" },
  { href: "/shop?cat=computers", label: "Computers" },
  { href: "/shop?cat=gaming", label: "Gaming" },
  { href: "/shop?cat=fashion", label: "Fashion" },
  { href: "/shop?cat=home", label: "Home & Living" },
  { href: "/import", label: "Import Anything" },
  { href: "/track", label: "Track My Order" },
  { href: "/about", label: "About Us" },
  { href: "/contact", label: "Contact" },
];

export function SearchBox({ big = false, onDone }: { big?: boolean; onDone?: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  return (
    <form
      role="search"
      className="relative w-full"
      onSubmit={(e) => {
        e.preventDefault();
        router.push(`/shop?q=${encodeURIComponent(q.trim())}`);
        onDone?.();
      }}
    >
      <SearchIcon className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search by product, brand, model or category"
        aria-label="Search products"
        className={`input pl-10 ${big ? "py-3.5 text-base" : ""}`}
      />
    </form>
  );
}

export function Header() {
  const { cart, wishlist, source, set, account, hydrated } = useStore();
  const [open, setOpen] = useState(false);
  const count = hydrated ? cart.reduce((n, i) => n + i.qty, 0) : 0;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="bg-navy-900 text-[12px] text-navy-100">
        <div className="container-x flex h-8 items-center justify-between">
          <span>US &amp; UK products · Prices in KSh · Air &amp; sea freight to Kenya</span>
          <Link href="/request" className="hidden font-semibold text-gold-500 hover:underline sm:inline">
            Can&apos;t find it? Request a product →
          </Link>
        </div>
      </div>
      <div className="container-x flex h-16 items-center gap-2 sm:gap-4">
        <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
          <MenuIcon width={24} height={24} />
        </button>
        <Link href="/" aria-label="HONEST IMPORTS home" className="shrink-0">
          <Logo />
        </Link>
        <div className="hidden flex-1 md:block">
          <SearchBox />
        </div>
        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <label className="sr-only" htmlFor="source">
            Product source country
          </label>
          <select
            id="source"
            value={source}
            onChange={(e) => set("source", e.target.value as SourceFilter)}
            className="hidden rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm font-semibold text-navy-900 sm:block"
          >
            <option value="ALL">US + UK</option>
            <option value="US">United States</option>
            <option value="UK">United Kingdom</option>
          </select>
          <Link href="/account" className="rounded-lg p-1.5 hover:bg-navy-50 sm:p-2" aria-label="Account">
            <UserIcon />
            <span className="sr-only">{account ? account.name : "Sign in"}</span>
          </Link>
          <Link href="/wishlist" className="relative rounded-lg p-1.5 hover:bg-navy-50 sm:p-2" aria-label="Wishlist">
            <HeartIcon />
            {hydrated && wishlist.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-gold-500 px-1 text-[10px] font-bold text-navy-950">
                {wishlist.length}
              </span>
            )}
          </Link>
          <Link href="/cart" className="relative rounded-lg p-1.5 hover:bg-navy-50 sm:p-2" aria-label={`Cart, ${count} items`}>
            <CartIcon />
            {count > 0 && (
              <span className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-navy-900 px-1 text-[10px] font-bold text-white">
                {count}
              </span>
            )}
          </Link>
        </div>
      </div>
      <div className="container-x pb-3 md:hidden">
        <SearchBox />
      </div>
      <nav className="hidden border-t border-slate-100 lg:block" aria-label="Main">
        <ul className="container-x flex h-11 items-center gap-4 overflow-x-auto text-[13px] font-semibold whitespace-nowrap text-slate-700 [scrollbar-width:none] xl:gap-6">
          {NAV.map((n) => (
            <li key={n.href}>
              <Link
                href={n.href}
                className={`hover:text-navy-900 ${n.href === "/import" ? "text-gold-600" : ""}`}
              >
                {n.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <button className="absolute inset-0 bg-navy-950/50" onClick={() => setOpen(false)} aria-label="Close menu" />
          <div className="fade-up absolute inset-y-0 left-0 w-80 max-w-[85%] overflow-y-auto bg-white p-5">
            <div className="mb-5 flex items-center justify-between">
              <Logo />
              <button onClick={() => setOpen(false)} aria-label="Close menu">
                <CloseIcon />
              </button>
            </div>
            <select
              value={source}
              onChange={(e) => set("source", e.target.value as SourceFilter)}
              className="input mb-4"
              aria-label="Product source country"
            >
              <option value="ALL">US + UK</option>
              <option value="US">United States</option>
              <option value="UK">United Kingdom</option>
            </select>
            <ul className="space-y-1">
              {[...NAV, { href: "/request", label: "Request a Product" }, { href: "/account", label: "My Account" }].map((n) => (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    onClick={() => setOpen(false)}
                    className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-navy-900 hover:bg-navy-50"
                  >
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </header>
  );
}
