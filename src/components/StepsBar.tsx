"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./StepsBar.module.css";

type Step = 0 | 1 | 2;
const ITEMS = ["Tu calendario", "Tus regalos", "Compartir"];
const SINGLE = ["Datos", "El regalo", "Compartir"];

function Check() {
  return <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
}
export const BackIcon = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>;

/** Barra de progreso de crear (calendario, regalo único y Wrapped): volver a la izquierda, los pasos numerados y la barra debajo. Los pasos con `go` se pueden tocar. */
export function StepsProgress({ items, at, label, back, go, flush }: { flush?: boolean; items: string[]; at: Step; label: string; back?: ReactNode; go?: Partial<Record<Step, () => void>> }) {
  return (
    <div className={`${styles.wrap} ${flush ? styles.flush : ""}`}>
      {back && <div className={styles.back}>{back}</div>}
      <ol className={styles.steps} data-at={at} aria-label={label}>
        {items.map((t, i) => {
          const fn = go?.[i as Step];
          const inside = <><b>{i < at ? <Check /> : i + 1}</b><span>{t}</span></>;
          return (
            <li key={t} data-on={i === at} data-done={i < at} aria-current={i === at ? "step" : undefined}>
              {fn ? <button type="button" onClick={fn}>{inside}</button> : <div>{inside}</div>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Pasos de crear un calendario o un regalo único. Con `back` sale el botón de volver. */
export default function StepsBar({ at, back, go, single = false }: { single?: boolean; at: Step; back?: string; go?: Partial<Record<Step, () => void>> }) {
  return (
    <StepsProgress items={single ? SINGLE : ITEMS} at={at} go={go} label={single ? "Pasos para crear tu regalo" : "Pasos para crear tu calendario"}
      back={back && <Link href={back} aria-label="Volver"><BackIcon /></Link>} />
  );
}
