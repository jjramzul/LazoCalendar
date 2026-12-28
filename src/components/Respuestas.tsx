"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { adminGet, clearPw, getSavedPw, KIND_LABEL, timeAgo, type Admin, type AdminGift } from "@/lib/api";
import { storageUrl } from "@/lib/supabase";
import styles from "./Respuestas.module.css";

const LABEL: Record<string, string> = { heart: "Me encantó", smile: "Me hizo reír", spark: "Qué lindo", drop: "Me emocionó", msg: "Te escribió", reply: "Respondió" };
const ICON: Record<string, string> = {
  heart: "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z",
  smile: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.5 14a4 4 0 0 0 7 0M9 9.5h.01M15 9.5h.01",
  spark: "M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z",
  drop: "M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z",
  msg: "M4 5h16v11H9l-5 4z",
};
const isVideo = (m: string) => /\.(mp4|mov|webm)$/i.test(m);

export default function Respuestas({ code }: { code: string }) {
  const router = useRouter();
  const [a, setA] = useState<Admin | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");

  const load = useCallback(async () => {
    const r = await adminGet(code, getSavedPw(code));
    if (r.error === "bad_password" || r.error === "not_found" || r.error === "locked") {
      clearPw(code);
      return router.replace(`/c/${code}`);
    }
    if (!r.data) return setState("error");
    setA(r.data);
    setState("ok");
  }, [code, router]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  if (state === "loading") return <main className={styles.page} aria-busy="true" data-bg="calendar" />;
  if (state === "error" || !a)
    return (
      <main className={styles.page} data-bg="calendar">
        <h1 className={styles.h1}>Algo falló</h1>
        <p className={styles.sub}>No pude cargar las respuestas. Revisa tu conexión.</p>
      </main>
    );

  const now = new Date(a.server_now).getTime();
  const withData = a.gifts.filter((g) => g.reactions.length > 0 || (g.quiz_results?.length ?? 0) > 0).sort((x, y) => y.position - x.position);
  const nReact = a.gifts.reduce((n, g) => n + g.reactions.filter((r) => r.icon !== "reply" && !r.media).length, 0);
  const nFiles = a.gifts.reduce((n, g) => n + g.reactions.filter((r) => r.icon === "reply").length, 0);
  const nQuiz = a.gifts.reduce((n, g) => n + (g.quiz_results?.length ?? 0), 0);

  return (
    <main className={styles.page} data-bg="calendar">
      <div className={styles.top}>
        <Link href={`/c/${code}/editar`} className={styles.round} aria-label="Volver al panel">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </Link>
        <span className={styles.pill}>{a.to_name ? `De ${a.to_name}` : "Respuestas"}</span>
      </div>
      <h1 className={styles.h1}>Respuestas</h1>
      <p className={styles.sub}>Todo lo que ha dejado quien recibe {a.type === "unico" ? "tu regalo" : "tu calendario"}.</p>

      <div className={styles.stats}>
        <div><b>{nReact}</b><span>Reacciones y mensajes</span></div>
        <div><b>{nFiles}</b><span>Respuestas a retos</span></div>
        <div><b>{nQuiz}</b><span>Intentos de quiz</span></div>
      </div>

      {withData.length === 0 && <p className={styles.empty}>Aún no hay respuestas. Cuando abra un regalo y reaccione, responda un reto o resuelva un quiz, lo verás aquí.</p>}

      {withData.map((g) => <GiftCard key={g.position} g={g} now={now} />)}
    </main>
  );
}

function GiftCard({ g, now }: { g: AdminGift; now: number }) {
  const reacts = g.reactions.filter((r) => r.icon !== "reply");
  const replies = g.reactions.filter((r) => r.icon === "reply");
  const quiz = g.quiz_results ?? [];
  return (
    <section className={styles.card}>
      <div className={styles.cardHead}>
        <div className={styles.n}>{g.position}</div>
        <div style={{ minWidth: 0 }}>
          <div className={styles.cardT}>{g.title || "Sin título"}</div>
          <div className={styles.cardS}>{KIND_LABEL[g.kind]}</div>
        </div>
      </div>

      {reacts.map((r, i) => (
        <div key={`r${i}`} className={styles.item}>
          <div className={styles.ico}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICON[r.icon] ?? ICON.heart} /></svg>
          </div>
          <div className={styles.txt}>
            <b>{LABEL[r.icon] ?? r.icon}</b>
            {r.message ? <span>“{r.message}”</span> : null}
            <small>{timeAgo(r.created_at, now)}</small>
          </div>
        </div>
      ))}

      {replies.map((r, i) => (
        <div key={`p${i}`} className={styles.item}>
          {r.media ? (
            <a href={storageUrl(r.media)} target="_blank" rel="noopener noreferrer" className={styles.thumb} aria-label={isVideo(r.media) ? "Abrir video" : "Abrir foto"}>
              {isVideo(r.media) ? <span>▶</span> : <img src={storageUrl(r.media)} alt="Respuesta" loading="lazy" />}
            </a>
          ) : (
            <div className={styles.ico}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 21V4M5 4h11l-2 4 2 4H5" /></svg>
            </div>
          )}
          <div className={styles.txt}>
            <b>Respondió al reto</b>
            {r.message ? <span>“{r.message}”</span> : null}
            {r.media && <small><a href={storageUrl(r.media)} target="_blank" rel="noopener noreferrer">Abrir {isVideo(r.media) ? "video" : "foto"}</a> · {timeAgo(r.created_at, now)}</small>}
            {!r.media && <small>{timeAgo(r.created_at, now)}</small>}
          </div>
        </div>
      ))}

      {quiz.map((r, i) => (
        <details key={`q${i}`} className={styles.quiz}>
          <summary>
            <span className={styles.score}>{r.score}<i>/{r.total}</i></span>
            <span className={styles.txt}><b>{r.score === r.total ? "¡Perfecto!" : r.score >= r.total / 2 ? "Muy bien" : "Casi casi"}</b><small>{timeAgo(r.at, now)}{i === 0 && quiz.length > 1 ? " · último intento" : ""}</small></span>
          </summary>
          <ol>
            {(g.content.quiz ?? []).map((q, k) => {
              const pick = r.answers[k];
              const ok = pick === q.answer;
              return (
                <li key={k} className={ok ? styles.ok : styles.bad}>
                  <span>{q.q}</span>
                  <small>{ok ? "✓" : "✗"} {q.options[pick] ?? "Sin respuesta"}{ok ? "" : ` · Correcta: ${q.options[q.answer]}`}</small>
                </li>
              );
            })}
          </ol>
        </details>
      ))}
    </section>
  );
}
