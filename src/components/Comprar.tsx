"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { buyCalendar, money, quoteCalendar, type Quote } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { AuthScreen } from "./Auth";
import crear from "./Crear.module.css";
import styles from "./Comprar.module.css";

const METHODS = [
  { id: "card", label: "Tarjeta", sub: "Crédito o débito" },
  { id: "pse", label: "PSE", sub: "Débito desde tu banco" },
  { id: "nequi", label: "Nequi", sub: "Desde la app" },
] as const;

function Back({ href }: { href: string }) {
  return (
    <Link href={href} className={crear.round} aria-label="Volver">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
    </Link>
  );
}

function Checkout() {
  const [base, setBase] = useState<Quote | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [coupon, setCoupon] = useState("");
  const [couponErr, setCouponErr] = useState("");
  const [checking, setChecking] = useState(false);
  const [method, setMethod] = useState<(typeof METHODS)[number]["id"]>("card");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    void quoteCalendar("").then((r) => {
      if (!alive) return;
      if (r.quote) { setBase(r.quote); setQuote(r.quote); } else setErr(r.error ?? "");
    });
    return () => { alive = false; };
  }, []);

  async function apply(e: React.FormEvent) {
    e.preventDefault();
    if (checking) return;
    setCouponErr("");
    if (!coupon.trim()) { setQuote(base); return; }
    setChecking(true);
    const r = await quoteCalendar(coupon);
    setChecking(false);
    if (r.quote) setQuote(r.quote);
    else { setCouponErr(r.error ?? "Cupón no válido."); setQuote(base); }
  }

  function removeCoupon() {
    setCoupon("");
    setCouponErr("");
    setQuote(base);
  }

  async function pay() {
    if (busy || !quote) return;
    setBusy(true);
    setErr("");
    if (quote.final > 0) await new Promise((r) => setTimeout(r, 1400));
    const r = await buyCalendar(quote.coupon ?? "");
    setBusy(false);
    if (r.ok) setDone(r.paid ?? 0);
    else setErr(r.error ?? "No se pudo completar.");
  }

  if (done !== null) {
    return (
      <main className={crear.page} data-bg="dark">
        <div className={crear.top}>
          <Back href="/perfil" />
          <span className={crear.pill}>Listo</span>
          <span style={{ width: 44 }} />
        </div>
        <h1 className={crear.h1}>¡Calendario añadido!</h1>
        <p className={crear.lead}>
          {done === 0 ? "Tu cupón cubrió el 100%, no se cobró nada." : "Pago simulado aprobado. No se cobró dinero real."} Ya puedes crear tu nuevo calendario.
        </p>
        <Link href="/crear" className={crear.primary} style={{ display: "flex", alignItems: "center", justifyContent: "center", marginTop: 24 }}>Crear mi calendario</Link>
        <Link href="/perfil" className={crear.secondary}>Volver al perfil</Link>
      </main>
    );
  }

  const free = quote?.final === 0;
  const applied = !!quote?.coupon;

  return (
    <main className={crear.page} data-bg="dark">
      <div className={crear.top}>
        <Back href="/perfil" />
        <span className={crear.pill}>Otro calendario</span>
        <span style={{ width: 44 }} />
      </div>
      <h1 className={crear.h1}>Añade un calendario</h1>
      <p className={crear.lead}>Cada calendario extra se paga una sola vez y no caduca.</p>

      <section className={styles.sum} aria-label="Resumen">
        <div className={styles.row}><span>Calendario extra</span><b>{base ? money(base.price) : "…"}</b></div>
        {applied && quote && (
          <div className={`${styles.row} ${styles.disc}`}><span>Cupón {quote.coupon} (−{quote.percent}%)</span><b>−{money(quote.price - quote.final)}</b></div>
        )}
        <div className={`${styles.row} ${styles.total}`}><span>Total</span><b>{quote ? money(quote.final) : "…"}</b></div>
      </section>

      <form onSubmit={apply} className={styles.coupon} noValidate>
        <label className={crear.label} htmlFor="coupon" style={{ marginTop: 0 }}>¿Tienes un cupón?</label>
        <div className={styles.couponRow}>
          <input id="coupon" className={crear.input} style={{ marginTop: 0 }} value={coupon} onChange={(e) => { setCoupon(e.target.value.toUpperCase()); setCouponErr(""); }} placeholder="Código del cupón" autoCapitalize="characters" autoComplete="off" spellCheck={false} disabled={applied} />
          {applied ? (
            <button type="button" className={styles.apply} onClick={removeCoupon}>Quitar</button>
          ) : (
            <button type="submit" className={styles.apply} disabled={checking || !coupon.trim()}>{checking ? "…" : "Aplicar"}</button>
          )}
        </div>
        <p role="alert" className={crear.err} style={{ margin: "8px 0 0", minHeight: 0, textAlign: "left" }}>{couponErr}</p>
        {applied && !couponErr && <p role="status" className={crear.info} style={{ textAlign: "left", margin: "8px 0 0" }}>¡Cupón aplicado!</p>}
      </form>

      {!free && (
        <>
          <div className={styles.test}>Pasarela de prueba: no se cobra dinero real.</div>
          <div className={crear.label}>Método de pago</div>
          <div className={styles.methods} role="radiogroup" aria-label="Método de pago">
            {METHODS.map((m) => (
              <button key={m.id} type="button" role="radio" aria-checked={method === m.id} className={`${styles.method} ${method === m.id ? styles.methodOn : ""}`} onClick={() => setMethod(m.id)}>
                <b>{m.label}</b>
                <small>{m.sub}</small>
              </button>
            ))}
          </div>
        </>
      )}

      <p role="alert" className={crear.err}>{err}</p>
      <button type="button" className={crear.primary} onClick={pay} disabled={busy || !quote}>
        {busy ? (free ? "Añadiendo…" : "Procesando pago…") : free ? "Obtener gratis" : `Pagar ${quote ? money(quote.final) : ""}`}
      </button>
    </main>
  );
}

export default function Comprar() {
  const [sess, setSess] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSess(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSess(s));
    return () => data.subscription.unsubscribe();
  }, []);
  if (sess === undefined) return <main className={crear.page} data-bg="dark" aria-busy="true" />;
  if (!sess) return <AuthScreen redirect="/comprar" title="Entra para continuar" />;
  return <Checkout />;
}
