"use client";

import Link from "next/link";
import styles from "./StepsBar.module.css";

const ITEMS = ["Tu calendario", "Tus regalos", "Compartir"];

function Check() {
  return <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
}

/** Pasos de crear un calendario: Tu calendario · Tus regalos · Compartir. Con `go` los pasos se pueden tocar; con `back` sale un botón de volver a la altura de los pasos. */
export default function StepsBar({ at, back, go }: { at: 0 | 1 | 2; back?: string; go?: Partial<Record<0 | 1 | 2, () => void>> }) {
  return (
    <ol className={styles.steps} aria-label="Pasos para crear tu calendario">
      {back && (
        <li className={styles.back}>
          <Link href={back} aria-label="Volver">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          </Link>
        </li>
      )}
      {ITEMS.map((t, i) => {
        const fn = go?.[i as 0 | 1 | 2];
        return (
          <li key={t} data-on={i === at} data-done={i < at} data-link={fn ? true : undefined} aria-current={i === at ? "step" : undefined}
            role={fn ? "button" : undefined} tabIndex={fn ? 0 : undefined}
            onClick={fn} onKeyDown={fn ? (e) => { if (e.key === "Enter") fn(); } : undefined}>
            <b>{i < at ? <Check /> : i + 1}</b><span>{t}</span>
          </li>
        );
      })}
    </ol>
  );
}
