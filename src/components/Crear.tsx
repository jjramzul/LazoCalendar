"use client";

import StepsBar from "./StepsBar";
import Link from "next/link";
import LockedPopup from "./LockedPopup";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { adminSaveGift, createCalendar, duplicateStructure, myCalendars, savePw, type MyCalendar, type MyInfo } from "@/lib/api";
import { clearIntent, CREAR_CALENDARIO, CREAR_UNICO, getIntent, takeNewCalendar, type Occasion } from "@/lib/intent";
import { fillName, getTemplate } from "@/lib/templates";
import Banner from "./Banner";
import Elegir from "./Elegir";
import TextSize from "./TextSize";
import ParaQuienMas from "./ParaQuienMas";
import { supabase } from "@/lib/supabase";
import { AccountFooter, AuthScreen } from "./Auth";
import PwField from "./PwField";
import styles from "./Crear.module.css";
import { useAppTheme, useThemeImage } from "./Theme";

type T = "adviento" | "cumpleanos" | "personalizado";
const TYPES: { id: T; label: string; sub: string; icon: string }[] = [
  { id: "adviento", label: "Adviento", sub: "24 días, del 1 al 24", icon: "M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z" },
  { id: "cumpleanos", label: "Cumpleaños", sub: "Una cuenta regresiva", icon: "M4 11h16v9H4zM3 8h18v3H3zM12 8v12M12 8c-2 0-4-1-4-3 2 0 4 1 4 3zM12 8c2 0 4-1 4-3-2 0-4 1-4 3z" },
  { id: "personalizado", label: "A tu manera", sub: "Tú eliges cuántos", icon: "M12 5v14M5 12h14" },
];

function iso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
// El adviento SIEMPRE va del 1 al 24 de diciembre (no se elige la fecha). Pasado el 24, el del año siguiente.
function adventStart(): string {
  const now = new Date();
  const y = now > new Date(now.getFullYear(), 11, 24, 23, 59) ? now.getFullYear() + 1 : now.getFullYear();
  return `${y}-12-01`;
}
function parse(d: string): Date {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(y, m - 1, day);
}
function addDays(d: string, n: number): string {
  const x = parse(d);
  x.setDate(x.getDate() + n);
  return iso(x);
}
function fmt(d: string): string {
  return parse(d).toLocaleDateString("es", { day: "numeric", month: "long", year: "numeric" });
}

function DateBox({ id, value, min, onChange, label }: { id: string; value: string; min: string; onChange: (v: string) => void; label: string }) {
  return (
    <div className={styles.dateBox}>
      <span className={styles.dateText}>{value ? fmt(value) : "Elige una fecha"}</span>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" /></svg>
      <input id={id} type="date" className={styles.dateNative} value={value} min={min || undefined} onChange={(e) => onChange(e.target.value)} aria-label={label} />
    </div>
  );
}

function ReadOnly({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.readonly} aria-live="polite">
      <span>{children}</span>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" /></svg>
    </div>
  );
}

// Cada cuenta tiene una creación gratis, sea calendario, Wrapped o regalo único.
const FREE = <><b>Este va por nuestra cuenta.</b> Tu cuenta trae un regalo gratis y lo usas al crear este.</>;
const EXTRA = "Lo creas y lo armas sin pagar, y solo pagas cuando quieras compartirlo.";

function CrearForm({ accountEmail, onChanged, onFresh, extra, free }: { accountEmail: string; onChanged: () => void; onFresh: () => void; extra: boolean; free: boolean }) {
  const art = useThemeImage();
  const router = useRouter();
  // El estilo de la app decide qué tipo sale primero y ya elegido, hasta que la persona toque otro.
  const gift = useAppTheme().gift;
  const first: T = gift === "wrapped" ? "personalizado" : gift;
  const [picked, setType] = useState<T | null>(null);
  const type: T = picked ?? first;
  const types = [...TYPES.filter((t) => t.id === first), ...TYPES.filter((t) => t.id !== first)];
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [title, setTitle] = useState("");
  const [minDate, setMinDate] = useState("");
  const [target, setTarget] = useState("");
  useEffect(() => {
    const t = setTimeout(() => { setMinDate(iso(new Date())); setTarget((x) => x || iso(new Date(Date.now() + 14 * 86400000))); }, 0);
    return () => clearTimeout(t);
  }, []);
  const [count, setCount] = useState(10);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [notify, setNotify] = useState(true);
  const [textSize, setTextSize] = useState(0);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  // Al abrir, siempre arriba (si venías de una pantalla larga, no heredes su desplazamiento).
  useEffect(() => {
    if (true) { window.scrollTo(0, 0); requestAnimationFrame(() => window.scrollTo(0, 0)); }
  }, [done]);
  useEffect(() => {
    // Al montar y cada vez que Next vuelve a mostrar esta pantalla conservada.
    if (takeNewCalendar() && done) onFresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [copied, setCopied] = useState(false);
  const [tplId, setTplId] = useState<string | null>(null);
  const [dupSrc, setDupSrc] = useState<MyCalendar | null>(null);
  const [lockedNew, setLockedNew] = useState(false);
  const [lockPop, setLockPop] = useState(false);
  const [occ, setOcc] = useState<Occasion | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      const it = getIntent();
      if (!it) return;
      if (it.tpl) {
        const tp = getTemplate(it.tpl);
        if (tp) { setTplId(tp.id); setType("adviento"); // las plantillas son de 24 regalos
          setTitle((x) => x || tp.title); }
      }
      if (it.occ) {
        const o = it.occ;
        setOcc(o);
        setType(o.type);
        setTitle((x) => x || o.label);
        if (o.date) {
          setTarget(o.date);
          const days = Math.round((parse(o.date).getTime() - parse(iso(new Date())).getTime()) / 86400000) + 1;
          setCount(Math.max(1, Math.min(10, days)));
        }
      }
      if (it.dup) {
        void myCalendars().then((info) => {
          const c = info?.calendars.find((x) => x.gift_code === it.dup);
          if (!c || c.type === "unico") return;
          setDupSrc(c);
          setType(c.type as T);
          if (c.type !== "adviento") setCount(Math.min(60, c.gift_count));
        });
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);
  const tpl = getTemplate(tplId);

  const n = type === "adviento" ? 24 : count;
  const minTarget = minDate ? addDays(minDate, n - 1) : "";
  const targetEff = target && minTarget && target < minTarget ? minTarget : target;
  const startEff = type === "adviento" ? adventStart() : targetEff ? addDays(targetEff, 1 - n) : "";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!from.trim()) return setErr("Escribe tu nombre.");
    if (!startEff) return setErr("Elige la fecha.");
    if (pw.length < 6) return setErr("La contraseña debe tener al menos 6 caracteres.");
    if (pw !== pw2) return setErr("Las contraseñas no coinciden.");
    setBusy(true);
    setErr("");
    const r = await createCalendar({
      type, title: title.trim(), from_name: from.trim(), to_name: to.trim(), start_date: startEff,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Bogota",
      gift_count: n, notify, marketing: false, password: pw, text_size: textSize,
    });
    if (!r.code) { setBusy(false); return setErr(r.error ?? "Algo falló."); }
    savePw(r.code, pw);
    if (tpl) {
      // Carga los regalos sugeridos de la plantilla (editables). Si el calendario tiene menos de 24, conserva el último (Navidad).
      const gifts = n >= tpl.gifts.length ? tpl.gifts : [...tpl.gifts.slice(0, n - 1), tpl.gifts[tpl.gifts.length - 1]];
      const code = r.code;
      let next = 0;
      const worker = async () => {
        while (next < gifts.length) {
          const i = next++;
          const [t, b] = gifts[i];
          await adminSaveGift(code, pw, { position: i + 1, kind: "texto", title: fillName(t, to, tpl.who), tag: null, body: fillName(b, to, tpl.who), content: {} });
        }
      };
      await Promise.all([worker(), worker(), worker(), worker()]);
    }
    if (dupSrc && (await duplicateStructure(dupSrc.gift_code, r.code))) {
      try { localStorage.setItem(`lazo:dupnote:${r.code}`, "1"); } catch { /* nada */ }
    }
    clearIntent();
    setBusy(false);
    setLockedNew(!!r.locked);
    setDone(r.code);
  }

  if (done) {
    const link = `${window.location.origin}/c/${done}`;
    const pretty = `${done.slice(0, 4)} ${done.slice(4)}`;
    const copy = async () => {
      try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch {}
    };
    return (
      <main className={styles.page} data-bg="dark">
        <StepsBar at={1} />
        <h1 className={styles.h1}>¡Listo!</h1>
        <p className={styles.lead}>{lockedNew ? "Tu calendario está creado. Ármalo con calma: lo desbloqueas cuando estés listo para compartirlo." : "Tu calendario está creado. Este es el código que le das a quien lo recibe:"}</p>
        {!lockedNew && (
          <>
            <div className={styles.codeCard}>
              <div className={styles.codeLabel}>Código</div>
              <div className={styles.code}>{pretty}</div>
              <button type="button" className={styles.copy} onClick={copy}>{copied ? "¡Copiado!" : "Copiar link"}</button>
            </div>
            <p className={styles.hint}>Guárdalo. No vence nunca y sirve para volver a ver los regalos cuando quieras.</p>
          </>
        )}
        {lockedNew && (
          <button type="button" className={styles.unlockCard} onClick={() => setLockPop(true)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={art("star")} alt="" />
            <span>
              <b>Todavía no se puede compartir</b>
              <small>Hasta que lo desbloquees, solo tú lo ves. Toca para desbloquearlo y entregarlo.</small>
            </span>
          </button>
        )}
        {lockedNew && lockPop && <LockedPopup code={done} onClose={() => setLockPop(false)} />}
        <button type="button" className={styles.primary} onClick={() => router.push(`/c/${done}/editar`)}>Ir a llenar los regalos</button>
        {!lockedNew && <Link href={`/c/${done}`} className={styles.secondary}>Ver el calendario</Link>}
        <Banner place="creado" />
        <ParaQuienMas place="creado" />
      </main>
    );
  }

  return (
    <main className={styles.page} data-bg="dark">
      <StepsBar at={0} back="/crear" />
      <h1 className={styles.h1} style={{ textAlign: "center" }}>Crea tu calendario</h1>

      <form onSubmit={submit} noValidate>
        {tpl && <p className={styles.hint} style={{ marginTop: 0 }}>Plantilla “{tpl.label}”: al crear, se cargan {tpl.gifts.length} regalos sugeridos que luego puedes editar. <button type="button" className={styles.linkBtn} onClick={() => { setTplId(null); clearIntent(); }}>Quitar plantilla</button></p>}
        {dupSrc && <p className={styles.hint} style={{ marginTop: 0 }}>Copiando de “{dupSrc.title}”: se copian los tipos de regalo y los títulos. Los textos los escribes tú.</p>}
        {occ && !tpl && !dupSrc && <p className={styles.hint} style={{ marginTop: 0 }}>Para {occ.label.toLowerCase()}. Puedes cambiar lo que quieras.</p>}
        {extra && <p className={styles.hint} style={{ marginTop: 0 }}>{EXTRA}</p>}
        <div className={styles.label}>¿Qué tipo?</div>
        <div className={styles.types}>
          {types.map((t) => (
            <button key={t.id} type="button" aria-pressed={type === t.id} className={`${styles.type} ${type === t.id ? styles.typeOn : ""}`} onClick={() => setType(t.id)}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={t.icon} /></svg>
              <span className={styles.tl}>{t.label}</span>
              <span className={styles.ts}>{t.sub}</span>
            </button>
          ))}
        </div>

        <label className={styles.label} htmlFor="from">De parte de</label>
        <input id="from" className={styles.input} value={from} maxLength={40} onChange={(e) => setFrom(e.target.value)} placeholder="Tu nombre" autoComplete="given-name" />

        <label className={styles.label} htmlFor="to">Para</label>
        <input id="to" className={styles.input} value={to} maxLength={40} onChange={(e) => setTo(e.target.value)} placeholder="Su nombre (opcional)" />

        <label className={styles.label} htmlFor="title">Título</label>
        <input id="title" className={styles.input} value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} placeholder={type === "adviento" ? "Ej: Adviento 2026" : "Ej: Tus regalos"} />

        {type === "adviento" ? (
          <>
            <div className={styles.label}>Primer regalo se abre el</div>
            <ReadOnly>{fmt(adventStart())}</ReadOnly>
            <div className={styles.label}>Último regalo se abre el</div>
            <ReadOnly>{fmt(addDays(adventStart(), 23))}</ReadOnly>
            <p className={styles.hint}>El adviento va del 1 al 24 de diciembre: un regalo por día, 24 regalos. Los días que ya pasaron quedan abiertos desde el inicio.</p>
          </>
        ) : (
          <>
            <label className={styles.label} htmlFor="target">{type === "cumpleanos" ? "¿Cuándo es el cumpleaños?" : "¿Cuándo es la fecha especial?"}</label>
            <DateBox id="target" value={targetEff} min={minTarget} onChange={setTarget} label="Fecha especial" />

            <div className={styles.label}>¿Cuántos regalos?</div>
            <div className={styles.stepper}>
              <button type="button" aria-label="Menos" onClick={() => setCount((c) => Math.max(1, c - 1))}>−</button>
              <span>{count}</span>
              <button type="button" aria-label="Más" onClick={() => setCount((c) => Math.min(60, c + 1))}>+</button>
            </div>

            <div className={styles.label}>Empieza el</div>
            <ReadOnly>{startEff ? fmt(startEff) : "—"}</ReadOnly>
            <p className={styles.hint}>Es un regalo por día y el último se abre el día de la fecha. Con {n} {n === 1 ? "regalo" : "regalos"}, el primero se abre {n === 1 ? "ese mismo día" : `${n - 1} ${n - 1 === 1 ? "día" : "días"} antes`}.</p>
          </>
        )}

        <div className={styles.label}>Tamaño de letra</div>
        <p className={styles.hint} style={{ marginTop: 4 }}>Agrándala si quien lo recibe lee de cerca (abuela, mamá…). Lo puedes cambiar después.</p>
        <TextSize value={textSize} onChange={setTextSize} />

        <label className={styles.label} htmlFor="pw">Contraseña para editar</label>
        <PwField id="pw" value={pw} onChange={setPw} placeholder="Mínimo 6 caracteres" />
        <div style={{ height: 10 }} />
        <PwField id="pw2" value={pw2} onChange={setPw2} placeholder="Repite la contraseña" />
        <p className={styles.hint}>Con ella entras al modo creador desde el lápiz del calendario. Si la pierdes no hay forma de recuperarla.</p>

        <label className={styles.check}>
          <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
          <span className={styles.box} aria-hidden="true" />
          <span>
            <b>Recibir avisos por correo</b>
            <small>Te escribimos a {accountEmail} cuando respondan o reaccionen a tus regalos.</small>
          </span>
        </label>

        <p role="alert" className={styles.err}>{err}</p>
        {free && <p className={styles.gift}>{FREE}</p>}
        <button type="submit" className={styles.primary} disabled={busy}>{busy ? "Creando…" : `Crear mis ${n} regalos`}</button>
      </form>
      <AccountFooter email={accountEmail} onChanged={onChanged} />
    </main>
  );
}

/** Paso 1 del regalo único: para quién es y cuándo se abre. De ahí se pasa directo a elegir el regalo. */
function UnicoForm({ accountEmail, onChanged, extra, free }: { accountEmail: string; onChanged: () => void; extra: boolean; free: boolean }) {
  const router = useRouter();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [dated, setDated] = useState(false);
  const [date, setDate] = useState("");
  const [minDate, setMinDate] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [notify, setNotify] = useState(true);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    window.scrollTo(0, 0);
    const t = setTimeout(() => setMinDate(addDays(iso(new Date()), 1)), 0);
    return () => clearTimeout(t);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!from.trim()) return setErr("Escribe tu nombre.");
    if (dated && (!date || date < minDate)) return setErr("Elige una fecha a partir de mañana.");
    if (pw.length < 6) return setErr("La contraseña debe tener al menos 6 caracteres.");
    if (pw !== pw2) return setErr("Las contraseñas no coinciden.");
    setBusy(true);
    setErr("");
    const r = await createCalendar({
      type: "unico", title: to.trim() ? `Una sorpresa para ${to.trim()}` : "Una sola sorpresa", from_name: from.trim(), to_name: to.trim(),
      start_date: dated ? date : iso(new Date()), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Bogota",
      gift_count: 1, notify, marketing: false, password: pw,
    });
    if (!r.code) { setBusy(false); return setErr(r.error ?? "Algo falló."); }
    savePw(r.code, pw);
    router.push(`/c/${r.code}/editar/1`);
  }

  return (
    <main className={styles.page} data-bg="dark">
      <StepsBar at={0} back="/crear" single />
      <h1 className={styles.h1}>Una sola sorpresa</h1>
      <form onSubmit={submit} noValidate>
        {extra && <p className={styles.hint} style={{ marginTop: 14 }}>{EXTRA}</p>}
        <label className={styles.label} htmlFor="u-from">De parte de</label>
        <input id="u-from" className={styles.input} value={from} maxLength={40} onChange={(e) => setFrom(e.target.value)} placeholder="Tu nombre" autoComplete="given-name" />
        <label className={styles.label} htmlFor="u-to">Para</label>
        <input id="u-to" className={styles.input} value={to} maxLength={40} onChange={(e) => setTo(e.target.value)} placeholder="Su nombre (opcional)" />

        <div className={styles.label}>¿Cuándo lo puede abrir?</div>
        <div className={styles.whens}>
          <button type="button" aria-pressed={!dated} className={`${styles.type} ${dated ? "" : styles.typeOn}`} onClick={() => setDated(false)}>
            <span className={styles.tl}>Apenas reciba el link</span>
            <span className={styles.ts}>Lo abre cuando quiera.</span>
          </button>
          <button type="button" aria-pressed={dated} className={`${styles.type} ${dated ? styles.typeOn : ""}`} onClick={() => setDated(true)}>
            <span className={styles.tl}>En una fecha especial</span>
            <span className={styles.ts}>Ve la envoltura, pero espera hasta ese día.</span>
          </button>
        </div>
        {dated && <DateBox id="u-date" value={date} min={minDate} onChange={setDate} label="Fecha en que se abre" />}

        <label className={styles.label} htmlFor="u-pw">Contraseña para editar</label>
        <PwField id="u-pw" value={pw} onChange={setPw} placeholder="Mínimo 6 caracteres" />
        <div style={{ height: 10 }} />
        <PwField id="u-pw2" value={pw2} onChange={setPw2} placeholder="Repite la contraseña" />

        <label className={styles.check}>
          <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
          <span className={styles.box} aria-hidden="true" />
          <span>
            <b>Recibir avisos por correo</b>
            <small>Te escribimos a {accountEmail} cuando responda o reaccione a tu regalo.</small>
          </span>
        </label>

        <p role="alert" className={styles.err}>{err}</p>
        {free && <p className={styles.gift}>{FREE}</p>}
        <button type="submit" className={styles.primary} disabled={busy}>{busy ? "Creando…" : "Elegir el regalo"}</button>
      </form>
      <AccountFooter email={accountEmail} onChanged={onChanged} />
    </main>
  );
}

/** Marca de "eligió calendario y se fue a entrar a su cuenta": al volver de Google sigue donde iba. */
const LOGIN_KEY = "lazo:crear-login";

/** /crear es la elección; /crear?tipo=calendario, los pasos del calendario; /crear?tipo=unico, los del regalo único. */
export default function Crear() {
  const tipo = useSearchParams().get("tipo");
  return tipo === "calendario" || tipo === "unico" ? <CrearCalendario key={tipo} single={tipo === "unico"} /> : <Inicio />;
}

function Inicio() {
  const router = useRouter();
  useEffect(() => {
    let alive = true;
    let to: string | null = null;
    try { to = sessionStorage.getItem(LOGIN_KEY); } catch { /* sin almacenamiento */ }
    if (!to) return;
    void supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      try { sessionStorage.removeItem(LOGIN_KEY); } catch { /* nada */ }
      if (data.session) router.replace(to === "unico" ? CREAR_UNICO : CREAR_CALENDARIO);
    });
    return () => { alive = false; };
  }, [router]);
  return <Elegir />;
}

function CrearCalendario({ single }: { single: boolean }) {
  const [sess, setSess] = useState<Session | null | undefined>(undefined);
  const [info, setInfo] = useState<MyInfo | null | undefined>(undefined);
  const [formKey, setFormKey] = useState(0); // cambia para empezar un calendario nuevo y vacío
  useEffect(() => {
    const f = () => { setFormKey((k) => k + 1); window.scrollTo(0, 0); void myCalendars().then(setInfo); };
    window.addEventListener("lazo:crear-nuevo", f);
    return () => window.removeEventListener("lazo:crear-nuevo", f);
  }, []);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSess(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSess(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (sess === undefined) return;
    try { if (sess) sessionStorage.removeItem(LOGIN_KEY); else sessionStorage.setItem(LOGIN_KEY, single ? "unico" : "calendario"); } catch { /* sin almacenamiento */ }
  }, [sess, single]);

  const uid = sess?.user.id;
  const load = useCallback(async () => {
    setInfo(await myCalendars());
  }, []);
  useEffect(() => {
    if (!uid) return;
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [uid, load]);

  if (sess === undefined) return <main className={styles.page} data-bg="dark" aria-busy="true" />;
  if (!sess) return <AuthScreen back="/crear" />;
  if (info === undefined) return <main className={styles.page} data-bg="dark" aria-busy="true" />;
  const email = sess.user.email ?? "tu cuenta";
  if (info && (info.drafts ?? 0) >= (info.drafts_max ?? 3) && (info.slots_left ?? 0) <= 0) {
    return (
      <main className={styles.page} data-bg="dark">
        <h1 className={styles.h1}>Primero comparte uno</h1>
        <p className={styles.lead}>Ya tienes {info.drafts} calendarios armados sin compartir. Desbloquea uno desde tu perfil para poder crear otro.</p>
        <Link href="/perfil" className={styles.primary} style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>Ir a mi perfil</Link>
      </main>
    );
  }
  if (single) return <UnicoForm accountEmail={email} onChanged={load} free={!!info?.free_available} extra={!!info && (info.slots_left ?? 1) <= 0} />;
  return <CrearForm key={formKey} accountEmail={email} onChanged={load} onFresh={() => setFormKey((k) => k + 1)} free={!!info?.free_available} extra={!!info && (info.slots_left ?? 1) <= 0} />;
}
