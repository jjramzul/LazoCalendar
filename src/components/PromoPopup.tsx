"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getPromo, money, type Promo } from "@/lib/api";
import { promoEnd, promoHoursLeft, promoKey } from "@/lib/promo";
import { usePromoCountdown } from "@/lib/usePromoCountdown";
import { CREAR_CALENDARIO } from "@/lib/intent";
import styles from "./PromoPopup.module.css";
import { WRAPPED_POPUP_KEY } from "./WrappedPopup";
import { useTheme } from "./Theme";

// Solo sale en estas páginas (inicio, perfil y el panel de edición del calendario; nunca en la vista del destinatario
// ni en el pago) y una sola vez por navegador.
const showOn = (path: string) => path === "/" || path === "/perfil" || /^\/c\/[^/]+\/editar\/?$/.test(path);

export default function PromoPopup() {
  const theme = useTheme();
  const path = usePathname();
  const [promo, setPromo] = useState<Promo | null>(null);
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState(false); // último llamado: 48 h antes del fin
  const cd = usePromoCountdown(promo);
  const cta = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (!showOn(path)) return;
    // Si el anuncio del Wrapped aún no se ha visto, sale primero ese; esta oferta espera a la próxima visita.
    try { if (!localStorage.getItem(WRAPPED_POPUP_KEY) && (path === "/" || path === "/perfil")) return; } catch { /* nada */ }
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    void getPromo().then((p) => {
      if (!alive || !p?.active) return;
      const hours = promoHoursLeft(p);
      const isLast = hours != null && hours <= 48;
      try {
        // En las últimas 48 h vuelve a salir una vez más aunque ya hayan visto el primero.
        if (localStorage.getItem(isLast ? `${promoKey(p)}:last` : promoKey(p))) return;
      } catch { /* sin almacenamiento: se muestra igual */ }
      setLast(isLast);
      setPromo(p);
      timer = setTimeout(() => alive && setOpen(true), 1100);
    });
    return () => { alive = false; clearTimeout(timer); };
  }, [path]);

  const close = () => {
    setOpen(false);
    if (!promo) return;
    try {
      localStorage.setItem(promoKey(promo), "1");
      if (last) localStorage.setItem(`${promoKey(promo)}:last`, "1");
    } catch { /* nada */ }
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    cta.current?.focus();
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open || !promo?.active) return null;
  const end = promoEnd(promo);

  return (
    <div className={styles.overlay} onClick={close}>
      <div className={styles.card} role="dialog" aria-modal="true" aria-labelledby="promo-title" onClick={(e) => e.stopPropagation()}>
        <button type="button" className={styles.x} onClick={close} aria-label="Cerrar">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
        <span className={styles.shine} aria-hidden="true" />
        <p className={styles.eyebrow}>{last ? "Último llamado" : theme.offer}</p>
        <p className={styles.big} aria-hidden="true">{promo.percent}<small>%</small></p>
        <h2 id="promo-title" className={styles.title}>{last ? `Tu ${promo.percent} % de descuento se acaba pronto` : `${promo.percent} % de descuento en tu próximo calendario`}</h2>
        <p className={styles.sub}>Regálale otro a tu mamá, a tu mejor amigo o a esa persona especial{end ? ` hasta el ${end}` : ""}.</p>
        {promo.price != null && promo.final != null && (
          <p className={styles.price}>
            <s>{money(promo.price)}</s>
            <b>{money(promo.final)}</b>
          </p>
        )}
        {cd && <p className={styles.chip}>{cd.charAt(0).toUpperCase() + cd.slice(1)}</p>}
        <Link ref={cta} href={CREAR_CALENDARIO} className={styles.cta} onClick={close}>{last ? "Aprovechar ahora" : "Quiero mi descuento"}</Link>
        <button type="button" className={styles.later} onClick={close}>Ahora no</button>
      </div>
    </div>
  );
}
