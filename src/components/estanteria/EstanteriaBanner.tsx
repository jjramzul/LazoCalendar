"use client";

import Link from "next/link";
import { useCallback } from "react";
import styles from "./EstanteriaBanner.module.css";
import { useThemeImage } from "../Theme";

/** Acceso a la estantería desde el perfil: la colección de regalos que te dan. */
export default function EstanteriaBanner() {
  const art = useThemeImage();
  // Mide el texto de la etiqueta para que el hueco del borde deje el mismo aire a ambos lados.
  const measure = useCallback((el: HTMLElement | null) => {
    const card = el?.parentElement;
    if (!el || !card) return;
    const fit = () => card.style.setProperty("--hole", `${Math.ceil(el.getBoundingClientRect().width) + 16}px`);
    fit();
    void document.fonts?.ready.then(fit);
  }, []);
  return (
    <Link href="/estanteria" className={styles.card}>
      <em className={styles.tag} ref={measure}>Tu colección</em>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={art("gift_red")} alt="" width={44} height={44} draggable={false} />
      <span>
        <b>Aquí viven los regalos que te dan</b>
        <small>Colecciónalos y míralos crecer en tu estantería</small>
      </span>
    </Link>
  );
}
