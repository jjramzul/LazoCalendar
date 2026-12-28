"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import styles from "./WrappedPopup.module.css";
import { useThemeImage } from "./Theme";

export const WRAPPED_POPUP_KEY = "lazo:wrapped-popup:v1";

// Solo al abrir la app (inicio o perfil) y una sola vez por navegador. Nunca en los enlaces de calendario,
// ni en el editor, ni en las respuestas, ni en el enlace de la pareja.
const showOn = (path: string) => path === "/" || path === "/perfil";

export default function WrappedPopup() {
  const img = useThemeImage();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const cta = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (!showOn(path)) return;
    try { if (localStorage.getItem(WRAPPED_POPUP_KEY)) return; } catch { /* sin almacenamiento: se muestra */ }
    const t = setTimeout(() => setOpen(true), 900);
    return () => clearTimeout(t);
  }, [path]);

  const close = () => {
    setOpen(false);
    try { localStorage.setItem(WRAPPED_POPUP_KEY, "1"); } catch { /* nada */ }
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    cta.current?.focus();
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [open]);

  if (!open) return null;
  return (
    <div className={styles.overlay} onClick={close}>
      <div className={styles.card} role="dialog" aria-modal="true" aria-labelledby="wr-title" onClick={(e) => e.stopPropagation()}>
        <button type="button" className={styles.x} onClick={close} aria-label="Cerrar">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.star} src={img("star")} alt="" />
        <p className={styles.eyebrow}>Nuevo · Cierre de año</p>
        <h2 id="wr-title" className={styles.title}>El año que vivimos</h2>
        <p className={styles.sub}>Cada «te amo», cada risa, cada recuerdo de este año, hechos una historia. Regálasela y mira cómo se emociona.</p>
        <Link ref={cta} href="/wrapped" className={styles.cta} onClick={close}>Crear el nuestro</Link>
        <button type="button" className={styles.later} onClick={close}>Ahora no</button>
      </div>
    </div>
  );
}
