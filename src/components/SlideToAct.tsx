"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import styles from "./SlideToAct.module.css";

const KNOB = 52;
const PAD = 5;
const THRESHOLD = 0.6;
const GAIN = 1.45; // la perilla avanza más rápido que el dedo
const FLICK_V = 0.6; // px/ms: un empujón rápido también abre
const FLICK_MIN = 0.25;

type Props = {
  label: string;
  /** Devuelve false para que el botón regrese al inicio (por ejemplo, si falta algo). */
  onComplete: () => boolean | void | Promise<boolean | void>;
  /** Color del icono sobre la perilla crema. */
  ink?: string;
  /** Progreso 0..1 del deslizamiento (se llama en cada movimiento, sin re-render). */
  onProgress?: (p: number, animate: boolean) => void;
};

/**
 * Deslizador: mueve el DOM directamente en cada pointermove (sin re-render),
 * así sigue al dedo sin retraso. Soporta touch, mouse y teclado.
 */
export default function SlideToAct({ label, onComplete, ink = "rgb(var(--slide-ink-c))", onProgress }: Props) {
  const track = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ id: number; px: number; x0: number; t: number; v: number } | null>(null);
  const pos = useRef(0);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const maxX = () => Math.max((track.current?.clientWidth ?? 300) - KNOB - PAD * 2, 1);

  function paint(x: number, animate: boolean) {
    pos.current = x;
    const t = track.current;
    const k = knob.current;
    if (!t || !k) return;
    k.style.transition = animate ? "transform .35s cubic-bezier(.2,.8,.2,1)" : "none";
    k.style.transform = `translate3d(${x}px,0,0)`;
    t.style.setProperty("--x", `${x}px`);
    const pr = Math.min(x / maxX(), 1);
    t.style.setProperty("--p", String(pr));
    onProgress?.(pr, animate);
  }

  // Al montar, al volver a mostrarse la pantalla (Next conserva el estado al navegar atrás)
  // o al restaurar desde bfcache, el deslizador vuelve siempre al inicio y listo para usar.
  useEffect(() => {
    const reset = () => {
      drag.current = null;
      busyRef.current = false;
      setBusy(false);
      paint(0, false);
    };
    reset();
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function finish() {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    paint(maxX(), true);
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(15);
    const result = await onComplete();
    if (result === false) {
      paint(0, true);
      busyRef.current = false;
      setBusy(false);
    }
  }

  function onDown(e: PointerEvent<HTMLButtonElement>) {
    if (busyRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, px: e.clientX, x0: pos.current, t: e.timeStamp, v: 0 };
  }

  function onMove(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const raw = d.x0 + (e.clientX - d.px) * GAIN;
    const next = Math.min(Math.max(raw, 0), maxX());
    const dt = Math.max(e.timeStamp - d.t, 1);
    d.v = 0.6 * d.v + 0.4 * ((next - pos.current) / dt);
    d.t = e.timeStamp;
    paint(next, false);
  }

  function onUp(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    const flick = d.v > FLICK_V && pos.current > maxX() * FLICK_MIN;
    if (pos.current >= maxX() * THRESHOLD || flick) void finish();
    else paint(0, true);
  }

  function onKey(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key === "Enter" || e.key === " " || e.key === "ArrowRight") {
      e.preventDefault();
      void finish();
    }
  }

  return (
    <div ref={track} className={styles.track} style={{ ["--ink" as string]: ink }}>
      <div className={styles.fill} aria-hidden="true" />
      <span className={styles.label}>{label}</span>
      <span className={styles.chevrons} aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <button
        ref={knob}
        type="button"
        className={styles.knob}
        aria-label={label}
        aria-busy={busy}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={onKey}
        onContextMenu={(e) => e.preventDefault()}
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M5 6l6 6-6 6M12 6l6 6-6 6" />
        </svg>
      </button>
    </div>
  );
}
