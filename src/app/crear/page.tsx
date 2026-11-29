import type { Viewport } from "next";
import Crear from "@/components/Crear";

export const viewport: Viewport = { themeColor: "#231612" };

export default function CrearPage() {
  return <Crear />;
}
