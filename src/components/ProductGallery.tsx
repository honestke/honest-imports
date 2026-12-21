"use client";
/* eslint-disable @next/next/no-img-element -- supplier images come from arbitrary retailer CDNs */

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { Product } from "@/lib/types";
import { repPhoto } from "@/data/productPhotos";
import { CloseIcon, InfoIcon, SearchIcon } from "./Icons";
import { ProductArt } from "./ProductArt";

export function productImages(p: Pick<Product, "image" | "images">) {
  return [...new Set([p.image, ...(p.images ?? [])].filter((x): x is string => !!x))];
}

/**
 * Supplier photo gallery: large image with hover zoom, thumbnails, and a
 * full-screen viewer (click, arrow keys, Esc). With no supplier photos yet it
 * shows the illustration and says so, rather than borrowing stock photos.
 */
export function ProductGallery({ p }: { p: Product }) {
  const imgs = productImages(p);
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const [open, setOpen] = useState(false);
  const n = imgs.length;
  const go = useCallback((d: number) => setI((x) => (x + d + n) % n), [n]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, go]);

  if (n === 0) {
    return (
      <div>
        <ProductArt
          product={p}
          sizes="(max-width: 1024px) 100vw, 640px"
          className="aspect-square rounded-[26px] border border-slate-200"
        />
        <p className="mt-3 flex gap-2 rounded-xl bg-navy-50 px-3 py-2.5 text-xs text-slate-600">
          <InfoIcon width={16} height={16} className="mt-px shrink-0 text-brand" />
          <span>
            <b className="text-navy-900">Representative photo of this type of product, not the exact listing.</b>{" "}
            Photos of the exact item from {p.retailer} are added when the listing is checked against the retailer.{" "}
            <a href={repPhoto(p).page} target="_blank" rel="noreferrer" className="underline">
              Photo via Unsplash
            </a>
          </span>
        </p>
      </div>
    );
  }

  const cur = imgs[Math.min(i, n - 1)];
  return (
    <div>
      <div
        className="group relative aspect-square cursor-zoom-in overflow-hidden rounded-[26px] border border-slate-200 bg-[#fff]"
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
        }}
        onMouseLeave={() => setZoom(null)}
        onClick={() => setOpen(true)}
        role="button"
        tabIndex={0}
        aria-label="Open full-screen photo viewer"
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setOpen(true)}
      >
        <img
          key={cur}
          src={cur}
          alt={`${p.name} — photo ${i + 1} of ${n}`}
          className="fade-up h-full w-full object-contain p-6 transition-transform duration-200 ease-out"
          style={zoom ? { transform: "scale(2)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
        />
        <span className="pointer-events-none absolute right-3 bottom-3 rounded-full bg-[#101828]/70 px-2.5 py-1 text-[11px] font-semibold text-[#fff] opacity-0 transition group-hover:opacity-100">
          <SearchIcon width={12} height={12} className="mr-1 inline" />Click to enlarge
        </span>
        {n > 1 && (
          <>
            <GalleryArrow dir={-1} onClick={(e) => { e.stopPropagation(); go(-1); }} />
            <GalleryArrow dir={1} onClick={(e) => { e.stopPropagation(); go(1); }} />
          </>
        )}
      </div>

      {n > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Product photos">
          {imgs.map((src, k) => (
            <button
              key={src}
              role="tab"
              aria-selected={k === i}
              aria-label={`Photo ${k + 1}`}
              onClick={() => setI(k)}
              className={`h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl border-2 bg-[#fff] p-1 transition ${
                k === i ? "border-brand" : "border-slate-200 opacity-70 hover:opacity-100"
              }`}
            >
              <img src={src} alt="" className="h-full w-full object-contain" loading="lazy" />
            </button>
          ))}
        </div>
      )}
      <p className="mt-2 text-[11px] text-slate-500">Photos supplied by {p.retailer}.</p>

      {open && createPortal(
        <div className="fixed inset-0 z-[100] flex flex-col bg-[#0c111b]/95" role="dialog" aria-modal="true" aria-label={`${p.name} photos`}>
          <div className="flex items-center justify-between px-4 py-3 text-sm text-[#e5eaf2]">
            <span>
              {p.name} · {i + 1} / {n}
            </span>
            <button onClick={() => setOpen(false)} className="rounded-lg px-3 py-1.5 hover:bg-[#ffffff1a]" aria-label="Close">
              <CloseIcon />
            </button>
          </div>
          <div className="relative flex-1">
            <img src={cur} alt={`${p.name} — photo ${i + 1} of ${n}`} className="absolute inset-0 m-auto max-h-full max-w-full object-contain p-4" />
            {n > 1 && (
              <>
                <GalleryArrow dir={-1} onClick={() => go(-1)} big />
                <GalleryArrow dir={1} onClick={() => go(1)} big />
              </>
            )}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

function GalleryArrow({ dir, onClick, big = false }: { dir: 1 | -1; onClick: (e: React.MouseEvent) => void; big?: boolean }) {
  return (
    <button
      onClick={onClick}
      aria-label={dir === 1 ? "Next photo" : "Previous photo"}
      className={`absolute top-1/2 -translate-y-1/2 ${dir === 1 ? "right-3" : "left-3"} grid place-items-center rounded-full bg-[#fff]/90 font-bold text-[#101828] shadow transition hover:scale-105 ${
        big ? "h-12 w-12 text-xl" : "h-9 w-9 opacity-0 group-hover:opacity-100 focus:opacity-100"
      }`}
    >
      {dir === 1 ? "›" : "‹"}
    </button>
  );
}
