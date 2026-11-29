"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { adminGet, ERROR_TEXT, savePw } from "@/lib/api";
import styles from "./EditSheet.module.css";

export default function EditSheet({ code, onClose }: { code: string; onClose: () => void }) {
  const router = useRouter();
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const sheet = useRef<HTMLFormElement>(null);
  const drag = useRef<{ y: number; t: number; dy: number } | null>(null);

  function onDragStart(e: React.PointerEvent) {
    drag.current = { y: e.clientY, t: performance.now(), dy: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
    if (sheet.current) sheet.current.style.animation = "none";
  }
  function onDragMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d || !sheet.current) return;
    d.dy = Math.max(0, e.clientY - d.y);
    sheet.current.style.transition = "none";
    sheet.current.style.transform = `translateY(${d.dy}px)`;
  }
  function onDragEnd() {
    const d = drag.current;
    drag.current = null;
    const el = sheet.current;
    if (!d || !el) return;
    const v = d.dy / Math.max(1, performance.now() - d.t);
    if (d.dy > 90 || v > 0.5) {
      el.style.transition = "transform .2s ease";
      el.style.transform = "translateY(110%)";
      setTimeout(onClose, 180);
    } else {
      el.style.transition = "transform .2s ease";
      el.style.transform = "none";
    }
  }

  useEffect(() => {
    const vv = window.visualViewport;
    const fit = () => {
      if (!vv || !sheet.current) return;
      const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      sheet.current.style.marginBottom = `${kb}px`;
      sheet.current.style.maxHeight = `${Math.max(vv.height - 12, 300)}px`;
    };
    fit();
    vv?.addEventListener("resize", fit);
    vv?.addEventListener("scroll", fit);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      vv?.removeEventListener("resize", fit);
      vv?.removeEventListener("scroll", fit);
    };
  }, [onClose]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!pw || busy) return;
    input.current?.blur();
    setBusy(true);
    setErr("");
    const r = await adminGet(code, pw);
    if (r.error) {
      setErr(ERROR_TEXT[r.error]);
      setBusy(false);
      input.current?.blur();
      return;
    }
    savePw(code, pw);
    router.push(`/c/${code}/editar`);
  }

  return (
    <div className={styles.overlay} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <form
        ref={sheet}
        className={styles.sheet}
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-title"
        onSubmit={submit}
      >
        <div className={styles.handle} onPointerDown={onDragStart} onPointerMove={onDragMove} onPointerUp={onDragEnd} onPointerCancel={onDragEnd}>
          <div className={styles.grab} aria-hidden="true" />
        </div>
        <div className={styles.icon} aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" /></svg>
        </div>
        <h2 id="edit-title" className={styles.title}>Modo creador</h2>
        <p className={styles.sub}>Escribe la contraseña que pusiste al crear este calendario.</p>

        <div className={styles.field}>
          <input
            ref={input}
            type="text"
            className={show ? undefined : styles.masked}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            value={pw}
            onChange={(e) => { setPw(e.target.value); setErr(""); }}
            placeholder="Contraseña"
            aria-label="Contraseña"
            aria-invalid={!!err}
            autoComplete="off"
          />
          <button type="button" className={styles.eye} onPointerDown={(e) => e.preventDefault()} onClick={() => { setShow((s) => !s); input.current?.focus(); }} aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />{show && <path d="M4 20L20 4" />}</svg>
          </button>
        </div>
        <p role="alert" className={styles.err}>{err}</p>

        <button type="submit" className={styles.go} disabled={busy || !pw}>{busy ? "Entrando…" : "Entrar"}</button>
        <Link href="/perfil" className={styles.forgot}>¿La olvidaste? Entra con tu cuenta, ahí no la necesitas</Link>
        <button type="button" className={styles.cancel} onClick={onClose}>Cancelar</button>
      </form>
    </div>
  );
}
