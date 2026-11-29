import type { Viewport } from "next";
import Recuperar from "@/components/Recuperar";

export const viewport: Viewport = { themeColor: "#231612" };

export default function RecuperarPage() {
  return <Recuperar />;
}
