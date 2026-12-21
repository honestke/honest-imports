/* eslint-disable @next/next/no-img-element -- supplier images come from arbitrary retailer CDNs; Unsplash resizes its own */
import { repPhoto, repPhotoUrl } from "@/data/productPhotos";
import type { Product } from "@/lib/types";

/**
 * Product photo. A supplier photo (product.image) is shown when one is
 * attached; otherwise a representative photo of the product type, labelled
 * as such so it is never mistaken for the exact item.
 */
export function ProductArt({
  product,
  className = "",
  label = true,
  sizes = "(max-width: 640px) 50vw, 300px",
}: {
  product: Pick<Product, "id" | "image" | "category" | "name">;
  className?: string;
  label?: boolean;
  sizes?: string;
}) {
  if (product.image) {
    return (
      <div className={`grid place-items-center overflow-hidden bg-[#fff] ${className}`}>
        <img
          src={product.image}
          alt={product.name}
          className="art h-full w-full object-contain p-4 transition-transform duration-300"
          loading="lazy"
        />
      </div>
    );
  }
  const r = repPhoto(product);
  return (
    <div className={`relative overflow-hidden bg-navy-50 ${className}`}>
      <img
        src={repPhotoUrl(r.id, 800)}
        srcSet={[400, 800, 1200].map((w) => `${repPhotoUrl(r.id, w)} ${w}w`).join(", ")}
        sizes={sizes}
        alt={`Representative photo for ${product.name}`}
        className="art absolute inset-0 h-full w-full object-cover transition-transform duration-300"
        loading="lazy"
        decoding="async"
      />
      {label && (
        <span className="absolute bottom-2 left-2 rounded-md bg-[#101828]/70 px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-[#fff] backdrop-blur-sm">
          Representative photo
        </span>
      )}
    </div>
  );
}
