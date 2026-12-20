import Link from "next/link";
import { Logo } from "./Logo";

const cols = [
  {
    title: "Shop",
    links: [
      ["/shop", "Shop All"],
      ["/phones", "New & Verified Phones"],
      ["/shop?condition=Refurbished", "Refurbished Electronics"],
      ["/shop?country=US", "From the USA"],
      ["/shop?country=UK", "From the UK"],
    ],
  },
  {
    title: "Services",
    links: [
      ["/import", "Import Anything"],
      ["/request", "Request a Product"],
      ["/track", "Track My Order"],
      ["/#shipping", "Air vs Sea Freight"],
    ],
  },
  {
    title: "Company",
    links: [
      ["/about", "About Us"],
      ["/contact", "Contact"],
      ["/#faq", "FAQs"],
      ["/admin", "Staff dashboard"],
    ],
  },
];

export function Footer() {
  return (
    <footer className="mt-20 bg-navy-950 text-navy-100">
      <div className="container-x grid gap-10 py-14 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <Logo light />
          <p className="mt-4 max-w-xs text-sm text-slate-400">
            International shopping, product sourcing and import logistics from the United States and
            United Kingdom to Kenya.
          </p>
          <p className="mt-4 text-xs text-slate-500">
            Prices shown are estimates until your order is confirmed. Sample catalogue listings use
            illustrative supplier prices and are labelled as such.
          </p>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <h3 className="text-xs font-bold tracking-widest text-gold-500 uppercase">{c.title}</h3>
            <ul className="mt-4 space-y-2 text-sm">
              {c.links.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="text-slate-300 hover:text-white">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-col justify-between gap-2 py-5 text-xs text-slate-500 sm:flex-row">
          <span>© 2026 HONEST IMPORTS. Nairobi, Kenya.</span>
          <span>Pay with M-Pesa · Air &amp; Sea Freight · Customs handled</span>
        </div>
      </div>
    </footer>
  );
}
