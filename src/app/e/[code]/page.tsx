import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import ShelfPublic from "@/components/estanteria/ShelfPublic";

export const metadata: Metadata = { title: "Estantería · Lazo", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#231612", width: "device-width", initialScale: 1, viewportFit: "cover" };

async function Shelf({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <ShelfPublic code={code} />;
}

export default function Page({ params }: { params: Promise<{ code: string }> }) {
  return (
    <Suspense fallback={null}>
      <Shelf params={params} />
    </Suspense>
  );
}
