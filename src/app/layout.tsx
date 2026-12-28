import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import "@fontsource/mountains-of-christmas/400.css";
import "@fontsource/mountains-of-christmas/700.css";
import "@fontsource/baloo-2/400.css";
import "@fontsource/baloo-2/500.css";
import "@fontsource/baloo-2/600.css";
import "@fontsource/baloo-2/700.css";
import "@fontsource/baloo-2/800.css";
import "./themes.css";
import "./globals.css";
import PromoPopup from "@/components/PromoPopup";
import ConsentSync from "@/components/ConsentSync";
import WelcomePopup from "@/components/WelcomePopup";
import TopBanners from "@/components/TopBanners";
import WrappedPopup from "@/components/WrappedPopup";
import SiteFooter from "@/components/SiteFooter";
import CollectionToast from "@/components/CollectionToast";
import { ThemeProvider, ThemeSync } from "@/components/Theme";
import { getActiveTheme } from "@/lib/activeTheme";
import { themeBootScript } from "@/lib/themeStore";

export const metadata: Metadata = {
  title: "Lazo · regalos que se abren día a día",
  description:
    "Crea un calendario de regalos para alguien y que los abra uno por día. Sin cuenta, sin registro.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const active = await getActiveTheme();
  return (
    <html lang="es" data-theme={active} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
        <ThemeProvider active={active}>
        <Suspense fallback={null}>
          <ThemeSync />
        </Suspense>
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
        </ThemeProvider>
      </body>
    </html>
  );
}
