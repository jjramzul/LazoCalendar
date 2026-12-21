"use client";

import { useState } from "react";
import Link from "next/link";
import { copyText, shareLink } from "@/lib/wrapped/share";
import p from "./Panel.module.css";
import c from "./Perfil.module.css";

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
      <img className={p.shareImg} src="/3d/star.png" alt="" />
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

/** Los mismos dos botones, en pequeño, para las tarjetas del perfil. Si está bloqueado, un solo botón. */
export function CardShare({ path, title, text, locked, onShared }: {
  path: string; title: string; text: string; locked?: { label: string; href?: string; onClick?: () => void }; onShared?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  if (locked) {
    return (
      <div className={c.shareRow}>
        {locked.href ? (
          <Link href={locked.href} className={c.shareBtn}><Ico d={LOCK_ICON} size={17} />{locked.label}</Link>
        ) : (
          <button type="button" className={c.shareBtn} onClick={locked.onClick}><Ico d={SHARE_ICON} size={17} />{locked.label}</button>
        )}
      </div>
    );
  }
  const url = () => `${window.location.origin}${path}`;
  async function copy() {
    if (await copyText(url())) { setCopied(true); onShared?.(); setTimeout(() => setCopied(false), 1800); } else window.prompt("Copia el enlace", url());
  }
  async function share() {
    const r = await shareLink(url(), title, text);
    if (r === "copied") { setCopied(true); setTimeout(() => setCopied(false), 1800); }
    if (r !== "none") onShared?.();
  }
  return (
    <div className={c.shareRow}>
      <button type="button" className={c.shareBtn} onClick={() => void copy()}><Ico d={COPY_ICON} size={17} />{copied ? "¡Copiado!" : "Copiar enlace"}</button>
      <button type="button" className={c.shareBtn} onClick={() => void share()}><Ico d={SHARE_ICON} size={17} />Compartir</button>
    </div>
  );
}
