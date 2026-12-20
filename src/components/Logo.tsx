/**
 * HONEST IMPORTS mark: a globe whose equator is a gold trade route ending in
 * an arrow pointing home — "shop globally, receive locally".
 */
export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <rect width="48" height="48" rx="11" fill="#0b1b33" />
      <circle cx="24" cy="24" r="13" fill="none" stroke="#e6ecf5" strokeWidth="2" />
      <ellipse cx="24" cy="24" rx="5.5" ry="13" fill="none" stroke="#e6ecf5" strokeWidth="1.5" opacity=".7" />
      <path d="M11.5 19.5h25M11.5 28.5h25" stroke="#e6ecf5" strokeWidth="1.5" opacity=".7" />
      <path
        d="M7 30c6-9 18-13 31-9"
        fill="none"
        stroke="#c9a227"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M34.5 16.8 39.6 21.3 33.4 23.6" fill="none" stroke="#c9a227" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2 sm:gap-2.5">
      <LogoMark className="h-8 w-8 sm:h-9 sm:w-9" />
      <span className="leading-none">
        <span
          className={`block text-[13px] font-extrabold tracking-[0.08em] sm:text-[15px] sm:tracking-[0.14em] ${light ? "text-white" : "text-navy-900"}`}
        >
          HONEST IMPORTS
        </span>
        <span className={`mt-1 block text-[10px] font-medium tracking-wide ${light ? "text-gold-500" : "text-gold-600"}`}>
          Shop Globally. Receive Locally.
        </span>
      </span>
    </span>
  );
}
