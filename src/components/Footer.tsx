import Link from "next/link";
import { Logo } from "./Logo";

const cols: { title: string; links: [string, string][] }[] = [
  {
    title: "Explore",
    links: [
      ["/shop", "Shop all"],
      ["/phones", "Phones & tech"],
      ["/shop?cat=fashion", "Fashion"],
      ["/shop?condition=Refurbished", "Refurbished"],
      ["/import", "Shop for me"],
    ],
  },
  {
    title: "Customer care",
    links: [
      ["/#how", "How it works"],
      ["/#faq", "Shipping options & FAQs"],
      ["/track", "Order tracking"],
      ["/retailers", "Retailer network"],
      ["/protection", "Customer protection"],
      ["/request", "Request a product"],
      ["/contact", "Contact us"],
    ],
  },
];

export function Footer() {
  return (
    <footer className="mt-14 bg-[#101828] pt-[42px] pb-6 text-[#e5eaf2]">
      <div className="container-x">
        <div className="grid grid-cols-2 gap-[30px] md:grid-cols-[2fr_1fr_1fr_1fr]">
          <div className="col-span-2 md:col-span-1">
            <Link href="/" aria-label="HONEST IMPORTS home">
              <Logo light className="h-16 w-auto" />
            </Link>
            <p className="mt-3 max-w-xs text-xs text-[#aab5c5]">
              Bringing the products you love closer to home. Shop across borders with more clarity and confidence.
            </p>
          </div>
          {cols.map((c) => (
            <div key={c.title}>
              <h4 className="mb-3 text-xs font-bold">{c.title}</h4>
              {c.links.map(([href, label]) => (
                <Link key={href} href={href} className="my-2 block text-xs text-[#aab5c5] hover:text-[#fff]">
                  {label}
                </Link>
              ))}
            </div>
          ))}
          <div>
            <h4 className="mb-3 text-xs font-bold">Our routes</h4>
            <p className="my-2 text-xs text-[#aab5c5]">United States → Kenya</p>
            <p className="my-2 text-xs text-[#aab5c5]">United Kingdom → Kenya</p>
            <p className="my-2 text-xs text-[#aab5c5]">Payments: M-Pesa</p>
            <Link href="/brand" className="my-2 block text-xs text-[#aab5c5] hover:text-[#fff]">Brand identity</Link>
            <Link href="/admin" className="my-2 block text-xs text-[#aab5c5] hover:text-[#fff]">Staff dashboard</Link>
          </div>
        </div>
        <div className="mt-[30px] flex flex-col justify-between gap-[15px] border-t border-[#293548] pt-[18px] text-[11px] text-[#8c9bb0] sm:flex-row">
          <span>© 2026 HONEST IMPORTS. All rights reserved.</span>
          <span>Prices are as last checked with each retailer · Final landed costs confirmed before payment.</span>
        </div>
      </div>
    </footer>
  );
}
