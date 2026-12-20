/* eslint-disable @next/next/no-img-element -- Unsplash's CDN resizes; srcSet below */
import { PHOTOS, photoUrl, type PhotoKey } from "@/data/photos";

const WIDTHS = [640, 1080, 1600, 2200];

/** Responsive Unsplash photo (Unsplash License). Fills its positioned parent. */
export function Photo({
  k,
  className = "",
  priority = false,
  sizes = "100vw",
}: {
  k: PhotoKey;
  className?: string;
  priority?: boolean;
  sizes?: string;
}) {
  const base = photoUrl(k);
  const src = (w: number) => `${base}?auto=format&fit=crop&w=${w}&q=70`;
  return (
    <img
      src={src(1600)}
      srcSet={WIDTHS.map((w) => `${src(w)} ${w}w`).join(", ")}
      sizes={sizes}
      alt={PHOTOS[k].alt}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      decoding="async"
      className={`absolute inset-0 h-full w-full object-cover ${className}`}
    />
  );
}

export function PhotoCredit({ k, className = "" }: { k: PhotoKey; className?: string }) {
  const p = PHOTOS[k];
  return (
    <a
      href={`${p.page}?utm_source=honest_imports&utm_medium=referral`}
      target="_blank"
      rel="noreferrer"
      className={`text-[10px] opacity-70 hover:opacity-100 ${className}`}
    >
      Photo: {p.by} / Unsplash
    </a>
  );
}
