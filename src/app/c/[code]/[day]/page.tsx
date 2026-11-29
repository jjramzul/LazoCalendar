import type { Viewport } from "next";
import { Suspense } from "react";
import GiftView from "@/components/GiftView";

export const viewport: Viewport = { themeColor: "#231612" };

async function Gift({ params }: { params: Promise<{ code: string; day: string }> }) {
  const { code, day } = await params;
  return <GiftView code={code} day={Number(day)} />;
}

export default function GiftPage({ params }: { params: Promise<{ code: string; day: string }> }) {
  return (
    <Suspense fallback={null}>
      <Gift params={params} />
    </Suspense>
  );
}
