"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { myCalendars, type MyCalendar } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { AccountFooter, AuthScreen } from "./Auth";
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

function Profile({ sess, info, reload }: { sess: Session; info: { max: number; calendars: MyCalendar[] } | null | undefined; reload: () => void }) {
  const [name, setName] = useState(() => displayName(sess));
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const email = sess.user.email ?? "";
  const list = info?.calendars ?? [];
  const max = info?.max ?? 1;
  const full = !!info && list.length >= max;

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
      <div className={crear.top}>
        <Link href="/" className={crear.round} aria-label="Volver al inicio">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </Link>
        <span className={crear.pill}>Mi perfil</span>
        <span style={{ width: 44 }} />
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
        <div><b>{info ? list.reduce((a, c) => a + c.gift_count, 0) : "–"}</b><span>regalos</span></div>
        <div><b>{info ? `${list.length}/${max}` : "–"}</b><span>plan gratis</span></div>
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
          <div className={styles.actions}>
            <Link href={`/c/${c.gift_code}`} className={styles.mini}>Abrir</Link>
            <Link href={`/c/${c.gift_code}/editar`} className={styles.miniGhost}>Editar</Link>
          </div>
        </div>
      ))}

      {full ? (
        <p className={crear.hint} style={{ marginTop: 14 }}>Ya usaste {max === 1 ? "tu calendario gratis" : `tus ${max} calendarios`}. Más adelante habrá planes con más.</p>
      ) : (
        <Link href="/crear" className={crear.primary} style={{ display: "flex", alignItems: "center", justifyContent: "center", marginTop: 16 }}>Crear calendario</Link>
      )}

      <AccountFooter email={email} onChanged={reload} />
      <p className={crear.hint} style={{ textAlign: "center", marginTop: 20 }}>
        <Link href="/terminos" style={{ textDecoration: "underline" }}>Términos</Link> · <Link href="/privacidad" style={{ textDecoration: "underline" }}>Política de privacidad</Link>
      </p>
    </main>
  );
}

export default function Perfil() {
  const [sess, setSess] = useState<Session | null | undefined>(undefined);
  const [info, setInfo] = useState<{ max: number; calendars: MyCalendar[] } | null | undefined>(undefined);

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
