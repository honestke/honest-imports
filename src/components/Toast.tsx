"use client";

import { useStore } from "@/lib/store";

export function Toast() {
  const { toast } = useStore();
  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-none fixed bottom-[22px] left-1/2 z-50 -translate-x-1/2 rounded-xl bg-[#101828] px-[18px] py-3 text-[13px] text-[#fff] shadow-soft transition-all duration-250 ${
        toast ? "translate-y-0 opacity-100" : "translate-y-5 opacity-0"
      }`}
    >
      {toast}
    </div>
  );
}
