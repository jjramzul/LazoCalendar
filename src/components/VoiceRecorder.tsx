"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./VoiceRecorder.module.css";

/** Duración máxima de una nota de voz grabada en la app. */
export const VOICE_MAX_SECONDS = 120;

function pickMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  for (const m of ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"]) {
    if (MediaRecorder.isTypeSupported(m)) return m;
  }
  return "";
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export default function VoiceRecorder({ disabled, onRecorded }: { disabled?: boolean; onRecorded: (file: File) => void }) {
  const [rec, setRec] = useState(false);
  const [secs, setSecs] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const mr = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const tick = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const cancelled = useRef(false);

  function cleanup() {
    clearInterval(tick.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }

  useEffect(() => () => { cancelled.current = true; try { if (mr.current?.state === "recording") mr.current.stop(); } catch {} cleanup(); }, []);

  async function start() {
    setErr(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setErr("Este navegador no puede grabar. Sube un archivo de audio.");
      return;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = s;
      const mime = pickMime();
      const r = new MediaRecorder(s, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 64000 });
      chunks.current = [];
      cancelled.current = false;
      r.ondataavailable = (e) => { if (e.data.size > 0) chunks.current.push(e.data); };
      r.onstop = () => {
        const wasCancelled = cancelled.current;
        cleanup();
        setRec(false);
        if (wasCancelled) return;
        const type = (r.mimeType || mime || "audio/webm").split(";")[0];
        const blob = new Blob(chunks.current, { type });
        if (blob.size < 1500) { setErr("No se escuchó nada. Inténtalo de nuevo."); return; }
        const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
        onRecorded(new File([blob], `nota.${ext}`, { type }));
      };
      mr.current = r;
      r.start(1000);
      setSecs(0);
      setRec(true);
      const t0 = Date.now();
      tick.current = setInterval(() => {
        const s2 = Math.floor((Date.now() - t0) / 1000);
        setSecs(s2);
        if (s2 >= VOICE_MAX_SECONDS && r.state === "recording") r.stop();
      }, 250);
    } catch {
      cleanup();
      setErr("No pude usar el micrófono. Revisa el permiso del navegador.");
    }
  }

  function stop() { if (mr.current?.state === "recording") mr.current.stop(); }
  function cancel() { cancelled.current = true; if (mr.current?.state === "recording") mr.current.stop(); }

  if (rec) {
    return (
      <div className={styles.box} role="status" aria-live="polite">
        <span className={styles.dot} aria-hidden="true" />
        <span className={styles.time}>{fmt(secs)} <small>/ {fmt(VOICE_MAX_SECONDS)}</small></span>
        <button type="button" className={styles.stop} onClick={stop}>Detener y usar</button>
        <button type="button" className={styles.cancel} onClick={cancel}>Cancelar</button>
      </div>
    );
  }
  return (
    <div>
      <button type="button" className={styles.rec} onClick={() => void start()} disabled={disabled}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4" /></svg>
        Grabar ahora (máx. {fmt(VOICE_MAX_SECONDS)})
      </button>
      {err && <p role="alert" className={styles.err}>{err}</p>}
    </div>
  );
}
