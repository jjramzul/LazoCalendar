"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { myCalendars } from "@/lib/api";
import { CREAR_CALENDARIO, CREAR_UNICO, startNewCalendar } from "@/lib/intent";
import { supabase } from "@/lib/supabase";
import type { ThemeImage } from "@/lib/themes";
import page from "./Crear.module.css";
import styles from "./Elegir.module.css";
import { useAppTheme, useThemeImage } from "./Theme";

type Option = { id: "calendario" | "wrapped" | "unico"; title: string; text: string; art: ThemeImage[]; href?: string };
// Sin `href`, la tarjeta se ve pero todavía no se puede elegir.
const OPTIONS: Option[] = [
  { id: "calendario", title: "Un regalo cada día", text: "Un calendario con una sorpresa diaria, hasta llegar a la fecha especial.", art: ["gift_green", "gift_cream", "gift_red"], href: CREAR_CALENDARIO },
  { id: "wrapped", title: "Su año en una historia", text: "Un Wrapped con su chat, sus fotos y sus mejores momentos.", art: ["star"], href: "/wrapped?desde=crear" },
  { id: "unico", title: "Una sola sorpresa", text: "Un único regalo, para cuando con uno basta.", art: ["gift_red"], href: CREAR_UNICO },
];

/** Pantalla anterior a los pasos: qué se quiere regalar. La opción ligada al estilo de la app sale primero y resaltada. */
export default function Elegir() {
  const img = useThemeImage();
  const first = useAppTheme().gift === "wrapped" ? "wrapped" : "calendario";
  const options = [...OPTIONS.filter((o) => o.id === first), ...OPTIONS.filter((o) => o.id !== first)];

  // Solo se anuncia si la cuenta aún tiene su gratis (o si nadie ha entrado).
  const [free, setFree] = useState(false);
  useEffect(() => {
    let alive = true;
    void supabase.auth.getSession().then(async ({ data }) => {
      const v = data.session ? !!(await myCalendars())?.free_available : true;
      if (alive) setFree(v);
    });
    return () => { alive = false; };
  }, []);

  return (
    <main className={page.page} data-bg="dark">
      <div className={page.top}>
        <Link href="/" className={page.round} aria-label="Volver">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </Link>
      </div>
      <h1 className={`${page.h1} ${styles.h1}`}>¿Qué quieres regalar?</h1>
      <ul className={styles.list}>
        {options.map((o) => {
          const inside = (
            <>
              <span className={styles.art} data-n={o.art.length} aria-hidden="true">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {o.art.map((a) => <img key={a} src={img(a)} alt="" />)}
              </span>
              <span className={styles.body}>
                {!o.href && <em className={styles.soon}>Próximamente</em>}
                <b>{o.title}</b>
                <small>{o.text}</small>
              </span>
            </>
          );
          return (
            <li key={o.id}>
              {o.href ? (
                <Link href={o.href} className={`${styles.card} ${o.id === first ? styles.first : ""}`} onClick={o.id === "calendario" ? startNewCalendar : undefined}>
                  {inside}
                  <svg className={styles.go} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
                </Link>
              ) : (
                <div className={`${styles.card} ${styles.off}`}>{inside}</div>
              )}
            </li>
          );
        })}
      </ul>
      {free && <p className={styles.gift}><b>Tu primer regalo es gratis</b> Uno por cuenta, el que tú elijas.</p>}
    </main>
  );
}
