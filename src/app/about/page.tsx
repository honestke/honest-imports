import Link from "next/link";
import { LogoMark } from "@/components/Logo";

export const metadata = { title: "About Us" };

const VALUES = [
  ["Honest pricing", "Every cost is shown before you pay — product, freight, duty, VAT, clearance and delivery. Estimates are labelled as estimates."],
  ["Honest condition", "Brand New, Open Box, Refurbished and Used are separate labels. A refurbished phone is never sold as new."],
  ["Honest verification", "A verified badge appears only after we've checked the source and the seller. Nothing is verified by default."],
  ["Honest sourcing", "We buy from manufacturers, authorised retailers and checked marketplace sellers in the US and UK."],
];

export default function AboutPage() {
  return (
    <div>
      <section className="bg-[#101828] py-16 text-[#fff]">
        <div className="container-x max-w-3xl">
          <LogoMark className="h-14 w-14" />
          <h1 className="mt-6 text-4xl font-extrabold tracking-tight">About HONEST IMPORTS</h1>
          <p className="mt-4 text-lg text-[#b6c5dd]">
            We make international shopping simple for customers in Kenya: find a product from the
            United States or United Kingdom, see the full price in Kenyan Shillings, choose air or
            sea freight, pay with M-Pesa and receive it locally.
          </p>
        </div>
      </section>
      <section className="container-x mt-14 max-w-5xl">
        <h2 className="h-section">What we stand for</h2>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          {VALUES.map(([t, d]) => (
            <div key={t} className="card p-6">
              <h3 className="font-bold text-navy-900">{t}</h3>
              <p className="mt-2 text-sm text-slate-600">{d}</p>
            </div>
          ))}
        </div>
        <h2 className="h-section mt-14">What we handle for you</h2>
        <ul className="mt-5 grid gap-3 text-sm text-slate-700 sm:grid-cols-2">
          {[
            "Buying from US and UK retailers on your behalf",
            "Receiving and inspecting items at our US and UK warehouses",
            "Consolidating and shipping by air or sea (LCL and FCL)",
            "Customs declaration, duties and clearance in Kenya",
            "Delivery to your door or a pickup point across all 47 counties",
            "Tracking updates from order to delivery",
          ].map((x) => (
            <li key={x} className="flex gap-2"><span className="text-gold-600">✓</span>{x}</li>
          ))}
        </ul>
        <div className="mt-12 flex gap-3">
          <Link href="/shop" className="btn-primary">Start shopping</Link>
          <Link href="/contact" className="btn-outline">Contact us</Link>
        </div>
      </section>
    </div>
  );
}
