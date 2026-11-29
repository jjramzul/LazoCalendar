import type { Viewport } from "next";
import { Suspense } from "react";
import CalendarView from "@/components/CalendarView";

export const viewport: Viewport = { themeColor: "#231612" };

async function Demo({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <CalendarView code={code} demo />;
}

export default function DemoPage({ params }: { params: Promise<{ code: string }> }) {
  return (
    <Suspense fallback={null}>
      <Demo params={params} />
    </Suspense>
  );
}
