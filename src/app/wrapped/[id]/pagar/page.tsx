import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import WrappedCheckout from "@/components/wrapped/WrappedCheckout";

export const metadata: Metadata = { title: "Desbloquea tu Wrapped · Lazo", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#120a08" };

async function Checkout({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <WrappedCheckout id={id} />;
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <Checkout params={params} />
    </Suspense>
  );
}
