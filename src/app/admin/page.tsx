import type { Metadata, Viewport } from "next";
import Admin from "@/components/Admin";

export const metadata: Metadata = { title: "Admin · Lazo", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#231612" };

export default function AdminPage() {
  return <Admin />;
}
