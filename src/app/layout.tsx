import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import "@fontsource/mountains-of-christmas/400.css";
import "@fontsource/mountains-of-christmas/700.css";
import "@fontsource/baloo-2/400.css";
import "@fontsource/baloo-2/500.css";
import "@fontsource/baloo-2/600.css";
import "@fontsource/baloo-2/700.css";
import "@fontsource/baloo-2/800.css";
import "./globals.css";
import PromoPopup from "@/components/PromoPopup";
import ConsentSync from "@/components/ConsentSync";

export const metadata: Metadata = {
  title: "Lazo — regalos que se abren día a día",
  description:
    "Crea un calendario de regalos para alguien y que los abra uno por día. Sin cuenta, sin registro.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#231612",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es">
      <body>
        {children}
        <Suspense fallback={null}>
          <PromoPopup />
          <ConsentSync />
        </Suspense>
      </body>
    </html>
  );
}
