import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { LogoMark } from "@/components/Logo";
import { Photo, PhotoCredit } from "@/components/Photo";
import { RouteGlobe } from "@/components/RouteGlobe";

export const metadata: Metadata = {
  title: "Brand identity — HONEST IMPORTS",
  description: "The HONEST IMPORTS visual identity: logo, colours, app icon and brand in use.",
};

const LOGO = { width: 1485, height: 555 };
const ALT = "HONEST IMPORTS — Global Finds. Kenyan Delivery.";

const SWATCHES = [
  ["Ink navy", "#101828", "text-[#fff]"],
  ["Brand blue", "#155EEF", "text-[#fff]"],
  ["Deep blue", "#0B45BD", "text-[#fff]"],
  ["Route gold", "#E0A51C", "text-[#101828]"],
  ["Mist", "#E5EDFF", "text-[#101828]"],
  ["White", "#FFFFFF", "text-[#101828]"],
];

function Panel({ n, title, note, children, className = "", wide = false }: { n: number; title: string; note?: string; children: React.ReactNode; className?: string; wide?: boolean }) {
  return (
    <figure className={`fade-up ${wide ? "md:col-span-2" : ""}`}>
      <div className={`relative isolate grid min-h-[260px] place-items-center overflow-hidden rounded-[22px] border border-slate-200 p-8 ${className}`}>
        {children}
      </div>
      <figcaption className="mt-3 flex items-baseline gap-2">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-[11px] font-extrabold text-[#fff]">{n}</span>
        <span>
          <strong className="text-sm text-navy-900">{title}</strong>
          {note && <span className="block text-xs text-slate-500">{note}</span>}
        </span>
      </figcaption>
    </figure>
  );
}

const checker =
  "bg-[conic-gradient(#e5e7eb_25%,#fff_0_50%,#e5e7eb_0_75%,#fff_0)] bg-[length:22px_22px]";

export default function BrandPage() {
  return (
    <>
      <section className="relative isolate overflow-hidden bg-[#0c111b] text-[#fff]">
        <Photo k="airportNight" priority className="ken-burns -z-20 opacity-60" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(12,17,27,.55),rgba(12,17,27,.92))]" />
        <div className="container-x py-16 text-center sm:py-24">
          <span className="text-[11px] font-extrabold tracking-[2px] text-[#8eb5ff] uppercase">Visual identity</span>
          <Image src="/brand/logo-dark.png" alt={ALT} {...LOGO} priority className="mx-auto mt-6 h-auto w-full max-w-[560px]" />
          <p className="mx-auto mt-6 max-w-xl text-[15px] text-[#c7d2e5]">
            A globe-and-H emblem carried by a gold delivery arc: international reach, a parcel on its way, and a
            name that promises straight dealing.
          </p>
        </div>
        <PhotoCredit k="airportNight" className="absolute right-3 bottom-2 text-[#cbd5e1]" />
      </section>

      <section className="container-x py-12">
        <div className="grid gap-8 md:grid-cols-2">
          <Panel n={1} title="Main logo on white" note="Primary use on the website, documents and packaging." className="bg-[#fff]">
            <Image src="/brand/logo.png" alt={ALT} {...LOGO} className="h-auto w-full max-w-[420px]" />
          </Panel>
          <Panel n={2} title="Logo on dark" note="White wordmark for dark surfaces, the footer and night mode." className="bg-[#101828]">
            <Image src="/brand/logo-dark.png" alt={ALT} {...LOGO} className="h-auto w-full max-w-[420px]" />
          </Panel>
          <Panel n={3} title="Transparent logo" note="PNG with real transparency — no background box." className={checker}>
            <Image src="/brand/logo.png" alt={ALT} {...LOGO} className="h-auto w-full max-w-[420px]" />
            <a href="/brand/logo.png" download className="absolute right-3 bottom-3 rounded-lg bg-[#101828] px-3 py-1.5 text-[11px] font-bold text-[#fff]">
              Download PNG
            </a>
          </Panel>
          <Panel n={4} title="App icon" note="Emblem on a rounded square; used as the browser and home-screen icon." className="bg-[linear-gradient(135deg,#eef3ff,#f8faff)]">
            <div className="flex items-end gap-6">
              <Image src="/brand/app-icon.png" alt="HONEST IMPORTS app icon" width={512} height={512} className="h-36 w-36 rounded-[32px] shadow-[0_20px_40px_-18px_rgba(16,24,40,.45)]" />
              <Image src="/brand/app-icon.png" alt="" width={512} height={512} className="h-20 w-20 rounded-[18px] shadow-[0_12px_24px_-12px_rgba(16,24,40,.45)]" />
              <Image src="/brand/app-icon.png" alt="" width={512} height={512} className="h-11 w-11 rounded-[10px] shadow" />
            </div>
          </Panel>
          <Panel n={5} title="On international shipping photography" note="Soft navy overlay keeps the logo readable over busy scenes." className="min-h-[320px]" wide>
            <Photo k="containers" className="-z-20" sizes="(max-width: 1240px) 100vw, 1240px" />
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(11,25,60,.88),rgba(11,25,60,.55))]" />
            <Image src="/brand/logo-dark.png" alt={ALT} {...LOGO} className="h-auto w-full max-w-[520px]" />
            <PhotoCredit k="containers" className="absolute right-3 bottom-2 text-[#cbd5e1]" />
          </Panel>
          <Panel n={6} title="Animated brand presentation" note="Live globe with dotted USA → UK → Kenya routes, a plane and a parcel in motion." className="bg-[radial-gradient(circle_at_50%_40%,#17305f,#0c111b_70%)]" wide>
            <div className="grid w-full items-center gap-6 md:grid-cols-[1fr_1.1fr]">
              <RouteGlobe className="float-y mx-auto h-auto w-full max-w-[360px]" />
              <div className="text-center md:text-left">
                <LogoMark className="mx-auto h-16 w-16 md:mx-0" />
                <p className="mt-4 text-[28px] leading-tight font-extrabold tracking-[-1px] text-[#fff] sm:text-[36px]">
                  Global finds.
                  <br />
                  <span className="text-[#f6c445]">Kenyan delivery.</span>
                </p>
                <p className="mt-3 text-sm text-[#b6c5dd]">Gold = air freight · White dots = sea freight</p>
              </div>
            </div>
          </Panel>
          <Panel n={7} title="Website homepage application" note="The brand in use on the live HONEST IMPORTS homepage." className="bg-navy-50 p-4 sm:p-6" wide>
            <Link href="/" className="group block w-full overflow-hidden rounded-[14px] border border-slate-200 bg-white shadow-soft">
              <div className="flex items-center gap-1.5 border-b border-slate-200 bg-navy-50 px-3 py-2">
                {["#f87171", "#fbbf24", "#34d399"].map((c) => (
                  <span key={c} className="h-2.5 w-2.5 rounded-full" style={{ background: c }} />
                ))}
                <span className="ml-3 truncate rounded-md bg-white px-3 py-0.5 text-[11px] text-slate-500">honest-imports.vercel.app</span>
              </div>
              <div className="relative isolate overflow-hidden">
                <Photo k="sky" className="-z-20" sizes="(max-width: 1240px) 100vw, 1240px" />
                <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(100deg,rgba(255,255,255,.97),rgba(255,255,255,.9)_50%,rgba(255,255,255,.6))] dark:bg-[linear-gradient(100deg,rgba(12,17,27,.96),rgba(12,17,27,.75))]" />
                <div className="flex items-center justify-between border-b border-slate-200/70 px-5 py-3">
                  <Image src="/brand/logo.png" alt={ALT} {...LOGO} className="h-9 w-auto dark:hidden" />
                  <Image src="/brand/logo-dark.png" alt="" {...LOGO} className="hidden h-9 w-auto dark:block" />
                  <span className="rounded-lg bg-brand px-3 py-1.5 text-[11px] font-bold text-[#fff]">Bag 0</span>
                </div>
                <div className="grid items-center gap-4 px-5 py-8 sm:grid-cols-[1.2fr_.8fr] sm:px-8">
                  <div>
                    <p className="text-[28px] leading-[1.05] font-extrabold tracking-[-1.2px] text-navy-900 sm:text-[40px]">
                      Shop the World.
                      <br />
                      <span className="text-brand">We Deliver to Kenya.</span>
                    </p>
                    <div className="mt-4 flex gap-2">
                      <span className="rounded-lg bg-brand px-3 py-2 text-xs font-bold text-[#fff]">Explore Products →</span>
                      <span className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-navy-900">Import a Product</span>
                    </div>
                  </div>
                  <RouteGlobe className="mx-auto hidden h-auto w-full max-w-[220px] sm:block" />
                </div>
              </div>
              <div className="px-4 py-2 text-right text-[11px] font-bold text-brand group-hover:underline">Open the homepage →</div>
            </Link>
          </Panel>
        </div>
      </section>

      <section className="container-x pb-6">
        <h2 className="h-section">Colour palette</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {SWATCHES.map(([name, hex, text]) => (
            <div key={hex} className={`rounded-[14px] border border-slate-200 p-4 ${text}`} style={{ background: hex }}>
              <div className="h-14" />
              <strong className="block text-sm">{name}</strong>
              <span className="font-mono text-xs opacity-80">{hex}</span>
            </div>
          ))}
        </div>
        <p className="mt-6 text-xs text-slate-500">
          Typeface: Inter. Photography from Unsplash (Unsplash License), credited on each image.
        </p>
      </section>
    </>
  );
}
