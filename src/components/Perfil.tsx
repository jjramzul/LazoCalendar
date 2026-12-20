"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { myCalendars, setMarketing, type MyInfo } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { AccountFooter, AuthScreen } from "./Auth";
import Banner from "./Banner";
import WrappedBanner from "./wrapped/WrappedBanner";
import ParaQuienMas from "./ParaQuienMas";
import CreatorOpinion from "./CreatorOpinion";
import MisWrapped from "./wrapped/MisWrapped";
import { listMyWraps } from "@/lib/wrapped/api";
import { setIntent } from "@/lib/intent";
import crear from "./Crear.module.css";
import styles from "./Perfil.module.css";


const TYPE_LABEL: Record<string, string> = { adviento: "Adviento", cumpleanos: "Cumpleaños", personalizado: "Personalizado" };

function niceDate(d: string): string {
  const [y, m, day] = d.split("-").map(Number);
  if (!y || !m || !day) return d;
  return new Date(y, m - 1, day).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" });
}

function displayName(s: Session): string {
  const md = s.user.user_metadata as Record<string, unknown> | undefined;
  const n = (md?.full_name ?? md?.name) as string | undefined;
  return (n && n.trim()) || (s.user.email ?? "").split("@")[0] || "Tú";
}

function Santa({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6.2 9.6C6.2 5.8 8.6 3 12 3c2.2 0 3.9.9 5 2.5" />
      <circle cx="19" cy="5.6" r="1.7" />
      <path d="M5 10h14" />
      <path d="M7 10v3.4c0 4 2.2 6.6 5 6.6s5-2.6 5-6.6V10" />
      <path d="M9.4 15c1.4-.9 3.8-.9 5.2 0" />
      <path d="M9.6 12.6h.01M14.4 12.6h.01" />
    </svg>
  );
}

function Profile({ sess, info, reload }: { sess: Session; info: MyInfo | null | undefined; reload: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(() => displayName(sess));
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState("");
  const [note, setNote] = useState<{ code: string; text: string } | null>(null);
  const [sharedCode, setSharedCode] = useState("");
  async function copyLink(url: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(url);
      return true;
    } catch {
      try {
        const t = document.createElement("textarea");
        t.value = url;
        t.setAttribute("readonly", "");
        t.style.position = "fixed";
        t.style.opacity = "0";
        document.body.appendChild(t);
        t.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(t);
        return ok;
      } catch {
        return false;
      }
    }
  }

  async function share(c: { gift_code: string; title: string }) {
    const url = `${window.location.origin}/c/${c.gift_code}`;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: c.title, text: "Te preparé un calendario de regalos. Ábrelo aquí:", url });
        setSharedCode(c.gift_code);
        return;
      } catch (e) {
        const name = e instanceof Error ? e.name : "error";
        if (name === "AbortError") return; // cerró el menú de compartir
        setNote({ code: c.gift_code, text: `No se pudo abrir el menú de compartir (${name}${e instanceof Error && e.message ? `: ${e.message}` : ""}). ` });
      }
    }
    if (await copyLink(url)) {
      setCopied(c.gift_code);
      setSharedCode(c.gift_code);
      setTimeout(() => { setCopied(""); setNote(null); }, 4000);
    } else {
      window.prompt("Copia este link:", url);
    }
  }
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const email = sess.user.email ?? "";
  const list = info?.calendars ?? [];
  const [wrapCount, setWrapCount] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    void listMyWraps().then((r) => { if (alive) setWrapCount(r.data?.wraps.length ?? 0); });
    return () => { alive = false; };
  }, []);
  const max = info?.max ?? 1;
  const full = !!info && list.length >= max;
  const [mk, setMk] = useState<boolean | null>(null);
  const [mkBusy, setMkBusy] = useState(false);
  const [mkErr, setMkErr] = useState(false);
  const marketing = mk ?? info?.marketing ?? false;
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    let live = true;
    void supabase.rpc("is_admin").then(({ data }) => { if (live) setIsAdmin(data === true); });
    return () => { live = false; };
  }, []);

  async function toggleMarketing(v: boolean) {
    if (mkBusy) return;
    setMkBusy(true);
    setMkErr(false);
    const ok = await setMarketing(v);
    setMkBusy(false);
    if (ok) setMk(v);
    else setMkErr(true);
  }

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    const n = draft.trim().slice(0, 40);
    if (!n || busy) return;
    setBusy(true);
    setErr("");
    const { error } = await supabase.auth.updateUser({ data: { full_name: n } });
    setBusy(false);
    if (error) return setErr("No se pudo guardar el nombre.");
    setName(n);
    setEditing(false);
  }

  return (
    <main className={crear.page} data-bg="dark">
      {sharedCode && <CreatorOpinion code={sharedCode} password={null} trigger="share" />}
      <div className={crear.head}>
        <Link href="/" className={crear.round} aria-label="Volver al inicio">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </Link>
        <h1 className={crear.h1}>Mi perfil</h1>
      </div>

      <section className={styles.card}>
        <div className={styles.avatar}><Santa /></div>
        <div className={styles.who}>
          {editing ? (
            <form onSubmit={saveName} className={styles.nameForm}>
              <input className={crear.input} style={{ marginTop: 0, height: 44 }} value={draft} maxLength={40} onChange={(e) => setDraft(e.target.value)} placeholder="Tu nombre" aria-label="Tu nombre" />
              <button type="submit" className={styles.mini} disabled={busy}>Guardar</button>
              <button type="button" className={styles.miniGhost} onClick={() => { setEditing(false); setErr(""); }}>Cancelar</button>
            </form>
          ) : (
            <>
              <div className={styles.name}>{name}</div>
              <button type="button" className={crear.linkBtn} onClick={() => { setDraft(name); setEditing(true); }}>Cambiar nombre</button>
            </>
          )}
          <div className={styles.mail}>{email}</div>
          {err && <p role="alert" className={crear.err} style={{ margin: "6px 0 0", minHeight: 0, textAlign: "left" }}>{err}</p>}
        </div>
      </section>

      <div className={styles.stats}>
        <div><b>{info ? list.length : "–"}</b><span>{list.length === 1 ? "calendario" : "calendarios"}</span></div>
        <div><b>{wrapCount ?? "–"}</b><span>{wrapCount === 1 ? "wrapped" : "wrappeds"}</span></div>
      </div>

      <h2 className={styles.h2}>Mis calendarios</h2>
      {info === undefined && <p className={crear.hint}>Cargando…</p>}
      {info === null && <p className={crear.err} role="alert" style={{ textAlign: "left" }}>No pude cargar tus calendarios. <button type="button" className={crear.linkBtn} onClick={reload}>Reintentar</button></p>}
      {info && list.length === 0 && <p className={crear.hint}>Aún no tienes calendarios. Crea el primero y sorprende a alguien.</p>}
      {list.map((c) => (
        <div key={c.gift_code} className={styles.cal}>
          <div className={styles.calHead}>
            <div className={styles.calTitle}>{c.title}</div>
            <span className={styles.badge}>{TYPE_LABEL[c.type] ?? c.type}</span>
          </div>
          <div className={styles.calMeta}>{c.gift_count} {c.gift_count === 1 ? "regalo" : "regalos"} · empieza el {niceDate(c.start_date)}</div>
          <div className={styles.calCode}>{c.gift_code.slice(0, 4)} {c.gift_code.slice(4)}</div>
          <div className={styles.mainRow}>
            <Link href={`/c/${c.gift_code}`} className={styles.open}>Abrir calendario</Link>
            <button type="button" className={styles.share} style={{ marginLeft: 0 }} onClick={() => void share(c)} aria-label={`Compartir el link de ${c.title}`}>
              {copied === c.gift_code ? (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
              ) : (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 11.5L13.5 4.5V8.6C7.4 9 4 12.8 3 19.5c2.6-3.6 5.8-5.2 10.5-5.2v4.4z" /></svg>
              )}
            </button>
          </div>
          <div className={styles.tools}>
            <Link href={`/c/${c.gift_code}/editar`} className={styles.tool}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" /></svg>
              Editar
            </Link>
            <Link href={`/c/${c.gift_code}/respuestas`} className={styles.tool}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /></svg>
              Respuestas
            </Link>
            <button type="button" className={styles.tool} onClick={() => { setIntent({ dup: c.gift_code }); router.push(full ? "/comprar" : "/crear"); }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 9h11v11H9zM5 15V4h11" /></svg>
              Duplicar
            </button>
          </div>
          {note?.code === c.gift_code && <p className={styles.shareNote} role="status">{note.text}Copié el link.</p>}
        </div>
      ))}

      {info && <p className={crear.hint} style={{ textAlign: "center", margin: "16px 0 0" }}>{max} {max === 1 ? "calendario comprado" : "calendarios comprados"} · {list.length} {list.length === 1 ? "usado" : "usados"}</p>}
      <Link href={full ? "/comprar" : "/crear"} className={crear.primary} style={{ display: "flex", alignItems: "center", justifyContent: "center", marginTop: 8 }}>
        {full ? "Añadir otro calendario" : "Crear calendario"}
      </Link>
      {!full && (
        <Link href="/comprar" className={crear.secondary}>Comprar otro calendario</Link>
      )}

      {info && <MisWrapped />}

      {info && <WrappedBanner />}

      {info && list.length > 0 && <><Banner place="perfil" /><ParaQuienMas place="perfil" /></>}

      {info && (
        <label className={crear.check} style={{ marginTop: 22 }}>
          <input type="checkbox" checked={marketing} disabled={mkBusy} onChange={(e) => void toggleMarketing(e.target.checked)} />
          <span className={crear.box} aria-hidden="true" />
          <span>
            <b>Novedades y promociones de Lazo</b>
            <small>{marketing ? "Activado: te escribimos a " + email + " con ofertas. Puedes retirarlo cuando quieras." : "Desactivado. Actívalo para recibir ofertas y novedades en " + email + "."}</small>
            {mkErr && <small role="alert" style={{ color: "#ffb4a8" }}>No se pudo guardar. Intenta de nuevo.</small>}
          </span>
        </label>
      )}

      {isAdmin && (
        <Link href="/admin" className={crear.secondary} style={{ marginTop: 14 }}>Panel admin</Link>
      )}

      <AccountFooter email={email} onChanged={reload} canClaim={!full} />
      <p className={crear.hint} style={{ textAlign: "center", marginTop: 20 }}>
        <Link href="/terminos" style={{ textDecoration: "underline" }}>Términos</Link> · <Link href="/privacidad" style={{ textDecoration: "underline" }}>Política de privacidad</Link>
      </p>
    </main>
  );
}

export default function Perfil() {
  const [sess, setSess] = useState<Session | null | undefined>(undefined);
  const [info, setInfo] = useState<MyInfo | null | undefined>(undefined);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSess(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSess(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const uid = sess?.user.id;
  const load = useCallback(async () => {
    setInfo(await myCalendars());
  }, []);
  useEffect(() => {
    if (!uid) return;
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [uid, load]);

  if (sess === undefined) return <main className={crear.page} data-bg="dark" aria-busy="true" />;
  if (!sess) return <AuthScreen redirect="/perfil" title="Entra a tu cuenta" />;
  return <Profile key={sess.user.id} sess={sess} info={info} reload={load} />;
}
