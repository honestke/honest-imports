import type { Metadata } from "next";
import { ProtectionView } from "./ProtectionView";

export const metadata: Metadata = { title: "Customer protection — HONEST IMPORTS" };

export default function ProtectionPage() {
  return <ProtectionView />;
}
