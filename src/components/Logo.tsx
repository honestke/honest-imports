import Image from "next/image";

/** Emblem only: globe, "H" and parcel. */
export function LogoMark({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <Image
      src="/brand/mark.png"
      alt=""
      aria-hidden="true"
      width={512}
      height={512}
      className={`shrink-0 object-contain ${className}`}
    />
  );
}

/**
 * Full HONEST IMPORTS logo. Navy lettering on light surfaces; white lettering
 * on dark surfaces (`light` forces the dark-background version, e.g. footer).
 */
export function Logo({ light = false, className = "h-12 w-auto sm:h-[60px]", priority = false }: { light?: boolean; className?: string; priority?: boolean }) {
  const alt = "HONEST IMPORTS — Global Finds. Kenyan Delivery.";
  const common = { width: 1485, height: 555, priority, sizes: "(max-width: 640px) 120px, 160px" };
  if (light) return <Image src="/brand/logo-dark.png" alt={alt} {...common} className={className} />;
  return (
    <>
      <Image src="/brand/logo.png" alt={alt} {...common} className={`${className} dark:hidden`} />
      <Image src="/brand/logo-dark.png" {...common} alt="" aria-hidden="true" className={`${className} hidden dark:block`} />
    </>
  );
}
