"use client";

import Link from "next/link";
import pay from "./WrappedPay.module.css";
import { useThemeImage } from "../Theme";

/** Pop-up de "pago confirmado": un mensaje bonito antes de llevar a la persona a lo que acaba de desbloquear. */
export default function PaidPopup({ title, text, cta, href, backText, backHref }: { title: string; text: string; cta: string; href: string; backText?: string; backHref?: string }) {
  const art = useThemeImage();
  return (
    <div role="dialog" aria-modal="true" aria-label={title} style={{ position: "fixed", inset: 0, zIndex: 60, background: "rgba(var(--c-0a0504),.78)", display: "grid", placeItems: "center", padding: 20 }}>
      <div style={{ width: "min(100%,380px)", borderRadius: 26, padding: "26px 22px 22px", marginTop: 40, background: "linear-gradient(160deg,rgb(var(--c-3a1d16)),rgb(var(--c-1c0f0c)))", border: "1px solid rgba(var(--gold-c),.35)", color: "rgb(var(--cream-c))", fontFamily: "var(--body)", textAlign: "center" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={art("gift_red")} alt="" width={96} height={96} draggable={false} style={{ display: "block", margin: "-58px auto 6px", width: 96, height: "auto", filter: "drop-shadow(0 12px 18px rgba(0,0,0,.5))" }} />
        <h2 style={{ fontFamily: "var(--display)", fontSize: 32, lineHeight: 1, margin: "0 0 10px" }}>{title}</h2>
        <p style={{ margin: "0 0 18px", fontSize: 15, lineHeight: 1.45, opacity: .92 }}>{text}</p>
        <Link href={href} replace className={pay.btn} style={{ display: "block", textDecoration: "none", textAlign: "center", padding: 14 }}>{cta}</Link>
        {backText && backHref && (
          <div style={{ marginTop: 12 }}>
            <Link href={backHref} style={{ color: "rgb(var(--cream-c))", opacity: .7, font: "600 14px var(--body)", textDecoration: "underline" }}>{backText}</Link>
          </div>
        )}
      </div>
    </div>
  );
}
