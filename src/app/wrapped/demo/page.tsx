import type { Metadata, Viewport } from "next";
import Stories from "@/components/wrapped/Stories";
import { DEMO_VIEW, toPreview } from "@/lib/wrapped/view";

export const metadata: Metadata = { title: "Wrapped · demo", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#120a08" };

// Demo con datos de ejemplo. ?pagado=1 muestra la versión completa, sin marca de agua.
export default async function Page({ searchParams }: { searchParams: Promise<{ pagado?: string }> }) {
  const { pagado } = await searchParams;
  const view = pagado ? { ...DEMO_VIEW, mode: "full" as const } : toPreview(DEMO_VIEW);
  return <Stories view={view} />;
}
