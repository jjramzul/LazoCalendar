"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { cardStats, sectionsOf, BLOCK_STYLES, STYLE_THEME, type Block, type WrappedView } from "@/lib/wrapped/view";
import { parseSong } from "@/lib/wrapped/media";
import SongPlayer from "./SongPlayer";
import Icon from "./Icon";
import { useBgMusic } from "./useBgMusic";
import s from "./Stories.module.css";

const SLIDE_MS = 6000;
const FILLER = "xxxxx xxxx xxxxxxx xxxx xxxxxx";
const N = (n: number) => n.toLocaleString("es-CO");

// Color de la barra de progreso según el tema (fondo) de cada pantalla.
const BAR: Record<string, string> = { t1: "#fff1e3", t2: "#e8fff7", t3: "#3a1a12", t4: "#fff", t5: "#f1eeff", t6: "#fff1e3", t7: "#3a1a12", t8: "#eafff1", t9: "#fff1e3", t10: "#fff1e3" };
const THEME: Record<string, string> = { song: "t2", numbers: "t3", talk: "t4", day: "t5", phrases: "t6", moments: "t7", plans: "t8", letter: "t9" };
const CUSTOM_STAT = ["t5", "t2", "t8"];

/** Texto íntimo: completo si está pagado; en vista previa, primera palabra + relleno borroso. */
function Locked({ first, text }: { first: string; text?: string }) {
  if (text !== undefined) return <>{text}</>;
  return (
    <>
      {first} <span className={s.lock} aria-hidden="true">{FILLER}</span>
    </>
  );
}

export default function Stories({ view, cardHref, onShare, only, onFinished }: { view: WrappedView; cardHref?: string; onShare?: () => void; only?: string; onFinished?: () => void }) {
  const [iRaw, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [sharing, setSharing] = useState(false);
  // Comparte la tarjeta como imagen con el menú del dispositivo; si no se puede, la descarga.
  async function shareCard(href: string) {
    if (sharing) return;
    setSharing(true);
    try {
      const blob = await (await fetch(href)).blob();
      const file = new File([blob], "nuestro-2026.png", { type: blob.type || "image/png" });
      if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file] }); } catch { /* canceló */ }
      } else {
        const u = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = u; a.download = "nuestro-2026.png";
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(u), 4000);
      }
    } catch { window.open(href, "_blank"); }
    setSharing(false);
  }
  const x0 = useRef(0);
  const preview = view.mode === "preview";
  const [a, b] = view.names;

  // Portada y resumen siempre; en medio, solo lo que la persona agregó y en su orden.
  const mid = sectionsOf(view).filter((id) => !id.startsWith("b:") || view.blocks?.some((b) => `b:${b.id}` === id));
  // Solo para quien lo creó se cierra con una pantalla más: compartirlo con esa persona (nunca en el enlace de la pareja).
  const order = ["cover", ...mid, "card", ...(onShare ? ["share"] : [])];
  const total = order.length;
  // `only`: dibuja una sola pantalla, fija (miniatura del editor): sin barras, sin avance, sin toques ni música.
  const i = only ? Math.max(0, order.indexOf(only)) : iRaw;
  const at = (key: string) => order.indexOf(key);
  const has = (key: string) => at(key) >= 0;
  const themeAt = (k: number) => {
    const id = order[k];
    if (id === "cover") return "t1";
    if (id === "card" || id === "share") return "t10";
    if (id.startsWith("b:")) {
      const b = view.blocks?.find((x) => `b:${x.id}` === id);
      if (b && b.type !== "stat") return STYLE_THEME[b.type][(b.v ?? 0) % BLOCK_STYLES[b.type]];
      return CUSTOM_STAT[order.slice(0, k).filter((x) => x.startsWith("b:")).length % CUSTOM_STAT.length];
    }
    return THEME[id] ?? "t1";
  };
  // Pantallas con su propio sonido (canción de Spotify/YouTube, carta en audio o video): la música de fondo se calla.
  const ownSound = (k: number) => {
    const id = order[k];
    if (id === "song") return !!(view.song?.url && parseSong(view.song.url));
    if (id === "letter") return !!(view.letter?.media || parseSong(view.letter?.link ?? ""));
    if (id?.startsWith("b:")) { const b = view.blocks?.find((x) => `b:${x.id}` === id); return b?.type === "audio" || (b?.type === "song" && !!(b.url && parseSong(b.url))); }
    return false;
  };
  const music = useBgMusic(only ? undefined : view.music?.src, ownSound(i));
  // Al llegar a la última pantalla se avisa una sola vez (el enlace público lo usa para guardarlo en la colección).
  const finishedOnce = useRef(false);
  useEffect(() => {
    if (!only && !preview && onFinished && i === total - 1 && !finishedOnce.current) { finishedOnce.current = true; onFinished(); }
  }, [i, total, only, preview, onFinished]);
  const go = useCallback((n: number) => setI(Math.max(0, Math.min(total - 1, n))), [total]);

  // Más tiempo donde suena una canción; la carta en audio/video no avanza sola.
  const durOf = (k: number) => {
    const id = order[k];
    if (id === "song" && view.song?.url && parseSong(view.song.url)) return 25000;
    if (id === "letter" && (view.letter?.media || view.letter?.link)) return 0;
    if (id?.startsWith("b:")) {
      const b = view.blocks?.find((x) => `b:${x.id}` === id);
      if (b?.type === "song" && b.url && parseSong(b.url)) return 25000;
    }
    return SLIDE_MS;
  };
  useEffect(() => {
    const d = durOf(i);
    if (only || paused || d === 0 || i >= total - 1) return;
    const t = setTimeout(() => setI((v) => Math.min(total - 1, v + 1)), d);
    return () => clearTimeout(t);
  }, [i, paused, total]); // eslint-disable-line react-hooks/exhaustive-deps

  function down(e: React.PointerEvent) {
    if (only) return;
    x0.current = e.clientX;
    setPaused(true);
  }
  function up(e: React.PointerEvent) {
    if (only) return;
    setPaused(false);
    music.start(); // el primer toque de la persona activa la música de fondo
    if ((e.target as HTMLElement).closest("a,button")) return;
    const dx = e.clientX - x0.current;
    if (Math.abs(dx) > 40) return go(i + (dx < 0 ? 1 : -1));
    const r = e.currentTarget.getBoundingClientRect();
    go(i + (e.clientX - r.left < r.width * 0.33 ? -1 : 1));
  }

  const cls = (k: number, theme: string) => `${s.scr} ${s[theme]} ${i === k ? s.on : ""}`;
  const t = view.totals;

  return (
    <div className={`${s.wrap} ${only ? s.only : ""}`} data-theme="navidad">
      <div
        className={`${s.phone} ${paused ? s.paused : ""}`}
        style={{ "--bar": BAR[themeAt(Math.min(i, total - 1))] } as CSSProperties}
        onPointerDown={down}
        onPointerUp={up}
        onPointerCancel={() => setPaused(false)}
      >
        {!only && <div className={s.bars} aria-hidden="true">
          {Array.from({ length: total }, (_, k) => (
            <i key={k} className={`${k < i ? s.done : k === i ? s.now : ""} ${durOf(k) === 0 ? s.hold : ""}`} style={{ "--dur": `${durOf(k)}ms` } as CSSProperties}><b /></i>
          ))}
        </div>}

        {!only && music.enabled && (
          <button type="button" className={s.mute} onClick={music.toggle} aria-label={music.muted ? "Activar la música" : "Silenciar la música"} aria-pressed={music.muted}>
            <Icon n={music.muted ? "volumeOff" : "volume"} size={18} />
          </button>
        )}

        {preview && order[i] !== "share" && (
          <div className={s.wm} aria-hidden="true">
            {Array.from({ length: 9 }, (_, r) => (
              <span key={r} style={{ top: `${r * 13 - 6}%` }}>Vista previa · tulazo.me &nbsp;&nbsp;&nbsp; Vista previa · tulazo.me</span>
            ))}
          </div>
        )}

        {/* 1 · Portada */}
        <section className={cls(at("cover"), "t1")}>
          <div className={`${s.deco} ${s.snow}`} />
          <div className={s.glow} style={{ width: 260, height: 260, background: "#ff7a4d", top: 60, left: 70 }} />
          <p className={s.k}>Wrapped 2026</p>
          <div className={s.photo}>{view.photoUrl ? <img src={view.photoUrl} alt="" /> : null}</div>
          <h1>Nuestro<br />2026</h1>
          <p className={s.sub} style={{ fontWeight: 800, fontSize: 20 }}>{a} &amp; {b}</p>
          <p className={s.mut}>Hecho con cariño, solo para ti</p>
        </section>

        {/* 2 · Canción */}
        {has("song") && (
        <section className={cls(at("song"), "t2")}>
          <div className={s.glow} style={{ width: 240, height: 240, background: "#1fd1a5", bottom: -60, right: -60 }} />
          <p className={s.k}>Nuestra canción</p>
          <div className={s.vinyl} style={view.song?.url ? { width: 150, height: 150 } : undefined} />
          <h2>{view.song?.title ?? "Nuestra canción"}</h2>
          {view.song?.url ? <SongPlayer url={view.song.url} active={i === at("song")} /> : <div className={s.eq} aria-hidden="true"><i /><i /><i /><i /><i /></div>}
          {view.song && view.song.count > 0 && <p className={s.sub}>La que más se mandaron este año: {view.song.count} veces.</p>}
        </section>
        )}

        {/* 3 · Números */}
        {has("numbers") && (
        <section className={cls(at("numbers"), "t3")}>
          <div className={s.glow} style={{ width: 230, height: 230, background: "#ff9a6b", top: -70, right: -60, opacity: 0.5 }} />
          <p className={s.k}>Nuestro año en números</p>
          <p className={s.big}>{N(t.messages)}</p>
          <p className={s.sub}>mensajes entre los dos</p>
          <div className={s.pct}>
            <i style={{ width: `${t.pctFirst}%`, background: "#cf3520" }} />
            <i style={{ width: `${100 - t.pctFirst}%`, background: "#f7a35c" }} />
          </div>
          <div className={s.row}><span>{a} {t.pctFirst}%</span><span>{b} {100 - t.pctFirst}%</span></div>
          <div className={s.grid}>
            <div className={s.card}><b>{N(t.photos)}</b><span>fotos</span></div>
            <div className={s.card}><b>{N(t.audios)}</b><span>audios</span></div>
            <div className={`${s.card} ${s.span2}`}><b>{t.streak.days} días</b><span>seguidos hablando, {t.streak.label}</span></div>
          </div>
        </section>
        )}

        {/* 4 · Así nos hablamos */}
        {has("talk") && (
        <section className={cls(at("talk"), "t4")}>
          <span className={s.float} style={{ left: "10%", top: "14%" }}><Icon n="heart" size={30} /></span>
          <span className={s.float} style={{ right: "12%", top: "20%", animationDelay: "1s" }}><Icon n="message" size={30} /></span>
          <span className={s.float} style={{ left: "14%", bottom: "12%", animationDelay: "2s" }}><Icon n="sparkles" size={30} /></span>
          <span className={s.float} style={{ right: "10%", bottom: "18%", animationDelay: "3s" }}><Icon n="music" size={30} /></span>
          <p className={s.k}>Así nos hablamos</p>
          <p className={s.emo}>{view.talk.emojis.slice(0, 5).join("")}</p>
          <p className={s.sub}>Sus 5 emojis del año</p>
          <div className={s.grid}>
            <div className={s.card}><b>{view.talk.nicknames[0]}</b><span>el apodo de {a}</span></div>
            <div className={s.card}><b>{view.talk.nicknames[1]}</b><span>el apodo de {b}</span></div>
            <div className={s.card}><b>{N(view.talk.teAmo[0])}</b><span>«te amo» de {a}</span></div>
            <div className={s.card}><b>{N(view.talk.teAmo[1])}</b><span>«te amo» de {b}</span></div>
            <div className={`${s.card} ${s.span2}`}><b>{view.talk.teExtrano[0]} · {view.talk.teExtrano[1]}</b><span>«te extraño» de {a} · {b}</span></div>
          </div>
        </section>
        )}

        {/* 5 · Nuestro día */}
        {has("day") && (
        <section className={cls(at("day"), "t5")}>
          <div className={`${s.deco} ${s.stars}`} />
          <p className={s.k}>Nuestro día</p>
          <div className={s.cal}><div>{view.day.month}</div><div>{view.day.dayNum}</div></div>
          <h2>El día que más hablamos</h2>
          <p className={s.sub}>{N(view.day.count)} mensajes en 24 horas.</p>
          {view.day.line && <p className={s.sub} style={{ fontStyle: "italic" }}>«{view.day.line}»</p>}
        </section>
        )}

        {/* 6 · Frases */}
        {has("phrases") && (
        <section className={cls(at("phrases"), "t6")}>
          <div className={s.bq}>“</div>
          <p className={s.k}>Frases que guardo</p>
          <h2>Lo que dijimos y no se me olvida</h2>
          {view.phrases.slice(0, 3).map((p, k) => (
            <div className={s.q} key={k}>
              <Locked first={p.first} text={p.text} />
              <small>{p.who} · {p.date}</small>
            </div>
          ))}
        </section>
        )}

        {/* 7 · Momentos */}
        {has("moments") && (
        <section className={cls(at("moments"), "t7")}>
          <p className={s.k}>Momentos</p>
          <h2>Lo que no cabe<br />en números</h2>
          <div className={s.moments}>
            {view.moments.slice(0, 5).map((m, k) => (
              <div className={`${s.pol} ${s[`p${k}`]}`} key={k}>
                <div>{m.src ? <img src={m.src} alt="" /> : null}</div>
                {m.label}
              </div>
            ))}
          </div>
        </section>
        )}

        {/* 8 · 2027 */}
        {has("plans") && (
        <section className={cls(at("plans"), "t8")}>
          <div className={`${s.deco} ${s.snow}`} />
          <p className={s.k}>Lo que nos falta en 2027</p>
          <h2>Planes que quedaron pendientes</h2>
          {view.plans.slice(0, 4).map((p, k) => (
            <div className={s.plan} key={k}>
              <i />
              <div><b><Locked first={p.first} text={p.text} /></b><small>{p.note}</small></div>
            </div>
          ))}
        </section>
        )}

        {/* 9 · Carta */}
        {has("letter") && (
        <section className={cls(at("letter"), "t9")}>
          <div className={s.glow} style={{ width: 260, height: 260, background: "#cf3520", top: -80, left: -60, opacity: 0.35 }} />
          <p className={s.k}>Carta final</p>
          {view.letter ? (
            <>
              {(view.letter.text !== undefined ? view.letter.text : view.letter.first) ? (
                <div className={s.paper}><Locked first={view.letter.first} text={view.letter.text} /></div>
              ) : null}
              {(() => {
                const yt = view.letter.link ? parseSong(view.letter.link) : null;
                return yt && yt.kind === "youtube" && i === at("letter") ? (
                  <iframe className={s.lyt} src={`https://www.youtube.com/embed/${yt.id}?rel=0&playsinline=1`} title="Video de la carta" allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen loading="lazy" />
                ) : null;
              })()}
              {view.letter.media && (view.letter.media.src ? (
                view.letter.media.kind === "video"
                  ? <video className={s.lvid} src={view.letter.media.src} controls playsInline preload="metadata" />
                  : <audio className={s.laud} src={view.letter.media.src} controls preload="metadata" />
              ) : (
                <p className={s.sub}>{view.letter.media.kind === "video" ? "Una carta en video" : "Una carta en audio"} te espera. Se desbloquea al pagar.</p>
              ))}
            </>
          ) : (
            <p className={s.sub}>Aquí va tu carta.</p>
          )}
        </section>
        )}


        {/* Pantallas propias */}
        {mid.filter((id) => id.startsWith("b:")).map((id) => {
          const b = view.blocks?.find((x) => `b:${x.id}` === id) as Block;
          const k = at(id);
          const sv = (b.v ?? 0) % BLOCK_STYLES[b.type];
          return b.type === "text" ? (
            <section key={id} className={cls(k, themeAt(k))}>
              {sv === 0 ? (
                <>
                  <p className={s.k}>{b.title}</p>
                  <div className={s.paper}><Locked first={b.first ?? ""} text={b.body} /></div>
                </>
              ) : sv === 1 ? (
                <>
                  <p className={s.k}>{b.title}</p>
                  <div className={s.bq}><span className={s.bqm} aria-hidden="true">“</span><p className={s.bqt}><Locked first={b.first ?? ""} text={b.body} /></p></div>
                </>
              ) : sv === 2 ? (
                <>
                  <h2>{b.title}</h2>
                  <div className={s.glass}><Locked first={b.first ?? ""} text={b.body} /></div>
                </>
              ) : (
                <>
                  <h2 style={{ color: "var(--ac)" }}>{b.title}</h2>
                  <i className={s.rule} />
                  <p className={s.soft}><Locked first={b.first ?? ""} text={b.body} /></p>
                </>
              )}
            </section>
          ) : b.type === "photo" ? (
            <section key={id} className={cls(k, themeAt(k))}>
              {sv === 0 ? (
                <>
                  <div className={s.pbig}>{b.src ? <img src={b.src} alt="" /> : null}</div>
                  {b.title && <h2 style={{ fontSize: 26 }}>{b.title}</h2>}
                </>
              ) : sv === 1 ? (
                <div className={s.pol}>
                  <div className={s.polImg}>{b.src ? <img src={b.src} alt="" /> : null}</div>
                  <p className={s.polCap}>{b.title}</p>
                </div>
              ) : sv === 2 ? (
                <>
                  <div className={s.gold}><div className={s.goldIn}>{b.src ? <img src={b.src} alt="" /> : null}</div></div>
                  {b.title && <h2 style={{ fontSize: 28 }}>{b.title}</h2>}
                </>
              ) : (
                <>
                  <div className={s.fullImg}>{b.src ? <img src={b.src} alt="" /> : null}</div>
                  <div className={s.fullShade} />
                  {b.title && <h2 className={s.fullT}>{b.title}</h2>}
                </>
              )}
            </section>
          ) : b.type === "audio" ? (
            <section key={id} className={cls(k, themeAt(k))}>
              <p className={s.k}>Un audio</p>
              {sv === 0 ? <div className={s.wave} aria-hidden="true">{Array.from({ length: 21 }, (_, n) => <i key={n} style={{ height: `${18 + ((n * 37) % 62)}%` }} />)}</div> : <div className={s.sgCard}><Icon n="volume" size={44} /></div>}
              {b.title && <h2 style={{ fontSize: 28 }}>{b.title}</h2>}
              {b.src && i === k ? <audio className={s.aud} src={b.src} controls preload="auto" /> : b.src ? <div className={s.aud} /> : <p className={s.sub}>El audio aparece cuando se abre el enlace.</p>}
            </section>
          ) : b.type === "song" ? (
            <section key={id} className={cls(k, themeAt(k))}>
              {sv === 0 ? (
                <>
                  <p className={s.k}>Una canción</p>
                  <div className={s.vinyl} style={{ width: 150, height: 150 }} />
                  {b.title && <h2>{b.title}</h2>}
                </>
              ) : sv === 1 ? (
                <>
                  <p className={s.k}>Una canción</p>
                  <div className={s.sgCard}><Icon n="music" size={44} />{b.title && <h2 style={{ fontSize: 28 }}>{b.title}</h2>}</div>
                </>
              ) : (
                <>
                  <p className={s.k}>Una canción</p>
                  <h1 style={{ fontSize: 44 }}>{b.title || "Nuestra canción"}</h1>
                </>
              )}
              <SongPlayer url={b.url ?? ""} active={i === k} />
            </section>
          ) : (
            <section key={id} className={cls(k, themeAt(k))}>
              <p className={s.k}>{b.title}</p>
              <p className={s.big}>{b.value}</p>
            </section>
          );
        })}

        {/* Resumen para compartir (siempre) */}
        <section className={cls(at("card"), "t10")}>
          <div className={s.sc}>
            <p className={s.k} style={{ fontSize: 11 }}>Wrapped</p>
            <div className={s.yr}>2026</div>
            <div className={s.ph}>{view.photoUrl ? <img src={view.photoUrl} alt="" /> : null}</div>
            <div className={s.nm}>{a} &amp; {b}</div>
            {cardStats(view).map(([v, l]) => (
              <div className={s.stat} key={l + v}><b>{v}</b><span>{l}</span></div>
            ))}
            <div className={s.site}>TULAZO.ME</div>
          </div>
          {cardHref && <button type="button" className={s.btn} onClick={() => void shareCard(cardHref)} disabled={sharing}>{sharing ? "Preparando imagen…" : "Compartir imagen"}</button>}
        </section>

        {has("share") && (
        <section className={cls(at("share"), "t10")}>
          <div className={s.glow} style={{ width: 260, height: 260, background: "#ffd98a", top: 40, left: 60, opacity: 0.3 }} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/3d/gift_red.png" alt="" width={110} height={110} draggable={false} style={{ width: 110, height: "auto", filter: "drop-shadow(0 14px 20px rgba(0,0,0,.5))", position: "relative" }} />
          <h2>{preview ? "Tu historia ya está lista" : "Es hora de regalarla"}</h2>
          <p className={s.sub} style={{ maxWidth: 270, lineHeight: 1.45 }}>
            {preview
              ? "Cada palabra, cada recuerdo y cada canción ya están en su sitio. Falta que esa persona especial lo abra y sienta todo lo que le quieres decir."
              : "Tu historia ya es toda tuya, sin marcas. Mándale el enlace privado a esa persona especial y deja que lo abra cuando quiera: todo está listo para sorprender."}
          </p>
          <button type="button" className={s.btn} onClick={onShare}>Compartir con esa persona</button>
        </section>
        )}

        <p className={s.hint}>Toca la derecha para avanzar · izquierda para volver</p>
      </div>
    </div>
  );
}
