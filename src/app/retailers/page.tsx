import type { Metadata } from "next";
import { RetailersView } from "./RetailersView";

export const metadata: Metadata = { title: "Retailer network — HONEST IMPORTS" };

export default function RetailersPage() {
  return <RetailersView />;
}
