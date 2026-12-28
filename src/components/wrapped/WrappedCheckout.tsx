"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { copMoney, money } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { tokenizeCard, wrapBuyFree, wrapPay, wrapQuote, wrapStatus, type WrapQuote } from "@/lib/wrapped/api";
import { AuthScreen } from "@/components/Auth";
import crear from "@/components/Crear.module.css";
import styles from "@/components/Comprar.module.css";
import Icon from "./Icon";
import { Loading } from "./Warm";
import PaidPopup from "./PaidPopup";


const brandOf = (n: string) => (/^4/.test(n) ? "Visa" : /^(5[1-5]|2[2-7])/.test(n) ? "Mastercard" : /^3[47]/.test(n) ? "American Express" : "");
function luhn(n: string) {
  let sum = 0;
  for (let i = 0; i < n.length; i++) {
    let d = Number(n[n.length - 1 - i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return n.length > 0 && sum % 10 === 0;
}
const fmtCard = (d: string) => (/^3[47]/.test(d) ? [d.slice(0, 4), d.slice(4, 10), d.slice(10, 15)] : d.match(/.{1,4}/g) ?? []).filter(Boolean).join(" ");
const fmtExp = (d: string) => (d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2, 4)}` : d);
const decodeHtml = (b64: string) => { try { return atob(b64); } catch { return b64; } };

const BRANDS: { name: string; src: string; fill?: boolean }[] = [
  { name: "Visa", src: "/cards/visa.png" },
  { name: "Mastercard", src: "/cards/mastercard.png" },
  { name: "American Express", src: "/cards/amex.svg", fill: true },
];

function Checkout({ id }: { id: string }) {
  const router = useRouter();
  const resume = useSearchParams().get("pago");
  const [base, setBase] = useState<WrapQuote | null>(null);
  const [quote, setQuote] = useState<WrapQuote | null>(null);
  const [coupon, setCoupon] = useState("");
  const [paid, setPaid] = useState(false);
  const [couponErr, setCouponErr] = useState("");
  const [checking, setChecking] = useState(false);
  const [couponOpen, setCouponOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [num, setNum] = useState("");
  const [exp, setExp] = useState("");
  const [cvc, setCvc] = useState("");
  const [holder, setHolder] = useState("");
  const [okTerms, setOkTerms] = useState(false);
  const [okData, setOkData] = useState(false);
  const [purchaseId, setPurchaseId] = useState<string | null>(resume);
  const [challenge, setChallenge] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void wrapQuote(id).then((r) => {
      if (!alive) return;
      if (r.quote) { setBase(r.quote); setQuote(r.quote); }
      else if (r.error === "Este Wrapped ya está pagado.") router.replace(`/wrapped/${id}`);
      else setErr(r.error ?? "");
    });
    return () => { alive = false; };
  }, [id, router]);

  // Consulta el resultado: 3D Secure, aprobación en Nequi o regreso del banco PSE.
  useEffect(() => {
    if (!purchaseId) return;
    let alive = true;
    const t0 = Date.now();
    let timer: ReturnType<typeof setTimeout>;
    const stop = (m: string) => { setPurchaseId(null); setChallenge(null); setBusy(false); setErr(m); };
    const tick = async () => {
      const st = await wrapStatus(purchaseId);
      if (!alive) return;
      if (st.status === "APPROVED") { setPurchaseId(null); setChallenge(null); setBusy(false); setPaid(true); return; }
      if (st.status === "DECLINED") return stop("Tu banco rechazó el pago. Prueba con otro medio.");
      if (st.status === "ERROR" || st.status === "VOIDED") return stop("No se pudo procesar el pago. Inténtalo de nuevo.");
      setChallenge(st.challenge_html ? decodeHtml(st.challenge_html) : null);
      if (Date.now() - t0 > 5 * 60e3) return stop("El pago tardó demasiado. Si se aprueba, tu Wrapped se desbloquea solo en unos minutos.");
      timer = setTimeout(tick, 2500);
    };
    timer = setTimeout(tick, 1500);
    return () => { alive = false; clearTimeout(timer); };
  }, [purchaseId, id, router]);

  async function apply(e: React.FormEvent) {
    e.preventDefault();
    if (checking) return;
    setCouponErr("");
    if (!coupon.trim()) { setQuote(base); return; }
    setChecking(true);
    const r = await wrapQuote(id, coupon);
    setChecking(false);
    if (r.quote) setQuote(r.quote);
    else { setCouponErr(r.error ?? "Cupón no válido."); setQuote(base); }
  }
  function removeCoupon() { setCoupon(""); setCouponErr(""); setQuote(base); }
  async function refreshQuote() {
    const r = await wrapQuote(id, quote?.coupon ?? "");
    if (r.quote) setQuote(r.quote);
    if (!quote?.coupon && r.quote) setBase(r.quote);
  }

  async function pay() {
    if (busy || !quote) return;
    setErr("");

    if (quote.final === 0) {
      setBusy(true);
      const r = await wrapBuyFree(id, quote.coupon ?? "");
      if (r.ok) { setBusy(false); return setPaid(true); }
      setBusy(false);
      return setErr(r.error ?? "No se pudo completar.");
    }

    {
      const digits = num.replace(/\D/g, "");
      const m = exp.replace(/\D/g, "");
      const mm = Number(m.slice(0, 2));
      const yy = 2000 + Number(m.slice(2, 4));
      const now = new Date();
      if (!brandOf(digits) || digits.length < 13 || !luhn(digits)) return setErr("Revisa el número de tarjeta. Aceptamos Visa, Mastercard y American Express.");
      if (m.length !== 4 || mm < 1 || mm > 12 || yy < now.getFullYear() || (yy === now.getFullYear() && mm < now.getMonth() + 1)) return setErr("Revisa la fecha de vencimiento (MM/AA).");
      if (cvc.length < 3) return setErr("Revisa el código de seguridad.");
      if (holder.trim().length < 5) return setErr("Escribe el nombre completo como aparece en la tarjeta (mínimo 5 letras).");
    }
    if (!okTerms || !okData) return setErr("Acepta los términos y la autorización de datos de Wompi para continuar.");
    if (!quote.public_key || !quote.base || !quote.quote_token) return setErr("No pude preparar el pago. Recarga la página.");

    setBusy(true);
    let r;
    {
      const digits = num.replace(/\D/g, "");
      const m = exp.replace(/\D/g, "");
      const tk = await tokenizeCard(quote.base, quote.public_key, { number: digits, cvc, exp_month: m.slice(0, 2), exp_year: m.slice(2, 4), card_holder: holder.trim() });
      if (!tk.id) { setBusy(false); return setErr(tk.error ?? "Revisa los datos de la tarjeta."); }
      r = await wrapPay(quote, { method: "card", cardToken: tk.id, holder: holder.trim() });
    }
    if (!r.purchase_id) {
      setBusy(false);
      await refreshQuote(); // Wompi solo deja usar cada token de aceptación una vez
      return setErr(r.error === "quote_expired" ? "El precio venció. Lo actualicé: revisa el total e inténtalo otra vez." : (r.error ?? "No se pudo completar el pago."));
    }
    setPurchaseId(r.purchase_id);
  }

  const back = (
    <Link href={`/wrapped/${id}`} className={crear.round} aria-label="Volver">
      <Icon n="back" size={22} sw={2.2} />
    </Link>
  );

  if (paid) return (
    <main className={crear.page} data-bg="dark">
      <PaidPopup title={quote?.free_gift ? "¡Listo, es tuyo!" : "¡Pago confirmado!"} text="Tu Wrapped ya es tuyo. Ahora puedes verlo completo y compartir el enlace con esa persona especial." cta="Ver mi Wrapped" href={`/wrapped/${id}`} />
    </main>
  );
  if (!quote && !err) return <Loading text="Preparando tu pago…" />;
  if (!quote) {
    return (
      <main className={crear.page} data-bg="dark">
        <div className={crear.head}>{back}<h1 className={crear.h1}>Desbloquea tu Wrapped</h1></div>
        <p role="alert" className={crear.err}>{err}</p>
      </main>
    );
  }

  const free = quote.final === 0;
  const applied = !!quote.coupon;
  const byCoupon = applied && quote.percent > (quote.promo_percent ?? 0);
  const effRate = quote.final > 0 ? Math.round(quote.cop / (quote.final / 100)) : 0;
  const locked = busy || purchaseId !== null;
  const base_ = base ?? quote;

  return (
    <main className={crear.page} data-bg="dark">
      <div className={crear.head}>
        {back}
        <h1 className={crear.h1}>Desbloquea tu Wrapped</h1>
      </div>
      <p className={crear.lead}>{quote.free_gift ? "Tu cuenta trae un regalo gratis y puedes usarlo en este Wrapped. Te damos el enlace privado para compartirlo." : "Pago único, sin suscripción. Al pagar te damos el enlace privado para compartirlo."}</p>

      <section className={styles.sum} aria-label="Resumen">
        <div className={styles.row}><span>Wrapped 2026</span><b>{money(base_.price)}</b></div>
        {quote.percent > 0 && (
          <div className={`${styles.row} ${styles.disc}`}>
            <span>{quote.free_gift ? "Tu regalo gratis" : byCoupon ? `Cupón ${quote.coupon}` : "Precio por haber hecho tu calendario"} (−{quote.percent}%)</span>
            <b>−{money(quote.price - quote.final)}</b>
          </div>
        )}
        <div className={`${styles.row} ${styles.total}`}><span>Total</span><b>{money(quote.final)}</b></div>
      </section>
      {!free && (
        <p className={styles.copNote}>
          Se cobra en pesos colombianos: <b>{copMoney(quote.cop)}</b>. Tasa aplicada: US$1 ≈ ${effRate.toLocaleString("es-CO")} COP (TRM del día más un pequeño margen cambiario). Tu banco puede mostrar el cargo en tu moneda.
        </p>
      )}

      {!free && (
        <>
          {quote.test && <div className={styles.test}>Modo de pruebas: usa datos de prueba de Wompi, no se cobra dinero real.</div>}
          {(
            <>
              <div className={styles.cardHead}>
                <div className={crear.label} style={{ margin: 0 }}>Pago con tarjeta</div>
                <ul className={styles.brands} aria-label="Tarjetas aceptadas">
                  {BRANDS.map((b) => (
                    <li key={b.name} className={`${styles.brand} ${b.fill ? styles.brandFill : ""}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={b.src} alt={b.name} />
                    </li>
                  ))}
                </ul>
              </div>
              <div className={styles.card} aria-busy={locked}>
                <label className={styles.fl} htmlFor="cc-num">Número de tarjeta</label>
                <input id="cc-num" className={crear.input} style={{ marginTop: 4 }} inputMode="numeric" autoComplete="cc-number" placeholder="1234 5678 9012 3456" value={num} maxLength={23} disabled={locked}
                  onChange={(e) => setNum(fmtCard(e.target.value.replace(/\D/g, "").slice(0, 19)))} />
                <div className={styles.two}>
                  <div>
                    <label className={styles.fl} htmlFor="cc-exp">Vence (MM/AA)</label>
                    <input id="cc-exp" className={crear.input} style={{ marginTop: 4 }} inputMode="numeric" autoComplete="cc-exp" placeholder="MM/AA" value={exp} maxLength={5} disabled={locked}
                      onChange={(e) => setExp(fmtExp(e.target.value.replace(/\D/g, "").slice(0, 4)))} />
                  </div>
                  <div>
                    <label className={styles.fl} htmlFor="cc-cvc">Código (CVC)</label>
                    <input id="cc-cvc" className={crear.input} style={{ marginTop: 4 }} inputMode="numeric" autoComplete="cc-csc" placeholder="123" value={cvc} maxLength={4} disabled={locked}
                      onChange={(e) => setCvc(e.target.value.replace(/\D/g, "").slice(0, 4))} />
                  </div>
                </div>
                <label className={styles.fl} htmlFor="cc-name">Nombre en la tarjeta</label>
                <input id="cc-name" className={crear.input} style={{ marginTop: 4 }} autoComplete="cc-name" placeholder="Como aparece en la tarjeta" value={holder} maxLength={60} disabled={locked}
                  onChange={(e) => setHolder(e.target.value)} />
              </div>
            </>
          )}

          <label className={styles.check}>
            <input type="checkbox" checked={okTerms} onChange={(e) => setOkTerms(e.target.checked)} disabled={locked} />
            <span>Acepto los <a href={quote.wompi?.terms_url} target="_blank" rel="noopener noreferrer">términos y condiciones de Wompi</a>.</span>
          </label>
          <label className={styles.check}>
            <input type="checkbox" checked={okData} onChange={(e) => setOkData(e.target.checked)} disabled={locked} />
            <span>Autorizo el <a href={quote.wompi?.privacy_url} target="_blank" rel="noopener noreferrer">tratamiento de mis datos personales</a> para procesar el pago.</span>
          </label>
          <p className={styles.secure}>Los datos de tu tarjeta van directo a Wompi y Lazo no los guarda.</p>
          <p className={styles.secure}>Pago único, sin suscripción. Puedes pedir el reembolso total dentro de los 5 días hábiles siguientes (<Link href="/terminos" target="_blank" style={{ textDecoration: "underline" }}>ver términos</Link>).</p>
        </>
      )}

      {!quote.free_gift && <section className={styles.coupon}>
        <button type="button" className={styles.couponToggle} aria-expanded={couponOpen || applied} onClick={() => setCouponOpen((o) => !o)} disabled={applied}>
          <span>{applied ? `Cupón ${quote.coupon} aplicado` : "¿Tienes un cupón?"}</span>
          {!applied && <span className={`${styles.chev} ${couponOpen ? styles.chevOpen : ""}`}><Icon n="down" size={20} sw={2.2} /></span>}
        </button>
        {(couponOpen || applied) && (
          <form onSubmit={apply} className={styles.couponBody} noValidate>
            <div className={styles.couponRow}>
              <input id="coupon" aria-label="Código del cupón" className={crear.input} style={{ marginTop: 0 }} value={coupon} onChange={(e) => { setCoupon(e.target.value.toUpperCase()); setCouponErr(""); }} placeholder="Código del cupón" autoCapitalize="characters" autoComplete="off" spellCheck={false} disabled={applied || locked} />
              {applied ? (
                <button type="button" className={styles.apply} onClick={removeCoupon} disabled={locked}>Quitar</button>
              ) : (
                <button type="submit" className={styles.apply} disabled={checking || locked || !coupon.trim()}>{checking ? "…" : "Aplicar"}</button>
              )}
            </div>
            <p role="alert" className={crear.err} style={{ margin: "8px 0 0", minHeight: 0, textAlign: "left" }}>{couponErr}</p>
          </form>
        )}
      </section>}

      {challenge && (
        <section className={styles.challenge} aria-label="Verificación 3D Secure">
          <p>Tu banco necesita verificar que eres tú (3D Secure). Completa el paso aquí abajo.</p>
          <iframe title="Verificación de tu banco" srcDoc={challenge} sandbox="allow-scripts allow-forms allow-popups" />
        </section>
      )}
      {purchaseId && !challenge && <p role="status" className={crear.info} style={{ textAlign: "center" }}>Confirmando tu pago con el banco…</p>}

      <p role="alert" className={crear.err}>{err}</p>
      <button type="button" className={crear.primary} onClick={() => void pay()} disabled={locked}>
        {locked ? (free ? "Desbloqueando…" : "Procesando pago…") : free ? quote.free_gift ? "Usar mi regalo gratis" : "Obtener gratis" : `Pagar ${money(quote.final)}`}
      </button>
      {!free && (
        <div className={styles.safe}>
          <Icon n="lock" size={20} />
          <span>Pago seguro: Wompi (Bancolombia)</span>
        </div>
      )}
    </main>
  );
}

export default function WrappedCheckout({ id }: { id: string }) {
  const [sess, setSess] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSess(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSess(s));
    return () => data.subscription.unsubscribe();
  }, []);
  if (sess === undefined) return <Loading text="Preparando tu pago…" />;
  if (!sess) return <AuthScreen redirect={`/wrapped/${id}/pagar`} title="Entra para continuar" />;
  return <Checkout id={id} />;
}
