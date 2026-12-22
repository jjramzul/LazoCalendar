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
import WelcomePopup from "@/components/WelcomePopup";
import TopBanners from "@/components/TopBanners";
import WrappedPopup from "@/components/WrappedPopup";
import SiteFooter from "@/components/SiteFooter";
import CollectionToast from "@/components/CollectionToast";

export const metadata: Metadata = {
  title: "Lazo — regalos que se abren día a día",
  description:
    "Crea un calendario de regalos para alguien y que los abra uno por día. Sin cuenta, sin registro.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es">
      <body>
        <Suspense fallback={null}>
          <TopBanners />
        </Suspense>
        {children}
        <SiteFooter />
        <Suspense fallback={null}>
          <WrappedPopup />
          <PromoPopup />
          <ConsentSync />
        <WelcomePopup />
        </Suspense>
        <CollectionToast />
      </body>
    </html>
  );
}
