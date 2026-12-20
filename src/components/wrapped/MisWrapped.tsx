"use client";

import { shareLink } from "@/lib/wrapped/share";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createWrap, getWrapEdit, listMyWraps, saveWrap, type WrapItem } from "@/lib/wrapped/api";
import { uploadMedia, withMedia } from "@/lib/wrapped/media";
import type { WrappedView } from "@/lib/wrapped/view";
import PayGate from "./PayGate";
import crear from "../Crear.module.css";
import styles from "../Perfil.module.css";

const when = (d: string) => new Date(d).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" });

const Pen = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" /></svg>;
const Copy = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 9h11v11H9zM5 15V4h11" /></svg>;

export default function MisWrapped() {
  const router = useRouter();
  const [gate, setGate] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [items, setItems] = useState<WrapItem[] | null>(null);
  const [copied, setCopied] = useState("");
  useEffect(() => {
    let alive = true;
    void listMyWraps().then((r) => { if (alive) setItems(r.data?.wraps ?? []); });
    return () => { alive = false; };
  }, []);
  if (items === null) return null;

  async function share(w: WrapItem) {
    if (!w.slug) return;
    const url = `${window.location.origin}/wrapped/v/${w.slug}`;
    { const r = await shareLink(url); if (r === "copied") { setCopied(w.id); setTimeout(() => setCopied(""), 2000); } }
  }

  // Duplicar: nuevo borrador con los mismos textos y copia de las fotos (cada Wrapped guarda las suyas).
  async function duplicate(w: WrapItem) {
    if (busy) return;
    setErr(""); setBusy(w.id);
    try {
      const e = await getWrapEdit(w.id);
      if (!e.data) throw new Error("No pude abrir ese Wrapped.");
      const c = await createWrap();
      if (!c.data) throw new Error(c.error === "too_many_drafts" ? "Ya tienes 5 borradores sin pagar." : "No pude duplicarlo. Inténtalo otra vez.");
      const nid = c.data.id;
      const d = JSON.parse(JSON.stringify(e.data.data)) as WrappedView;
      const src = await withMedia({ ...d, mode: "preview" } as WrappedView, { wrapId: w.id });
      const copy = async (url?: string): Promise<string | undefined> => {
        if (!url) return undefined;
        try { const b = await (await fetch(url)).blob(); return (await uploadMedia(nid, b)).path; } catch { return undefined; }
      };
      if (d.photoPath) d.photoPath = await copy(src.photoUrl);
      for (let i = 0; i < d.moments.length; i++) if (d.moments[i].path) d.moments[i].path = await copy(src.moments[i]?.src);
      for (let i = 0; i < (d.blocks?.length ?? 0); i++) {
        const b = d.blocks![i];
        if (b.type === "photo" && b.path) b.path = await copy(src.blocks?.[i] && "src" in src.blocks[i] ? (src.blocks[i] as { src?: string }).src : undefined);
      }
      if (d.letter?.media) d.letter = { ...d.letter, media: d.letter.media.path ? { ...d.letter.media, path: await copy(src.letter?.media?.src) } as never : undefined };
      const sv = await saveWrap(nid, d);
      if (!sv.data) throw new Error("No pude guardar la copia.");
      router.push(`/wrapped?editar=${nid}`);
    } catch (x) {
      setErr(x instanceof Error ? x.message : "No pude duplicarlo.");
      setBusy("");
    }
  }

  return (
    <section aria-label="Mis Wrapped">
      <h2 className={styles.h2} style={{ marginTop: 28 }}>Mis Wrapped</h2>
      {items.length === 0 && <p className={crear.hint}>Aún no tienes Wrapped. Cuenta vuestra historia en formato historias.</p>}
      {items.map((w) => {
        const paid = w.status === "pagado";
        const title = w.names?.filter(Boolean).join(" y ") || "Wrapped sin nombres";
        return (
          <div key={w.id} className={styles.cal}>
            <div className={styles.calHead}>
              <div className={styles.calTitle}>{title}</div>
              <span className={styles.badge}>{paid ? "Wrapped" : "Borrador"}</span>
            </div>
            <div className={styles.calMeta}>{paid ? "Listo para compartir" : "Sin compartir"} · actualizado el {when(w.updated_at)}</div>
            <div className={styles.mainRow}>
              <Link href={`/wrapped/${w.id}`} className={styles.open}>{paid ? "Abrir Wrapped" : "Ver vista previa"}</Link>
              {(
                <button type="button" className={styles.share} style={{ marginLeft: 0 }} onClick={() => (paid ? void share(w) : setGate(w.id))} aria-label={paid ? `Copiar el enlace de ${title}` : `Compartir ${title}`}>
                  {copied === w.id ? (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                  ) : (
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 11.5L13.5 4.5V8.6C7.4 9 4 12.8 3 19.5c2.6-3.6 5.8-5.2 10.5-5.2v4.4z" /></svg>
                  )}
                </button>
              )}
            </div>
            <div className={styles.tools} style={{ gridTemplateColumns: "repeat(2,1fr)" }}>
              <Link href={`/wrapped?editar=${w.id}`} className={styles.tool}>{Pen}Editar</Link>
              <button type="button" className={styles.tool} onClick={() => void duplicate(w)} disabled={!!busy}>{Copy}{busy === w.id ? "Duplicando…" : "Duplicar"}</button>
            </div>
          </div>
        );
      })}
      {err && <p role="alert" className={crear.err}>{err}</p>}
      {gate && <PayGate id={gate} onClose={() => setGate(null)} />}
      <Link href="/wrapped" className={crear.primary} style={{ display: "flex", alignItems: "center", justifyContent: "center", marginTop: 16 }}>
        {items.length ? "Crear otro Wrapped" : "Crear un Wrapped"}
      </Link>
    </section>
  );
}
