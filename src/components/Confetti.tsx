"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./Confetti.module.css";

const COLORS = ["#cf3520", "#ffd36b", "#fff1e3", "#14a352", "#ff8a5c", "#f7c3a2"];

type Piece = { left: number; delay: number; dur: number; w: number; h: number; sway: number; spin: number; color: string };

/** Lluvia de confeti sobre toda la pantalla; se monta, suena una vez y se quita sola. */
export default function Confetti({ count = 70, delay = 0 }: { count?: number; delay?: number }) {
  const [pieces] = useState<Piece[]>(() =>
    Array.from({ length: count }, () => ({
      left: Math.random() * 100,
      delay: delay + Math.random() * 0.8,
      dur: 2.4 + Math.random() * 1.8,
      w: 6 + Math.random() * 7,
      h: 9 + Math.random() * 10,
      sway: (Math.random() - 0.5) * 160,
      spin: 360 + Math.random() * 720,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
    })),
  );
  const [done, setDone] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDone(true), (delay + 5.5) * 1000);
    return () => clearTimeout(t);
  }, [delay]);

  if (done || typeof document === "undefined") return null;
  return createPortal(
    <div className={styles.wrap} aria-hidden="true">
      {pieces.map((p, i) => (
        <i
          key={i}
          className={styles.p}
          style={{
            left: `${p.left}%`,
            width: p.w,
            height: p.h,
            background: p.color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.dur}s`,
            ["--sway" as string]: `${p.sway}px`,
            ["--spin" as string]: `${p.spin}deg`,
          }}
        />
      ))}
    </div>,
    document.body,
  );
}
