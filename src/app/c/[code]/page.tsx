import type { Viewport } from "next";
import { Suspense } from "react";
import CalendarView from "@/components/CalendarView";

export const viewport: Viewport = { themeColor: "#231612" };

async function Calendar({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <CalendarView code={code} />;
}

export default function CalendarPage({ params }: { params: Promise<{ code: string }> }) {
  return (
    <Suspense fallback={null}>
      <Calendar params={params} />
    </Suspense>
  );
}
