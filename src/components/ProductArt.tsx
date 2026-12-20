/* eslint-disable @next/next/no-img-element -- supplier images come from arbitrary retailer CDNs */
import type { Product } from "@/lib/types";

/**
 * Product imagery. When an administrator attaches a real supplier image
 * (product.image) it is shown. Otherwise we draw a neutral line illustration
 * of the product type, so sample listings never pass off stock photos as the
 * actual item.
 */
const ART: Record<string, string> = {
  Smartphones:
    "M70 20h60a10 10 0 0 1 10 10v140a10 10 0 0 1-10 10H70a10 10 0 0 1-10-10V30a10 10 0 0 1 10-10Zm20 10h20M92 166h16M78 46h44",
  Tablets:
    "M45 35h110a10 10 0 0 1 10 10v110a10 10 0 0 1-10 10H45a10 10 0 0 1-10-10V45a10 10 0 0 1 10-10Zm50 120h10",
  Smartwatches:
    "M75 20h50l6 34H69Zm-6 126h62l-6 34H75ZM70 54h60a12 12 0 0 1 12 12v68a12 12 0 0 1-12 12H70a12 12 0 0 1-12-12V66a12 12 0 0 1 12-12Zm30 22v26l14 8",
  Watches:
    "M75 20h50l6 34H69Zm-6 126h62l-6 34H75ZM100 56a44 44 0 1 1 0 88 44 44 0 0 1 0-88Zm0 18v26l16 10",
  Televisions:
    "M20 40h160a6 6 0 0 1 6 6v96a6 6 0 0 1-6 6H20a6 6 0 0 1-6-6V46a6 6 0 0 1 6-6Zm50 108-10 24m80-24 10 24M50 172h100",
  Cameras:
    "M30 60h34l12-18h48l12 18h34a8 8 0 0 1 8 8v86a8 8 0 0 1-8 8H30a8 8 0 0 1-8-8V68a8 8 0 0 1 8-8Zm70 16a32 32 0 1 1 0 64 32 32 0 0 1 0-64Zm0 16a16 16 0 1 1 0 32 16 16 0 0 1 0-32Z",
  Audio:
    "M40 120v-20a60 60 0 0 1 120 0v20M40 116h18a6 6 0 0 1 6 6v42a6 6 0 0 1-6 6H46a6 6 0 0 1-6-6Zm120 0h-18a6 6 0 0 0-6 6v42a6 6 0 0 0 6 6h12a6 6 0 0 0 6-6Z",
  Accessories:
    "M60 40h80a10 10 0 0 1 10 10v100a10 10 0 0 1-10 10H60a10 10 0 0 1-10-10V50a10 10 0 0 1 10-10Zm20 120v20m40-20v20M80 80h40v40H80Z",
  Laptops:
    "M40 40h120a6 6 0 0 1 6 6v84H34V46a6 6 0 0 1 6-6ZM14 130h172l-10 24H24Zm72 8h28",
  MacBooks:
    "M40 40h120a6 6 0 0 1 6 6v84H34V46a6 6 0 0 1 6-6ZM14 130h172l-10 24H24Zm72 8h28",
  Desktops:
    "M50 50h100a10 10 0 0 1 10 10v80a10 10 0 0 1-10 10H50a10 10 0 0 1-10-10V60a10 10 0 0 1 10-10Zm20 70h60",
  Monitors: "M20 36h160a6 6 0 0 1 6 6v94a6 6 0 0 1-6 6H20a6 6 0 0 1-6-6V42a6 6 0 0 1 6-6Zm80 106v26m-36 6h72",
  Components:
    "M24 60h152v80H24Zm20 80v20m24-20v20m24-20v20M60 100a20 20 0 1 0 40 0 20 20 0 1 0-40 0m56 0a20 20 0 1 0 40 0 20 20 0 1 0-40 0",
  Storage: "M40 80h120a8 8 0 0 1 8 8v24a8 8 0 0 1-8 8H40a8 8 0 0 1-8-8V88a8 8 0 0 1 8-8Zm12 20h40m40 0h8",
  Networking:
    "M100 70a40 40 0 0 1 0 80 40 40 0 0 1 0-80Zm-30-20a70 70 0 0 1 60 0m-80-20a100 100 0 0 1 100 0M100 110h.01",
  PlayStation:
    "M70 20h30c20 0 30 10 30 30v100c0 20-10 30-30 30H70Zm30 0v160",
  Xbox: "M50 30h100v140H50Zm20 20h60m-30 40a20 20 0 1 1 0 40 20 20 0 0 1 0-40Z",
  Nintendo:
    "M60 50h80v100H60Zm0 0H40a10 10 0 0 0-10 10v80a10 10 0 0 0 10 10h20m80-100h20a10 10 0 0 1 10 10v80a10 10 0 0 1-10 10h-20M44 80h.01M156 110h.01",
  "Gaming PCs":
    "M30 70h140a20 20 0 0 1 20 20v20a20 20 0 0 1-20 20H30a20 20 0 0 1-20-20V90a20 20 0 0 1 20-20Zm20 30h20m-10-10v20m90-10h.01m14 0h.01",
  "Gaming Accessories":
    "M60 70h80a40 40 0 0 1 40 40 30 30 0 0 1-50 20l-10-10H80l-10 10a30 30 0 0 1-50-20 40 40 0 0 1 40-40Zm0 30h20m-10-10v20m56-10h.01m14 0h.01",
  Shoes: "M20 140V90l40-10 20 20 40 10 50 16a10 10 0 0 1 10 10v14Zm0 10h160M70 90v20m20-6v12",
  Clothing:
    "M70 30 40 46 20 80l26 14 10-16v100h88V78l10 16 26-14-20-34-30-16c-4 14-16 22-30 22S74 44 70 30Z",
  Bags: "M40 70h120l-10 100H50ZM74 70V50a26 26 0 0 1 52 0v20",
  Furniture:
    "M30 100V80a14 14 0 0 1 14-14h112a14 14 0 0 1 14 14v20M20 100h160v40H20Zm10 40v20m140-20v20M50 100v-8h100v8",
  Kitchen: "M50 70h100v90a10 10 0 0 1-10 10H60a10 10 0 0 1-10-10Zm-20 20h20m100 0h20M60 70V56h80v14m-40-14V40",
  Appliances: "M60 20h80a10 10 0 0 1 10 10v140a10 10 0 0 1-10 10H60a10 10 0 0 1-10-10V30a10 10 0 0 1 10-10Zm-10 40h100M64 40h.01",
  Decor: "M70 170h60l-8-60H78Zm30-60V80m-40 0h80L130 30H70Z",
  Lighting: "M100 20v30m-40 0h80l20 50H40Zm40 50v60m-30 10h60",
};
const FALLBACK = "M40 70 100 40l60 30v70l-60 30-60-30Zm0 0 60 30 60-30m-60 30v70";

const TINT: Record<string, string> = {
  phones: "#eef2fa",
  electronics: "#eef4f7",
  computers: "#f1f3f8",
  gaming: "#f2eff8",
  fashion: "#f8f3ec",
  home: "#f2f5ef",
};

export function ProductArt({
  product,
  className = "",
}: {
  product: Pick<Product, "image" | "subcategory" | "category" | "name" | "brand">;
  className?: string;
}) {
  if (product.image) {
    return (
      <div className={`grid place-items-center overflow-hidden bg-white ${className}`}>
        <img src={product.image} alt={product.name} className="h-full w-full object-contain p-4" loading="lazy" />
      </div>
    );
  }
  const d = ART[product.subcategory] ?? FALLBACK;
  return (
    <div
      className={`relative grid place-items-center overflow-hidden ${className}`}
      style={{ background: TINT[product.category] ?? "#f3f6fb" }}
      role="img"
      aria-label={`${product.name} (illustration)`}
    >
      <svg viewBox="0 0 200 200" className="h-3/5 w-3/5">
        <path d={d} fill="none" stroke="#1c3a66" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="absolute bottom-2 left-3 text-[10px] font-bold tracking-widest text-navy-700/60 uppercase">
        {product.brand}
      </span>
    </div>
  );
}
