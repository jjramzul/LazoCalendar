"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { getPromo, type Promo } from "@/lib/api";
import { CREAR_CALENDARIO } from "@/lib/intent";
import styles from "./TopBanners.module.css";

const SLIDE_MS = 8000;

// Franja delgada con mensajes que pasan solos. No sale al abrir un calendario (/c/...),
// ni al crear (calendario o Wrapped), ni en el enlace privado del Wrapped; sí sale al editar un calendario y en sus respuestas.
const hiddenOn = (path: string) => {
  if (path === "/crear" || path === "/wrapped" || path.startsWith("/estanteria") || path.startsWith("/e/") || path.startsWith("/wrapped/v/")) return true;
  if (path.startsWith("/c/")) return !/^\/c\/[^/]+\/(editar|respuestas)(\/|$)/.test(path);
  return false;
};

type Slide = { key: string; href: string; text: React.ReactNode; cta: string };

export default function TopBanners() {
  const path = usePathname();
  const [promo, setPromo] = useState<Promo | null>(null);
  const [i, setI] = useState(0);
  const [moved, setMoved] = useState(false);
  const [away, setAway] = useState(false);
  const hide = hiddenOn(path);

  // Al bajar, la franja se esconde (también si la página scrollea dentro de un contenedor).
  useEffect(() => {
    if (hide) return;
    const onScroll = (e: Event) => {
      const el = e.target as Element | Document;
      const y = el instanceof Element ? el.scrollTop : window.scrollY;
      if (y > 8) setAway(true);
      else if (y <= 2) setAway(false);
    };
    document.addEventListener("scroll", onScroll, true);
    return () => document.removeEventListener("scroll", onScroll, true);
  }, [hide]);

  useEffect(() => {
    if (hide) return;
    let alive = true;
    void getPromo().then((p) => alive && setPromo(p));
    return () => { alive = false; };
  }, [hide]);

  const slides: Slide[] = [
    { key: "wrapped", href: "/wrapped", text: <><b>Nuevo:</b> el Wrapped 2026 con esa persona especial</>, cta: "Crear" },
  ];
  if (promo?.active && (promo.percent ?? 0) > 0) {
    slides.push({ key: "promo", href: CREAR_CALENDARIO, text: <><b>{promo.percent}% off</b> en tu segundo calendario</>, cta: "Ver" });
  }

  useEffect(() => {
    if (hide || slides.length < 2) return;
    const t = setInterval(() => { setMoved(true); setI((v) => (v + 1) % slides.length); }, SLIDE_MS);
    return () => clearInterval(t);
  }, [hide, slides.length]);

  if (hide) return null;
  const cur = i % slides.length;
  return (
    <div className={`${styles.bar} ${away ? styles.gone : ""}`} role="region" aria-label="Novedades" aria-live="off">
      {slides.map((s, k) => (
        <Link key={s.key} href={s.href} className={`${styles.slide} ${k === cur ? `${styles.on} ${moved ? "" : styles.first}` : k === (cur + slides.length - 1) % slides.length ? styles.out : ""}`} tabIndex={k === cur ? 0 : -1} aria-hidden={k !== cur}>
          <span>{s.text}</span>
          <span className={styles.go}>{s.cta}</span>
        </Link>
      ))}
      {slides.length > 1 && (
        <div className={styles.dots} aria-hidden="true">
          {slides.map((s, k) => <i key={s.key} data-on={k === cur} />)}
        </div>
      )}
    </div>
  );
}
