"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import SlideToAct from "./SlideToAct";
import EditSheet from "./EditSheet";
import Envoltura from "./Envoltura";
import GiftBox from "./GiftBox";
import {
  addQuizResult, addReaction, dayLabel, textScaleVars, demoCalendar, demoGift, demoLoad, demoMarkOpened, demoOpenedGift, getCalendar, getGift, openGift,
  type Admin, type Calendar, type Gift, type Kind,
} from "@/lib/api";
import { mediaUrl, safeLink } from "@/lib/supabase";
import { parseVideo } from "@/lib/video";
import Quiz from "./Quiz";
import { cleanPlaces } from "@/lib/map";
import WordSearch from "./WordSearch";
import Confetti from "./Confetti";
import RetoReply from "./RetoReply";
import AddToCollection from "./AddToCollection";
import styles from "./GiftView.module.css";

// El mapa (MapLibre) pesa bastante: solo se descarga cuando se abre un regalo de tipo "mapa".
const MapGift = dynamic(() => import("./MapGift"), {
  ssr: false,
  loading: () => <div style={{ height: 320, borderRadius: 22, background: "rgba(255,255,255,.08)" }} aria-busy="true" />,
});

const REACTIONS = [
  { id: "heart", label: "Me encantó", icon: "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" },
  { id: "smile", label: "Me hizo reír", icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.5 14a4 4 0 0 0 7 0M9 9.5h.01M15 9.5h.01" },
  { id: "spark", label: "Qué lindo", icon: "M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" },
  { id: "drop", label: "Me emocionó", icon: "M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" },
];

const RAIN_EMOJI: Record<string, string> = { heart: "❤️", smile: "😂", spark: "✨", drop: "🥹" };
type Burst = { id: number; emoji: string; items: { left: number; delay: number; dur: number; size: number; sway: number }[] };

/** Escribe el texto letra a letra (~20 letras/s; los textos largos se aceleran). Tocar el texto lo muestra completo. */
function Typed({ text, start = 0 }: { text: string; start?: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      const t = setTimeout(() => setN(text.length), 0);
      return () => clearTimeout(t);
    }
    const cps = Math.max(20, text.length / 10);
    const t0 = performance.now() + start * 1000;
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(text.length, Math.max(0, Math.floor(((now - t0) / 1000) * cps)));
      setN(k);
      if (k < text.length) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, start]);
  return (
    <span onClick={() => setN(text.length)}>
      {text.slice(0, n)}
      <span className={styles.ghost}>{text.slice(n)}</span>
    </span>
  );
}

function makeBurst() {
  return {
    burstId: Date.now() + Math.random(),
    items: Array.from({ length: 30 }, () => ({
      left: Math.random() * 100,
      delay: Math.random() * 0.9,
      dur: 1.9 + Math.random() * 1.4,
      size: 22 + Math.random() * 26,
      sway: (Math.random() - 0.5) * 80,
    })),
  };
}

function spotifyEmbed(url: string | null | undefined): string | null {
  const m = url?.match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(playlist|track|album|episode|show)\/([A-Za-z0-9]+)/);
  return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}?theme=0` : null;
}

const LINK_LABEL: Partial<Record<Kind, string>> = { spotify: "Escuchar ahora", video: "Ver el video" };

function Top({ base, day, total }: { base: string; day: number; total?: number }) {
  return (
    <div className={styles.top}>
      <Link href={base} className={styles.round} aria-label="Volver al calendario">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
      </Link>
      <span className={styles.pill}>Regalo {day}{total ? ` de ${total}` : ""}</span>
      <span style={{ width: 44 }} />
    </div>
  );
}

/** Encabezado del regalo único: no hay calendario al que volver ni número de día. */
function SoloTop({ cal }: { cal: Calendar }) {
  return (
    <div className={styles.top}>
      <Link href="/" className={styles.logo} aria-label="Lazo, ir al inicio">Lazo</Link>
      <span className={`${styles.pill} ${styles.soloPill}`}><span>De {cal.from_name} para {cal.to_name?.trim() || "ti"}</span></span>
    </div>
  );
}

function SoloFooter({ code, demo }: { code: string; demo: boolean }) {
  const [editing, setEditing] = useState(false);
  const close = useCallback(() => setEditing(false), []);
  const pencil = <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" /></svg>;
  return (
    <div className={styles.soloFoot}>
      <span style={{ width: 44 }} />
      <Link href="/crear" className={styles.soloCta}>Crea tu propio regalo</Link>
      {demo
        ? <Link href={`/c/${code}/editar`} className={styles.round} aria-label="Volver a editar este regalo">{pencil}</Link>
        : <button type="button" className={styles.round} onClick={() => setEditing(true)} aria-label="Editar este regalo">{pencil}</button>}
      {editing && <EditSheet code={code} onClose={close} />}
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
  const [state, setState] = useState<"loading" | "ok" | "missing" | "error" | "unpaid">("loading");
  const [sentIcons, setSentIcons] = useState<string[]>([]);
  const [bursts, setBursts] = useState<Burst[]>([]);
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
      if (c?.unpaid) return setState("unpaid");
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

  // Al llegar desde el calendario (que es largo) algunos móviles conservan el scroll
  // y la pantalla del regalo aparece "por abajo", solo verde. Siempre arriba.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [state, gift?.status]);

  if (state === "loading") return <main className={`${styles.page} ${styles.dark}`} data-bg="dark" aria-busy="true" />;
  if (state === "unpaid") return <Notice base={base} title="Aún no está listo" text="Quien lo preparó todavía lo está terminando. Vuelve a intentarlo cuando te envíe el link de nuevo." />;
  if (state === "missing") return <Notice base={base} title="No lo encontré" text="Ese regalo no existe en este calendario." />;
  if (state === "error" || !cal || !gift)
    return <Notice base={base} title="Algo falló" text="No pude cargar el regalo. Revisa tu conexión e inténtalo otra vez." />;

  const single = cal.type === "unico";

  if (gift.status === "locked") {
    if (single) return <Envoltura code={code} cal={cal} unlockAt={gift.unlock_at} locked opening={false} demo={demo} onOpen={async () => false} onZero={load} />;
    return (
      <main className={`${styles.page} ${styles.dark}`} data-bg="dark">
        <Top base={base} day={day} total={cal.gift_count} />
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
    const open = async () => {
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
    };
    if (single)
      return (
        <Envoltura code={code} cal={cal} unlockAt={gift.unlock_at} locked={false} opening={opening} demo={demo} onOpen={open} onZero={load}>
          {flash === "in" && <div className={`${styles.flash} ${styles.flashIn}`} aria-hidden="true" />}
        </Envoltura>
      );
    return (
      <main className={`${styles.page} ${styles.green}`} data-bg="green">
        <Top base={base} day={day} total={cal.gift_count} />
        <div className={styles.center}>
          <span className={styles.pill}>Regalo cerrado</span>
          <GiftBox boxRef={spinRef} opening={opening} />
          <h1 className={styles.h1}>¿Listo para abrirlo?</h1>
          <p className={styles.sub}>{dayLabel(gift.unlock_at, cal.timezone)} · De {cal.from_name} para ti</p>
        </div>
        <div className={styles.slide}>
          <SlideToAct
            label="Desliza para abrir"
            onProgress={(p) => {
              const el = spinRef.current;
              if (!el) return;
              el.style.setProperty("--p", String(p));
            }}
            onComplete={open}
          />
        </div>
        {flash === "in" && <div className={`${styles.flash} ${styles.flashIn}`} aria-hidden="true" />}
      </main>
    );
  }

  // ----- abierto -----
  const media = (gift.content.media ?? []).filter((m) => typeof m === "string");
  const link = safeLink(gift.content.url);
  const vid = gift.kind === "video" ? parseVideo(link) : null;
  const quizQs = (gift.kind === "quiz" && Array.isArray(gift.content.quiz) ? gift.content.quiz : []).filter(
    (q) => q && typeof q.q === "string" && Array.isArray(q.options) && q.options.length >= 2 && q.options[q.answer] !== undefined,
  );
  const places = gift.kind === "mapa" ? cleanPlaces(gift.content.places) : [];
  const words = Array.isArray(gift.content.words) ? gift.content.words.filter((w) => typeof w === "string") : [];
  const next = day + 1;
  const nextDay = cal.days[next - 1];
  const dateStr = dayLabel(cal.days[day - 1]?.unlock_at ?? cal.server_now, cal.timezone);

  async function send() {
    const text = msg.trim();
    if (!text) return;
    setSent("sending");
    try {
      if (demo) {
        setMsg("");
        setSent("done");
        return;
      }
      await addReaction(code, day, "msg", text);
      setMsg("");
      setSent("done");
    } catch {
      setSent("error");
    }
  }

  const picked = (id: string) => sentIcons.includes(id) || gift.reactions.some((r) => r.icon === id);

  // Reacción con emoji: llueve el emoji y se envía al instante (una sola vez por emoji en este regalo)
  function react(id: string) {
    const emoji = RAIN_EMOJI[id] ?? "❤️";
    const { burstId, items } = makeBurst();
    setBursts((bs) => [...bs, { id: burstId, emoji, items }]);
    setTimeout(() => setBursts((bs) => bs.filter((x) => x.id !== burstId)), 4200);
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(10);
    const already = sentIcons.includes(id) || gift?.status === "opened" && gift.reactions.some((r) => r.icon === id);
    if (already) return;
    setSentIcons((l) => [...l, id]);
    if (!demo) void addReaction(code, day, id, "").catch(() => setSentIcons((l) => l.filter((x) => x !== id)));
  }

  return (
    <main className={`${styles.page} ${styles.dark}`} data-bg="dark" style={textScaleVars(cal.text_size)}>
      {flash === "out" && <div className={`${styles.flash} ${styles.flashOut}`} aria-hidden="true" />}
      {day === cal.gift_count && gift.kind !== "reclamar" && <Confetti count={130} delay={0.6} />}
      {single ? <SoloTop cal={cal} /> : <Top base={base} day={day} total={cal.gift_count} />}
      {gift.kind === "reclamar" ? (
        <div className={styles.coupon}>
          <Confetti delay={1} />
          <div className={styles.cpTop}>
            <div className={styles.cpHead}>
              <span className={styles.cpIcon} aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-2 0-4-1-4-3 2 0 4 1 4 3zM12 7c2 0 4-1 4-3-2 0-4 1-4 3z" /></svg>
              </span>
              <span className={styles.chip}>{gift.tag || "Para reclamar"}</span>
            </div>
            <div className={styles.cpEyebrow}>Cupón de regalo</div>
            <h1 className={styles.cpTitle}>{gift.title}</h1>
            {gift.body ? <p className={styles.text}><Typed text={gift.body} start={0.5} /></p> : null}
          </div>
          <div className={styles.cut}><div className={styles.stamp} aria-hidden="true">¡Es tuyo!</div></div>
          <div className={styles.cpBottom}>
            <div>
              <div className={styles.cpSmall}>{single ? "Cupón" : "Cupón Nº"}</div>
              <div className={styles.cpNum}>{single ? "Único" : String(day).padStart(2, "0")}</div>
            </div>
            <div className={styles.cpBars} aria-hidden="true" />
            <div className={styles.cpDate}>{dateStr}</div>
          </div>
        </div>
      ) : (
      <section className={styles.card}>
        {vid && link && (
          <>
            <div
              className={styles.video}
              style={{ aspectRatio: String(vid.ratio), width: vid.ratio < 1 ? "min(100%, calc(68dvh * 0.5625))" : "100%" }}
            >
              <iframe
                src={vid.src}
                title="Video"
                allow="autoplay; fullscreen; picture-in-picture; encrypted-media; clipboard-write"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                loading="lazy"
              />
            </div>
            <a href={link} target="_blank" rel="noopener noreferrer" className={styles.videoAlt}>
              ¿No se reproduce? Ábrelo en {vid.label}
            </a>
          </>
        )}
        {!vid && (media.length > 0 || link || gift.kind === "foto" || gift.kind === "audio") && (
          <div className={styles.photo}>
            {gift.kind === "audio" && media[0] ? (
              <audio controls src={mediaUrl(media[0])} className={styles.audio} />
            ) : gift.kind === "spotify" && spotifyEmbed(link) ? (
              <iframe
                className={styles.spotify}
                src={spotifyEmbed(link)!}
                height={gift.kind === "spotify" && /\/(track|episode)\//.test(link ?? "") ? 152 : 352}
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                loading="lazy"
                title="Spotify"
              />
            ) : media.length > 0 ? (
              <div className={styles.gallery}>
                {media.map((m) => (
                  <div key={m} className={styles.frame}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={mediaUrl(m)} alt="" />
                  </div>
                ))}
              </div>
            ) : link ? (
              <a href={link} target="_blank" rel="noopener noreferrer" className={styles.linkBtn}>
                {gift.kind === "spotify" && spotifyEmbed(link) ? "Abrir en Spotify" : (LINK_LABEL[gift.kind] ?? "Abrir enlace")}
              </a>
            ) : (
              <span className={styles.photoTag}>Aquí irá el contenido</span>
            )}
          </div>
        )}
        {link && (media.length > 0 || (gift.kind === "spotify" && spotifyEmbed(link))) && (
          <a href={link} target="_blank" rel="noopener noreferrer" className={styles.linkBtn} style={{ marginTop: 12 }}>
            {gift.kind === "spotify" && spotifyEmbed(link) ? "Abrir en Spotify" : (LINK_LABEL[gift.kind] ?? "Abrir enlace")}
          </a>
        )}
        <div className={styles.meta}>
          {gift.tag ? <span className={styles.chip}>{gift.tag}</span> : <span />}
          <span>{dateStr}</span>
        </div>
        <h1 className={styles.cardTitle}>{gift.title}</h1>
        <p className={styles.text}><Typed text={gift.body} start={0.6} /></p>
      </section>
      )}

      {quizQs.length > 0 && (
        <section className={styles.glass}><Quiz key={`q${day}`} questions={quizQs} onFinish={demo ? undefined : (ans) => void addQuizResult(code, day, ans)} /></section>
      )}
      {places.length > 0 && (
        <section className={styles.glass}><MapGift key={`m${day}`} places={places} /></section>
      )}
      {gift.kind === "reto" && gift.content.game === "sopa" && words.length > 0 && (
        <section className={styles.glass}><WordSearch key={`s${day}`} words={words} storageKey={`lazo:sopa:${code}:${day}`} /></section>
      )}

      {gift.kind === "reto" && gift.content.game !== "sopa" && (
        <section className={styles.glass}>
          <RetoReply
            key={`r${day}`}
            code={code}
            day={day}
            mode={gift.content.reply === "media" ? "media" : "texto"}
            fromName={cal.from_name}
            demo={demo}
            previous={gift.reactions}
          />
        </section>
      )}

      {bursts.length > 0 && (
        <div className={styles.rain} aria-hidden="true">
          {bursts.map((b) =>
            b.items.map((it, i) => (
              <span
                key={`${b.id}-${i}`}
                className={styles.drop}
                style={{ left: `${it.left}%`, fontSize: it.size, animationDelay: `${it.delay}s`, animationDuration: `${it.dur}s`, ["--sway" as string]: `${it.sway}px` }}
              >
                {b.emoji}
              </span>
            )),
          )}
        </div>
      )}

      {gift.content.reactions !== false && (
      <section className={styles.glass}>
        <div className={styles.q}>¿Qué te pareció?</div>
        <p className={styles.hint}>Toca una reacción</p>
        <div className={styles.reacts}>
          {REACTIONS.map((r) => (
            <div key={r.id} className={styles.react}>
              <button
                type="button"
                aria-label={r.label}
                aria-pressed={picked(r.id)}
                className={`${styles.rbtn} ${picked(r.id) ? styles.rsel : ""}`}
                onClick={() => react(r.id)}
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
          <button type="submit" className={styles.send} aria-label="Enviar" disabled={sent === "sending" || msg.trim().length === 0}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12l16-8-6 16-3-6z" /></svg>
          </button>
        </form>
        {sent === "done" && <p className={styles.ok} role="status">{demo ? "Demo: no se envió nada." : `¡Enviado! ${cal.from_name} lo va a ver.`}</p>}
        {sent === "error" && <p className={styles.ok} role="alert">No se pudo enviar. Inténtalo otra vez.</p>}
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

      {!demo && <AddToCollection item={{ kind: "day", ref: code, position: day, title: cal.title, from_name: cal.from_name }} />}
      {single && <SoloFooter code={code} demo={demo} />}
    </main>
  );
}
