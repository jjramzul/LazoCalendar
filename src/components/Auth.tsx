"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { claimCalendar, type MyCalendar } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import PwField from "./PwField";
import styles from "./Crear.module.css";

export const PENDING_KEY = "lazo:mk-pending";

function nice(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes("invalid login")) return "Correo o contraseña incorrectos.";
  if (m.includes("already registered") || m.includes("already been registered")) return "Ese correo ya tiene cuenta. Entra con tu contraseña.";
  if (m.includes("password") && m.includes("least")) return "La contraseña debe tener al menos 6 caracteres.";
  if (m.includes("valid email") || m.includes("invalid email")) return "Ese correo no parece válido.";
  if (m.includes("rate limit") || m.includes("too many")) return "Demasiados intentos. Espera un momento.";
  if (m.includes("email not confirmed")) return "Confirma tu correo desde el mensaje que te enviamos.";
  return "Algo falló. Inténtalo de nuevo.";
}

export function AuthScreen({ redirect = "/crear", title, back = "/" }: { redirect?: string; title?: string; back?: string }) {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<"form" | "code">("form");
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [promos, setPromos] = useState(false);

  // El permiso de promociones se pide al crear la cuenta. Se guarda aquí y ConsentSync lo aplica cuando haya sesión.
  function rememberPromos() {
    try {
      if (mode === "up" && promos) localStorage.setItem(PENDING_KEY, "1");
      else localStorage.removeItem(PENDING_KEY);
    } catch { /* sin almacenamiento */ }
  }

  function startCooldown() {
    setCooldown(45);
    const id = setInterval(() => setCooldown((c) => { if (c <= 1) { clearInterval(id); return 0; } return c - 1; }), 1000);
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const token = code.replace(/\D/g, "");
    if (token.length < 6) return setErr("Escribe el código que te llegó al correo.");
    setBusy(true);
    setErr("");
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token, type: "signup" });
    if (error) setErr("Ese código no es válido o ya venció. Pide uno nuevo.");
    setBusy(false);
  }

  async function resend() {
    if (cooldown > 0) return;
    setErr("");
    setInfo("");
    const { error } = await supabase.auth.resend({ type: "signup", email: email.trim() });
    if (error) setErr(nice(error.message));
    else { setInfo("Te enviamos un código nuevo."); startCooldown(); }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setErr("");
    setInfo("");
    const mail = email.trim();
    if (!mail) return setErr("Escribe tu correo.");
    if (pw.length < 6) return setErr("La contraseña debe tener al menos 6 caracteres.");
    if (mode === "up" && pw !== pw2) return setErr("Las contraseñas no coinciden.");
    setBusy(true);
    rememberPromos();
    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email: mail, password: pw });
      if (error) setErr(nice(error.message));
    } else {
      const { data, error } = await supabase.auth.signUp({ email: mail, password: pw });
      if (error) setErr(nice(error.message));
      // Con un correo que ya tiene cuenta, Supabase no da error: devuelve un usuario sin identidades y no manda código.
      else if (data.user && (data.user.identities?.length ?? 1) === 0) {
        setErr("Ese correo ya tiene cuenta. Entra con tu contraseña o con Google.");
        setMode("in");
        setPw2("");
      }
      else if (!data.session) { setStep("code"); setCode(""); startCooldown(); }
    }
    setBusy(false);
  }

  async function forgot() {
    setErr("");
    setInfo("");
    const mail = email.trim();
    if (!mail) return setErr("Escribe tu correo arriba y vuelve a pulsar.");
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(mail, { redirectTo: `${window.location.origin}/recuperar` });
    setBusy(false);
    if (error) return setErr(/rate|seconds|many/i.test(error.message) ? "Espera un minuto antes de pedir otro correo." : "No pudimos enviar el correo. Inténtalo de nuevo.");
    setInfo("Si ese correo tiene cuenta, te enviamos un enlace para crear una contraseña nueva. Mira también en spam.");
  }

  async function google() {
    setErr("");
    rememberPromos();
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}${redirect}` } });
    if (error) setErr("No se pudo abrir Google. Inténtalo de nuevo.");
  }

  if (step === "code") {
    return (
      <main className={styles.page} data-bg="dark">
        <div className={styles.head}>
          <button type="button" className={styles.round} aria-label="Cambiar correo" onClick={() => { setStep("form"); setErr(""); setInfo(""); }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <h1 className={styles.h1}>Revisa tu correo</h1>
        </div>
        <p className={styles.lead}>Te enviamos un código a <b>{email.trim()}</b>. Escríbelo aquí para activar tu cuenta. Si no lo ves, mira en spam.</p>
        <form onSubmit={verify} noValidate>
          <input className={`${styles.input} ${styles.otp}`} value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, "").slice(0, 8)); setErr(""); }} inputMode="numeric" autoComplete="one-time-code" placeholder="••••••" aria-label="Código de verificación" />
          <p role="alert" className={styles.err}>{err}</p>
          {info && <p role="status" className={styles.info}>{info}</p>}
          <button type="submit" className={styles.primary} disabled={busy}>{busy ? "Verificando…" : "Verificar"}</button>
        </form>
        <button type="button" className={styles.linkBtn} style={{ marginTop: 14, alignSelf: "center" }} onClick={resend} disabled={cooldown > 0}>
          {cooldown > 0 ? `Reenviar código en ${cooldown}s` : "Reenviar código"}
        </button>
      </main>
    );
  }

  return (
    <main className={styles.page} data-bg="dark">
      <div className={styles.head}>
        <Link href={back} className={styles.round} aria-label={back === "/" ? "Volver al inicio" : "Volver"}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </Link>
        <h1 className={styles.h1}>{title ?? (mode === "in" ? "Entra para crear" : "Crea tu cuenta")}</h1>
      </div>
      <p className={styles.lead}>Solo quien crea el calendario necesita cuenta. Quien lo recibe entra con su código o su link, sin registrarse.</p>

      <div className={styles.seg} role="tablist" aria-label="Modo">
        <button type="button" role="tab" aria-selected={mode === "in"} className={mode === "in" ? styles.segOn : undefined} onClick={() => { setMode("in"); setErr(""); setInfo(""); }}>Entrar</button>
        <button type="button" role="tab" aria-selected={mode === "up"} className={mode === "up" ? styles.segOn : undefined} onClick={() => { setMode("up"); setErr(""); setInfo(""); }}>Crear cuenta</button>
      </div>

      <button type="button" className={styles.google} onClick={google}>
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.5 12.3c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.7 3.3-8z" /><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.5-2.7c-1 .7-2.3 1.1-3.8 1.1-2.9 0-5.4-2-6.3-4.6H2.1v2.8A11 11 0 0 0 12 23z" /><path fill="#FBBC05" d="M5.7 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8z" /><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.3 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.6 2.8C6.6 7.4 9.1 5.4 12 5.4z" /></svg>
        Continuar con Google
      </button>
      <div className={styles.or}><span>o con tu correo</span></div>

      <form onSubmit={submit} noValidate>
        <label className={styles.label} htmlFor="mail" style={{ marginTop: 0 }}>Correo</label>
        <input id="mail" type="email" inputMode="email" autoCapitalize="none" autoComplete="email" className={styles.input} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tucorreo@ejemplo.com" />
        <label className={styles.label} htmlFor="apw">Contraseña</label>
        <PwField id="apw" value={pw} onChange={setPw} placeholder="Mínimo 6 caracteres" />
        {mode === "up" && (
          <>
            <div style={{ height: 10 }} />
            <PwField id="apw2" value={pw2} onChange={setPw2} placeholder="Repite la contraseña" />
          </>
        )}
        {mode === "in" && (
          <button type="button" className={styles.linkBtn} style={{ marginTop: 6 }} onClick={forgot} disabled={busy}>¿Olvidaste tu contraseña?</button>
        )}
        <p role="alert" className={styles.err}>{err}</p>
        {info && <p role="status" className={styles.info}>{info}</p>}
        {mode === "up" && (
          <label className={styles.check} style={{ marginTop: 6, marginBottom: 14 }}>
            <input type="checkbox" checked={promos} onChange={(e) => setPromos(e.target.checked)} />
            <span className={styles.box} aria-hidden="true" />
            <span>
              <b>Quiero recibir novedades y promociones de Lazo</b>
              <small>Opcional. Puedes retirarlo cuando quieras en Mi perfil.</small>
            </span>
          </label>
        )}
        <button type="submit" className={styles.primary} disabled={busy}>{busy ? "Un momento…" : mode === "in" ? "Entrar" : "Crear cuenta"}</button>
      </form>
      <p className={styles.hint} style={{ textAlign: "center", marginTop: 16 }}>
        Al continuar aceptas los <Link href="/terminos" style={{ textDecoration: "underline" }}>Términos</Link> y la <Link href="/privacidad" style={{ textDecoration: "underline" }}>Política de privacidad</Link>.
      </p>
    </main>
  );
}

export function AccountFooter({ email, onChanged, canClaim = true, children }: { email: string; onChanged: () => void; canClaim?: boolean; children?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function claim(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !code.trim() || !pw) return;
    setBusy(true);
    setMsg(null);
    const r = await claimCalendar(code, pw);
    setBusy(false);
    if (r.ok) {
      setOpen(false);
      setCode("");
      setPw("");
      setMsg({ ok: true, t: "¡Listo! Calendario vinculado a tu cuenta." });
      onChanged();
    } else setMsg({ ok: false, t: r.error ?? "No se pudo vincular." });
  }

  useEffect(() => {
    if (!msg?.ok) return;
    const t = setTimeout(() => setMsg(null), 3500);
    return () => clearTimeout(t);
  }, [msg]);

  return (
    <div className={styles.account}>
      {children}
      <div className={styles.accountRow}>
        <span className={styles.mail}>{email}</span>
        <button type="button" className={styles.linkBtn} onClick={() => void supabase.auth.signOut()}>Cerrar sesión</button>
      </div>
      {msg?.ok && <p role="status" className={styles.info} style={{ margin: 0 }}>{msg.t}</p>}
      {canClaim && (
        <button type="button" className={styles.linkBtn} aria-expanded={open} onClick={() => { setOpen((o) => !o); setMsg(null); }}>¿Ya creaste un calendario? Vincúlalo a tu cuenta</button>
      )}
      {canClaim && open && (
        <form onSubmit={claim} className={styles.claim}>
          <input className={styles.input} style={{ marginTop: 0 }} value={code} onChange={(e) => setCode(e.target.value)} placeholder="Código del calendario" autoCapitalize="characters" aria-label="Código del calendario" />
          <PwField id="cpw" value={pw} onChange={setPw} placeholder="Contraseña de edición" />
          <button type="submit" className={styles.primary} style={{ marginTop: 0 }} disabled={busy}>{busy ? "Vinculando…" : "Vincular"}</button>
          {msg && !msg.ok && <p role="alert" className={styles.err} style={{ margin: 0 }}>{msg.t}</p>}
        </form>
      )}
    </div>
  );
}

export function LimitScreen({ list, max, email, onChanged }: { list: MyCalendar[]; max: number; email: string; onChanged: () => void }) {
  return (
    <main className={styles.page} data-bg="dark">
      <div className={styles.head}>
        <Link href="/" className={styles.round} aria-label="Volver al inicio">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </Link>
        <h1 className={styles.h1}>Ya usaste tus cupos</h1>
      </div>
      <p className={styles.lead}>Tu cuenta tiene {max} {max === 1 ? "cupo" : "cupos"} de calendario y ya los usaste. Puedes añadir otro cuando quieras.</p>
      {list.map((c) => (
        <div key={c.gift_code} className={styles.codeCard}>
          <div className={styles.codeLabel}>{c.title}</div>
          <div className={styles.code}>{c.gift_code.slice(0, 4)} {c.gift_code.slice(4)}</div>
          <Link href={`/c/${c.gift_code}`} className={styles.copy} style={{ display: "inline-flex", alignItems: "center" }}>Abrir calendario</Link>
        </div>
      ))}
      <Link href="/comprar" className={styles.primary} style={{ display: "flex", alignItems: "center", justifyContent: "center", marginTop: 18 }}>Añadir otro calendario</Link>
      <p className={styles.hint}>Para editar, abre el calendario y toca el lápiz de abajo.</p>
      <AccountFooter email={email} onChanged={onChanged} canClaim={false} />
    </main>
  );
}
