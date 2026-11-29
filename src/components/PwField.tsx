"use client";

import { useRef, useState } from "react";
import styles from "./Crear.module.css";

function Eye({ show }: { show: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />{show && <path d="M4 20L20 4" />}</svg>
  );
}

export default function PwField({ id, value, onChange, placeholder }: { id: string; value: string; onChange: (v: string) => void; placeholder: string }) {
  const [show, setShow] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className={styles.pw}>
      <input id={id} ref={ref} type="text" className={show ? undefined : styles.masked} value={value} placeholder={placeholder}
        autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" onChange={(e) => onChange(e.target.value)} />
      <button type="button" className={styles.eye} aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}
        onPointerDown={(e) => e.preventDefault()} onClick={() => { setShow((s) => !s); ref.current?.focus(); }}><Eye show={show} /></button>
    </div>
  );
}

