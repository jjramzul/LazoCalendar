import type { Viewport } from "next";
import { Suspense } from "react";
import Editor from "@/components/Editor";

export const viewport: Viewport = { themeColor: "#231612" };

async function Inner({ params }: { params: Promise<{ code: string; day: string }> }) {
  const { code, day } = await params;
  return <Editor code={code} day={Number(day)} />;
}

export default function Page({ params }: { params: Promise<{ code: string; day: string }> }) {
  return (
    <Suspense fallback={null}>
      <Inner params={params} />
    </Suspense>
  );
}
