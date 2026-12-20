"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import styles from "./WrappedBanner.module.css";

const KEY = "lazo:wrapped-banner-day";
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

/** Banner del Wrapped para el perfil. Sale siempre. Al cerrarlo se esconde por hoy. */
export default function WrappedBanner() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    try { if (localStorage.getItem(KEY) === today()) return; } catch { /* se muestra */ }
    const t = setTimeout(() => setShow(true), 0);
    return () => clearTimeout(t);
  }, []);

  if (!show) return null;
  return (
    <aside className={styles.card} aria-label="Wrapped 2026">
      <button type="button" className={styles.x} aria-label="Cerrar" onClick={() => { setShow(false); try { localStorage.setItem(KEY, today()); } catch { /* nada */ } }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={styles.gift} src="/3d/gift_red.png" alt="" width={84} height={84} draggable={false} />
      <div className={styles.eyebrow}>Nuevo · Wrapped 2026</div>
      <h3 className={styles.title}>Un resumen del año para esa persona especial</h3>
      <p className={styles.sub}>Sube tu chat de WhatsApp y armamos una historia con sus números, sus «te amo» y sus recuerdos. Se la compartes con un enlace privado.</p>
      <ul className={styles.pills}>
        <li>Se lee en tu teléfono</li>
        <li>Vista previa gratis</li>
        <li>Pago único</li>
      </ul>
      <Link href="/wrapped" className={styles.cta}>Crear mi Wrapped</Link>
      <p className={styles.note}>Tu chat nunca se sube a Lazo.</p>
    </aside>
  );
}
