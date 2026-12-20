/* eslint-disable @next/next/no-img-element -- supplier images come from arbitrary retailer CDNs */
import type { Product } from "@/lib/types";

/**
 * Product imagery. A real supplier photo (product.image) is shown when an
 * administrator attaches one; otherwise a product-type emoji, as in the
 * frontend design, so sample listings never pass off stock photos as the item.
 */
const ART: Record<string, string> = {
  Smartphones: "📱",
  Tablets: "📲",
  Smartwatches: "⌚",
  Watches: "⌚",
  Televisions: "📺",
  Cameras: "📷",
  Audio: "🎧",
  Accessories: "🔋",
  Laptops: "💻",
  MacBooks: "💻",
  Desktops: "🖥️",
  Monitors: "🖥️",
  Components: "🧩",
  Storage: "💾",
  Networking: "📡",
  PlayStation: "🎮",
  Xbox: "🎮",
  Nintendo: "🕹️",
  "Gaming PCs": "🕹️",
  "Gaming Accessories": "🎮",
  Shoes: "👟",
  Clothing: "🧥",
  Bags: "👜",
  Furniture: "🛋️",
  Kitchen: "🍳",
  Appliances: "🧹",
  Decor: "🏺",
  Lighting: "💡",
};

export function productEmoji(p: Pick<Product, "subcategory">) {
  return ART[p.subcategory] ?? "📦";
}

export function ProductArt({
  product,
  className = "",
  size = "text-[76px]",
}: {
  product: Pick<Product, "image" | "subcategory" | "category" | "name" | "brand">;
  className?: string;
  size?: string;
}) {
  if (product.image) {
    return (
      <div className={`grid place-items-center overflow-hidden bg-[#fff] ${className}`}>
        <img src={product.image} alt={product.name} className="h-full w-full object-contain p-4" loading="lazy" />
      </div>
    );
  }
  return (
    <div className={`relative grid place-items-center overflow-hidden bg-navy-50 ${className}`} role="img" aria-label={product.name}>
      <span className={`art leading-none drop-shadow-[0_14px_12px_rgba(0,0,0,.12)] transition-transform duration-200 ${size}`} aria-hidden="true">
        {productEmoji(product)}
      </span>
    </div>
  );
}
