import type { Viewport } from "next";
import { Suspense } from "react";
import Crear from "@/components/Crear";

export const viewport: Viewport = { themeColor: "#231612" };

export default function CrearPage() {
  return <Suspense><Crear /></Suspense>;
}
