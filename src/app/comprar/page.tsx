import type { Viewport } from "next";
import Comprar from "@/components/Comprar";

export const viewport: Viewport = { themeColor: "#231612" };

export default function ComprarPage() {
  return <Comprar />;
}
