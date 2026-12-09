import type { Viewport } from "next";
import { Suspense } from "react";
import Respuestas from "@/components/Respuestas";

export const viewport: Viewport = { themeColor: "#231612" };

async function Inner({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <Respuestas code={code} />;
}

export default function Page({ params }: { params: Promise<{ code: string }> }) {
  return (
    <Suspense fallback={null}>
      <Inner params={params} />
    </Suspense>
  );
}
