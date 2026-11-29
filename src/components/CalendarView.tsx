"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { getCalendar, monthLabel, type Calendar, type Day, type Kind } from "@/lib/api";
import EditSheet from "./EditSheet";
import styles from "./CalendarView.module.css";

const IMG: Record<Kind, [string, number]> = {
  texto: ["gift_green", 56],
  foto: ["gift_cream", 56],
  audio: ["cane", 66],
  spotify: ["ball", 58],
  video: ["star", 52],
  quiz: ["star", 52],
  reto: ["cane", 66],
  reclamar: ["gift_red", 56],
};

function Countdown({ target, offset, onZero }: { target: string | null; offset: number; onZero: () => void }) {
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
      <img className={styles.cdImg} src="/3d/ball.png" alt="" />
    </div>
  );
}

function Message({ title, text }: { title: string; text: string }) {
  return (
    <main className={styles.page} data-bg="calendar">
      <div className={styles.top}>
        <span className={styles.logo}>Lazo</span>
      </div>
      <h1 className={styles.h1}>{title}</h1>
      <p className={styles.meta}>{text}</p>
      <Link href="/" className={styles.back}>Volver al inicio</Link>
    </main>
  );
}

export default function CalendarView({ code }: { code: string }) {
  const [cal, setCal] = useState<Calendar | null>(null);
  const [offset, setOffset] = useState(0);
  const [state, setState] = useState<"loading" | "ok" | "missing" | "error">("loading");
  const [editing, setEditing] = useState(false);
  const closeEdit = useCallback(() => setEditing(false), []);

  const load = useCallback(async () => {
    try {
      const c = await getCalendar(code);
      if (!c) return setState("missing");
      setOffset(new Date(c.server_now).getTime() - Date.now());
      setCal(c);
      setState("ok");
    } catch {
      setState("error");
    }
  }, [code]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  if (state === "loading") return <main className={styles.page} data-bg="calendar" aria-busy="true" />;
  if (state === "missing")
    return <Message title="No encontré ese código" text="Revisa que tenga 8 caracteres y vuelve a intentarlo." />;
  if (state === "error" || !cal)
    return <Message title="Algo falló" text="No pude cargar tus regalos. Revisa tu conexión e inténtalo otra vez." />;

  const today = cal.today_position;
  const openedCount = cal.days.filter((d) => d.status === "opened").length;
  const first = cal.days[0]?.unlock_at ?? cal.server_now;

  return (
    <main className={styles.page} data-bg="calendar">
      <div className={styles.top}>
        <span className={styles.logo}>Lazo</span>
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

      <Countdown target={cal.next_unlock_at} offset={offset} onZero={load} />

      <div className={styles.grid}>
        {cal.days.map((d) => (
          <Tile key={d.position} d={d} code={code} isToday={d.position === today} />
        ))}
      </div>

      <div className={styles.corners}>
        <Link href="/" className={styles.corner} aria-label="Volver al inicio">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 11l8-7 8 7M6 10v10h4v-6h4v6h4V10" /></svg>
        </Link>
        <button type="button" className={styles.corner} onClick={() => setEditing(true)} aria-label="Editar este calendario">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" /></svg>
        </button>
      </div>
      {editing && <EditSheet code={code} onClose={closeEdit} />}
    </main>
  );
}

function Tile({ d, code, isToday }: { d: Day; code: string; isToday: boolean }) {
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
        <img className={styles.todayImg} src="/3d/gift_red.png" alt="" />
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
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFD98A" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-label="Abierto" role="img"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.openImg} src={`/3d/${img}.png`} alt="" style={{ height: h }} />
      </>
    );
  } else if (!locked) {
    content = (
      <>
        <span className={styles.num}>{n}</span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.openImg} src="/3d/gift_red.png" alt="" style={{ height: 56 }} />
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
    <div className={cls} aria-disabled="true">{content}</div>
  ) : (
    <Link href={`/c/${code}/${n}`} className={cls} aria-label={`Abrir el regalo del día ${n}`}>{content}</Link>
  );
}
