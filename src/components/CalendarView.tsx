"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { demoCalendar, demoLoad, getCalendar, monthLabel, myCalendars, type Calendar, type Day, type Kind } from "@/lib/api";
import EditSheet from "./EditSheet";
import GiftView from "./GiftView";
import styles from "./CalendarView.module.css";
import AddToCollection from "./AddToCollection";
import { isSaved, saveWithNotice, userId, wasSkipped } from "@/lib/collection";
import { useThemeImage } from "./Theme";
import type { ThemeImage } from "@/lib/themes";

const IMG: Record<Kind, [ThemeImage, number]> = {
  texto: ["gift_green", 56],
  foto: ["gift_cream", 56],
  audio: ["cane", 66],
  spotify: ["ball", 58],
  video: ["star", 52],
  quiz: ["star", 52],
  reto: ["cane", 66],
  reclamar: ["gift_red", 56],
  mapa: ["ball", 58],
};

/** Variedad visual para los regalos aún cerrados: se reparten por posición (no revelan el tipo de regalo). */
const PICS: [ThemeImage, number][] = [
  ["gift_red", 56], ["ball", 58], ["cane", 66], ["gift_cream", 56], ["star", 52], ["tree", 66], ["gift_green", 56],
  ["star", 52], ["gift_red", 56], ["cane", 66], ["ball", 58], ["gift_green", 56], ["tree", 66], ["gift_cream", 56],
];

/** Día calendario (en la zona del calendario) como número comparable. */
function dayNum(iso: string | number, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(iso));
  const g = (t: string) => Number(parts.find((x) => x.type === t)?.value);
  return Math.round(Date.UTC(g("year"), g("month") - 1, g("day")) / 86400000);
}

/** Mensaje bonito para un regalo aún bloqueado; `i` rota entre cuatro variantes. */
function lockedMessage(unlockAt: string, nowMs: number, tz: string, i: number): string {
  const n = Math.max(1, dayNum(unlockAt, tz) - dayNum(nowMs, tz));
  const fecha = new Intl.DateTimeFormat("es", { timeZone: tz, weekday: "long", day: "numeric", month: "long" }).format(new Date(unlockAt));
  const when = n === 1 ? "mañana" : `el ${fecha}`;
  const msgs = [
    `🎁 Shhh… este regalo todavía duerme. Se despierta ${when}.`,
    `🤍 Aún no es su momento. Vuelve ${when} y lo abrimos juntos.`,
    `✨ La paciencia también es un regalo. Este se abre ${when}.`,
    `⏳ ${n === 1 ? "Falta 1 día" : `Faltan ${n} días`} para este regalo. Valdrá la pena.`,
  ];
  return msgs[i % msgs.length];
}

function Countdown({ target, offset, onZero }: { target: string | null; offset: number; onZero: () => void }) {
  const art = useThemeImage();
  const [now, setNow] = useState<number | null>(null);
  const fired = useRef(false);

  useEffect(() => {
    fired.current = false;
    const tick = () => setNow(Date.now() + offset);
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [offset, target]);

  const left = now !== null && target ? Math.max(0, Math.floor((new Date(target).getTime() - now) / 1000)) : null;

  useEffect(() => {
    if (left === 0 && !fired.current) {
      fired.current = true;
      const t = setTimeout(onZero, 1500);
      return () => clearTimeout(t);
    }
  }, [left, onZero]);

  const pad = (n: number) => String(n).padStart(2, "0");
  let h = "--", m = "--", s = "--";
  if (!target) {
    h = m = s = "00";
  } else if (left !== null) {
    h = pad(Math.floor(left / 3600));
    m = pad(Math.floor((left % 3600) / 60));
    s = pad(left % 60);
  }

  return (
    <div className={styles.cd}>
      <div>
        <div className={styles.cdLabel}>{target ? "Próximo regalo en" : "Ya se abrieron todos"}</div>
        <div className={styles.cdRow} role="timer" aria-live="off">
          <div><div className={styles.cdNum}>{h}</div><div className={styles.cdUnit}>horas</div></div>
          <div><div className={styles.cdNum}>{m}</div><div className={styles.cdUnit}>min</div></div>
          <div><div className={styles.cdNum}>{s}</div><div className={styles.cdUnit}>seg</div></div>
        </div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={styles.cdImg} src={art("ball")} alt="" />
    </div>
  );
}

function Message({ title, text, href = "/", cta = "Volver al inicio" }: { title: string; text: string; href?: string; cta?: string }) {
  return (
    <main className={styles.page} data-bg="calendar">
      <div className={styles.top}>
        <Link href="/" className={styles.logo} aria-label="Lazo, ir al inicio">Lazo</Link>
      </div>
      <h1 className={styles.h1}>{title}</h1>
      <p className={styles.meta}>{text}</p>
      <Link href={href} className={styles.back}>{cta}</Link>
    </main>
  );
}

export default function CalendarView({ code, demo = false }: { code: string; demo?: boolean }) {
  const base = demo ? `/c/${code}/demo` : `/c/${code}`;
  const [noPw, setNoPw] = useState(false);
  const [cal, setCal] = useState<Calendar | null>(null);
  const [offset, setOffset] = useState(0);
  const [state, setState] = useState<"loading" | "ok" | "missing" | "error" | "unpaid">("loading");
  const [editing, setEditing] = useState(false);
  const closeEdit = useCallback(() => setEditing(false), []);
  const [toast, setToast] = useState<string | null>(null);
  const [shake, setShake] = useState<{ n: number; id: number } | null>(null);
  const tapCount = useRef(0);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const onLocked = useCallback((d: Day) => {
    if (!cal) return;
    const i = tapCount.current++;
    setShake({ n: d.position, id: i });
    setToast(lockedMessage(d.unlock_at, Date.now() + offset, cal.timezone, i));
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, [cal, offset]);

  // Al abrir el último regalo, el calendario se guarda solo en la colección (con aviso y "Deshacer").
  const autoSaved = useRef(false);
  useEffect(() => {
    if (demo || !cal || cal.type === "unico" || autoSaved.current) return;
    if (cal.days.length === 0 || !cal.days.every((d) => d.status === "opened")) return;
    autoSaved.current = true;
    void (async () => {
      if (wasSkipped("calendar", code) || !(await userId())) return;
      const mine = await myCalendars();
      if (mine?.calendars.some((c) => c.gift_code.toLowerCase() === code.toLowerCase())) return; // quien lo creó no lo "recibe"
      if (await isSaved("calendar", code)) return;
      await saveWithNotice({ kind: "calendar", ref: code, title: cal.title, from_name: cal.from_name }, true);
    })();
  }, [cal, code, demo]);

  const load = useCallback(async () => {
    try {
      let c: Calendar | null;
      if (demo) {
        const r = await demoLoad(code);
        if (!r.admin) {
          if (r.error === "network") return setState("error");
          setNoPw(true);
          return setState("error");
        }
        c = demoCalendar(r.admin, code);
      } else {
        c = await getCalendar(code);
      }
      if (!c) return setState("missing");
      if (c.unpaid) return setState("unpaid");
      setOffset(new Date(c.server_now).getTime() - Date.now());
      setCal(c);
      setState("ok");
    } catch {
      setState("error");
    }
  }, [code, demo]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  if (state === "loading") return <main className={styles.page} data-bg="calendar" aria-busy="true" />;
  if (state === "missing")
    return <Message title="No encontré ese código" text="Revisa que tenga 8 caracteres y vuelve a intentarlo." />;
  if (state === "unpaid")
    return <Message title="Este calendario aún no se puede abrir" text="Quien lo preparó todavía no lo ha desbloqueado. Pídele que termine y te envíe el link cuando esté listo. Si eres tú quien lo creó, desbloquéalo para poder compartirlo." href={`/comprar?c=${code}`} cta="Soy quien lo creó: desbloquear" />;
  if (noPw)
    return <Message title="Necesito tu clave" text="Entra a la edición con tu contraseña y vuelve a pulsar Ver demo." href={`/c/${code}/editar`} cta="Ir a editar" />;
  if (state === "error" || !cal)
    return <Message title="Algo falló" text="No pude cargar tus regalos. Revisa tu conexión e inténtalo otra vez." />;

  // El regalo único no tiene cuadrícula: su link abre directo el regalo.
  if (cal.type === "unico") return <GiftView code={code} day={1} demo={demo} />;

  const today = cal.today_position;
  const openedCount = cal.days.filter((d) => d.status === "opened").length;
  const first = cal.days[0]?.unlock_at ?? cal.server_now;

  return (
    <main className={styles.page} data-bg="calendar">
      <div className={styles.top}>
        <Link href="/" className={styles.logo} aria-label="Lazo, ir al inicio">Lazo</Link>
        <span className={styles.tagWrap}>
          <span className={styles.tag} aria-label={`De ${cal.from_name} para ti`}>
            <i className={styles.hole} aria-hidden="true" />
            <span className={styles.de}>De</span>
            <span className={styles.name}>{cal.from_name}</span>
            <span className={styles.para}>para ti</span>
          </span>
        </span>
      </div>

      <h1 className={styles.h1}>{cal.title}</h1>
      <div className={styles.meta}>
        <span>{monthLabel(first, cal.timezone)}</span>
        <span className={styles.count}>{openedCount} de {cal.gift_count} abiertos</span>
      </div>
      <div className={styles.bar}>
        <div style={{ width: `${(openedCount / cal.gift_count) * 100}%` }} />
      </div>

      {!demo && <Countdown target={cal.next_unlock_at} offset={offset} onZero={load} />}

      <div className={styles.grid}>
        {cal.days.map((d) => (
          <Tile key={shake?.n === d.position ? `${d.position}-${shake.id}` : d.position} d={d} base={base} isToday={d.position === today} onLocked={onLocked} shaking={shake?.n === d.position} />
        ))}
      </div>

      {!demo && <AddToCollection item={{ kind: "calendar", ref: code, title: cal.title, from_name: cal.from_name }} label="Añadir este calendario a mi colección" />}

      {demo && (
        <div className={styles.demoBar} role="status">
          <b>Modo demo</b>
          <span>Todos los regalos están abiertos para que los revises. No se guarda nada ni se avisa a nadie.</span>
        </div>
      )}

      <div className={styles.corners}>
        <Link href={demo ? `/c/${code}/editar` : "/"} className={styles.corner} aria-label={demo ? "Salir del demo" : "Volver al inicio"}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 11l8-7 8 7M6 10v10h4v-6h4v6h4V10" /></svg>
        </Link>
        <Link href="/crear" className={styles.cornerCta}>Crea tu propio regalo</Link>
        {demo ? <Link href={`/c/${code}/editar`} className={styles.corner} aria-label="Volver a editar este calendario">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" /></svg>
        </Link> : <button type="button" className={styles.corner} onClick={() => setEditing(true)} aria-label="Editar este calendario">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" /></svg>
        </button>}
      </div>
      {toast && <div className={styles.toast} role="status" aria-live="polite">{toast}</div>}
      {editing && <EditSheet code={code} onClose={closeEdit} />}
    </main>
  );
}

function Tile({ d, base, isToday, onLocked, shaking }: { d: Day; base: string; isToday: boolean; onLocked: (d: Day) => void; shaking: boolean }) {
  const art = useThemeImage();
  const n = d.position;
  const locked = d.status === "locked";
  const open = d.status === "opened";
  const tone = n % 3 === 0 ? styles.red : n % 3 === 1 ? styles.green : styles.white;
  const cls = `${styles.tile} ${isToday && !locked ? styles.today : open ? styles.openTile : tone}`;

  let content;
  if (isToday && !locked) {
    content = (
      <>
        <div className={styles.todayTop}>
          <span className={styles.todayNum}>{n}</span>
          <span className={styles.hoy}>Hoy</span>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.todayImg} src={art("gift_red")} alt="" />
        <div className={styles.cta}>
          <span className={styles.arrow}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </span>
          <span>{open ? "Míralo" : "Ábrelo"}</span>
        </div>
      </>
    );
  } else if (open) {
    const [img, h] = IMG[d.kind ?? "texto"];
    content = (
      <>
        <div className={styles.row}>
          <span className={styles.num}>{n}</span>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" style={{ stroke: "var(--gold)" }} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-label="Abierto" role="img"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.openImg} src={art(img)} alt="" style={{ height: h }} />
      </>
    );
  } else if (!locked) {
    const [pic, ph] = PICS[(n - 1) % PICS.length];
    content = (
      <>
        <span className={styles.num}>{n}</span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.openImg} src={art(pic)} alt="" style={{ height: ph, transform: `rotate(${n % 2 ? 7 : -6}deg)` }} />
      </>
    );
  } else {
    content = (
      <>
        <span className={styles.num}>{n}</span>
        <div className={styles.lockRow}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Bloqueado"><path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" /></svg>
        </div>
      </>
    );
  }

  return locked ? (
    <button type="button" className={`${cls} ${styles.lockedTile}${shaking ? ` ${styles.shake}` : ""}`} aria-label={`Regalo del día ${n}, todavía bloqueado`} onClick={() => onLocked(d)}>{content}</button>
  ) : (
    <Link href={`${base}/${n}`} className={cls} aria-label={`Abrir el regalo del día ${n}`}>{content}</Link>
  );
}
