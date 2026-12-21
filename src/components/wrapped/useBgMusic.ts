"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const LEVEL = 0.5; // volumen de la música de fondo
const FADE_IN = 3; // segundos: entra despacio
const FADE_OUT = 0.9;

type Ctx = typeof AudioContext;

/**
 * Música de fondo del Wrapped. El navegador solo deja sonar después de un toque, así que `start()`
 * se llama desde el primer toque de la persona. Los fundidos usan Web Audio (en iPhone el volumen
 * normal de un <audio> no se puede cambiar por código).
 */
export function useBgMusic(src: string | undefined, duck: boolean) {
  const [muted, setMuted] = useState(false);
  const el = useRef<HTMLAudioElement | null>(null);
  const ctx = useRef<AudioContext | null>(null);
  const gain = useRef<GainNode | null>(null);
  const started = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const want = useRef(true); // debe sonar ahora (no silenciada, no en una pantalla con su propio sonido, pestaña visible)

  const ramp = useCallback((to: number, secs: number) => {
    const c = ctx.current, g = gain.current;
    if (c && g) {
      g.gain.cancelScheduledValues(c.currentTime);
      g.gain.setValueAtTime(g.gain.value, c.currentTime);
      g.gain.linearRampToValueAtTime(to, c.currentTime + secs);
    } else if (el.current) {
      el.current.volume = to; // respaldo (en iPhone no cambia, pero tampoco rompe)
    }
  }, []);

  const apply = useCallback(() => {
    const a = el.current;
    if (!a || !started.current) return;
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (want.current) {
      void ctx.current?.resume();
      if (a.paused) { if (!gain.current) a.volume = 0; void a.play().catch(() => { /* sin permiso: se reintenta en el siguiente toque */ }); }
      ramp(LEVEL, FADE_IN);
    } else {
      ramp(0, FADE_OUT);
      timer.current = setTimeout(() => { if (!want.current) a.pause(); }, FADE_OUT * 1000 + 80);
    }
  }, [ramp]);

  const start = useCallback(() => {
    if (!src || started.current) return;
    started.current = true;
    const a = new Audio(src);
    a.loop = true;
    a.preload = "auto";
    a.crossOrigin = "anonymous";
    el.current = a;
    try {
      const AC: Ctx | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: Ctx }).webkitAudioContext;
      if (AC) {
        const c = new AC();
        const g = c.createGain();
        g.gain.value = 0;
        c.createMediaElementSource(a).connect(g).connect(c.destination);
        ctx.current = c; gain.current = g;
      }
    } catch { ctx.current = null; gain.current = null; }
    if (!gain.current) a.volume = 0;
    void ctx.current?.resume();
    void a.play().catch(() => { started.current = false; });
    want.current = !muted && !duck && !document.hidden;
    apply();
  }, [src, muted, duck, apply]);

  useEffect(() => {
    want.current = !muted && !duck && !document.hidden;
    apply();
  }, [muted, duck, apply]);

  useEffect(() => {
    const onVis = () => { want.current = !muted && !duck && !document.hidden; apply(); };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [muted, duck, apply]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
    el.current?.pause();
    void ctx.current?.close().catch(() => { /* ya cerrado */ });
    el.current = null; ctx.current = null; gain.current = null; started.current = false;
  }, []);

  return { muted, toggle: () => setMuted((m) => !m), start, enabled: !!src };
}
