"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import PwField from "./PwField";
import styles from "./Crear.module.css";

/** Destino del enlace del correo "restablecer contraseña": Supabase abre una sesión de recuperación y aquí se elige la nueva. */
function Head({ children, ...rest }: { children: React.ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={styles.head} {...rest}>
      <Link href="/" className={styles.round} aria-label="Volver al inicio">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </Link>
      <h1 className={styles.h1}>{children}</h1>
    </div>
  );
}

export default function Recuperar() {
  const router = useRouter();
  const [state, setState] = useState<"wait" | "ready" | "invalid" | "done">("wait");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!alive) return;
      if (event === "PASSWORD_RECOVERY" || (event === "SIGNED_IN" && session)) setState((s) => (s === "wait" ? "ready" : s));
    });
    // Si la sesión ya estaba lista antes de suscribirnos, o el enlace venció
    const t = setTimeout(async () => {
      const { data } = await supabase.auth.getSession();
      if (alive) setState((s) => (s === "wait" ? (data.session ? "ready" : "invalid") : s));
    }, 1800);
    return () => {
      alive = false;
      clearTimeout(t);
      sub.subscription.unsubscribe();
    };
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setErr("");
    if (pw.length < 6) return setErr("La contraseña debe tener al menos 6 caracteres.");
    if (pw !== pw2) return setErr("Las contraseñas no coinciden.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) {
      return setErr(/different|same/i.test(error.message) ? "Elige una contraseña distinta a la anterior." : "No se pudo guardar. Pide un enlace nuevo e inténtalo otra vez.");
    }
    setState("done");
    setTimeout(() => router.replace("/perfil"), 1600);
  }

  return (
    <main className={styles.page} data-bg="dark">

      {state === "wait" && <Head aria-busy="true">Un momento…</Head>}

      {state === "invalid" && (
        <>
          <Head>Enlace vencido</Head>
          <p className={styles.lead}>Este enlace ya no sirve (caducan a la hora o se usan una sola vez). Pide uno nuevo desde “¿Olvidaste tu contraseña?”.</p>
          <Link href="/perfil" className={styles.primary} style={{ display: "flex", alignItems: "center", justifyContent: "center", marginTop: 20 }}>Ir a entrar</Link>
        </>
      )}

      {state === "ready" && (
        <>
          <Head>Nueva contraseña</Head>
          <p className={styles.lead}>Elige la contraseña con la que vas a entrar a tu cuenta.</p>
          <form onSubmit={save} noValidate>
            <label className={styles.label} htmlFor="np">Contraseña nueva</label>
            <PwField id="np" value={pw} onChange={setPw} placeholder="Mínimo 6 caracteres" />
            <div style={{ height: 10 }} />
            <PwField id="np2" value={pw2} onChange={setPw2} placeholder="Repite la contraseña" />
            <p role="alert" className={styles.err}>{err}</p>
            <button type="submit" className={styles.primary} disabled={busy}>{busy ? "Guardando…" : "Guardar contraseña"}</button>
          </form>
        </>
      )}

      {state === "done" && (
        <>
          <Head>¡Listo!</Head>
          <p className={styles.lead} role="status">Tu contraseña quedó actualizada. Te llevamos a tu perfil…</p>
        </>
      )}
    </main>
  );
}
