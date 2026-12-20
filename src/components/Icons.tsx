import type { SVGProps } from "react";

const base = (d: string) =>
  function Icon(props: SVGProps<SVGSVGElement>) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        width={20}
        height={20}
        aria-hidden="true"
        {...props}
      >
        <path d={d} />
      </svg>
    );
  };

export const SearchIcon = base("M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm10 2-4.35-4.35");
export const CartIcon = base(
  "M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2M10 21h.01M17 21h.01",
);
export const HeartIcon = base(
  "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8Z",
);
export const UserIcon = base("M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z");
export const MenuIcon = base("M4 6h16M4 12h16M4 18h16");
export const CloseIcon = base("M18 6 6 18M6 6l12 12");
export const PlaneIcon = base(
  "M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2Z",
);
export const ShipIcon = base(
  "M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1 .6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1M19.4 18 21 12H3l1.6 6M12 12V3M8 7h8v5H8Z",
);
export const CheckIcon = base("M20 6 9 17l-5-5");
export const ShieldIcon = base("M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Zm-3-10 2 2 4-4");
export const LinkIcon = base(
  "M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7",
);
export const TruckIcon = base(
  "M10 17h4V5H2v12h3m5 0a2 2 0 1 1-4 0m4 0a2 2 0 1 0-4 0m14 0h2v-3.3a1 1 0 0 0-.2-.6l-3.5-4.4a1 1 0 0 0-.8-.4H14v8.7m6 0a2 2 0 1 1-4 0m4 0a2 2 0 1 0-4 0",
);
export const PinIcon = base("M12 22s7-6.3 7-12a7 7 0 1 0-14 0c0 5.7 7 12 7 12Zm0-9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z");
export const ChevronIcon = base("m9 18 6-6-6-6");
export const InfoIcon = base("M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-6v-4m0-4h.01");
export const TrashIcon = base("M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14");
