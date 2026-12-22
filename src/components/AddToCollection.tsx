"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { isSaved, saveWithNotice, setSkipped, type NewItem } from "@/lib/collection";
import styles from "./AddToCollection.module.css";

/** Botón bonito "Añadir a mi colección": al final de un regalo de día o de un calendario. */
export default function AddToCollection({ item, label = "Añadir a mi colección" }: { item: NewItem; label?: string }) {
  const [st, setSt] = useState<"idle" | "saving" | "saved" | "login">("idle");
  useEffect(() => {
    let alive = true;
    void isSaved(item.kind, item.ref, item.position).then((v) => { if (alive && v) setSt("saved"); });
    return () => { alive = false; };
  }, [item.kind, item.ref, item.position]);

  async function add() {
    if (st === "saving" || st === "saved") return;
    setSt("saving");
    setSkipped(item.kind, item.ref, false);
    const r = await saveWithNotice(item, false);
    setSt(r.status === "saved" || r.status === "exists" ? "saved" : r.status === "login" ? "login" : "idle");
  }

  if (st === "saved") {
    return (
      <Link href="/estanteria" className={`${styles.btn} ${styles.done}`}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        <span>En tu colección · Ver estantería</span>
      </Link>
    );
  }
  return (
    <button type="button" className={styles.btn} onClick={() => void add()} disabled={st === "saving"}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-2.5 0-4-1-4-2.5S9.5 2 12 7zM12 7c2.5 0 4-1 4-2.5S14.5 2 12 7z" /></svg>
      <span>{st === "saving" ? "Guardando…" : st === "login" ? "Crea tu cuenta gratis para guardarlo" : label}</span>
    </button>
  );
}
