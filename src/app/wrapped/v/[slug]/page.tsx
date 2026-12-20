import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import WrappedPublic from "@/components/wrapped/WrappedPublic";

export const metadata: Metadata = { title: "Nuestro 2026", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#120a08" };

async function Public({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <WrappedPublic slug={slug} />;
}

export default function Page({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={null}>
      <Public params={params} />
    </Suspense>
  );
}
