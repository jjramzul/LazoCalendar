"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import SlideToAct from "./SlideToAct";
import GiftBox from "./GiftBox";
import {
  addReaction, dayLabel, demoCalendar, demoGift, demoLoad, demoMarkOpened, demoOpenedGift, getCalendar, getGift, openGift,
  type Admin, type Calendar, type Gift, type Kind,
} from "@/lib/api";
import { mediaUrl, safeLink } from "@/lib/supabase";
import Quiz from "./Quiz";
import WordSearch from "./WordSearch";
import styles from "./GiftView.module.css";

const REACTIONS = [
  { id: "heart", label: "Me encantó", icon: "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" },
  { id: "smile", label: "Me hizo reír", icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.5 14a4 4 0 0 0 7 0M9 9.5h.01M15 9.5h.01" },
  { id: "spark", label: "Qué lindo", icon: "M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" },
  { id: "drop", label: "Me emocionó", icon: "M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" },
];

const LINK_LABEL: Partial<Record<Kind, string>> = { spotify: "Abrir en Spotify", video: "Ver el video" };

function Top({ base, day, total, demo }: { base: string; day: number; total?: number; demo?: boolean }) {
  return (
    <div className={styles.top}>
      <Link href={base} className={styles.round} aria-label="Volver al calendario">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
      </Link>
      <span className={styles.pill}>{demo ? "Demo · " : ""}Regalo {day}{total ? ` de ${total}` : ""}</span>
      <span style={{ width: 44 }} />
    </div>
  );
}

function Notice({ base, title, text }: { base: string; title: string; text: string }) {
  return (
    <main className={`${styles.page} ${styles.dark}`} data-bg="dark">
      <Top base={base} day={0} />
      <div className={styles.center}>
        <h1 className={styles.h1}>{title}</h1>
        <p className={styles.sub}>{text}</p>
        <Link href={base} className={styles.cta}>Volver al calendario</Link>
      </div>
    </main>
  );
}

export default function GiftView({ code, day, demo = false }: { code: string; day: number; demo?: boolean }) {
  const base = demo ? `/c/${code}/demo` : `/c/${code}`;
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [cal, setCal] = useState<Calendar | null>(null);
  const [gift, setGift] = useState<Gift | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "missing" | "error">("loading");
  const [sel, setSel] = useState("heart");
  const [msg, setMsg] = useState("");
  const [opening, setOpening] = useState(false);
  const [flash, setFlash] = useState<"off" | "in" | "out">("off");
  const spinRef = useRef<HTMLDivElement>(null);
  const [sent, setSent] = useState<"idle" | "sending" | "done" | "error">("idle");

  const load = useCallback(async () => {
    try {
      let c: Calendar | null;
      let g: Gift | null;
      if (demo) {
        const r = await demoLoad(code);
        if (!r.admin) return setState(r.error === "network" ? "error" : "missing");
        setAdmin(r.admin);
        c = demoCalendar(r.admin, code);
        g = demoGift(r.admin, code, day);
      } else {
        [c, g] = await Promise.all([getCalendar(code), getGift(code, day)]);
      }
      if (!c || !g) return setState("missing");
      setCal(c);
      setGift(g);
      setState("ok");
    } catch {
      setState("error");
    }
  }, [code, day, demo]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  if (state === "loading") return <main className={`${styles.page} ${styles.dark}`} data-bg="dark" aria-busy="true" />;
  if (state === "missing") return <Notice base={base} title="No lo encontré" text="Ese regalo no existe en este calendario." />;
  if (state === "error" || !cal || !gift)
    return <Notice base={base} title="Algo falló" text="No pude cargar el regalo. Revisa tu conexión e inténtalo otra vez." />;

  if (gift.status === "locked") {
    return (
      <main className={`${styles.page} ${styles.dark}`} data-bg="dark">
        <Top base={base} day={day} total={cal.gift_count} demo={demo} />
        <div className={styles.center}>
          <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="5" y="11" width="14" height="9" rx="2.5" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
          <h1 className={styles.h1}>Todavía no</h1>
          <p className={styles.sub}>Este regalo se abre el {dayLabel(gift.unlock_at, cal.timezone)}. Vuelve ese día.</p>
          <Link href={base} className={styles.cta}>Volver al calendario</Link>
        </div>
      </main>
    );
  }

  if (gift.status === "closed") {
    return (
      <main className={`${styles.page} ${styles.green}`} data-bg="green">
        <Top base={base} day={day} total={cal.gift_count} demo={demo} />
        <div className={styles.center}>
          <span className={styles.pill}>Regalo cerrado</span>
          <GiftBox boxRef={spinRef} opening={opening} />
          <h1 className={styles.h1}>¿Listo para abrirlo?</h1>
          <p className={styles.sub}>{dayLabel(gift.unlock_at, cal.timezone)} · De {cal.from_name} para ti</p>
        </div>
        <div className={styles.slide}>
          <SlideToAct
            label="Desliza para abrir"
            onProgress={(p, animate) => {
              const el = spinRef.current;
              if (!el) return;
              el.style.setProperty("--p", String(p));
            }}
            onComplete={async () => {
              const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
              setOpening(true);
              const t0 = Date.now();
              let apply: (() => void) | null = null;
              try {
                if (demo) {
                  const ag = admin?.gifts.find((x) => x.position === day);
                  if (!admin || !ag) throw new Error("no");
                  const a = admin;
                  apply = () => {
                    demoMarkOpened(code, day);
                    setGift(demoOpenedGift(ag));
                    setCal(demoCalendar(a, code));
                  };
                } else {
                  const g = await openGift(code, day);
                  if (!g || g.status !== "opened") throw new Error("no");
                  apply = () => {
                    setGift(g);
                    // refresca el calendario por detrás (contador y abiertos)
                    void getCalendar(code).then((c) => c && setCal(c));
                  };
                }
              } catch {
                setOpening(false);
                return false;
              }
              // sacudida y tapa que sube (0–1100 ms) → destello → se muestra el regalo
              await wait(Math.max(1100 - (Date.now() - t0), 0));
              setFlash("in");
              await wait(380);
              apply?.();
              setOpening(false);
              setFlash("out");
              setTimeout(() => setFlash("off"), 800);
            }}
          />
        </div>
        {flash === "in" && <div className={`${styles.flash} ${styles.flashIn}`} aria-hidden="true" />}
      </main>
    );
  }

  // ----- abierto -----
  const media = (gift.content.media ?? []).filter((m) => typeof m === "string");
  const link = safeLink(gift.content.url);
  const quizQs = (gift.kind === "quiz" && Array.isArray(gift.content.quiz) ? gift.content.quiz : []).filter(
    (q) => q && typeof q.q === "string" && Array.isArray(q.options) && q.options.length >= 2 && q.options[q.answer] !== undefined,
  );
  const words = Array.isArray(gift.content.words) ? gift.content.words.filter((w) => typeof w === "string") : [];
  const next = day + 1;
  const nextDay = cal.days[next - 1];
  const dateStr = dayLabel(cal.days[day - 1]?.unlock_at ?? cal.server_now, cal.timezone);

  async function send() {
    setSent("sending");
    try {
      if (demo) {
        setMsg("");
        setSent("done");
        return;
      }
      await addReaction(code, day, sel, msg.trim());
      setMsg("");
      setSent("done");
    } catch {
      setSent("error");
    }
  }

  return (
    <main className={`${styles.page} ${styles.dark}`} data-bg="dark">
      {flash === "out" && <div className={`${styles.flash} ${styles.flashOut}`} aria-hidden="true" />}
      <Top base={base} day={day} total={cal.gift_count} demo={demo} />
      {gift.kind === "reclamar" ? (
        <div className={styles.coupon}>
          <div className={styles.cpTop}>
            <div className={styles.cpHead}>
              <span className={styles.cpIcon} aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-2 0-4-1-4-3 2 0 4 1 4 3zM12 7c2 0 4-1 4-3-2 0-4 1-4 3z" /></svg>
              </span>
              <span className={styles.chip}>{gift.tag || "Para reclamar"}</span>
            </div>
            <div className={styles.cpEyebrow}>Cupón de regalo</div>
            <h1 className={styles.cpTitle}>{gift.title}</h1>
            {gift.body ? <p className={styles.text}>{gift.body}</p> : null}
          </div>
          <div className={styles.cpBottom}>
            <div>
              <div className={styles.cpSmall}>Cupón Nº</div>
              <div className={styles.cpNum}>{String(day).padStart(2, "0")}</div>
            </div>
            <div className={styles.cpBars} aria-hidden="true" />
            <div className={styles.cpDate}>{dateStr}</div>
          </div>
        </div>
      ) : (
      <section className={styles.card}>
        {(media.length > 0 || link || gift.kind === "foto" || gift.kind === "audio") && (
          <div className={styles.photo}>
            {gift.kind === "audio" && media[0] ? (
              <audio controls src={mediaUrl(media[0])} className={styles.audio} />
            ) : media.length > 0 ? (
              <div className={styles.gallery}>
                {media.map((m) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={m} src={mediaUrl(m)} alt="" />
                ))}
              </div>
            ) : link ? (
              <a href={link} target="_blank" rel="noopener noreferrer" className={styles.linkBtn}>
                {LINK_LABEL[gift.kind] ?? "Abrir enlace"}
              </a>
            ) : (
              <span className={styles.photoTag}>Aquí irá el contenido</span>
            )}
          </div>
        )}
        {link && media.length > 0 && (
          <a href={link} target="_blank" rel="noopener noreferrer" className={styles.linkBtn} style={{ marginTop: 12 }}>
            {LINK_LABEL[gift.kind] ?? "Abrir enlace"}
          </a>
        )}
        <div className={styles.meta}>
          {gift.tag ? <span className={styles.chip}>{gift.tag}</span> : <span />}
          <span>{dateStr}</span>
        </div>
        <h1 className={styles.cardTitle}>{gift.title}</h1>
        <p className={styles.text}>{gift.body}</p>
      </section>
      )}

      {quizQs.length > 0 && (
        <section className={styles.glass}><Quiz key={`q${day}`} questions={quizQs} /></section>
      )}
      {gift.kind === "reto" && gift.content.game === "sopa" && words.length > 0 && (
        <section className={styles.glass}><WordSearch key={`s${day}`} words={words} storageKey={`lazo:sopa:${code}:${day}`} /></section>
      )}

      {gift.content.reactions !== false && (
      <section className={styles.glass}>
        <div className={styles.q}>¿Qué te pareció?</div>
        <div className={styles.reacts}>
          {REACTIONS.map((r) => (
            <div key={r.id} className={styles.react}>
              <button
                type="button"
                aria-pressed={sel === r.id}
                aria-label={r.label}
                className={`${styles.rbtn} ${sel === r.id ? styles.rsel : ""}`}
                onClick={() => setSel(r.id)}
              >
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={r.icon} /></svg>
              </button>
              <span>{r.label}</span>
            </div>
          ))}
        </div>
        <form
          className={styles.msg}
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <input
            value={msg}
            maxLength={500}
            onChange={(e) => { setMsg(e.target.value); setSent("idle"); }}
            placeholder={`Escríbele algo a ${cal.from_name}…`}
            aria-label={`Mensaje para ${cal.from_name}`}
          />
          <button type="submit" className={styles.send} aria-label="Enviar" disabled={sent === "sending"}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12l16-8-6 16-3-6z" /></svg>
          </button>
        </form>
        {sent === "done" && <p className={styles.ok} role="status">{demo ? "Demo: no se envió nada." : `¡Enviado! ${cal.from_name} lo va a ver.`}</p>}
        {sent === "error" && <p className={styles.ok} role="alert">No se pudo enviar. Inténtalo otra vez.</p>}
        {gift.reactions.length > 0 && sent === "idle" && (
          <p className={styles.ok}>Ya le enviaste {gift.reactions.length} {gift.reactions.length === 1 ? "reacción" : "reacciones"} a este regalo.</p>
        )}
      </section>
      )}

      {nextDay && (
        <footer className={styles.next}>
          <div style={{ flex: 1 }}>
            <div className={styles.kicker}>Regalo {next}</div>
            <div className={styles.nextT}>
              {nextDay.status === "locked" && !demo ? `Se abre el ${dayLabel(nextDay.unlock_at, cal.timezone)}` : "Ya puedes abrirlo"}
            </div>
          </div>
          <Link href={nextDay.status === "locked" ? base : `${base}/${next}`} className={styles.cal}>
            {nextDay.status === "locked" ? "Calendario" : "Abrir"}
          </Link>
        </footer>
      )}
    </main>
  );
}
