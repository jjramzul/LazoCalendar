"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import SlideToAct from "./SlideToAct";
import { supabase } from "@/lib/supabase";
import styles from "./Home.module.css";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function clean(raw: string) {
  return raw
    .toUpperCase()
    .split("")
    .filter((c) => ALPHABET.includes(c))
    .join("")
    .slice(0, 8);
}

function pretty(code: string) {
  return code.length > 4 ? `${code.slice(0, 4)} ${code.slice(4)}` : code;
}

export default function Home() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [shake, setShake] = useState(false);

  function onComplete() {
    if (code.length !== 8) {
      setError("Escribe tu código de 8 caracteres");
      setShake(true);
      setTimeout(() => setShake(false), 450);
      return false;
    }
    // El mismo código de 8 caracteres puede ser de un calendario o de un Wrapped: la base de datos dice cuál.
    void supabase.rpc("resolve_code", { p_code: code }).then(({ data }) => {
      router.push(data === "wrapped" ? `/wrapped/v/${code}` : `/c/${code}`);
    });
  }

  return (
    <main className={styles.page}>
      <div className={styles.glow} aria-hidden="true" />
      <header className={styles.header}>
        <Link href="/" className={styles.logo} aria-label="Lazo, ir al inicio">Lazo</Link>
        <Link href="/perfil" className={styles.account} aria-label="Tu cuenta">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6.2 9.6C6.2 5.8 8.6 3 12 3c2.2 0 3.9.9 5 2.5" />
            <circle cx="19" cy="5.6" r="1.7" />
            <path d="M5 10h14" />
            <path d="M7 10v3.4c0 4 2.2 6.6 5 6.6s5-2.6 5-6.6V10" />
            <path d="M9.4 15c1.4-.9 3.8-.9 5.2 0" />
            <path d="M9.6 12.6h.01M14.4 12.6h.01" />
          </svg>
        </Link>
      </header>
      <div className={styles.hero} aria-hidden="true">
        {/* eslint-disable @next/next/no-img-element */}
        <img className={styles.tree} src="/3d/tree.png" alt="" />
        <img className={styles.star} src="/3d/star.png" alt="" />
        <img className={styles.cane} src="/3d/cane.png" alt="" />
        <img className={styles.ball} src="/3d/ball.png" alt="" />
        <img className={styles.giftL} src="/3d/gift_red.png" alt="" />
        <img className={styles.giftR} src="/3d/gift_green.png" alt="" />
        <i className={styles.sp1} />
        <i className={styles.sp2} />
        <i className={styles.sp3} />
      </div>

      <section className={styles.body}>
        <h1 className={styles.title}>¡Hora de abrir regalos!</h1>

        <label className={`${styles.field} ${shake ? styles.shake : ""}`}>
          <input
            inputMode="text"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="NX7K 3FQ9"
            value={pretty(code)}
            aria-label="Código de regalo"
            aria-invalid={!!error}
            onChange={(e) => {
              setCode(clean(e.target.value));
              setError("");
            }}
          />
        </label>
        <p role="alert" className={styles.error}>
          {error}
        </p>

        <div className={`${styles.slide} ${code.length > 0 ? styles.slideOn : ""}`} aria-hidden={code.length === 0}>
          <div className={styles.slideIn}>
            <SlideToAct label="Desliza para abrir" onComplete={onComplete} />
          </div>
        </div>

        <Link href="/crear" className={styles.create}>
          Crea tu propio calendario de regalos
        </Link>
        <Link href="/wrapped" className={styles.wrapCard}>
          <img src="/3d/star.png" alt="" />
          <span>
            <b>Cierra el año con el Wrapped de esa persona especial</b>
            <small>Todo lo que vivieron este año, en una historia</small>
          </span>
        </Link>
        <p className={styles.legal}>
          <Link href="/terminos">Términos</Link> · <Link href="/privacidad">Privacidad</Link>
        </p>
      </section>
    </main>
  );
}
