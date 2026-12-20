/** HONEST IMPORTS mark from the frontend design: blue rounded square with "H." */
export function LogoMark({ className = "h-10 w-10 text-lg" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-xl bg-brand font-black tracking-[-2px] text-[#fff] ${className}`}
    >
      H.
    </span>
  );
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="leading-none">
        <span className={`block text-sm font-extrabold tracking-[1.1px] sm:text-base ${light ? "text-[#fff]" : "text-navy-900"}`}>
          HONEST IMPORTS
        </span>
        <span className={`mt-1 hidden text-[9px] tracking-[2.1px] sm:block ${light ? "text-[#aab5c5]" : "text-slate-500"}`}>
          GLOBAL FINDS. KENYAN DELIVERY.
        </span>
      </span>
    </span>
  );
}
