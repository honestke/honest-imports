"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { shownMarkets } from "@/lib/markets";
import { useStore } from "@/lib/store";
import { CloseIcon, HeartIcon, MenuIcon, UserIcon } from "./Icons";
import { Logo } from "./Logo";

export const NAV = [
  { href: "/shop", label: "Shop all" },
  { href: "/phones", label: "Phones" },
  { href: "/shop?cat=computers", label: "Computers" },
  { href: "/shop?cat=electronics", label: "Electronics" },
  { href: "/shop?cat=gaming", label: "Gaming" },
  { href: "/shop?cat=fashion", label: "Fashion" },
  { href: "/shop?cat=home", label: "Home & living" },
  { href: "/import", label: "Shop for me" },
  { href: "/track", label: "Track order" },
  { href: "/#how", label: "How it works" },
  { href: "/about", label: "About" },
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
      <span className="pointer-events-none absolute top-1/2 left-[15px] -translate-y-1/2 text-lg text-slate-500" aria-hidden="true">⌕</span>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search phones, laptops, fashion and more…"
        aria-label="Search products"
        className={`input h-11 rounded-xl pl-[42px] ${big ? "h-12 text-base" : ""}`}
      />
    </form>
  );
}

function ThemeButton() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the theme the inline script applied before paint
    setDark(document.documentElement.classList.contains("dark"));
  }, []);
  return (
    <button
      className="grid h-[42px] w-[42px] place-items-center rounded-[11px] border border-slate-200 bg-white text-navy-900"
      title="Switch theme"
      aria-label="Switch theme"
      onClick={() => {
        const next = !document.documentElement.classList.contains("dark");
        document.documentElement.classList.toggle("dark", next);
        try {
          localStorage.setItem("hi-theme", next ? "dark" : "light");
        } catch {}
        setDark(next);
      }}
    >
      {dark ? "☀" : "☾"}
    </button>
  );
}

/** Country the customer shops for. Shown only when the owner offers more than one market. */
function MarketPicker() {
  const { settings, view, setMarket } = useStore();
  const markets = shownMarkets(settings);
  if (markets.length < 2) return null;
  return (
    <label className="flex h-[42px] items-center rounded-[11px] border border-slate-200 bg-white px-2 text-xs font-semibold text-navy-900">
      <span className="sr-only">Deliver to</span>
      <span aria-hidden="true" className="mr-1 hidden text-slate-500 sm:inline">To</span>
      <select className="bg-transparent outline-none" value={view.market?.code} onChange={(e) => setMarket(e.target.value)} aria-label="Deliver to country">
        {markets.map((m) => (
          <option key={m.code} value={m.code}>
            {m.name} · {m.currency}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Header() {
  const { cart, wishlist, hydrated, view } = useStore();
  const [open, setOpen] = useState(false);
  const count = hydrated ? cart.reduce((n, i) => n + i.qty, 0) : 0;
  const iconBtn =
    "relative hidden h-[42px] w-[42px] place-items-center rounded-[11px] border border-slate-200 bg-white text-navy-900 sm:grid";

  return (
    <header className="sticky top-0 z-40">
      <div className="bg-[#101828] px-3 py-2 text-center text-[10px] tracking-[0.2px] text-[#fff] sm:text-xs">
        Global shopping made simpler. <strong className="text-[#a9c7ff]">US &amp; UK to {view.market?.name}</strong> · Transparent
        landed pricing{view.market?.payments.includes("mpesa") ? " · M-Pesa checkout" : ""}
      </div>
      <div className="border-b border-slate-200 bg-white">
        <div className="container-x">
          <div className="flex min-h-[68px] flex-wrap items-center gap-3 py-3 sm:h-[76px] sm:flex-nowrap sm:gap-[30px] sm:py-0">
            <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
              <MenuIcon width={24} height={24} />
            </button>
            <Link href="/" aria-label="HONEST IMPORTS home" className="flex flex-1 sm:flex-none">
              <Logo priority />
            </Link>
            <div className="order-3 basis-full sm:order-none sm:basis-auto sm:flex-1">
              <SearchBox />
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2.5">
              <MarketPicker />
              <ThemeButton />
              <Link href="/account" className={iconBtn} aria-label="Account">
                <UserIcon width={18} height={18} />
              </Link>
              <Link href="/wishlist" className={iconBtn} aria-label="Wishlist">
                <HeartIcon width={18} height={18} />
                {hydrated && wishlist.length > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 rounded-full bg-brand px-1.5 text-[10px] font-bold text-[#fff]">
                    {wishlist.length}
                  </span>
                )}
              </Link>
              <Link
                href="/cart"
                className="flex h-[42px] items-center rounded-[11px] border border-slate-200 bg-white px-3 text-sm font-bold whitespace-nowrap text-navy-900"
                aria-label={`Bag, ${count} items`}
              >
                Bag <span className="ml-1.5 rounded-full bg-brand px-[7px] py-px text-[11px] text-[#fff]">{count}</span>
              </Link>
            </div>
          </div>
          <nav
            className="hidden h-11 items-center gap-[26px] overflow-x-auto text-[13px] whitespace-nowrap text-slate-500 [scrollbar-width:none] lg:flex"
            aria-label="Main"
          >
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="hover:text-brand">
                {n.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <button className="absolute inset-0 bg-[rgba(10,18,32,.52)]" onClick={() => setOpen(false)} aria-label="Close menu" />
          <div className="fade-up absolute inset-y-0 left-0 w-80 max-w-[85%] overflow-y-auto bg-white p-5">
            <div className="mb-5 flex items-center justify-between">
              <Logo className="h-10 w-auto" />
              <button onClick={() => setOpen(false)} aria-label="Close menu">
                <CloseIcon />
              </button>
            </div>
            <ul className="space-y-1">
              {[
                { href: "/", label: "Home" },
                ...NAV,
                { href: "/request", label: "Request a product" },
                { href: "/wishlist", label: "Wishlist" },
                { href: "/compare", label: "Compare" },
                { href: "/account", label: "My account" },
              ].map((n) => (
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
