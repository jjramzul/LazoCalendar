"use client";

import type { WrappedView } from "@/lib/wrapped/view";
import { parseSong } from "@/lib/wrapped/media";
import styles from "./Warm.module.css";
import { useThemeImage } from "../Theme";

/** Pantalla de carga con el regalito de Lazo, mientras llegan las fotos y la canción. */
export function Loading({ text = "Preparando tu historia…" }: { text?: string }) {
  const art = useThemeImage();
  return (
    <main className={styles.wrap} aria-busy="true" aria-live="polite">
      <div className={styles.glow} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={styles.gift} src={art("gift_red")} alt="" width={120} height={120} draggable={false} />
      <p className={styles.txt}>{text}</p>
      <div className={styles.dots} aria-hidden="true"><i /><i /><i /></div>
    </main>
  );
}

function img(src: string): Promise<void> {
  return new Promise((res) => {
    const i = new Image();
    i.onload = () => res();
    i.onerror = () => res();
    i.src = src;
  });
}

/** Descarga las fotos y calienta el reproductor de la canción. Nunca espera más de `max` ms. */
export async function warmView(view: WrappedView, max = 5000): Promise<void> {
  const srcs = [view.photoUrl, ...view.moments.map((m) => m.src), ...(view.blocks ?? []).map((b) => (b.type === "photo" ? b.src : undefined))].filter((x): x is string => !!x);
  const jobs: Promise<unknown>[] = srcs.map(img);
  const songs = [view.song?.url, ...(view.blocks ?? []).map((b) => (b.type === "song" ? b.url : undefined))].filter((x): x is string => !!x).map(parseSong).filter(Boolean);
  if (songs.some((s) => s?.kind === "spotify") && typeof document !== "undefined" && !document.querySelector('script[src*="open.spotify.com/embed/iframe-api"]')) {
    jobs.push(new Promise<void>((res) => {
      const sc = document.createElement("script");
      sc.src = "https://open.spotify.com/embed/iframe-api/v1";
      sc.async = true;
      sc.onload = () => res();
      sc.onerror = () => res();
      document.body.appendChild(sc);
    }));
  }
  await Promise.race([Promise.all(jobs), new Promise((r) => setTimeout(r, max))]);
}
