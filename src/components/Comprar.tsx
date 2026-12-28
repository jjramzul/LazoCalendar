"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { buyCalendar, copMoney, getPromo, money, myCalendars, payError, tokenizeCard, wompiPay, wompiQuote, wompiStatus, type Promo, type WompiQuote } from "@/lib/api";
import { CREAR_CALENDARIO } from "@/lib/intent";
import { adventLeft, promoEnd } from "@/lib/promo";
import { usePromoCountdown } from "@/lib/usePromoCountdown";
import { supabase } from "@/lib/supabase";
import { AuthScreen } from "./Auth";
import { Loading } from "@/components/wrapped/Warm";
import PaidPopup from "@/components/wrapped/PaidPopup";
import crear from "./Crear.module.css";
import styles from "./Comprar.module.css";
import { useTheme } from "./Theme";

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
const decodeHtml = (h: string) => new DOMParser().parseFromString(h, "text/html").documentElement.textContent ?? "";

// Logos en /public/cards. Todos van en chips del mismo tamaño.
const BRANDS: { name: string; src: string; fill?: boolean }[] = [
  { name: "Visa", src: "/cards/visa.png" },
  { name: "Mastercard", src: "/cards/mastercard.png" },
  { name: "American Express", src: "/cards/amex.svg", fill: true },
];

function Back({ href }: { href: string }) {
  return (
    <Link href={href} className={crear.round} aria-label="Volver">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
    </Link>
  );
}

function Checkout() {
  const router = useRouter();
  const [code, setCode] = useState<string | null>(null);
  const [base, setBase] = useState<WompiQuote | null>(null);
  const [quote, setQuote] = useState<WompiQuote | null>(null);
  const [coupon, setCoupon] = useState("");
  const [couponErr, setCouponErr] = useState("");
  const [checking, setChecking] = useState(false);
  const [couponOpen, setCouponOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<number | null>(null);
  const [num, setNum] = useState("");
  const [exp, setExp] = useState("");
  const [cvc, setCvc] = useState("");
  const [holder, setHolder] = useState("");
  const [okTerms, setOkTerms] = useState(false);
  const [okData, setOkData] = useState(false);
  const [purchaseId, setPurchaseId] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [promo, setPromo] = useState<Promo | null>(null);
  const countdown = usePromoCountdown(promo);
  const theme = useTheme();
  const single = base?.type === "unico";
  const [advent, setAdvent] = useState<number | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setAdvent(adventLeft()), 0);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    let alive = true;
    void getPromo().then((p) => alive && setPromo(p));
    return () => { alive = false; };
  }, []);

  // ¿Qué calendario se desbloquea? El del link (?c=CODIGO) o, si no viene, el último que esté sin compartir.
  useEffect(() => {
    let alive = true;
    const fromUrl = new URLSearchParams(window.location.search).get("c")?.replace(/\s/g, "").toUpperCase();
    if (fromUrl) { const t = setTimeout(() => alive && setCode(fromUrl), 0); return () => { alive = false; clearTimeout(t); }; }
    void myCalendars().then((info) => {
      if (!alive) return;
      const draft = info?.calendars.filter((c) => c.paid === false).pop();
      if (draft) setCode(draft.gift_code);
      else router.replace(CREAR_CALENDARIO);
    });
    return () => { alive = false; };
  }, [router]);

  useEffect(() => {
    if (!code) return;
    let alive = true;
    void wompiQuote("", code).then((r) => {
      if (!alive) return;
      if (r.quote) { setBase(r.quote); setQuote(r.quote); } else setErr(r.error ?? "");
    });
    return () => { alive = false; };
  }, [code]);

  // Tras crear la transacción, consultamos el resultado (y mostramos el reto 3D Secure si el banco lo pide).
  useEffect(() => {
    if (!purchaseId) return;
    let alive = true;
    const t0 = Date.now();
    let timer: ReturnType<typeof setTimeout>;
    const stop = (msg: string) => { setPurchaseId(null); setChallenge(null); setBusy(false); setErr(msg); };
    const tick = async () => {
      const s = await wompiStatus(purchaseId);
      if (!alive) return;
      if (s.status === "APPROVED") { setPurchaseId(null); setChallenge(null); setBusy(false); setDone(1); return; }
      if (s.status === "DECLINED") return stop("Tu banco rechazó el pago. Prueba con otra tarjeta.");
      if (s.status === "ERROR" || s.status === "VOIDED") return stop("No se pudo procesar el pago. Inténtalo de nuevo.");
      setChallenge(s.challenge_html ? decodeHtml(s.challenge_html) : null);
      if (Date.now() - t0 > 5 * 60e3) return stop("El pago tardó demasiado. Si se aprueba, tu calendario aparecerá desbloqueado en tu perfil en unos minutos.");
      timer = setTimeout(tick, 2500);
    };
    timer = setTimeout(tick, 1500);
    return () => { alive = false; clearTimeout(timer); };
  }, [purchaseId]);

  async function apply(e: React.FormEvent) {
    e.preventDefault();
    if (checking) return;
    setCouponErr("");
    if (!coupon.trim()) { setQuote(base); return; }
    setChecking(true);
    const r = await wompiQuote(coupon, code ?? undefined);
    setChecking(false);
    if (r.quote) setQuote(r.quote);
    else { setCouponErr(r.error ?? "Cupón no válido."); setQuote(base); }
  }

  function removeCoupon() {
    setCoupon("");
    setCouponErr("");
    setQuote(base);
  }

  async function refreshQuote() {
    const r = await wompiQuote(quote?.coupon ?? "", code ?? undefined);
    if (r.quote) setQuote(r.quote);
    if (!quote?.coupon && r.quote) setBase(r.quote);
  }

  async function pay() {
    if (busy || !quote) return;
    setErr("");

    if (quote.final === 0) {
      setBusy(true);
      const r = await buyCalendar(quote.coupon ?? "", code ?? undefined);
      setBusy(false);
      if (r.ok) setDone(0);
      else setErr(r.error ?? "No se pudo completar.");
      return;
    }

    const digits = num.replace(/\D/g, "");
    const m = exp.replace(/\D/g, "");
    const mm = Number(m.slice(0, 2));
    const yy = 2000 + Number(m.slice(2, 4));
    const now = new Date();
    if (!brandOf(digits) || digits.length < 13 || !luhn(digits)) return setErr("Revisa el número de tarjeta. Aceptamos Visa, Mastercard y American Express.");
    if (m.length !== 4 || mm < 1 || mm > 12 || yy < now.getFullYear() || (yy === now.getFullYear() && mm < now.getMonth() + 1)) return setErr("Revisa la fecha de vencimiento (MM/AA).");
    if (cvc.length < 3) return setErr("Revisa el código de seguridad.");
    if (holder.trim().length < 5) return setErr("Escribe el nombre completo como aparece en la tarjeta (mínimo 5 letras).");
    if (!okTerms || !okData) return setErr("Acepta los términos y la autorización de datos de Wompi para continuar.");
    if (!quote.public_key || !quote.base || !quote.quote_token) return setErr("No pude preparar el pago. Recarga la página.");

    setBusy(true);
    const tk = await tokenizeCard(quote.base, quote.public_key, {
      number: digits, cvc, exp_month: m.slice(0, 2), exp_year: m.slice(2, 4), card_holder: holder.trim(),
    });
    if (!tk.id) { setBusy(false); return setErr(tk.error ?? "Revisa los datos de la tarjeta."); }
    const r = await wompiPay(quote, tk.id, holder.trim());
    if (!r.purchase_id) {
      setBusy(false);
      await refreshQuote(); // Wompi solo deja usar cada token de aceptación una vez
      if (r.error === "quote_expired") return setErr(payError("quote_expired"));
      return setErr(r.error ?? "No se pudo completar el pago.");
    }
    setPurchaseId(r.purchase_id);
  }

  if (done !== null) {
    return (
      <main className={crear.page} data-bg="dark">
        <PaidPopup
          title={single ? "¡Regalo desbloqueado!" : "¡Calendario desbloqueado!"}
          text={`${done === 0 ? "Tu cupón cubrió el 100%, no se cobró nada." : "Pago aprobado. El recibo llega a tu correo."} Ya puedes copiar el link y compartirlo con esa persona.`}
          cta="Copiar el link"
          href={`/c/${code}/editar`}
          backText="Volver al perfil"
          backHref="/perfil"
        />
      </main>
    );
  }

  if (!quote && !err) return <Loading text="Preparando tu pago…" />;
  const free = quote?.final === 0;
  const applied = !!quote?.coupon;
  const effRate = quote && quote.final > 0 ? Math.round(quote.cop / (quote.final / 100)) : 0;
  const locked = busy || purchaseId !== null;

  return (
    <main className={crear.page} data-bg="dark">
      <div className={crear.head}>
        <Back href="/perfil" />
        <h1 className={crear.h1}>{single ? "Desbloquea tu regalo" : "Desbloquea tu calendario"}</h1>
      </div>
      <p className={crear.lead}>Pagas una sola vez, no caduca. Al pagar se activa el link para compartirlo.</p>

      {promo?.active && (
        <aside className={styles.promo} aria-label="Promoción vigente">
          <span className={styles.promoShine} aria-hidden="true" />
          <div className={styles.promoPct} aria-hidden="true">{promo.percent}<small>%</small></div>
          <div className={styles.promoTxt}>
            <b>{theme.offer}: {promo.percent} % de descuento</b>
            <span>
              {!single && promo.price != null && promo.final != null && <><s>{money(promo.price)}</s> {money(promo.final)} por calendario. </>}
              {promoEnd(promo) ? `Hasta el ${promoEnd(promo)}` : ""}{countdown ? ` · ${countdown}` : ""}.
            </span>
          </div>
        </aside>
      )}

      {advent != null && !single && (
        <p className={styles.advent}>Si creas hoy un adviento, te {advent === 1 ? "alcanza 1 regalo" : `alcanzan ${advent} regalos`} antes del 24 de diciembre.</p>
      )}

      <section className={styles.sum} aria-label="Resumen">
        <div className={styles.row}><span>{single ? "Desbloquear regalo único" : "Desbloquear calendario"}</span><b>{base ? money(base.price) : "…"}</b></div>
        {quote && quote.percent > 0 && (
          <div className={`${styles.row} ${styles.disc}`}>
            <span>{quote.coupon && quote.percent > (quote.promo_percent ?? 0) ? `Cupón ${quote.coupon}` : theme.promo} (−{quote.percent}%)</span>
            <b>−{money(quote.price - quote.final)}</b>
          </div>
        )}
        <div className={`${styles.row} ${styles.total}`}><span>Total</span><b>{quote ? money(quote.final) : "…"}</b></div>
      </section>
      {quote && !free && (
        <p className={styles.copNote}>
          Se cobra en pesos colombianos: <b>{copMoney(quote.cop)}</b>. Tasa aplicada: US$1 ≈ ${effRate.toLocaleString("es-CO")} COP (TRM del día más un pequeño margen cambiario). Tu banco puede mostrar el cargo en tu moneda.
        </p>
      )}

      {!free && quote && (
        <>
          {quote.test && <div className={styles.test}>Modo de pruebas: usa una tarjeta de prueba de Wompi, no se cobra dinero real.</div>}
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

      <section className={styles.coupon}>
        <button type="button" className={styles.couponToggle} aria-expanded={couponOpen || applied} onClick={() => setCouponOpen((o) => !o)} disabled={applied}>
          <span>{applied ? `Cupón ${quote?.coupon} aplicado` : "¿Tienes un cupón?"}</span>
          {!applied && <svg className={`${styles.chev} ${couponOpen ? styles.chevOpen : ""}`} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>}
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
      </section>

      {challenge && (
        <section className={styles.challenge} aria-label="Verificación 3D Secure">
          <p>Tu banco necesita verificar que eres tú (3D Secure). Completa el paso aquí abajo.</p>
          <iframe title="Verificación de tu banco" srcDoc={challenge} sandbox="allow-scripts allow-forms allow-popups" />
        </section>
      )}
      {purchaseId && !challenge && <p role="status" className={crear.info} style={{ textAlign: "center" }}>Confirmando tu pago con el banco…</p>}

      <p role="alert" className={crear.err}>{err}</p>
      <button type="button" className={crear.primary} onClick={pay} disabled={locked || !quote}>
        {locked ? (free ? "Desbloqueando…" : "Procesando pago…") : free ? "Desbloquear gratis" : `Pagar ${quote ? money(quote.final) : ""}`}
      </button>
      {!free && quote && (
        <div className={styles.safe}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
            <span>Pago seguro: Wompi (Bancolombia)</span>
          </div>
      )}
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
  if (sess === undefined) return <Loading text="Preparando tu pago…" />;
  if (!sess) return <AuthScreen redirect="/comprar" title="Entra para continuar" />;
  return <Checkout />;
}
