"use client";

import { useState } from "react";
import Link from "next/link";
import { copyText, shareLink } from "@/lib/wrapped/share";
import p from "./Panel.module.css";
import c from "./Perfil.module.css";
import { useThemeImage } from "./Theme";

const SHARE_ICON = "M21 11.5L13.5 4.5V8.6C7.4 9 4 12.8 3 19.5c2.6-3.6 5.8-5.2 10.5-5.2v4.4z";
const COPY_ICON = "M9 9h10v11H9zM5 15V4h10";
const LOCK_ICON = "M8 11V8a4 4 0 0 1 7.5-2M5 11h14v9H5z";

const prettyCode = (code: string) => (code.length > 4 ? `${code.slice(0, 4)} ${code.slice(4)}` : code);

function Ico({ d, size = 18 }: { d: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
}

/** Bloque grande de compartir: enlace, Copiar enlace, Compartir y código. Lo usan el panel del calendario y el Wrapped. */
export function ShareBox({ link, code, eyebrow, title, text, note, onShared, id }: {
  link: string; code?: string; eyebrow: string; title: string; text: string; note?: string; onShared?: () => void; id?: string;
}) {
  const art = useThemeImage();
  const [copied, setCopied] = useState(false);
  async function copy() {
    if (await copyText(link)) { setCopied(true); onShared?.(); setTimeout(() => setCopied(false), 1800); } else window.prompt("Copia el enlace", link);
  }
  async function share() {
    const r = await shareLink(link, title, text);
    if (r === "copied") { setCopied(true); setTimeout(() => setCopied(false), 1800); }
    if (r !== "none") onShared?.();
  }
  return (
    <section id={id} className={p.share} style={{ scrollMarginTop: 16 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={p.shareImg} src={art("star")} alt="" />
      <div className={p.eyebrow}>{eyebrow}</div>
      <div className={p.linkBox}>{link.replace(/^https?:\/\//, "")}</div>
      <div className={p.linkRow}>
        <button type="button" className={p.copy} onClick={() => void copy()} style={{ flex: 1, justifyContent: "center" }}><Ico d={COPY_ICON} />{copied ? "¡Copiado!" : "Copiar enlace"}</button>
        <button type="button" className={p.copy} onClick={() => void share()} style={{ flex: 1, justifyContent: "center" }}><Ico d={SHARE_ICON} />Compartir</button>
      </div>
      {code && (
        <div>
          <div className={p.small}>Código por si el link falla</div>
          <div className={p.bigCode}>{prettyCode(code)}</div>
        </div>
      )}
      {note && <div className={p.small} style={{ fontSize: 13 }}>{note}</div>}
    </section>
  );
}

/** Botón redondo de compartir para las tarjetas del perfil: abre el menú nativo en el celular y, si no hay, copia el enlace. */
export function CardShare({ path, title, text, locked, onShared }: {
  path: string; title: string; text: string; locked?: { label: string; href?: string; onClick?: () => void; lock?: boolean }; onShared?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  if (locked) {
    return locked.href ? (
      <Link href={locked.href} className={c.share} aria-label={locked.label} title={locked.label}><Ico d={LOCK_ICON} size={20} /></Link>
    ) : (
      <button type="button" className={c.share} onClick={locked.onClick} aria-label={locked.label} title={locked.label}><Ico d={locked.lock ? LOCK_ICON : SHARE_ICON} size={20} /></button>
    );
  }
  async function share() {
    const r = await shareLink(`${window.location.origin}${path}`, title, text);
    if (r === "copied") { setCopied(true); setTimeout(() => setCopied(false), 1800); }
    if (r !== "none") onShared?.();
  }
  return (
    <button type="button" className={c.share} onClick={() => void share()} aria-label={copied ? "Enlace copiado" : "Compartir"} title="Compartir">
      <Ico d={copied ? "M5 12.5l4.5 4.5L19 7.5" : SHARE_ICON} size={20} />
    </button>
  );
}
