"use client";

import { useState } from "react";
import type { QuizQ } from "@/lib/api";
import Confetti from "./Confetti";
import styles from "./Quiz.module.css";

export default function Quiz({ questions, onFinish }: { questions: QuizQ[]; onFinish?: (answers: number[]) => void }) {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const total = questions.length;
  const done = i >= total;

  if (total === 0) return null;

  if (done) {
    const msg = score === total ? "¡Perfecto!" : score >= total / 2 ? "¡Muy bien!" : "Casi casi";
    return (
      <div className={styles.wrap}>
        {score === total && <Confetti count={90} />}
        <div className={styles.kicker}>Resultado</div>
        <div className={styles.score}>{score} <span>de {total}</span></div>
        <p className={styles.msg}>{msg}</p>
        <button type="button" className={styles.again} onClick={() => { setI(0); setPicked(null); setScore(0); setAnswers([]); }}>Intentar otra vez</button>
      </div>
    );
  }

  const q = questions[i];
  const answered = picked !== null;

  function choose(idx: number) {
    if (answered) return;
    setPicked(idx);
    setAnswers((a) => [...a, idx]);
    if (idx === q.answer) setScore((s) => s + 1);
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(idx === q.answer ? 15 : [10, 40, 10]);
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.top}>
        <span className={styles.kicker}>Pregunta {i + 1} de {total}</span>
        <div className={styles.dots} aria-hidden="true">
          {questions.map((_, k) => <i key={k} className={k < i ? styles.dotDone : k === i ? styles.dotNow : undefined} />)}
        </div>
      </div>
      <h2 className={styles.q}>{q.q}</h2>
      <div className={styles.opts} role="group" aria-label="Opciones">
        {q.options.map((o, idx) => {
          const state = !answered ? "" : idx === q.answer ? styles.right : idx === picked ? styles.wrong : styles.dim;
          return (
            <button key={idx} type="button" className={`${styles.opt} ${state}`} onClick={() => choose(idx)} disabled={answered && idx !== q.answer && idx !== picked}>
              <span className={styles.letter}>{String.fromCharCode(65 + idx)}</span>
              <span className={styles.otext}>{o}</span>
              {answered && idx === q.answer && (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
              )}
            </button>
          );
        })}
      </div>
      <p role="status" className={styles.fb}>{answered ? (picked === q.answer ? "¡Correcto!" : "Ups, era la marcada en verde.") : ""}</p>
      {answered && (
        <button type="button" className={styles.next} onClick={() => { if (i + 1 === total) onFinish?.(answers); setI((n) => n + 1); setPicked(null); }}>
          {i + 1 === total ? "Ver resultado" : "Siguiente"}
        </button>
      )}
    </div>
  );
}
