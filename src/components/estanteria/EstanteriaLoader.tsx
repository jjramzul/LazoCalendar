"use client";

import dynamic from "next/dynamic";

const Estanteria = dynamic(() => import("./Estanteria"), { ssr: false, loading: () => null });

export default function EstanteriaLoader() {
  return <Estanteria />;
}
