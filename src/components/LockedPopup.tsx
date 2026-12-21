"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { money, quoteCalendar, type Quote } from "@/lib/api";
import pay from "./wrapped/WrappedPay.module.css";

/** Aviso emotivo para un calendario que aún no se ha desbloqueado (no se puede compartir). */
export default function LockedPopup({ code, onClose }: { code: string; onClose: () => void }) {
  const [quote, setQuote] = useState<Quote | null>(null);
  useEffect(() => {
    let alive = true;
    void quoteCalendar("").then((r) => { if (alive && r.quote) setQuote(r.quote); });
    return () => { alive = false; };
  }, []);
  return (
    <div role="dialog" aria-modal="true" aria-label="Calendario sin compartir" onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 60, background: "rgba(10,5,4,.78)", display: "grid", placeItems: "center", padding: 20 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "min(100%,380px)", borderRadius: 26, padding: "26px 22px 22px", marginTop: 40, background: "linear-gradient(160deg,#4a1a2c,#2a0f1a)", border: "1px solid rgba(255,217,138,.4)", boxShadow: "0 24px 60px rgba(0,0,0,.5)", color: "#fff1e3", textAlign: "center" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/3d/star.png" alt="" width={84} height={84} draggable={false} style={{ display: "block", margin: "-56px auto 8px", width: 84, height: "auto", filter: "drop-shadow(0 12px 18px rgba(0,0,0,.45))" }} />
        <h2 style={{ fontFamily: "var(--display)", fontSize: 30, lineHeight: 1, margin: "0 0 20px" }}>Tu regalo está esperando</h2>
        <p style={{ margin: "0 0 8px", fontSize: 15, lineHeight: 1.45, opacity: .92 }}>
          Este calendario está bloqueado: solo tú lo ves.
        </p>
        <p style={{ margin: "0 0 14px", fontSize: 15, lineHeight: 1.45, opacity: .92 }}>
          Hiciste cada día pensando en ella. Entrégale una sorpresa que va a recordar.
        </p>
        <div style={{ margin: "0 0 4px", font: "700 13px var(--body)", letterSpacing: ".02em", color: "#ffd98a", whiteSpace: "nowrap" }}>Pago único, sin suscripción</div>
        <p style={{ margin: "0 0 18px", fontSize: 15, lineHeight: 1.1 }}>
          {quote && quote.final < quote.price && <s style={{ opacity: .6, marginRight: 8 }}>{money(quote.price)}</s>}
          <b style={{ fontSize: 32, color: "#ffd98a", fontFamily: "var(--display)", display: "inline-block", minWidth: 90, opacity: quote ? 1 : .45 }}>{quote ? money(quote.final) : "…"}</b>
        </p>
        <Link href={`/comprar?c=${code}`} className={pay.btn} style={{ display: "block", textDecoration: "none", textAlign: "center", padding: 14 }}>Desbloquear para compartir</Link>
        <button type="button" onClick={onClose} style={{ marginTop: 12, background: "none", border: 0, color: "#fff1e3", opacity: .7, font: "600 14px var(--body)", textDecoration: "underline", cursor: "pointer" }}>Seguir armándolo</button>
      </div>
    </div>
  );
}
