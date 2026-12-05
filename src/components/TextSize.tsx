"use client";

import { TEXT_SCALES } from "@/lib/api";
import styles from "./TextSize.module.css";

type Props = { value: number; onChange: (v: number) => void; disabled?: boolean };

/** Selector de tamaño de letra con vista previa, pensado para quien lo lee de cerca (abuelos, mamá…). */
export default function TextSize({ value, onChange, disabled }: Props) {
  const cur = TEXT_SCALES[value === 1 || value === 2 ? value : 0];
  return (
    <div className={styles.wrap}>
      <div className={styles.seg} role="radiogroup" aria-label="Tamaño de letra">
        {TEXT_SCALES.map((t) => (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={value === t.id}
            disabled={disabled}
            className={`${styles.opt} ${value === t.id ? styles.on : ""}`}
            onClick={() => onChange(t.id)}
          >
            <span style={{ fontSize: 14 + t.id * 5, fontWeight: 700, lineHeight: 1 }}>Aa</span>
            <small>{t.label}</small>
          </button>
        ))}
      </div>
      <p className={styles.preview} style={{ fontSize: 16.5 * cur.body }}>
        Así se verán los mensajes de tus regalos.
      </p>
    </div>
  );
}
