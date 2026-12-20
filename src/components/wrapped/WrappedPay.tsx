"use client";

import { useEffect, useState } from "react";
import { copMoney, money } from "@/lib/api";
import { tokenizeCard, wrapBuyFree, wrapPay, wrapQuote, wrapStatus, type WrapQuote } from "@/lib/wrapped/api";
import s from "./WrappedPay.module.css";

type Tab = "card" | "nequi" | "pse";
const ID_TYPES = ["CC", "CE", "NIT", "PP", "TI"];

function decodeHtml(b64: string) {
  try { return atob(b64); } catch { return b64; }
}

export default function WrappedPay({ wrapId, onPaid, resumePurchase }: { wrapId: string; onPaid: () => void; resumePurchase?: string | null }) {
  const [q, setQ] = useState<WrapQuote | null>(null);
  const [tab, setTab] = useState<Tab>("card");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [purchase, setPurchase] = useState<string | null>(resumePurchase ?? null);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [nequiWait, setNequiWait] = useState(false);
  const [okTerms, setOkTerms] = useState(false);
  const [okData, setOkData] = useState(false);
  // cupón
  const [coupon, setCoupon] = useState(""); const [couponErr, setCouponErr] = useState(""); const [couponOpen, setCouponOpen] = useState(false); const [checking, setChecking] = useState(false);
  // tarjeta
  const [num, setNum] = useState(""); const [exp, setExp] = useState(""); const [cvc, setCvc] = useState(""); const [holder, setHolder] = useState("");
  // nequi / pse
  const [phone, setPhone] = useState("");
  const [bank, setBank] = useState(""); const [userType, setUserType] = useState<0 | 1>(0); const [idType, setIdType] = useState("CC"); const [idNum, setIdNum] = useState("");

  useEffect(() => {
    let alive = true;
    void wrapQuote(wrapId).then((r) => {
      if (!alive) return;
      if (r.quote) setQ(r.quote); else setErr(r.error ?? "");
    });
    return () => { alive = false; };
  }, [wrapId]);

  // Consulta el resultado del pago (3DS, push de Nequi o regreso del banco PSE)
  useEffect(() => {
    if (!purchase) return;
    let alive = true;
    const t0 = Date.now();
    let timer: ReturnType<typeof setTimeout>;
    const stop = (m: string) => { setPurchase(null); setChallenge(null); setNequiWait(false); setBusy(false); setErr(m); };
    const tick = async () => {
      const st = await wrapStatus(purchase);
      if (!alive) return;
      if (st.status === "APPROVED") { setPurchase(null); setBusy(false); onPaid(); return; }
      if (st.status === "DECLINED") return stop("El pago fue rechazado. Prueba con otro medio.");
      if (st.status === "ERROR" || st.status === "VOIDED") return stop("No se pudo procesar el pago. Inténtalo de nuevo.");
      setChallenge(st.challenge_html ? decodeHtml(st.challenge_html) : null);
      if (st.bank_url && tab === "pse") { window.location.href = st.bank_url; return; }
      if (Date.now() - t0 > 5 * 60e3) return stop("El pago tardó demasiado. Si se aprueba, tu Wrapped se desbloquea solo en unos minutos.");
      timer = setTimeout(tick, 2500);
    };
    timer = setTimeout(tick, 1500);
    return () => { alive = false; clearTimeout(timer); };
  }, [purchase, tab, onPaid]);

  async function refresh() {
    const r = await wrapQuote(wrapId, q?.coupon ?? "");
    if (r.quote) setQ(r.quote);
  }

  async function applyCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (!coupon.trim() || checking) return;
    setChecking(true); setCouponErr("");
    const r = await wrapQuote(wrapId, coupon);
    setChecking(false);
    if (r.quote) setQ(r.quote); else setCouponErr(r.error ?? "Cupón no válido.");
  }

  async function removeCoupon() {
    setCoupon(""); setCouponErr("");
    const r = await wrapQuote(wrapId, "");
    if (r.quote) setQ(r.quote);
  }

  async function claimFree() {
    if (busy || !q) return;
    setBusy(true); setErr("");
    const r = await wrapBuyFree(wrapId, q.coupon ?? "");
    if (r.ok) { setBusy(false); return onPaid(); }
    setBusy(false);
    setErr(r.error ?? "No se pudo completar.");
  }

  async function pay() {
    if (busy || !q) return;
    setErr("");
    if (!okTerms || !okData) return setErr("Acepta los términos y la autorización de datos de Wompi para continuar.");
    setBusy(true);
    let r;
    if (tab === "card") {
      const d = num.replace(/\D/g, ""); const m = exp.replace(/\D/g, "");
      if (d.length < 13 || m.length !== 4 || cvc.length < 3 || holder.trim().length < 5) { setBusy(false); return setErr("Revisa los datos de la tarjeta."); }
      const tk = await tokenizeCard(q.base, q.public_key, { number: d, cvc, exp_month: m.slice(0, 2), exp_year: m.slice(2, 4), card_holder: holder.trim() });
      if (!tk.id) { setBusy(false); return setErr(tk.error ?? "Revisa los datos de la tarjeta."); }
      r = await wrapPay(q, { method: "card", cardToken: tk.id, holder: holder.trim() });
    } else if (tab === "nequi") {
      r = await wrapPay(q, { method: "nequi", phone: phone.replace(/\D/g, "") });
    } else {
      if (!bank) { setBusy(false); return setErr("Elige tu banco."); }
      r = await wrapPay(q, { method: "pse", bank, userType, legalIdType: idType, legalId: idNum, phone: phone.replace(/\D/g, "") || undefined });
    }
    if (!r.purchase_id) {
      setBusy(false);
      await refresh(); // Wompi solo deja usar cada token de aceptación una vez
      return setErr(r.error === "quote_expired" ? "El precio venció. Lo actualicé: revisa el total e inténtalo otra vez." : (r.error ?? "No se pudo completar el pago."));
    }
    if (tab === "nequi") setNequiWait(true);
    setPurchase(r.purchase_id);
  }

  if (!q && !err) return <div className={s.box}><p className={s.note}>Preparando el pago…</p></div>;
  if (!q) return <div className={s.box}><p className={s.err}>{err}</p></div>;

  const locked = busy || purchase !== null;
  const free = q.final === 0;
  const byCoupon = !!q.coupon && q.percent > (q.promo_percent ?? 0);
  const applied = !!q.coupon;
  const couponBox = (
    <div className={s.coupon}>
      <button type="button" className={s.couponToggle} aria-expanded={couponOpen || applied} onClick={() => setCouponOpen((o) => !o)} disabled={applied || locked}>
        {applied ? `Cupón ${q.coupon} aplicado` : "¿Tienes un cupón?"}
      </button>
      {(couponOpen || applied) && (
        <form onSubmit={applyCoupon} className={s.couponRow} noValidate>
          <input aria-label="Código del cupón" value={coupon} onChange={(e) => { setCoupon(e.target.value.toUpperCase()); setCouponErr(""); }} placeholder="Código del cupón" autoCapitalize="characters" autoComplete="off" spellCheck={false} disabled={applied || locked} />
          {applied
            ? <button type="button" onClick={() => void removeCoupon()} disabled={locked}>Quitar</button>
            : <button type="submit" disabled={checking || locked || !coupon.trim()}>{checking ? "…" : "Aplicar"}</button>}
        </form>
      )}
      {couponErr && <p className={s.err} role="alert">{couponErr}</p>}
    </div>
  );

  if (free) {
    return (
      <div className={s.box}>
        <h2 className={s.h}>Desbloquéalo</h2>
        <p className={s.price}><b>Gratis</b> con tu cupón {q.coupon}</p>
        {couponBox}
        {err && <p className={s.err} role="alert">{err}</p>}
        <button type="button" className={s.btn} onClick={() => void claimFree()} disabled={locked}>{locked ? "Procesando…" : "Desbloquear gratis"}</button>
      </div>
    );
  }

  return (
    <div className={s.box}>
      <h2 className={s.h}>Desbloquéalo</h2>
      <p className={s.price}>
        <b>{money(q.final)}</b> · {copMoney(q.cop)}
        {byCoupon ? <><br />Cupón {q.coupon} (−{q.percent}%, antes {money(q.price)})</>
          : q.has_calendar && <><br />Precio por haber hecho tu calendario (antes {money(q.price)})</>}
      </p>
      {couponBox}

      <div className={s.tabs} role="group" aria-label="Medio de pago">
        {(["card", "nequi", "pse"] as Tab[]).map((t) => (
          <button key={t} type="button" aria-pressed={tab === t} disabled={locked} onClick={() => setTab(t)}>
            {t === "card" ? "Tarjeta" : t === "nequi" ? "Nequi" : "PSE"}
          </button>
        ))}
      </div>

      <div className={s.f}>
        {tab === "card" && (
          <>
            <input inputMode="numeric" autoComplete="cc-number" placeholder="Número de tarjeta" value={num} onChange={(e) => setNum(e.target.value)} disabled={locked} />
            <div className={s.row}>
              <input inputMode="numeric" autoComplete="cc-exp" placeholder="MM/AA" value={exp} onChange={(e) => setExp(e.target.value)} disabled={locked} />
              <input inputMode="numeric" autoComplete="cc-csc" placeholder="CVC" value={cvc} onChange={(e) => setCvc(e.target.value.replace(/\D/g, "").slice(0, 4))} disabled={locked} />
            </div>
            <input autoComplete="cc-name" placeholder="Nombre como aparece en la tarjeta" value={holder} onChange={(e) => setHolder(e.target.value)} disabled={locked} />
          </>
        )}
        {tab === "nequi" && (
          <>
            <input inputMode="tel" autoComplete="tel" placeholder="Celular con Nequi (10 dígitos)" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={locked} />
            <p className={s.note}>Te llega una notificación en la app de Nequi para aprobar el pago.</p>
          </>
        )}
        {tab === "pse" && (
          <>
            <select value={bank} onChange={(e) => setBank(e.target.value)} disabled={locked} aria-label="Banco">
              <option value="">Elige tu banco</option>
              {q.banks.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}
            </select>
            <div className={s.row}>
              <select value={userType} onChange={(e) => setUserType(Number(e.target.value) === 1 ? 1 : 0)} disabled={locked} aria-label="Tipo de persona">
                <option value={0}>Persona natural</option>
                <option value={1}>Persona jurídica</option>
              </select>
              <select value={idType} onChange={(e) => setIdType(e.target.value)} disabled={locked} aria-label="Tipo de documento">
                {ID_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
            <input inputMode="numeric" placeholder="Número de documento" value={idNum} onChange={(e) => setIdNum(e.target.value)} disabled={locked} />
            <input inputMode="tel" placeholder="Celular (opcional)" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={locked} />
            <p className={s.note}>Te llevamos a tu banco para aprobar el pago y luego regresas aquí.</p>
          </>
        )}

        <label className={s.chk}><input type="checkbox" checked={okTerms} onChange={(e) => setOkTerms(e.target.checked)} disabled={locked} />
          <span>Acepto los <a href={q.wompi.terms_url} target="_blank" rel="noopener noreferrer">términos y condiciones de Wompi</a>.</span></label>
        <label className={s.chk}><input type="checkbox" checked={okData} onChange={(e) => setOkData(e.target.checked)} disabled={locked} />
          <span>Autorizo el <a href={q.wompi.privacy_url} target="_blank" rel="noopener noreferrer">tratamiento de mis datos personales</a> para procesar el pago.</span></label>

        {err && <p className={s.err} role="alert">{err}</p>}
        {nequiWait && <p className={s.note}>Abre Nequi y aprueba el pago…</p>}
        <button type="button" className={s.btn} onClick={pay} disabled={locked}>
          {locked ? "Procesando…" : `Pagar ${money(q.final)}`}
        </button>
        {q.test && <p className={s.note}>Modo de pruebas de Wompi.</p>}
      </div>
      {challenge && <iframe className={s.frame} style={{ height: 420 }} srcDoc={challenge} title="Verificación del banco" />}
    </div>
  );
}
