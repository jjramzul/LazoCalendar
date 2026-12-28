"use client";

import StepsBar from "./StepsBar";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  adminGet, adminSaveGift, MAP_MAX_PLACES, clearPw, demoMarkOpened, demoReset, DEFAULT_TAG, dayLabel, ERROR_TEXT, getSavedPw, parseWords, safeLinkClient,
  type Admin, type AdminGift, type Kind, type MapPlace, type QuizQ,
} from "@/lib/api";
import { cleanPlaces } from "@/lib/map";
import { mediaUrl } from "@/lib/supabase";
import { uploadMedia } from "@/lib/upload";
import { parseVideo } from "@/lib/video";
import MapEditor from "./MapEditor";
import VoiceRecorder from "./VoiceRecorder";
import styles from "./Editor.module.css";

const TYPES: { id: Kind; label: string; icon: string }[] = [
  { id: "texto", label: "Texto", icon: "M4 6h16M4 12h16M4 18h10" },
  { id: "foto", label: "Foto", icon: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9.5h.01" },
  { id: "audio", label: "Nota de voz", icon: "M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4" },
  { id: "spotify", label: "Canción / playlist", icon: "M9 18V6l10-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM19 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" },
  { id: "video", label: "Video (link)", icon: "M3 6h12v12H3zM15 10l6-3v10l-6-3" },
  { id: "reto", label: "Retos", icon: "M5 21V4M5 4h11l-2 4 2 4H5" },
  { id: "mapa", label: "Mapa de recuerdos", icon: "M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" },
  { id: "reclamar", label: "Regalo para reclamar", icon: "M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-2 0-4-1-4-3 2 0 4 1 4 3zM12 7c2 0 4-1 4-3-2 0-4 1-4 3z" },
];

const DEFAULT_TAGS = new Set(Object.values(DEFAULT_TAG));

export default function Editor({ code, day }: { code: string; day: number }) {
  const router = useRouter();
  const [a, setA] = useState<Admin | null>(null);
  const [g, setG] = useState<AdminGift | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "error" | "missing">("loading");
  // Al abrir, siempre arriba (si venías de una pantalla larga, no heredes su desplazamiento).
  useEffect(() => {
    if (state === "ok") { window.scrollTo(0, 0); requestAnimationFrame(() => window.scrollTo(0, 0)); }
  }, [state]);

  const [kind, setKind] = useState<Kind>("texto");
  const [title, setTitle] = useState("");
  const [tag, setTag] = useState("");
  const [body, setBody] = useState("");
  const [url, setUrl] = useState("");
  const [vcheck, setVcheck] = useState<{ url: string; status: string } | null>(null);
  const [media, setMedia] = useState<string[]>([]);
  const [reactions, setReactions] = useState(true);
  const [quiz, setQuiz] = useState<QuizQ[]>([]);
  const [places, setPlaces] = useState<MapPlace[]>([]);
  const [sopa, setSopa] = useState(false);
  const [replyMode, setReplyMode] = useState<"texto" | "media">("texto");
  const [wordsRaw, setWordsRaw] = useState("");
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const pw = getSavedPw(code);
    const r = await adminGet(code, pw);
    if (r.error === "bad_password" || r.error === "not_found" || r.error === "locked") {
      clearPw(code);
      return router.replace(`/c/${code}`);
    }
    if (!r.data) return setState("error");
    const gift = r.data.gifts.find((x) => x.position === day);
    if (!gift) return setState("missing");
    setA(r.data);
    setG(gift);
    setKind(gift.kind);
    setTitle(gift.title);
    setTag(gift.tag ?? DEFAULT_TAG[gift.kind]);
    setBody(gift.body);
    setUrl(gift.content.url ?? "");
    setMedia(gift.content.media ?? []);
    setReactions(gift.content.reactions !== false);
    setQuiz(Array.isArray(gift.content.quiz) ? gift.content.quiz : []);
    setPlaces(cleanPlaces(gift.content.places));
    setSopa(gift.content.game === "sopa");
    setReplyMode(gift.content.reply === "media" ? "media" : "texto");
    setWordsRaw((gift.content.words ?? []).join("\n"));
    setState("ok");
  }, [code, day, router]);

  // Revisa en YouTube/Vimeo si el video se puede ver fuera de su sitio (privado, inserción apagada…)
  useEffect(() => {
    const u = url.trim();
    const v = parseVideo(u);
    if (kind !== "video" || !v || v.provider === "drive") return;
    let live = true;
    const t = setTimeout(() => {
      fetch(`/api/video-check?url=${encodeURIComponent(u)}`)
        .then((r) => r.json())
        .then((d: { status?: string }) => live && setVcheck({ url: u, status: d.status ?? "unknown" }))
        .catch(() => live && setVcheck({ url: u, status: "unknown" }));
    }, 600);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [url, kind]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  if (state === "loading") return <main className={styles.page} aria-busy="true" data-bg="dark" />;
  if (state !== "ok" || !a || !g)
    return (
      <main className={styles.page} data-bg="dark">
        <h1 className={styles.h1}>{state === "missing" ? "No lo encontré" : "Algo falló"}</h1>
        <Link href={`/c/${code}/editar`} className={styles.secondary}>Volver al panel</Link>
      </main>
    );

  const showUpload = kind === "foto" || kind === "audio";
  const showLink = kind === "spotify" || kind === "video";
  const multi = kind === "foto";
  const unlock = dayLabel(g.unlock_at, a.timezone);
  const single = a.type === "unico";
  const already = new Date(g.unlock_at).getTime() <= new Date(a.server_now).getTime();
  const isOpened = !!g.opened_at;

  const parsed = parseWords(wordsRaw);
  const emptyQ = (): QuizQ => ({ q: "", options: ["", ""], answer: 0 });
  const setQ = (i: number, patch: Partial<QuizQ>) => setQuiz((qs) => qs.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const setOpt = (i: number, j: number, v: string) => setQuiz((qs) => qs.map((x, k) => (k === i ? { ...x, options: x.options.map((o, m) => (m === j ? v : o)) } : x)));

  function pickKind(k: Kind) {
    if (k === "quiz" && quiz.length === 0) setQuiz([emptyQ()]);
    if (!tag || DEFAULT_TAGS.has(tag)) setTag(DEFAULT_TAG[k]);
    if (k !== kind) setMedia([]);
    setKind(k);
    setMsg(null);
  }

  async function onFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    await addFiles(Array.from(files));
  }

  async function addFiles(all: File[]) {
    if (all.length === 0) return;
    setUploading(true);
    setMsg(null);
    const list = all.slice(0, multi ? Math.max(0, 6 - media.length) : 1);
    const added: string[] = [];
    for (const f of list) {
      const r = await uploadMedia(code, getSavedPw(code), f);
      if (r.error) {
        setMsg({ ok: false, text: r.error });
        break;
      }
      if (r.path) added.push(r.path);
    }
    if (added.length) setMedia((m) => (multi ? [...m, ...added] : added));
    setUploading(false);
    if (file.current) file.current.value = "";
  }

  async function save(): Promise<boolean> {
    const cleanUrl = url.trim();
    if (showLink && cleanUrl && !safeLinkClient(cleanUrl)) {
      setMsg({ ok: false, text: "Ese link no parece válido. Debe empezar por https://" });
      return false;
    }
    setSaving(true);
    setMsg(null);
    const content: AdminGift["content"] = { reactions };
    if (kind === "quiz") {
      const clean: QuizQ[] = [];
      for (const x of quiz) {
        const opts = x.options.map((o, idx) => ({ t: o.trim(), idx })).filter((o) => o.t);
        if (!x.q.trim() && opts.length === 0) continue;
        const ai = opts.findIndex((o) => o.idx === x.answer);
        if (!x.q.trim() || opts.length < 2 || ai < 0) {
          setSaving(false);
          setMsg({ ok: false, text: "Cada pregunta necesita enunciado, mínimo 2 opciones y una respuesta correcta marcada." });
          return false;
        }
        clean.push({ q: x.q.trim(), options: opts.map((o) => o.t), answer: ai });
      }
      if (clean.length) content.quiz = clean;
    }
    if (kind === "mapa") {
      const clean = places.slice(0, MAP_MAX_PLACES).map((p) => ({
        title: p.title.trim().slice(0, 60), text: p.text.trim().slice(0, 400), lat: p.lat, lng: p.lng, icon: p.icon,
        ...(p.place ? { place: p.place.slice(0, 80) } : {}), ...(p.media ? { media: p.media } : {}),
      }));
      if (clean.length === 0) {
        setSaving(false);
        setMsg({ ok: false, text: "Agrega al menos un lugar al mapa." });
        return false;
      }
      content.places = clean;
    }
    if (kind === "reto" && sopa) {
      if (parsed.words.length < 3) {
        setSaving(false);
        setMsg({ ok: false, text: "Escribe al menos 3 palabras para la sopa de letras." });
        return false;
      }
      content.game = "sopa";
      content.words = parsed.words;
    } else if (kind === "reto") {
      content.game = "respuesta";
      content.reply = replyMode;
    }
    if (showUpload && media.length) content.media = media;
    if (showLink && cleanUrl) content.url = cleanUrl;
    const err = await adminSaveGift(code, getSavedPw(code), {
      position: day, kind, title: title.trim(), tag: tag.trim() || null, body, content,
    });
    setSaving(false);
    if (err) {
      if (err === "bad_password" || err === "locked") {
        clearPw(code);
        router.replace(`/c/${code}`);
        return false;
      }
      setMsg({ ok: false, text: ERROR_TEXT[err] });
      return false;
    }
    setMsg({ ok: true, text: "¡Guardado!" });
    return true;
  }

  /** Guarda lo que llevas y recién entonces abre la vista previa, para no perder cambios. */
  async function preview() {
    if (saving || uploading) return;
    if (await save()) {
      // El regalo único se previsualiza desde la envoltura.
      if (single) { demoReset(code); return router.push(`/c/${code}/demo`); }
      demoMarkOpened(code, day);
      router.push(`/c/${code}/demo/${day}`);
    }
  }

  const uploadTitle = kind === "audio" ? "O sube un archivo de audio" : multi ? "Sube tus fotos" : "Sube una foto";
  const uploadHint = kind === "audio" ? "MP3 o M4A · máx. 2 MB (unos 2 min)" : "JPG o PNG · máx. 5 MB cada una";

  return (
    <main className={styles.page} data-bg="dark">
      <div className={styles.top}>
        <Link href={`/c/${code}/editar`} className={styles.round} aria-label="Volver al panel">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </Link>
        <span className={styles.pill}>{single ? (a.to_name ? `Para ${a.to_name}` : "Tu regalo") : `Regalo ${day}`}</span>
        <span style={{ width: 44 }} />
      </div>

      <StepsBar at={1} single={single} />
      <h1 className={styles.h1}>¿Qué le regalas?</h1>

      <div className={styles.lock}>
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: "none" }}><path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" /></svg>
        <div>
          <div className={styles.lockT}>{isOpened ? "Ya lo abrió" : single && already ? "Se puede abrir apenas reciba el link" : `Se abre solo el ${unlock}, 00:00`}</div>
          <div className={styles.lockS}>{single && already ? "Sin fecha: lo abre cuando quiera." : <>{single ? "" : `Día ${day} · `}{a.timezone === "America/Bogota" ? "hora de Bogotá" : a.timezone}.</>}</div>
        </div>
      </div>

      <div className={styles.label}>Tipo de regalo</div>
      <div className={styles.types}>
        {TYPES.map((t) => (
          <button key={t.id} type="button" aria-pressed={kind === t.id || (t.id === "reto" && kind === "quiz")} className={`${styles.type} ${kind === t.id || (t.id === "reto" && kind === "quiz") ? styles.typeOn : ""}`} onClick={() => pickKind(t.id)}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: "none" }}><path d={t.icon} /></svg>
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      <label htmlFor="titulo" className={styles.label} style={{ marginTop: 20 }}>Título</label>
      <input id="titulo" className={styles.input} value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="Ej: Nuestra foto favorita" />

      <label htmlFor="mensaje" className={styles.label} style={{ marginTop: 14 }}>Mensaje</label>
      <textarea id="mensaje" className={styles.textarea} value={body} maxLength={5000} onChange={(e) => setBody(e.target.value)} placeholder="Escribe lo que quieres que lea…" />
      {(kind === "reto" || kind === "quiz") && (
        <div className={styles.block}>
          <div className={styles.label} style={{ marginTop: 0 }}>Tipo de reto</div>
          <div className={styles.seg} style={{ gridTemplateColumns: "1fr 1fr 1fr" }} role="radiogroup" aria-label="Tipo de reto">
            <button type="button" role="radio" aria-checked={kind === "reto" && !sopa} className={kind === "reto" && !sopa ? styles.segOn : undefined} onClick={() => { setSopa(false); if (kind !== "reto") pickKind("reto"); }}>Normal</button>
            <button type="button" role="radio" aria-checked={kind === "reto" && sopa} className={kind === "reto" && sopa ? styles.segOn : undefined} onClick={() => { setSopa(true); if (kind !== "reto") pickKind("reto"); }}>Sopa de letras</button>
            <button type="button" role="radio" aria-checked={kind === "quiz"} className={kind === "quiz" ? styles.segOn : undefined} onClick={() => { if (kind !== "quiz") pickKind("quiz"); }}>Quiz</button>
          </div>
        </div>
      )}

      {kind === "quiz" && (
        <div className={styles.block}>
          <div className={styles.label} style={{ marginTop: 0 }}>Preguntas</div>
          {quiz.map((x, i) => (
            <div key={i} className={styles.qcard}>
              <div className={styles.qhead}>
                <span>Pregunta {i + 1}</span>
                <button type="button" className={styles.mini} onClick={() => setQuiz((qs) => qs.filter((_, k) => k !== i))} aria-label={`Quitar pregunta ${i + 1}`}>Quitar</button>
              </div>
              <input className={styles.input} style={{ marginTop: 8 }} value={x.q} maxLength={200} onChange={(e) => setQ(i, { q: e.target.value })} placeholder="¿Cuál es…?" aria-label={`Pregunta ${i + 1}`} />
              {x.options.map((o, j) => (
                <div key={j} className={styles.opt}>
                  <button type="button" role="radio" aria-checked={x.answer === j} aria-label={`Marcar opción ${j + 1} como correcta`} className={`${styles.radio} ${x.answer === j ? styles.radioOn : ""}`} onClick={() => setQ(i, { answer: j })}>
                    {x.answer === j && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
                  </button>
                  <input className={styles.input} style={{ marginTop: 0, height: 48 }} value={o} maxLength={120} onChange={(e) => setOpt(i, j, e.target.value)} placeholder={`Opción ${j + 1}`} aria-label={`Opción ${j + 1} de la pregunta ${i + 1}`} />
                  {x.options.length > 2 && (
                    <button type="button" className={styles.x} aria-label="Quitar opción" onClick={() => setQuiz((qs) => qs.map((q, k) => (k === i ? { ...q, options: q.options.filter((_, m) => m !== j), answer: q.answer === j ? 0 : q.answer > j ? q.answer - 1 : q.answer } : q)))}>×</button>
                  )}
                </div>
              ))}
              {x.options.length < 4 && <button type="button" className={styles.mini} style={{ marginTop: 8 }} onClick={() => setQ(i, { options: [...x.options, ""] })}>+ Opción</button>}
              <p className={styles.hint} style={{ marginTop: 8 }}>Toca el círculo de la opción correcta.</p>
            </div>
          ))}
          {quiz.length < 15 && <button type="button" className={styles.add} onClick={() => setQuiz((qs) => [...qs, emptyQ()])}>+ Agregar pregunta</button>}
        </div>
      )}

      {kind === "mapa" && (
        <MapEditor code={code} places={places} setPlaces={setPlaces} setBusy={setUploading} onMsg={(text) => setMsg({ ok: false, text })} />
      )}

      {kind === "reto" && (
        <div className={styles.block}>
          {!sopa && (
            <>
              <div className={styles.label} style={{ marginTop: 14 }}>¿Cómo responde ella?</div>
              <div className={styles.seg} role="radiogroup" aria-label="Cómo responde ella">
                <button type="button" role="radio" aria-checked={replyMode === "texto"} className={replyMode === "texto" ? styles.segOn : undefined} onClick={() => setReplyMode("texto")}>Escribiendo</button>
                <button type="button" role="radio" aria-checked={replyMode === "media"} className={replyMode === "media" ? styles.segOn : undefined} onClick={() => setReplyMode("media")}>Foto o video</button>
              </div>
              <p className={styles.hint}>
                {replyMode === "texto"
                  ? "Escribe arriba el reto. Ella verá una caja para responder y te llegará al panel y al correo."
                  : "Escribe arriba el reto. Ella podrá subir una foto o un video corto (uno solo, máx. 25 MB) y te llegará al panel y al correo."}
              </p>
            </>
          )}
          {sopa && (
            <>
              <label htmlFor="palabras" className={styles.label} style={{ marginTop: 14 }}>Palabras a encontrar</label>
              <textarea id="palabras" className={styles.textarea} style={{ height: 110 }} value={wordsRaw} onChange={(e) => setWordsRaw(e.target.value)} placeholder={"Una por línea o separadas por coma\nEj: abrazo, besos, cine"} />
              <p className={styles.hint}>
                {parsed.words.length} {parsed.words.length === 1 ? "palabra válida" : "palabras válidas"} (3 a 12 letras, máx. 12, sin tildes ni espacios).
                {parsed.dropped.length > 0 && ` No entran: ${parsed.dropped.join(", ")}.`}
              </p>
            </>
          )}
        </div>
      )}

      {showUpload && (
        <div style={{ marginTop: 14 }}>
          <input ref={file} type="file" hidden multiple={multi} accept={kind === "audio" ? "audio/mpeg,audio/mp4,audio/x-m4a,audio/m4a,audio/aac,audio/wav,audio/webm" : "image/jpeg,image/png,image/webp"} onChange={(e) => void onFiles(e.target.files)} />
          {kind === "audio" && (
            <div style={{ marginBottom: 12 }}>
              <VoiceRecorder disabled={uploading} onRecorded={(f) => void addFiles([f])} />
            </div>
          )}
          <button type="button" className={styles.drop} onClick={() => file.current?.click()} disabled={uploading}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" style={{ stroke: "var(--peach)" }} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 20h16" /></svg>
            <span className={styles.dropT}>{uploading ? "Subiendo…" : uploadTitle}</span>
            <span className={styles.dropS}>{uploadHint}</span>
          </button>
          {media.length > 0 && (
            <div className={styles.thumbs}>
              {media.map((m) => (
                <div key={m} className={styles.thumb}>
                  {kind === "audio" ? (
                    <audio controls src={mediaUrl(m)} />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={mediaUrl(m)} alt="" />
                  )}
                  <button type="button" aria-label="Quitar" onClick={() => setMedia((x) => x.filter((y) => y !== m))}>×</button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {showLink && (
        <div style={{ marginTop: 14, display: "flex", flexDirection: "column" }}>
          <label htmlFor="enlace" className={styles.label}>{kind === "spotify" ? "Link de la canción o playlist (Spotify, YouTube Music, Apple Music…)" : "Link de YouTube o Drive"}</label>
          <input id="enlace" className={styles.input} value={url} inputMode="url" autoCapitalize="none" onChange={(e) => setUrl(e.target.value)} placeholder="Pega el link aquí" />
          {kind === "video" && parseVideo(url)?.provider === "drive" && (
            <p style={{ margin: "6px 2px 0", fontSize: 13, color: "rgb(var(--gold-c))" }}>
              Importante: en Drive, comparte el video como “Cualquier persona con el enlace”. Si no, quien lo reciba verá “pide acceso” y no podrá verlo.
            </p>
          )}
          {kind === "video" && url.trim() && safeLinkClient(url.trim()) && !parseVideo(url) && (
            <p style={{ margin: "6px 2px 0", fontSize: 13, opacity: 0.75 }}>
              Este link no se puede ver dentro del regalo (solo YouTube, Drive y Vimeo). Se mostrará un botón que lo abre.
            </p>
          )}
          {kind === "video" && parseVideo(url) && parseVideo(url)?.provider !== "drive" && (() => {
            const st = vcheck && vcheck.url === url.trim() ? vcheck.status : "checking";
            const prov = parseVideo(url)!.label;
            if (st === "private")
              return <p role="alert" style={{ margin: "6px 2px 0", fontSize: 13, color: "#ff9a8a", fontWeight: 700 }}>No encuentro este video o es privado. En {prov} ponlo en “No listado” o “Público” y revisa que el link esté completo.</p>;
            if (st === "noembed")
              return <p role="alert" style={{ margin: "6px 2px 0", fontSize: 13, color: "#ff9a8a", fontWeight: 700 }}>Este video no permite verse fuera de {prov}. Actívale “Permitir la inserción” (en {prov === "YouTube" ? "YouTube Studio, “Mostrar más”" : "los ajustes del video"}) o se abrirá solo con un botón.</p>;
            if (st === "ok")
              return <p style={{ margin: "6px 2px 0", fontSize: 13, color: "rgb(var(--c-9be7b0))", fontWeight: 700 }}>✓ Video listo: se reproducirá dentro del regalo, con pantalla completa.</p>;
            return <p style={{ margin: "6px 2px 0", fontSize: 13, opacity: 0.75 }}>Se reproducirá dentro del regalo, con pantalla completa.</p>;
          })()}
          {kind === "spotify" && /spotify\.link\//.test(url) && (
            <p style={{ margin: "6px 2px 0", fontSize: 13, opacity: 0.75 }}>
              Ese link corto no se puede reproducir aquí. Cópialo desde Spotify en el computador (open.spotify.com/…) para que suene dentro del regalo.
            </p>
          )}
        </div>
      )}

      <div className={styles.switchRow}>
        <div>
          <div className={styles.switchT}>Permitir reacciones</div>
          <div className={styles.switchS}>Podrá dejarte un emoji y un mensaje.</div>
        </div>
        <button type="button" role="switch" aria-checked={reactions} aria-label="Permitir reacciones" className={styles.switchBtn} onClick={() => setReactions((r) => !r)}>
          <span className={`${styles.track} ${reactions ? styles.trackOn : ""}`}><span className={`${styles.knob} ${reactions ? styles.knobOn : ""}`} /></span>
        </button>
      </div>

      <button type="button" className={styles.primary} onClick={async () => { if ((await save()) && single) router.push(`/c/${code}/editar`); }} disabled={saving || uploading}>{saving ? "Guardando…" : single ? "Guardar y seguir" : "Guardar regalo"}</button>
      {msg && <p role={msg.ok ? "status" : "alert"} className={`${styles.msg} ${msg.ok ? styles.ok : styles.bad}`}>{msg.text}</p>}
      <button type="button" className={styles.secondary} onClick={preview} disabled={saving || uploading}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" /></svg>
        {saving ? "Guardando…" : "Ver vista previa"}
      </button>
    </main>
  );
}
