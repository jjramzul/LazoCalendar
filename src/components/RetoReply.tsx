"use client";

import { useEffect, useRef, useState } from "react";
import { addReply, type Reaction } from "@/lib/api";
import { uploadReply } from "@/lib/upload";
import { storageUrl } from "@/lib/supabase";
import styles from "./RetoReply.module.css";

type Props = {
  code: string;
  day: number;
  mode: "texto" | "media";
  fromName: string;
  demo: boolean;
  previous: Reaction[];
};

const isVideoPath = (p: string) => /\.(mp4|mov|webm)$/i.test(p);

/** Caja donde quien recibe responde a un reto: escribiendo o subiendo una foto / un video (uno solo). */
export default function RetoReply({ code, day, mode, fromName, demo, previous }: Props) {
  const [text, setText] = useState("");
  const [pick, setPick] = useState<{ file: File; url: string } | null>(null);
  const file = pick?.file ?? null;
  const preview = pick?.url ?? null;
  const setFile = (f: File | null) => setPick(f ? { file: f, url: URL.createObjectURL(f) } : null);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  const [extra, setExtra] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const u = pick?.url;
    return () => {
      if (u) URL.revokeObjectURL(u);
    };
  }, [pick]);

  const sentBefore = previous.filter((r) => r.icon === "reply");
  const total = sentBefore.length + extra;
  const canSendMore = total < 3;
  const showDone = state === "done" || (total > 0 && state === "idle" && !text && !file);
  const last = sentBefore[sentBefore.length - 1];

  async function send() {
    setError("");
    const t = text.trim();
    if (mode === "texto" && !t) return setError("Escribe tu respuesta antes de enviarla.");
    if (mode === "media" && !file) return setError("Elige una foto o un video.");
    setState("sending");
    if (demo) {
      setState("done");
      setText("");
      setFile(null);
      return;
    }
    let path: string | null = null;
    if (mode === "media" && file) {
      const up = await uploadReply(code, day, file);
      if (up.error || !up.path) {
        setState("idle");
        return setError(up.error ?? "No se pudo subir.");
      }
      path = up.path;
    }
    const err = await addReply(code, day, t, path);
    if (err) {
      setState("idle");
      return setError(err);
    }
    setExtra((n) => n + 1);
    setText("");
    setFile(null);
    if (input.current) input.current.value = "";
    setState("done");
  }

  return (
    <div>
      <div className={styles.q}>Tu respuesta</div>
      <p className={styles.hint}>
        {mode === "texto" ? `Cuéntale a ${fromName} cómo te fue con el reto.` : `Sube una foto o un video para ${fromName}.`}
      </p>

      {showDone ? (
        <div className={styles.done} role="status">
          <div className={styles.doneT}>{demo ? "Demo: no se envió nada." : `¡Enviado! ${fromName} lo va a ver.`}</div>
          {!demo && last?.message ? <p className={styles.sent}>“{last.message}”</p> : null}
          {!demo && last?.media ? (
            isVideoPath(last.media) ? (
              <video className={styles.media} src={storageUrl(last.media)} controls playsInline preload="metadata" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img className={styles.media} src={storageUrl(last.media)} alt="" />
            )
          ) : null}
          {canSendMore && (
            <button type="button" className={styles.again} onClick={() => setState("idle")}>
              Enviar otra respuesta
            </button>
          )}
        </div>
      ) : (
        <>
          {mode === "texto" ? (
            <textarea
              className={styles.area}
              value={text}
              maxLength={5000}
              rows={6}
              onChange={(e) => setText(e.target.value)}
              placeholder="Escribe aquí tu respuesta…"
              aria-label="Tu respuesta"
            />
          ) : (
            <>
              <input
                ref={input}
                type="file"
                hidden
                accept="image/*,video/mp4,video/quicktime,video/webm"
                onChange={(e) => {
                  setError("");
                  setFile(e.target.files?.[0] ?? null);
                }}
              />
              {preview && file ? (
                <div className={styles.prev}>
                  {file.type.startsWith("video/") ? (
                    <video className={styles.media} src={preview} controls playsInline preload="metadata" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className={styles.media} src={preview} alt="" />
                  )}
                  <button type="button" className={styles.x} aria-label="Quitar archivo" onClick={() => { setFile(null); if (input.current) input.current.value = ""; }}>×</button>
                </div>
              ) : (
                <button type="button" className={styles.pick} onClick={() => input.current?.click()}>
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 20h16" /></svg>
                  <span>Elegir foto o video</span>
                </button>
              )}
              <input
                className={styles.line}
                value={text}
                maxLength={500}
                onChange={(e) => setText(e.target.value)}
                placeholder="Agrega un mensaje (opcional)"
                aria-label="Mensaje opcional"
              />
            </>
          )}
          <button type="button" className={styles.go} onClick={() => void send()} disabled={state === "sending"}>
            {state === "sending" ? (mode === "media" ? "Subiendo…" : "Enviando…") : "Enviar respuesta"}
          </button>
        </>
      )}
      {error && <p className={styles.err} role="alert">{error}</p>}
    </div>
  );
}
