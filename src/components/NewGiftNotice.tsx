"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { countUnseen } from "@/lib/collection";
import styles from "./NewGiftNotice.module.css";
import { useThemeImage } from "./Theme";

/** Aviso en el Inicio: hay regalos nuevos en la estantería que todavía no ha mirado. */
export default function NewGiftNotice() {
  const img = useThemeImage();
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    void countUnseen().then((c) => { if (alive) setN(c); });
    return () => { alive = false; };
  }, []);
  if (n < 1) return null;
  return (
    <Link href="/estanteria" className={styles.card}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={img("gift_red")} alt="" />
      <span>
        <b>{n === 1 ? "Tienes un regalo nuevo en tu estantería" : `Tienes ${n} regalos nuevos en tu estantería`}</b>
        <small>Toca para verlos</small>
      </span>
    </Link>
  );
}
