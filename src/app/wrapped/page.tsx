import type { Metadata, Viewport } from "next";
import WrappedCreate from "@/components/wrapped/WrappedCreate";

export const metadata: Metadata = { title: "Crea tu Wrapped con esa persona especial · Lazo", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#231612" };

export default function Page() {
  return <WrappedCreate />;
}
