"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { money } from "@/lib/api";
import { wrapLog, wrapQuote, type WrapQuote } from "@/lib/wrapped/api";
import pay from "./WrappedPay.module.css";
import { useThemeImage } from "../Theme";

const cache = new Map<string, { at: number; p: ReturnType<typeof wrapQuote> }>();
/** Pide el precio por adelantado para que el pop-up lo muestre al instante. */
export function prefetchGate(id: string) {
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < 5 * 60e3) return hit.p;
  const p = wrapQuote(id);
  cache.set(id, { at: Date.now(), p });
  return p;
}

/** Pop-up previo a la pasarela: cuenta que cuesta y muestra el descuento solo a quien ya creó un calendario. */
export default function PayGate({ id, onClose }: { id: string; onClose: () => void }) {
  const art = useThemeImage();
  const router = useRouter();
  const [ask, setAsk] = useState<WrapQuote | null>(null);

  useEffect(() => {
    let alive = true;
    void prefetchGate(id).then((r) => {
      if (!alive) return;
      if (r.quote) { setAsk(r.quote); void wrapLog("price_view", id); } else router.push(`/wrapped/${id}/pagar`);
    });
    return () => { alive = false; };
  }, [id, router]);

  return (
    <div role="dialog" aria-modal="true" aria-label="Desbloquear Wrapped" onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 50, background: "rgba(var(--c-0a0504),.7)", display: "grid", placeItems: "center", padding: 20 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "min(100%,380px)", borderRadius: 26, padding: "26px 22px 22px", marginTop: 40, background: "linear-gradient(160deg,rgb(var(--wine-c)),rgb(var(--c-2a0f1a)))", border: "1px solid rgba(var(--gold-c),.4)", color: "rgb(var(--cream-c))", fontFamily: "var(--body)", textAlign: "center" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={art("gift_red")} alt="" width={96} height={96} draggable={false} style={{ display: "block", margin: "-58px auto 6px", width: 96, height: "auto", filter: "drop-shadow(0 12px 18px rgba(0,0,0,.5))" }} />
        <h2 style={{ fontFamily: "var(--display)", fontSize: 32, lineHeight: 1, margin: "0 0 20px" }}>Tu historia ya está lista</h2>
        <p style={{ margin: "0 0 14px", fontSize: 15, lineHeight: 1.45, opacity: .92 }}>
          <span style={{ display: "block", marginBottom: 10 }}>Este Wrapped está bloqueado: solo tú lo ves.</span>
          Cada palabra, cada recuerdo y cada canción ya están en su sitio. Falta un último paso para que esa persona especial lo abra y sienta todo lo que le quieres decir.
        </p>
        <div style={{ margin: "0 0 4px", font: "700 13px var(--body)", letterSpacing: ".02em", color: "rgb(var(--gold-c))", whiteSpace: "nowrap" }}>
          {ask?.free_gift ? "Es el regalo gratis de tu cuenta" : ask?.has_calendar ? "Descuento por haber creado un calendario" : "Pago único, sin suscripción"}
        </div>
        <p style={{ margin: "0 0 18px", fontSize: 15, lineHeight: 1.1 }}>
          {ask && ask.final < ask.price && <s style={{ opacity: .6, marginRight: 8 }}>{money(ask.price)}</s>}
          <b style={{ fontSize: 32, color: "rgb(var(--gold-c))", fontFamily: "var(--display)", display: "inline-block", minWidth: 90, opacity: ask ? 1 : .45 }}>{ask ? money(ask.final) : "…"}</b>
        </p>
        <Link href={`/wrapped/${id}/pagar`} className={pay.btn} style={{ display: "block", textDecoration: "none", textAlign: "center", padding: 14 }}>Regalarlo ahora</Link>
        <div style={{ marginTop: 12 }}><button type="button" style={{ background: "none", border: 0, padding: "6px 10px", color: "rgb(var(--cream-c))", opacity: .7, font: "600 14px var(--body)", cursor: "pointer", textDecoration: "underline" }} onClick={onClose}>Ahora no</button></div>
      </div>
    </div>
  );
}
