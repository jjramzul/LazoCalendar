import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import WrappedOwner from "@/components/wrapped/WrappedOwner";

export const metadata: Metadata = { title: "Tu Wrapped · Lazo", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#120a08" };

async function Owner({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <WrappedOwner id={id} />;
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <Owner params={params} />
    </Suspense>
  );
}
