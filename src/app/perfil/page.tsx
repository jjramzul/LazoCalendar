import type { Viewport } from "next";
import Perfil from "@/components/Perfil";

export const viewport: Viewport = { themeColor: "#231612" };

export default function PerfilPage() {
  return <Perfil />;
}
