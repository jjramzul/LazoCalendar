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
import EstanteriaBanner from "./estanteria/EstanteriaBanner";
import ParaQuienMas from "./ParaQuienMas";
import CreatorOpinion from "./CreatorOpinion";
import { CardShare } from "./ShareBox";
import LockedPopup from "./LockedPopup";
import MisWrapped from "./wrapped/MisWrapped";
import { listMyWraps } from "@/lib/wrapped/api";
import { CREAR_CALENDARIO, goCrear, setIntent, startNewCalendar } from "@/lib/intent";
import { resolveAvatar } from "@/lib/avatars";
import Avatar from "./Avatar";
import AvatarPicker from "./AvatarPicker";
import crear from "./Crear.module.css";
import styles from "./Perfil.module.css";


const TYPE_LABEL: Record<string, string> = { adviento: "Adviento", cumpleanos: "Cumpleaños", personalizado: "Personalizado", unico: "Una sola sorpresa" };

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

function Profile({ sess, info, reload }: { sess: Session; info: MyInfo | null | undefined; reload: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(() => displayName(sess));
  const [av, setAv] = useState(() => resolveAvatar(sess.user.id, sess.user.user_metadata as Record<string, unknown> | undefined));
  const [pickAv, setPickAv] = useState(false);
  const [avBusy, setAvBusy] = useState(false);
  const [avErr, setAvErr] = useState("");
  const [editing, setEditing] = useState(false);
  const [sharedCode, setSharedCode] = useState("");
  const [lockCode, setLockCode] = useState("");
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
  const full = !!info && (info.drafts ?? 0) >= (info.drafts_max ?? 3) && (info.slots_left ?? 0) <= 0;
  const [mk, setMk] = useState<boolean | null>(null);
  const [mkBusy, setMkBusy] = useState(false);
  const [mkErr, setMkErr] = useState(false);
  const [askOff, setAskOff] = useState(false);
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

  async function saveAvatar(id: string, bg: string) {
    if (avBusy) return;
    setAvBusy(true);
    setAvErr("");
    const { error } = await supabase.auth.updateUser({ data: { avatar: id, avatar_bg: bg } });
    setAvBusy(false);
    if (error) return setAvErr("No se pudo guardar. Intenta de nuevo.");
    setAv({ id, bg, chosen: true });
    setPickAv(false);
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
      {lockCode && <LockedPopup single={list.find((c) => c.gift_code === lockCode)?.type === "unico"} code={lockCode} onClose={() => setLockCode("")} />}
      {pickAv && <AvatarPicker initial={av} saving={avBusy} error={avErr} onSave={(i, b) => void saveAvatar(i, b)} onClose={() => setPickAv(false)} />}
      <div className={crear.head}>
        <Link href="/" className={crear.round} aria-label="Volver al inicio">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </Link>
        <h1 className={crear.h1}>Mi perfil</h1>
      </div>

      <section className={styles.card}>
        <div className={styles.avatarWrap}>
          <Avatar id={av.id} bg={av.bg} size={76} />
          <button type="button" className={styles.pencil} aria-label="Cambiar personaje" onClick={() => { setAvErr(""); setPickAv(true); }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" /></svg>
          </button>
        </div>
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

      {info?.free_available && (
        <Link href="/crear" className={styles.gift}>
          <span><b>Tu primer regalo es gratis</b>Un calendario, un Wrapped o una sola sorpresa: tú eliges.</span>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
        </Link>
      )}

      <EstanteriaBanner />

      <h2 className={styles.h2}>Mis calendarios</h2>
      {info === undefined && <p className={crear.hint}>Cargando…</p>}
      {info === null && <p className={crear.err} role="alert" style={{ textAlign: "left" }}>No pude cargar tus calendarios. <button type="button" className={crear.linkBtn} onClick={reload}>Reintentar</button></p>}
      {info && list.length === 0 && <p className={crear.hint}>Aún no tienes calendarios. Crea el primero y sorprende a alguien.</p>}
      {list.map((c) => (
        <div key={c.gift_code} className={styles.cal}>
          <div className={styles.calHead}>
            <div className={styles.calTitle}>{c.title}</div>
            <span className={styles.badge}>{c.paid === false ? "Sin compartir" : (TYPE_LABEL[c.type] ?? c.type)}</span>
          </div>
          <div className={styles.calMeta}>{c.type === "unico" ? `Un único regalo · desde el ${niceDate(c.start_date)}` : <>{c.gift_count} {c.gift_count === 1 ? "regalo" : "regalos"} · empieza el {niceDate(c.start_date)}</>}</div>
          <div className={styles.calCode}>{c.gift_code.slice(0, 4)} {c.gift_code.slice(4)}</div>
          <div className={styles.mainRow}>
            {c.paid === false ? (
              <button type="button" className={styles.open} onClick={() => setLockCode(c.gift_code)}>{c.type === "unico" ? "Abrir regalo" : "Abrir calendario"}</button>
            ) : (
              <Link href={`/c/${c.gift_code}`} className={styles.open}>{c.type === "unico" ? "Abrir regalo" : "Abrir calendario"}</Link>
            )}
            <CardShare
              path={`/c/${c.gift_code}`}
              title={c.title}
              text={c.type === "unico" ? "Te preparé una sorpresa. Ábrela aquí:" : "Te preparé un calendario de regalos. Ábrelo aquí:"}
              locked={c.paid === false ? { label: "Desbloquear para compartir", lock: true, onClick: () => setLockCode(c.gift_code) } : undefined}
              onShared={() => setSharedCode(c.gift_code)}
            />
          </div>
          <div className={styles.tools}>
            <Link href={`/c/${c.gift_code}/editar`} className={styles.tool}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" /></svg>
              Editar
            </Link>
            <Link href={`/c/${c.gift_code}/respuestas`} className={styles.tool} onClick={(e) => { if (c.paid === false) { e.preventDefault(); setLockCode(c.gift_code); } }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /></svg>
              Respuestas
            </Link>
            {c.type !== "unico" && <button type="button" className={styles.tool} onClick={() => { setIntent({ dup: c.gift_code }); goCrear(router); }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 9h11v11H9zM5 15V4h11" /></svg>
              Duplicar
            </button>}
          </div>
        </div>
      ))}

      {full ? (
        <p className={crear.hint} style={{ textAlign: "center", margin: "16px 0 0" }}>Tienes {info?.drafts} calendarios sin compartir. Desbloquea uno para poder crear otro.</p>
      ) : (
        <Link href={CREAR_CALENDARIO} onClick={startNewCalendar} className={crear.primary} style={{ display: "flex", alignItems: "center", justifyContent: "center", marginTop: 16 }}>
          {list.length ? "Crea otro calendario" : "Crea su calendario"}
        </Link>
      )}

      {info && <MisWrapped />}

      {info && (
        <>
          <label className={crear.check} style={{ marginTop: 28, paddingTop: 18, borderTop: "1px solid rgba(255,255,255,.14)" }}>
            <input type="checkbox" checked={marketing} disabled={mkBusy} onChange={(e) => { if (e.target.checked) void toggleMarketing(true); else setAskOff(true); }} />
            <span className={crear.box} aria-hidden="true" />
            <span>
              <b>Novedades y promociones de Lazo</b>
              <small>{marketing ? "Activado: te escribimos a " + email + " con ofertas. Puedes retirarlo cuando quieras." : "Desactivado. Actívalo para recibir ofertas y novedades en " + email + "."}</small>
              {mkErr && <small role="alert" style={{ color: "#ffb4a8" }}>No se pudo guardar. Intenta de nuevo.</small>}
            </span>
          </label>
          {askOff && marketing && (
            <div role="alertdialog" aria-label="Confirmar" className={styles.shareNote} style={{ display: "grid", gap: 10 }}>
              <span>¿Seguro que quieres dejar de recibir novedades y promociones?</span>
              <div className={styles.shareRow} style={{ marginTop: 0 }}>
                <button type="button" className={styles.shareBtn} onClick={() => setAskOff(false)}>Mantener</button>
                <button type="button" className={styles.shareBtn} disabled={mkBusy} onClick={() => { setAskOff(false); void toggleMarketing(false); }}>Sí, desactivar</button>
              </div>
            </div>
          )}
        </>
      )}

      {info && <WrappedBanner />}

      {info && list.length > 0 && <><Banner place="perfil" /><ParaQuienMas place="perfil" /></>}

      <AccountFooter email={email} onChanged={reload} canClaim={!full}>
        {isAdmin && <Link href="/admin" className={crear.secondary} style={{ width: "100%", margin: 0 }}>Panel admin</Link>}
      </AccountFooter>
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
