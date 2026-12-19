"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import styles from "./CreatorOpinion.module.css";

// Una sola pregunta de opinión, solo para quien crea el calendario (se usa en el panel y en el perfil, nunca en la vista de quien lo recibe).
// Se muestra una vez por dispositivo: justo después de compartir el link o al ver la primera reacción.
// Responder o cerrar cuentan igual: no se vuelve a preguntar.

export type OpinionTrigger = "share" | "reaction";

const ASKED_KEY = "lazo:opinion:asked";
const QUESTION = "Del 0 al 10, ¿qué tan probable es que le recomiendes Lazo a un amigo?";

function alreadyAsked(): boolean {
  try {
    return localStorage.getItem(ASKED_KEY) === "1";
  } catch {
    return true; // sin localStorage no podemos garantizar que sea una sola vez: mejor no preguntar
  }
}

function markAsked() {
  try {
    localStorage.setItem(ASKED_KEY, "1");
  } catch {}
}

export default function CreatorOpinion({ code, password, trigger }: { code: string; password: string | null; trigger: OpinionTrigger | null }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [from, setFrom] = useState<OpinionTrigger>("share");

  useEffect(() => {
    if (!trigger || open || done || alreadyAsked()) return;
    // Pequeña pausa: que primero vea el "¡Copiado!" o la reacción.
    const t = setTimeout(() => {
      if (alreadyAsked()) return;
      markAsked();
      setFrom(trigger);
      setOpen(true);
    }, 1200);
    return () => clearTimeout(t);
  }, [trigger, open, done]);

  function send(score: number | null) {
    void supabase
      .rpc("submit_feedback", { p_code: code, p_password: password, p_trigger: from, p_score: score })
      .then(() => {}, () => {});
  }

  function answer(score: number) {
    send(score);
    setDone(true);
    setTimeout(() => setOpen(false), 1600);
  }

  function close() {
    if (!done) send(null);
    setOpen(false);
    setDone(true);
  }

  if (!open) return null;

  return (
    <div className={styles.sheet} role="dialog" aria-label="Tu opinión sobre Lazo">
      <button type="button" className={styles.x} onClick={close} aria-label="Cerrar">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
      {done ? (
        <p className={styles.thanks} role="status">¡Gracias! Lo leo personalmente.</p>
      ) : (
        <>
          <p className={styles.q}>{QUESTION}</p>
          <div className={styles.scale}>
            {Array.from({ length: 11 }, (_, n) => (
              <button key={n} type="button" className={styles.n} onClick={() => answer(n)} aria-label={`${n} de 10`}>{n}</button>
            ))}
          </div>
          <div className={styles.ends}><span>Nada probable</span><span>Muy probable</span></div>
        </>
      )}
    </div>
  );
}
