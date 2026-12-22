import type { Metadata, Viewport } from "next";
import EstanteriaLoader from "@/components/estanteria/EstanteriaLoader";

export const metadata: Metadata = { title: "Mi estantería · Lazo", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#231612", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function EstanteriaPage() {
  return <EstanteriaLoader />;
}
