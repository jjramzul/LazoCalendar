import type { Viewport } from "next";
import { Suspense } from "react";
import GiftView from "@/components/GiftView";

export const viewport: Viewport = { themeColor: "#231612" };

async function DemoGift({ params }: { params: Promise<{ code: string; day: string }> }) {
  const { code, day } = await params;
  return <GiftView code={code} day={Number(day)} demo />;
}

export default function DemoGiftPage({ params }: { params: Promise<{ code: string; day: string }> }) {
  return (
    <Suspense fallback={null}>
      <DemoGift params={params} />
    </Suspense>
  );
}
