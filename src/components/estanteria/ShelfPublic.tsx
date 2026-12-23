"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getPublicShelf, type PublicShelf } from "@/lib/shelfShare";
import styles from "./ShelfPublic.module.css";

const Estanteria = dynamic(() => import("./Estanteria"), { ssr: false, loading: () => null });

/** Vista pública de una estantería compartida: solo decoración y cantidad de regalos; no se abre nada. */
export default function ShelfPublic({ code }: { code: string }) {
  const [data, setData] = useState<PublicShelf | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    void getPublicShelf(code.slice(0, 40)).then((d) => { if (alive) setData(d); });
    return () => { alive = false; };
  }, [code]);

  if (data === undefined) return <main className={styles.page} aria-busy="true" />;
  if (data === null) {
    return (
      <main className={styles.page}>
        <h1 className={styles.h1}>Esta estantería no está disponible</h1>
        <p>El link no existe o la persona dejó de compartirla.</p>
        <Link href="/" className={styles.cta}>Ir a Lazo</Link>
      </main>
    );
  }
  return <Estanteria shared={{ name: data.name ? String(data.name).slice(0, 60) : null, layout: data.layout ?? {}, gifts: Math.max(0, Math.min(500, Number(data.gifts) || 0)) }} />;
}
