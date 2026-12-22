"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { CollectionNotice } from "@/lib/collection";
import styles from "./CollectionToast.module.css";

/** Aviso corto abajo: "Guardado en tu estantería · Deshacer". Se abre con notifyCollection(). */
export default function CollectionToast() {
  const [n, setN] = useState<(CollectionNotice & { k: number }) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const router = useRouter();
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<CollectionNotice>).detail;
      if (timer.current) clearTimeout(timer.current);
      setN({ ...d, k: Date.now() });
      timer.current = setTimeout(() => setN(null), d.undo ? 7000 : 4500);
    };
    window.addEventListener("lazo:collection", on);
    return () => { window.removeEventListener("lazo:collection", on); if (timer.current) clearTimeout(timer.current); };
  }, []);
  if (!n) return null;
  return (
    <div className={styles.wrap} role="status" aria-live="polite" key={n.k}>
      <div className={styles.toast}>
        <button type="button" className={styles.msg} onClick={() => { if (n.href) { setN(null); router.push(n.href); } }} disabled={!n.href}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-2.5 0-4-1-4-2.5S9.5 2 12 7zM12 7c2.5 0 4-1 4-2.5S14.5 2 12 7z" /></svg>
          <span>{n.text}</span>
        </button>
        {n.undo && <button type="button" className={styles.undo} onClick={() => { n.undo?.(); setN(null); }}>Deshacer</button>}
      </div>
    </div>
  );
}
