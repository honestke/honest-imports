import type { Availability, Condition, Country, Product } from "@/lib/types";
import { ShieldIcon } from "./Icons";

const COND: Record<Condition, string> = {
  "Brand New": "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  "Open Box": "bg-sky-50 text-sky-700 ring-1 ring-sky-200",
  Refurbished: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
  Used: "bg-slate-100 text-slate-700 ring-1 ring-slate-300",
};

export const ConditionBadge = ({ c }: { c: Condition }) => (
  <span className={`chip ${COND[c]}`}>{c}</span>
);

export const Flag = ({ c }: { c: Country }) => (
  <span className="chip bg-white text-slate-700 ring-1 ring-slate-200">
    {c === "US" ? "USA" : "UK"}
  </span>
);

const AVAIL: Record<Availability, string> = {
  "In Stock": "text-emerald-700",
  Limited: "text-amber-700",
  "On Request": "text-sky-700",
  Unavailable: "text-red-700",
};
export const AvailabilityText = ({ a }: { a: Availability }) => (
  <span className={`text-xs font-semibold ${AVAIL[a]}`}>● {a}</span>
);

/** The verified badge appears only when an administrator has recorded a check. */
export function VerificationBadge({ p, full = false }: { p: Product; full?: boolean }) {
  if (p.verifiedAt) {
    return (
      <span className="chip bg-navy-900 text-white" title={`Source and seller checked ${p.verifiedAt}`}>
        <ShieldIcon width={12} height={12} /> Verified · {p.sellerType}
      </span>
    );
  }
  if (!full) return null;
  return (
    <span className="chip bg-slate-100 text-slate-600 ring-1 ring-slate-200" title="Not yet checked by our team">
      {p.sellerType} · verification pending
    </span>
  );
}

export const SampleTag = () => (
  <span
    className="chip bg-gold-100 text-gold-600 ring-1 ring-gold-500/30"
    title="Illustrative sample listing — supplier price is not a live retailer price"
  >
    Sample price
  </span>
);
