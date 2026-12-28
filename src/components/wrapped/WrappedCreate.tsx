"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { AuthScreen } from "@/components/Auth";
import { createWrap, getWrapEdit, listMyWraps, saveWrap, wrapLog, type WrapItem } from "@/lib/wrapped/api";
import { draftFromStats, emptyDraft, phraseFromExcerpt, sameName, swapPeople, type Draft } from "@/lib/wrapped/build";
import { phraseCandidates, planCandidates } from "@/lib/wrapped/extract";
import { parseChat } from "@/lib/wrapped/parseChat";
import { ChatFileError, readChatText } from "@/lib/wrapped/readChatFile";
import { computeStats } from "@/lib/wrapped/stats";
import type { DateOrder, Excerpt, Msg } from "@/lib/wrapped/types";
import { BUILTIN, BLOCK_STYLES, type Block, type BuiltinKey, type WrappedView } from "@/lib/wrapped/view";
import { parseSong, resizeImage, uploadMedia, withMedia } from "@/lib/wrapped/media";
import VoiceRecorder from "../VoiceRecorder";
import Icon, { type IconName } from "./Icon";
import { Loading } from "./Warm";
import Steps from "./WrapSteps";
import PreviewDock from "./PreviewDock";
import s from "./WrappedCreate.module.css";

type Step = "start" | "reading" | "dates" | "edit" | "saving";
const READ_ERR: Record<string, string> = {
  too_big: "El archivo es muy grande. Exporta el chat «sin archivos».",
  no_chat_in_zip: "No encontré el chat dentro del .zip.",
  empty: "El archivo está vacío.",
  read_failed: "No pude leer el archivo.",
};
const LABEL: Record<BuiltinKey, string> = { song: "Nuestra canción", numbers: "Números", talk: "Así nos hablamos", day: "Nuestro día", phrases: "Frases que guardo", moments: "Momentos", plans: "Lo que nos falta en 2027", letter: "Carta final" };
const STAT_IDEAS = [
  { t: "Veces que nos vimos", e: "eye" as IconName, d: "Cuántas veces se vieron" },
  { t: "Viajes juntos", e: "plane" as IconName, d: "Los lugares a los que fueron" },
  { t: "Películas que vimos", e: "film" as IconName, d: "Las que vieron juntos, de principio a fin" },
  { t: "Cosas nuevas que probamos", e: "sparkles" as IconName, d: "Comidas, planes, primeras veces" },
];
const ICON: Record<string, IconName> = { song: "music", numbers: "hash", talk: "message", day: "calendar", phrases: "quote", moments: "camera", plans: "compass", letter: "mail" };

const DESC: Record<BuiltinKey, string> = {
  letter: "Un mensaje final, escrito, en audio o en video",
  song: "La canción de ustedes, con su enlace",
  numbers: "Mensajes, fotos y días seguidos del chat",
  talk: "Apodos, emojis y cuántos «te amo»",
  day: "El día en que más hablaron",
  phrases: "Las frases que quieres guardar",
  moments: "Fotos de los mejores momentos",
  plans: "Lo que quedó pendiente para 2027",
};
const MAX_BLOCKS = 8;
const MAX_MOMENTS = 5;
type Mom = { id: string; label: string; path?: string };
type LetterMedia = { kind: "audio" | "video"; path: string };
let uidN = 0;
const uid = () => `m${++uidN}`; // sin Math.random: Next lo pide para pantallas que se prerenderizan
const num = (v: string) => Math.max(0, Math.round(Number(v.replace(/\D/g, "")) || 0));

/** Next conserva esta pantalla al salir y volver: si entras a /wrapped sin ?editar, empezamos de cero (un Wrapped nuevo). */
export default function WrappedCreate() {
  const [k, setK] = useState(0);
  return <WrappedCreateInner key={k} onFresh={() => setK((n) => n + 1)} />;
}

function WrappedCreateInner({ onFresh }: { onFresh: () => void }) {
  const router = useRouter();
  const [auth, setAuth] = useState<"load" | "no" | "yes">("load");
  const [resuming, setResuming] = useState(false); // viene de ?editar=<id>: mostramos carga en vez del inicio
  const [step, setStep] = useState<Step>("start");
  const [err, setErr] = useState("");
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<Draft>(emptyDraft());
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [fromChat, setFromChat] = useState(false);
  const [pickP, setPickP] = useState<Set<string>>(new Set());
  const [pickL, setPickL] = useState<Set<string>>(new Set());
  const [myPhrases, setMyPhrases] = useState("");
  const [myPlans, setMyPlans] = useState("");
  const [moms, setMoms] = useState<Mom[]>([{ id: uid(), label: "" }]);
  const [letterMedia, setLetterMedia] = useState<LetterMedia | null>(null);
  const [letterLink, setLetterLink] = useState("");
  const [wrapId, setWrapId] = useState<string | null>(null);
  const [prev, setPrev] = useState<Record<string, string>>({}); // ruta → vista local de lo que se subió
  const [upMsg, setUpMsg] = useState("");
  const [rec, setRec] = useState<MediaRecorder | null>(null);
  const [chatPair, setChatPair] = useState<[string, string] | null>(null); // nombres del chat, en el orden de los números
  const [opening, setOpening] = useState(false);
  const [chatUsed, setChatUsed] = useState(false); // el chat solo se analiza una vez por Wrapped
  const [edited, setEdited] = useState(false);
  const [saved, setSaved] = useState<"" | "ok" | "full">("");
  const [drafts, setDrafts] = useState<WrapItem[]>([]);
  const latest = useRef<() => Draft>(() => emptyDraft());
  const [letter, setLetter] = useState("");
  const [sections, setSections] = useState<string[]>(["moments"]); // las fotos ya vienen puestas, sin obligar a llenarlas
  const [blocks, setBlocks] = useState<Block[]>([]);
  const goTo = useRef<string | null>(null); // tarjeta a la que subir después de agregar algo
  const [moreIdeas, setMoreIdeas] = useState(false);
  useEffect(() => {
    const k = goTo.current;
    if (!k) return;
    goTo.current = null;
    // Espera a que la tarjeta nueva exista en pantalla y sube hasta ella.
    const t = setTimeout(() => document.querySelector(`[data-pv="${k}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    return () => clearTimeout(t);
  }, [sections]);
  const inProgress = !!wrapId || step !== "start" || edited;
  useEffect(() => {
    // Se ejecuta al montar y cada vez que Next vuelve a mostrar esta pantalla conservada.
    if (inProgress && !new URLSearchParams(window.location.search).get("editar")) onFresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [pvKey, setPvKey] = useState<string | null>(null); // pantalla que se muestra en la miniatura mientras editas
  const pvTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session && new URLSearchParams(window.location.search).get("editar")) setResuming(true);
      setAuth(data.session ? "yes" : "no");
    });
    const { data } = supabase.auth.onAuthStateChange((_e, sess) => setAuth(sess ? "yes" : "no"));
    return () => data.subscription.unsubscribe();
  }, []);

  // Entrar desde "Mis Wrapped": /wrapped?editar=<id> abre ese Wrapped para editarlo.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("editar");
    if (!q || auth !== "yes") return;
    // Next conserva esta pantalla al navegar a la vista previa y la vuelve a mostrar al regresar:
    // soltamos el "Abriendo…" y el aviso viejo, y recargamos el borrador fresco.
    const t = setTimeout(() => { setOpening(false); setErr(""); void resume(q).then(() => { if (new URLSearchParams(window.location.search).get("paso") === "chat") setStep("start"); }).finally(() => setResuming(false)); }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth]);

  const phrases = useMemo<Excerpt[]>(() => (msgs.length ? phraseCandidates(msgs) : []), [msgs]);
  const plans = useMemo<Excerpt[]>(() => (msgs.length ? planCandidates(msgs) : []), [msgs]);

  function pickMe(i: 0 | 1) {
    if (!chatPair) return;
    const [a, b] = chatPair;
    setChatPair(null);
    setDraft((d) => {
      const n = i === 1 ? swapPeople(d) : d;
      const fromChat = d.names[0] === a && d.names[1] === b;
      return fromChat ? { ...n, names: [chatPair[i], chatPair[1 - i]] } : n;
    });
  }

  function ingest(raw: string, order?: DateOrder) {
    const r = parseChat(raw, { year: 2026, dateOrder: order });
    if (!r.messages.length) {
      const other = Object.entries(r.years).sort((x, y) => y[1] - x[1])[0];
      setStep("start");
      return setErr(r.totalMessages ? `Ese chat no tiene mensajes de 2026${other ? ` (es de ${other[0]})` : ""}.` : "No parece un chat de WhatsApp exportado.");
    }
    if (r.ambiguousDate && !order) { setText(raw); return setStep("dates"); }
    const st = computeStats(r.messages, 2026);
    setMsgs(r.messages);
    let d = draftFromStats(st);
    // Cada número va con su dueño: si ya escribiste tu nombre, lo ubicamos en el chat; si no, te preguntamos quién eres.
    const typed = edited ? draft.names[0].trim() : "";
    let ask: [string, string] | null = [d.names[0], d.names[1]];
    if (typed) {
      if (sameName(typed, d.names[1]) && !sameName(typed, d.names[0])) { d = swapPeople(d); ask = null; }
      else if (sameName(typed, d.names[0])) ask = null;
    }
    setChatPair(ask);
    // Si ya habías llenado cosas a mano, se conservan: nombres, foto de portada, canción y pantallas propias.
    setDraft((prev) => (edited ? {
      ...d,
      names: prev.names[0].trim() || prev.names[1].trim() ? prev.names : d.names,
      photoPath: prev.photoPath,
      song: d.song ? { ...d.song, title: prev.song?.title ?? d.song.title, url: prev.song?.url ?? d.song.url } : prev.song,
    } : d));
    setFromChat(true);
    setChatUsed(true);
    if (!edited) setBlocks([]);
    // Al analizar el chat se agregan solas todas las pantallas que se pudieron calcular.
    const has: Record<BuiltinKey, boolean> = {
      song: !!d.song, numbers: d.totals.messages > 0, talk: d.talk.emojis.length > 0 || d.talk.teAmo.some(Boolean), day: !!d.day.dayNum,
      phrases: phraseCandidates(r.messages).length > 0, moments: true, plans: planCandidates(r.messages).length > 0, letter: true,
    };
    const auto = BUILTIN.filter((k) => has[k]);
    setSections((prev) => (edited ? [...prev, ...auto.filter((k) => !prev.includes(k))] : auto));
    setEdited(true);
    setStep("edit");
  }

  async function onFile(f: File | undefined) {
    if (!f) return;
    setErr("");
    setStep("reading");
    try {
      const raw = await readChatText(f);
      await new Promise((r) => setTimeout(r, 60)); // deja pintar «Leyendo…» antes del cálculo
      ingest(raw);
    } catch (e) {
      setStep("start");
      void wrapLog("chat_parse_fail", wrapId, { code: e instanceof ChatFileError ? String(e.code) : "other" });
      setErr(e instanceof ChatFileError ? READ_ERR[e.code] : "No pude leer el archivo.");
    }
  }

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const toggle = (set_: Set<string>, id: string, max: number, fn: (s: Set<string>) => void) => {
    const n = new Set(set_);
    if (n.has(id)) n.delete(id); else if (n.size < max) n.add(id);
    fn(n);
  };

  // El borrador se guarda solo: si te sales después de analizar tu chat, no pierdes nada.
  useEffect(() => {
    if (step !== "edit" || auth !== "yes" || (!fromChat && !wrapId)) return;
    const t = setTimeout(async () => {
      const id = await ensureWrap();
      if (!id) return setSaved("full");
      const r = await saveWrap(id, latest.current());
      setSaved(r.data ? "ok" : "");
    }, 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, auth, fromChat, draft, sections, blocks, moms, letter, letterMedia, letterLink, myPhrases, myPlans, pickP, pickL, wrapId]);

  async function exit() {
    if (step === "edit" && auth === "yes" && (fromChat || chatUsed || wrapId)) {
      try { const id = await ensureWrap(); if (id) await saveWrap(id, latest.current()); } catch { /* se sale igual */ }
    }
    // Quien llegó desde la pantalla de elegir regalo vuelve a ella.
    router.push(new URLSearchParams(window.location.search).get("desde") === "crear" ? "/crear" : "/");
  }

  useEffect(() => {
    if (auth !== "yes") return;
    void listMyWraps().then((r) => setDrafts(r.data?.wraps ?? []));
  }, [auth]);

  async function resume(id: string) {
    setErr("");
    const r = await getWrapEdit(id);
    if (!r.data) return setErr("No pude abrir ese borrador.");
    const d = { ...emptyDraft(), ...(r.data.data as Partial<Draft>) } as Draft;
    const pv = await withMedia({ ...d, mode: "preview" } as never, { wrapId: id }).catch(() => ({ ...d, mode: "preview" }) as never) as typeof d & { photoUrl?: string };
    const urls: Record<string, string> = {};
    if (pv.photoPath && pv.photoUrl) urls[pv.photoPath] = pv.photoUrl;
    pv.moments.forEach((m) => { if (m.path && m.src) urls[m.path] = m.src; });
    pv.blocks?.forEach((b) => { if (b.path && b.src) urls[b.path] = b.src; });
    setPrev(urls);
    setWrapId(id);
    setDraft(d);
    const kept = new Set((d.blocks ?? []).map((b) => `b:${b.id}`));
    const base = (d.editSections ?? d.sections ?? []).filter((k) => !k.startsWith("b:") || kept.has(k));
    // Momentos y la carta final siempre quedan agregados en el editor; si están vacíos no se muestran.
    setSections(d.editSections ? base : [...base, ...["moments", "letter"].filter((k) => !base.includes(k))]);
    setBlocks(d.blocks ?? []);
    setMoms(d.moments?.length ? d.moments.map((m) => ({ id: uid(), label: m.label ?? "", path: m.path })) : [{ id: uid(), label: "" }]);
    setLetter(d.letter?.text ?? "");
    setLetterLink(d.letter?.link ?? "");
    setLetterMedia(d.letter?.media?.path ? { kind: d.letter.media.kind, path: d.letter.media.path } : null);
    setMyPhrases((d.phrases ?? []).map((p) => p.text).join("\n"));
    setMyPlans((d.plans ?? []).map((p) => p.text).join("\n"));
    setChatUsed(!!d.chat);
    setFromChat(false);
    setEdited(true);
    setStep("edit");
  }

  const creating = useRef<Promise<string | null> | null>(null);
  // Una sola creación a la vez: el autoguardado y "Ver mi vista previa" no deben crear dos borradores.
  function ensureWrap(): Promise<string | null> {
    if (wrapId) return Promise.resolve(wrapId);
    if (creating.current) return creating.current;
    const p = (async () => {
      const c = await createWrap();
      if (!c.data) { setErr(c.error === "too_many_drafts" ? "Ya tienes 5 borradores sin pagar." : "No pude preparar la subida. Inténtalo otra vez."); return null; }
      setWrapId(c.data.id);
      return c.data.id;
    })().finally(() => { creating.current = null; });
    creating.current = p;
    return p;
  }
  /** Reduce y sube una foto. Devuelve su ruta, o null si falló (el motivo queda en el mensaje de error). */
  async function putImage(file: File): Promise<string | null> {
    setErr(""); setUpMsg("Subiendo foto…");
    try {
      const id = await ensureWrap();
      if (!id) return null;
      const blob = await resizeImage(file);
      const r = await uploadMedia(id, blob, "image/jpeg");
      if (!r.path) { setErr(r.error ?? "No pude subir la foto."); return null; }
      setPrev((m) => ({ ...m, [r.path as string]: URL.createObjectURL(blob) }));
      return r.path;
    } catch (e) {
      console.error("foto", file.type, file.name, e);
      setErr(/heic|heif/i.test(`${file.type} ${file.name}`) ? "Ese formato (HEIC) no se puede abrir aquí. Compártela como JPG o toma una captura." : "No pude abrir esa foto. Prueba con otra o con una captura.");
      return null;
    } finally {
      setUpMsg("");
    }
  }
  async function putLetter(blob: Blob, mime: string) {
    setErr(""); setUpMsg("Subiendo tu carta…");
    const id = await ensureWrap();
    if (!id) return setUpMsg("");
    const r = await uploadMedia(id, blob, mime);
    setUpMsg("");
    if (!r.path) return setErr(r.error ?? "No pude subir el archivo.");
    setPrev((m) => ({ ...m, [r.path as string]: URL.createObjectURL(blob) }));
    setLetterMedia({ kind: mime.startsWith("video/") ? "video" : "audio", path: r.path });
  }
  const musicRef = useRef<HTMLInputElement>(null);
  /** Música de fondo opcional: la persona sube su propio MP3/M4A. */
  async function putMusic(f: File | undefined) {
    if (!f) return;
    setErr("");
    let type = f.type || (/\.mp3$/i.test(f.name) ? "audio/mpeg" : /\.m4a$/i.test(f.name) ? "audio/mp4" : "");
    if (type === "audio/mp3") type = "audio/mpeg";
    if (type === "audio/x-wav" || type === "audio/wave") type = "audio/wav";
    if (!type.startsWith("audio/")) return setErr("Sube un archivo de audio (MP3 o M4A).");
    if (f.size > 12 * 1024 * 1024) return setErr("La música pesa más de 12 MB. Usa un MP3 más liviano.");
    setUpMsg("Subiendo música…");
    const id = await ensureWrap();
    if (!id) return setUpMsg("");
    const r = await uploadMedia(id, f, type);
    setUpMsg("");
    if (!r.path) return setErr(r.error ?? "No pude subir la música.");
    set("music", { path: r.path, name: f.name.replace(/\.[^.]+$/, "").slice(0, 60) });
  }
  /** Sube el audio de una pantalla propia (nota de voz, MP3 o M4A). */
  async function putAudio(blockId: string, f: File | undefined) {
    if (!f) return;
    setErr("");
    let type = f.type || (/\.mp3$/i.test(f.name) ? "audio/mpeg" : /\.m4a$/i.test(f.name) ? "audio/mp4" : "");
    if (type === "audio/mp3") type = "audio/mpeg";
    if (type === "audio/x-wav" || type === "audio/wave") type = "audio/wav";
    if (!type.startsWith("audio/")) return setErr("Sube un archivo de audio (MP3 o M4A).");
    if (f.size > 12 * 1024 * 1024) return setErr("El audio pesa más de 12 MB.");
    setUpMsg("Subiendo audio…");
    const id = await ensureWrap();
    if (!id) return setUpMsg("");
    const r = await uploadMedia(id, f, type);
    setUpMsg("");
    if (!r.path) return setErr(r.error ?? "No pude subir el audio.");
    setPrev((m) => ({ ...m, [r.path as string]: URL.createObjectURL(f) }));
    setBlock(blockId, { path: r.path });
  }
  async function toggleRec() {
    if (rec) return rec.stop();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : MediaRecorder.isTypeSupported("audio/mp4") ? "audio/mp4" : "";
      const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setRec(null);
        const type = (mr.mimeType || mime || "audio/webm").split(";")[0];
        void putLetter(new Blob(chunks, { type }), type);
      };
      mr.start();
      setRec(mr);
      setTimeout(() => { if (mr.state === "recording") mr.stop(); }, 180_000); // máximo 3 minutos
    } catch {
      setErr("No pude usar el micrófono. Revisa el permiso o sube un archivo.");
    }
  }
  async function onMoments(files: FileList | null) {
    if (!files) return;
    for (const f of Array.from(files)) {
      if (moms.filter((m) => m.path).length >= MAX_MOMENTS) break;
      const path = await putImage(f);
      if (!path) break;
      setMoms((x) => [...x.filter((m) => m.path || m.label.trim()), { id: uid(), label: "", path }].slice(0, MAX_MOMENTS));
    }
  }

  function buildFull(): Draft {
    const lines = (t: string) => t.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 10);
    const chosenPhrases = [...phrases.filter((p) => pickP.has(p.id)).map(phraseFromExcerpt),
      ...lines(myPhrases).map((t) => ({ text: t, who: draft.names[0], date: "" }))].slice(0, 3);
    const chosenPlans = [...plans.filter((p) => pickL.has(p.id)).map((p) => ({ text: p.text, note: "Lo dijeron y quedó pendiente" })),
      ...lines(myPlans).map((t) => ({ text: t, note: "" }))].slice(0, 4);
    const moments = moms.filter((m) => m.path || m.label.trim()).slice(0, MAX_MOMENTS).map((m) => ({ label: m.label.trim().slice(0, 40), path: m.path }));
    const t = draft.totals;
    const filled: Record<BuiltinKey, boolean> = {
      song: !!draft.song?.title?.trim() || !!parseSong(draft.song?.url ?? ""),
      numbers: t.messages > 0 || t.photos > 0 || t.audios > 0 || t.streak.days > 0,
      talk: draft.talk.emojis.length > 0 || draft.talk.nicknames.some(Boolean) || draft.talk.teAmo.some(Boolean) || draft.talk.teExtrano.some(Boolean),
      day: !!draft.day.dayNum,
      phrases: chosenPhrases.length > 0,
      moments: moments.length > 0,
      plans: chosenPlans.length > 0,
      letter: !!letter.trim() || !!letterMedia || !!parseSong(letterLink),
    };
    const cleanBlocks = blocks
      .map((b) => ({ ...b, title: b.title.trim().slice(0, 40), value: b.value?.trim().slice(0, 12), body: b.body?.trim().slice(0, 1000) }))
      .map((b) => (b.type === "song" ? { ...b, url: parseSong(b.url ?? "")?.url } : b))
      .filter((b) => (b.type === "stat" ? b.title && b.value : b.type === "text" ? b.title && b.body : b.type === "photo" || b.type === "audio" ? !!b.path : !!b.url));
    const ids = new Set(cleanBlocks.map((b) => `b:${b.id}`));
    const finalSections = sections.filter((k) => (k.startsWith("b:") ? ids.has(k) : filled[k as BuiltinKey]));
    const full = { ...draft, chat: chatUsed || undefined, sections: finalSections, editSections: sections.filter((k) => !k.startsWith("b:") || ids.has(k)), blocks: cleanBlocks, phrases: chosenPhrases, plans: chosenPlans, moments, letter: letter.trim() || letterMedia || parseSong(letterLink) ? { text: letter.trim() || undefined, media: letterMedia ?? undefined, link: parseSong(letterLink)?.kind === "youtube" ? parseSong(letterLink)?.url : undefined } : undefined } as Draft;
    return full;
  }

  // Desde "Tu chat": la vista previa necesita la historia armada primero.
  function needStory() {
    setErr("Primero arma tu historia.");
    if (edited) setStep("edit");
  }

  async function save() {
    setErr("");
    if (!draft.names[0].trim() || !draft.names[1].trim()) return setErr("Primero escribe los nombres de los dos.");
    setStep("saving");
    // Si algo tarda de más o falla, siempre se vuelve a la edición con un aviso (antes se quedaba en "Guardando…").
    const back = setTimeout(() => { setOpening(false); setStep("edit"); setErr("Está tardando más de lo normal. Revisa tu conexión e inténtalo otra vez."); }, 40000);
    try {
      const full = buildFull();
      const id = await ensureWrap();
      if (!id) { clearTimeout(back); return setStep("edit"); }
      const r = await saveWrap(id, full);
      if (!r.data) { clearTimeout(back); setStep("edit"); return setErr("No pude guardar. Inténtalo otra vez."); }
      setOpening(true);
      // Así, si vuelves con "atrás" del navegador, regresas a tu edición y no al inicio.
      try { window.history.replaceState(window.history.state, "", `/wrapped?editar=${id}`); } catch { /* sin historial */ }
      router.prefetch(`/wrapped/${id}`);
      router.push(`/wrapped/${id}`);
      clearTimeout(back); // guardó bien: el aviso de conexión ya no aplica
      setTimeout(() => { setOpening(false); setStep("edit"); }, 25000); // por si la navegación no llega
    } catch {
      clearTimeout(back);
      setStep("edit");
      setErr("No pude guardar. Inténtalo otra vez.");
    }
  }

  latest.current = buildFull;

  if (opening) return <Loading />;
  if (auth === "load" || resuming) return <Loading />;
  if (auth === "no") return <AuthScreen redirect="/wrapped" />;

  if (step === "start" || step === "reading") {
    return (
      <main className={s.page}><div className={s.in}>
        <Steps at={0} onExit={() => void exit()} goStory={needStory} goPreview={needStory} />
        <div className={s.hero} aria-hidden>
          <span className={s.heroTag}>Wrapped</span>
          <span className={s.heroYear}>2026</span>
          <span className={s.heroNames}>Tú &amp; esa persona especial</span>
        </div>
        <h1 className={s.h}>Todo su año, en una historia</h1>
        <p className={s.lead}>Con los números de su chat y lo que tú quieras agregar, le armas una historia que le llega con un enlace privado.</p>
        {drafts.length > 0 && (
          <div className={s.card}>
            <h3>Tus Wrapped</h3>
            {drafts.map((d) => (
              <div key={d.id} className={s.row} style={{ alignItems: "center" }}>
                <span style={{ flex: 1 }}>
                  {d.names?.some(Boolean) ? d.names.filter(Boolean).join(" y ") : "Sin nombres"}
                  <small style={{ display: "block", opacity: .6 }}>{d.status === "pagado" ? "Listo para compartir" : "Sin compartir"} · {new Date(d.updated_at).toLocaleDateString("es-CO", { day: "numeric", month: "short" })}</small>
                </span>
                <button type="button" className={s.ghost} onClick={() => void resume(d.id)}>Editar</button>
                {d.status === "pagado" && <Link href={`/wrapped/${d.id}`} className={s.ghost} style={{ textDecoration: "none" }}>Abrir</Link>}
              </div>
            ))}
            <p className={s.note}>Se guardan solos. Puedes tener hasta 5 sin compartir.</p>
          </div>
        )}
        {chatUsed ? (
          <div className={s.card}>
            <h3><i><Icon n="check" size={16} /></i>Tu Wrapped ya tiene su chat</h3>
            <p className={s.note}>El chat de este Wrapped ya está analizado, y solo se puede usar una vez. Puedes seguir editando tu historia o empezar un Wrapped nuevo desde otro chat.</p>
            <button type="button" className={s.big} onClick={() => setStep("edit")}>Seguir con mi historia</button>
            <button type="button" className={s.ghost} onClick={() => window.location.assign("/wrapped")}>Empezar un Wrapped nuevo</button>
          </div>
        ) : (
          <>
        <div className={s.drop} data-busy={step === "reading"} role="button" tabIndex={0} onClick={() => fileRef.current?.click()} onKeyDown={(e) => e.key === "Enter" && fileRef.current?.click()}>
          <span className={s.dropIco}>{step === "reading" ? <i className={s.spin} /> : <Icon n="message" size={30} />}</span>
          <b>{step === "reading" ? "Leyendo tu chat…" : "Elige tu chat de WhatsApp"}</b>
          <small>{step === "reading" ? "Esto tarda unos segundos" : ".txt o .zip · se lee en tu teléfono"}</small>
        </div>
        <input ref={fileRef} type="file" accept=".txt,.zip,text/plain,application/zip" hidden onChange={(e) => void onFile(e.target.files?.[0])} />
        <div className={s.card}>
          <h3><i><Icon n="lock" size={16} /></i>Antes de subir tu chat</h3>
          <p className={s.note}>Tu chat se procesa en tu teléfono. El archivo del chat nunca se sube a Lazo: solo se guardan los mensajes cortos que tú eliges. Ojo: el chat incluye mensajes de tu pareja.</p>
        </div>
        <ol className={s.how}>
          <li><span>En WhatsApp abre el chat, toca los tres puntos, luego Más y <b>Exportar chat</b>.</span></li>
          <li><span>Elige <b>«Sin archivos»</b> y guárdalo.</span></li>
          <li><span>Súbelo aquí.</span></li>
        </ol>
          </>
        )}
        {err && <p className={s.err} role="alert">{err}</p>}
        {edited && <button type="button" className={s.ghost} onClick={() => setStep("edit")}><Icon n="pencil" size={16} /> Crear manualmente</button>}
        {!edited && <button type="button" className={s.link} onClick={() => { setFromChat(false); setDraft(emptyDraft()); setBlocks([]); setSections(["moments", "letter"]); setEdited(true); setStep("edit"); }}>Prefiero llenarlo a mano <Icon n="arrow" size={16} /></button>}
      </div></main>
    );
  }

  if (step === "dates") {
    return (
      <main className={s.page}><div className={s.in}>
        <Steps at={0} onExit={() => void exit()} goPreview={needStory} />
        <h1 className={s.h}>Una pregunta rápida</h1>
        <p className={s.lead}>Tu chat no deja saber cómo está escrita la fecha. Una fecha como 05/06/26, ¿es…?</p>
        <button type="button" className={s.big} onClick={() => ingest(text, "dmy")}>5 de junio (día/mes)</button>
        <button type="button" className={s.ghost} onClick={() => ingest(text, "mdy")}>6 de mayo (mes/día)</button>
      </div></main>
    );
  }

  const t = draft.totals;
  const dataFor: Record<BuiltinKey, boolean> = {
    song: !!draft.song, numbers: t.messages > 0, talk: draft.talk.emojis.length > 0 || draft.talk.teAmo.some(Boolean),
    day: !!draft.day.dayNum, phrases: phrases.length > 0, moments: false, plans: plans.length > 0, letter: false,
  };
  const add = (k: string) => { goTo.current = k; setSections((x) => (x.includes(k) ? x : [...x, k])); };
  const remove = (k: string) => { setSections((x) => x.filter((y) => y !== k)); if (k.startsWith("b:")) setBlocks((b) => b.filter((y) => `b:${y.id}` !== k)); };
  const move = (k: string, d: -1 | 1) => setSections((x) => {
    const i = x.indexOf(k), j = i + d;
    if (i < 0 || j < 0 || j >= x.length) return x;
    const n = [...x]; [n[i], n[j]] = [n[j], n[i]]; return n;
  });
  function pvFocus(e: React.FocusEvent) {
    const t = e.target as HTMLElement;
    if (!/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    const k = t.closest("[data-pv]")?.getAttribute("data-pv");
    if (pvTimer.current) { clearTimeout(pvTimer.current); pvTimer.current = null; }
    if (k) setPvKey(k);
  }
  function pvBlur() {
    if (pvTimer.current) clearTimeout(pvTimer.current);
    // Pequeña espera: al pasar de un campo a otro no debe parpadear.
    pvTimer.current = setTimeout(() => setPvKey(null), 180);
  }
  /** Lo que se está armando, completo y sin filtrar, para la miniatura (con las fotos ya subidas). */
  function pvView(key: string): WrappedView {
    const full = buildFull();
    const withSrc = <T extends { path?: string; src?: string }>(x: T): T => (x.path && prev[x.path] ? { ...x, src: prev[x.path] } : x);
    const sections = Array.from(new Set([...(full.sections ?? []), key]));
    return {
      ...full, mode: "full", sections,
      photoUrl: full.photoPath ? prev[full.photoPath] : undefined,
      moments: moms.filter((m) => m.path || m.label.trim()).map((m) => withSrc({ label: m.label.trim(), path: m.path })),
      blocks: blocks.map((b) => withSrc(b.type === "song" ? { ...b, url: parseSong(b.url ?? "")?.url } : b)),
      letter: full.letter ? { ...full.letter, first: (full.letter.text ?? "").trim().split(/\s+/)[0] ?? "", media: full.letter.media ? withSrc(full.letter.media) : undefined } : undefined,
    } as WrappedView;
  }
  const addBlock = (type: Block["type"], title = "") => {
    if (blocks.length >= MAX_BLOCKS) return setErr(`Máximo ${MAX_BLOCKS} pantallas propias.`);
    const b: Block = { id: uid(), type, title, v: Date.now() % BLOCK_STYLES[type] }; // estilo al azar; queda fijo y se cambia con «Cambiar estilo»
    setBlocks((x) => [...x, b]);
    add(`b:${b.id}`);
  };
  const styleBtn = (b: Block) => (
    <button type="button" className={s.ghost} onClick={() => setBlock(b.id, { v: ((b.v ?? 0) + 1) % BLOCK_STYLES[b.type] })}>Cambiar estilo ({((b.v ?? 0) % BLOCK_STYLES[b.type]) + 1} de {BLOCK_STYLES[b.type]})</button>
  );
  const setBlock = (id: string, patch: Partial<Block>) => setBlocks((x) => x.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  const frame = (k: string, title: string, children: React.ReactNode) => (
    <div className={s.card} key={k} data-pv={k}>
      <div className={s.head}>
        <h3>{ICON[k] ? <i><Icon n={ICON[k]} size={16} /></i> : null}{title}</h3>
        <span className={s.tools}>
          <button type="button" aria-label="Subir" onClick={() => move(k, -1)}><Icon n="up" size={16} /></button>
          <button type="button" aria-label="Bajar" onClick={() => move(k, 1)}><Icon n="down" size={16} /></button>
          <button type="button" aria-label="Quitar" onClick={() => remove(k)}><Icon n="x" size={16} /></button>
        </span>
      </div>
      {children}
    </div>
  );
  const builtin = (k: BuiltinKey) => {
    const n0 = draft.names[0].trim() || "Tú";
    const n1 = draft.names[1].trim() || "Esa persona";
    switch (k) {
      case "song": return frame(k, LABEL[k], <>
        <input className={s.inp} placeholder="Nombre de la canción" value={draft.song?.title ?? ""} onChange={(e) => set("song", { count: draft.song?.count ?? 0, url: draft.song?.url, title: e.target.value })} />
        <input className={s.inp} placeholder="Enlace de Spotify o YouTube" inputMode="url" value={draft.song?.url ?? ""} onChange={(e) => set("song", { count: draft.song?.count ?? 0, title: draft.song?.title, url: e.target.value })} />
        {draft.song?.url && !parseSong(draft.song.url) && <p className={s.err}>Pega un enlace de Spotify o de YouTube.</p>}
        {draft.song?.count ? <p className={s.note}>La canción más compartida en su chat se mandó {draft.song.count} veces.</p> : null}
        <p className={s.note}>Suena sola al llegar a esa pantalla (el navegador a veces pide un toque para dar play).</p>
      </>);
      case "numbers": return frame(k, LABEL[k], <>
        <div className={s.lab}>Mensajes en total</div>
        <input className={s.inp} inputMode="numeric" value={t.messages || ""} onChange={(e) => set("totals", { ...t, messages: num(e.target.value) })} />
        <div className={s.lab}>% de mensajes que escribe {n0}</div>
        <input className={s.inp} inputMode="numeric" value={t.pctFirst || ""} onChange={(e) => set("totals", { ...t, pctFirst: Math.min(100, num(e.target.value)) })} />
        <div className={s.row}>
          <div className={s.col}><div className={s.lab}>Fotos</div><input className={s.inp} inputMode="numeric" value={t.photos || ""} onChange={(e) => set("totals", { ...t, photos: num(e.target.value) })} /></div>
          <div className={s.col}><div className={s.lab}>Audios</div><input className={s.inp} inputMode="numeric" value={t.audios || ""} onChange={(e) => set("totals", { ...t, audios: num(e.target.value) })} /></div>
        </div>
        <div className={s.lab}>Días seguidos hablando</div>
        <input className={s.inp} inputMode="numeric" value={t.streak.days || ""} onChange={(e) => set("totals", { ...t, streak: { ...t.streak, days: num(e.target.value) } })} />
      </>);
      case "talk": return frame(k, LABEL[k], <>
        <div className={s.lab}>Emojis (hasta 5)</div>
        <input className={s.inp} value={draft.talk.emojis.join("")} onChange={(e) => set("talk", { ...draft.talk, emojis: [...e.target.value].filter((c) => c.trim()).slice(0, 5) })} />
        <div className={s.lab}>Apodo de cada uno</div>
        <div className={s.row}>
          <div className={s.col}><div className={s.lab}>{n0}</div><input className={s.inp} placeholder="Apodo" value={draft.talk.nicknames[0]} onChange={(e) => set("talk", { ...draft.talk, nicknames: [e.target.value, draft.talk.nicknames[1]] })} /></div>
          <div className={s.col}><div className={s.lab}>{n1}</div><input className={s.inp} placeholder="Apodo" value={draft.talk.nicknames[1]} onChange={(e) => set("talk", { ...draft.talk, nicknames: [draft.talk.nicknames[0], e.target.value] })} /></div>
        </div>
        <div className={s.lab}>«Te amo» de cada uno</div>
        <div className={s.row}>
          <div className={s.col}><div className={s.lab}>{n0}</div><input className={s.inp} inputMode="numeric" value={draft.talk.teAmo[0] || ""} onChange={(e) => set("talk", { ...draft.talk, teAmo: [num(e.target.value), draft.talk.teAmo[1]] })} /></div>
          <div className={s.col}><div className={s.lab}>{n1}</div><input className={s.inp} inputMode="numeric" value={draft.talk.teAmo[1] || ""} onChange={(e) => set("talk", { ...draft.talk, teAmo: [draft.talk.teAmo[0], num(e.target.value)] })} /></div>
        </div>
        <div className={s.lab}>«Te extraño» de cada uno</div>
        <div className={s.row}>
          <div className={s.col}><div className={s.lab}>{n0}</div><input className={s.inp} inputMode="numeric" value={draft.talk.teExtrano[0] || ""} onChange={(e) => set("talk", { ...draft.talk, teExtrano: [num(e.target.value), draft.talk.teExtrano[1]] })} /></div>
          <div className={s.col}><div className={s.lab}>{n1}</div><input className={s.inp} inputMode="numeric" value={draft.talk.teExtrano[1] || ""} onChange={(e) => set("talk", { ...draft.talk, teExtrano: [draft.talk.teExtrano[0], num(e.target.value)] })} /></div>
        </div>
      </>);
      case "day": return frame(k, LABEL[k], <>
        <div className={s.row}>
          <input className={s.inp} placeholder="Mes (marzo)" value={draft.day.month} onChange={(e) => set("day", { ...draft.day, month: e.target.value })} />
          <input className={s.inp} placeholder="Día" inputMode="numeric" value={draft.day.dayNum} onChange={(e) => set("day", { ...draft.day, dayNum: e.target.value.replace(/\D/g, "").slice(0, 2) })} />
        </div>
        <input className={s.inp} placeholder="Mensajes ese día" inputMode="numeric" value={draft.day.count || ""} onChange={(e) => set("day", { ...draft.day, count: num(e.target.value) })} />
        <input className={s.inp} placeholder="Una frase sobre ese día (opcional)" value={draft.day.line ?? ""} onChange={(e) => set("day", { ...draft.day, line: e.target.value })} />
      </>);
      case "phrases": return frame(k, LABEL[k], <>
        {phrases.slice(0, 12).map((p) => (
          <div key={p.id} className={s.opt} data-on={pickP.has(p.id)} onClick={() => toggle(pickP, p.id, 3, setPickP)}>
            <span>{p.text}<small>{p.sender}</small></span>
          </div>
        ))}
        <div className={s.lab}>O escribe las tuyas (una por línea)</div>
        <textarea className={s.ta} style={{ minHeight: 80 }} value={myPhrases} onChange={(e) => setMyPhrases(e.target.value)} />
      </>);
      case "plans": return frame(k, LABEL[k], <>
        {plans.slice(0, 10).map((p) => (
          <div key={p.id} className={s.opt} data-on={pickL.has(p.id)} onClick={() => toggle(pickL, p.id, 4, setPickL)}>
            <span>{p.text}<small>{p.sender}</small></span>
          </div>
        ))}
        <div className={s.lab}>O escribe los tuyos (uno por línea)</div>
        <textarea className={s.ta} style={{ minHeight: 80 }} value={myPlans} onChange={(e) => setMyPlans(e.target.value)} />
      </>);
      case "moments": return frame(k, LABEL[k], <>
        <p className={s.note}>Agrega fotos de este año (hasta {MAX_MOMENTS}). El texto de cada una es opcional, por ejemplo «Cartagena · 12 jun».</p>
        {moms.map((m) => (
          <div key={m.id} className={s.row} style={{ alignItems: "center" }}>
            {m.path && prev[m.path] ? <img src={prev[m.path]} alt="" className={s.thumb} /> : <span className={s.thumb} />}
            <input className={s.inp} placeholder="Texto (opcional)" value={m.label} onChange={(e) => setMoms((x) => x.map((y) => (y.id === m.id ? { ...y, label: e.target.value.slice(0, 40) } : y)))} />
            <button type="button" className={s.x} aria-label="Quitar" onClick={() => setMoms((x) => (x.length > 1 ? x.filter((y) => y.id !== m.id) : [{ id: uid(), label: "" }]))}><Icon n="x" size={16} /></button>
          </div>
        ))}
        <label className={s.ghost} style={{ cursor: "pointer" }}>
          {moms.filter((m) => m.path).length >= MAX_MOMENTS ? "Ya tienes el máximo de fotos" : "+ Agregar fotos"}
          <input type="file" accept="image/*" multiple hidden disabled={moms.filter((m) => m.path).length >= MAX_MOMENTS} onChange={(e) => { void onMoments(e.target.files); e.target.value = ""; }} />
        </label>
      </>);
      case "letter": return frame(k, LABEL[k], <>
        <p className={s.note}>La escribes tú. También puedes dejarla en audio o en video.</p>
        <textarea className={s.ta} value={letter} onChange={(e) => setLetter(e.target.value.slice(0, 5000))} />
        {letterMedia && (
          <>
            {letterMedia.path in prev ? (letterMedia.kind === "video" ? <video src={prev[letterMedia.path]} controls playsInline style={{ width: "100%", borderRadius: 12 }} /> : <audio src={prev[letterMedia.path]} controls style={{ width: "100%" }} />) : <p className={s.note}>Tu {letterMedia.kind === "video" ? "video" : "audio"} está guardado.</p>}
            <button type="button" className={s.ghost} onClick={() => setLetterMedia(null)}>Quitar {letterMedia.kind === "video" ? "el video" : "el audio"}</button>
          </>
        )}
        {!letterMedia && (
          <div className={s.row}>
            <button type="button" className={s.ghost} style={{ flex: 1 }} onClick={() => void toggleRec()}>{rec ? <><Icon n="stop" size={16} /> Detener</> : <><Icon n="mic" size={16} /> Grabar audio</>}</button>
            <label className={s.ghost} style={{ flex: 1, cursor: "pointer" }}>
              Subir audio o video
              <input type="file" accept="audio/*,video/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void putLetter(f, f.type); }} />
            </label>
          </div>
        )}
        <div className={s.lab}>O pega el enlace de un video de YouTube</div>
        <input className={s.inp} inputMode="url" placeholder="https://youtu.be/..." value={letterLink} onChange={(e) => setLetterLink(e.target.value.slice(0, 300))} />
        {letterLink.trim() && parseSong(letterLink)?.kind !== "youtube" && <p className={s.err}>Pega un enlace de YouTube (youtube.com o youtu.be).</p>}
        <p className={s.note}>El video por enlace se ve en la vista previa. Lo subido o grabado (hasta 25 MB) se desbloquea al pagar, igual que el texto.</p>
      </>);
    }
  };
  const blockCard = (id: string) => {
    const b = blocks.find((x) => `b:${x.id}` === id);
    if (!b) return null;
    if (b.type === "photo") return frame(id, "Foto", (
      <>
        {b.path && prev[b.path] ? <img src={prev[b.path]} alt="" style={{ width: "100%", borderRadius: 12 }} /> : null}
        <label className={s.ghost} style={{ cursor: "pointer" }}>
          {b.path ? "Cambiar foto" : "Elegir foto"}
          <input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; const path = await putImage(f); if (path) setBlock(b.id, { path }); }} />
        </label>
        <input className={s.inp} placeholder="Título (opcional)" value={b.title} onChange={(e) => setBlock(b.id, { title: e.target.value.slice(0, 40) })} />
        {styleBtn(b)}
      </>
    ));
    if (b.type === "audio") return frame(id, "Audio", (
      <>
        <input className={s.inp} placeholder="Título (ej. Lo que quería decirte)" value={b.title} onChange={(e) => setBlock(b.id, { title: e.target.value.slice(0, 40) })} />
        {b.path && prev[b.path] ? <audio src={prev[b.path]} controls style={{ width: "100%" }} /> : null}
        <VoiceRecorder disabled={!!upMsg} onRecorded={(f) => void putAudio(b.id, f)} />
        <label className={s.ghost} style={{ cursor: "pointer" }}>
          {b.path ? "Cambiar audio" : "O sube un archivo (MP3 o M4A)"}
          <input type="file" accept="audio/*,.mp3,.m4a" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void putAudio(b.id, f); }} />
        </label>
        {styleBtn(b)}
      </>
    ));
    if (b.type === "song") return frame(id, "Canción", (
      <>
        <input className={s.inp} placeholder="Nombre de la canción (opcional)" value={b.title} onChange={(e) => setBlock(b.id, { title: e.target.value.slice(0, 60) })} />
        <input className={s.inp} placeholder="Enlace de Spotify o YouTube" inputMode="url" value={b.url ?? ""} onChange={(e) => setBlock(b.id, { url: e.target.value })} />
        {b.url && !parseSong(b.url) && <p className={s.err}>Pega un enlace de Spotify o de YouTube.</p>}
        {styleBtn(b)}
      </>
    ));
    return frame(id, b.type === "stat" ? "Cifra propia" : "Texto propio", b.type === "stat" ? (
      <>
        <input className={s.inp} placeholder="Qué cuenta (ej. Veces que nos vimos)" value={b.title} onChange={(e) => setBlock(b.id, { title: e.target.value.slice(0, 40) })} />
        <input className={s.inp} placeholder="La cifra (ej. 61)" value={b.value ?? ""} onChange={(e) => setBlock(b.id, { value: e.target.value.slice(0, 12) })} />
      </>
    ) : (
      <>
        <input className={s.inp} placeholder="Título (ej. Lo que aprendí de ti)" value={b.title} onChange={(e) => setBlock(b.id, { title: e.target.value.slice(0, 40) })} />
        <textarea className={s.ta} style={{ minHeight: 90 }} placeholder="Lo que quieras decir" value={b.body ?? ""} onChange={(e) => setBlock(b.id, { body: e.target.value.slice(0, 1000) })} />
        {styleBtn(b)}
      </>
    ));
  };
  const pending = BUILTIN.filter((k) => !sections.includes(k));

  return (
    <main className={s.page} onFocusCapture={pvFocus} onBlurCapture={pvBlur}><div className={s.in}>
      <Steps at={1} onExit={() => void exit()} goChat={() => setStep("start")} goPreview={() => void save()} />
      {err && <p className={s.err} role="alert">{err}</p>}
      <h1 className={s.h} style={{ textAlign: "center", fontSize: 48, fontWeight: 700, lineHeight: 0.95, margin: "16px 0 0" }}>Arma tu historia</h1>

      <div className={s.card} data-pv="cover">
        <h3><i><Icon n="users" size={16} /></i>Ustedes</h3>
        <div className={s.row}>
          <input className={s.inp} placeholder="Tu nombre" value={draft.names[0]} onChange={(e) => set("names", [e.target.value, draft.names[1]])} />
          <input className={s.inp} placeholder="Su nombre" value={draft.names[1]} onChange={(e) => set("names", [draft.names[0], e.target.value])} />
        </div>
        {chatPair && (
          <div style={{ marginTop: 4 }}>
            <p className={s.note}>En tu chat aparecen «{chatPair[0]}» y «{chatPair[1]}». ¿Cuál eres tú? Así cada número queda con su dueño.</p>
            <div className={s.chips}>
              <button type="button" className={s.chip} onClick={() => pickMe(0)}>{chatPair[0]}</button>
              <button type="button" className={s.chip} onClick={() => pickMe(1)}>{chatPair[1]}</button>
            </div>
          </div>
        )}
        {chatUsed && !chatPair && (
          <p className={s.note} style={{ marginTop: 4 }}>
            Los números de cada uno salen del chat. ¿Quedaron cruzados?{" "}
            <button type="button" className={s.link} onClick={() => setDraft((d) => swapPeople(d))}>Intercambiar los datos de {draft.names[0].trim() || "Tú"} y {draft.names[1].trim() || "Esa persona"}</button>
          </p>
        )}
        <div className={s.row} style={{ alignItems: "center" }}>
          {draft.photoPath && prev[draft.photoPath] ? <img src={prev[draft.photoPath]} alt="" className={s.thumb} /> : <span className={s.thumb} />}
          <label className={s.ghost} style={{ flex: 1, cursor: "pointer" }}>
            {draft.photoPath ? "Cambiar foto de portada" : "Foto de portada (opcional)"}
            <input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; const path = await putImage(f); if (path) set("photoPath", path); }} />
          </label>
          {draft.photoPath && <button type="button" className={s.x} aria-label="Quitar foto" onClick={() => set("photoPath", undefined)}><Icon n="x" size={16} /></button>}
        </div>
      </div>

      {sections.map((k) => (k.startsWith("b:") ? blockCard(k) : builtin(k as BuiltinKey)))}

      <div className={s.card} data-pv="card">
        <h3><i><Icon n="share" size={16} /></i>Resumen para compartir</h3>
        <p className={s.note}>Es la imagen para descargar y subir a historias. Muestra sus nombres y hasta 3 cifras de las pantallas que agregaste.</p>
      </div>

      <div className={s.addMore}>
        <h3 className={s.addTitle}>Agrega algo más</h3>
        <p className={s.note}>Opcional. Toca lo que quieras sumar a tu historia; lo que no toques no aparece.</p>
        <div className={s.lab}>Más ideas...</div>
        {(() => {
          const rows = [
            ...[...pending].sort((x, y) => (x === "letter" ? -1 : y === "letter" ? 1 : 0)).map((k) => (
              <li key={k}>
                <button type="button" onClick={() => add(k)}>
                  <span className={s.ideaIco}><Icon n={ICON[k]} size={20} /></span>
                  <span className={s.ideaTx}><b>{LABEL[k]}</b><small>{DESC[k]}</small></span>
                  <span className={s.ideaPlus}>+</span>
                </button>
              </li>
            )),
            ...STAT_IDEAS.filter((i) => !blocks.some((b) => b.title === i.t)).map((i) => (
              <li key={i.t}>
                <button type="button" onClick={() => addBlock("stat", i.t)}>
                  <span className={s.ideaIco}><Icon n={i.e} size={20} /></span>
                  <span className={s.ideaTx}><b>{i.t}</b><small>{i.d}</small></span>
                  <span className={s.ideaPlus}>+</span>
                </button>
              </li>
            )),
            <li key="own">
              <button type="button" onClick={() => addBlock("stat")}>
                <span className={s.ideaIco}><Icon n="pencil" size={20} /></span>
                <span className={s.ideaTx}><b>Inventa la tuya</b><small>Una cifra con el nombre que quieras</small></span>
                <span className={s.ideaPlus}>+</span>
              </button>
            </li>,
          ];
          return (
            <>
              <ul className={s.ideas}>{moreIdeas ? rows : rows.slice(0, 3)}</ul>
              {rows.length > 3 && (
                <button type="button" className={s.link} onClick={() => setMoreIdeas((m) => !m)}>{moreIdeas ? "Ver menos" : "Ver más"}</button>
              )}
            </>
          );
        })()}
        <div className={s.lab}>Suma otra pantalla</div>
        <div className={s.chips}>
          <button type="button" className={s.chip} onClick={() => addBlock("text")}><Icon n="type" size={15} /> Un texto</button>
          <button type="button" className={s.chip} onClick={() => addBlock("photo")}><Icon n="image" size={15} /> Una foto</button>
          <button type="button" className={s.chip} onClick={() => addBlock("audio")}><Icon n="volume" size={15} /> Un audio</button>
          <button type="button" className={s.chip} onClick={() => addBlock("song")}><Icon n="headphones" size={15} /> Una canción</button>
          {!draft.music && <button type="button" className={s.chip} onClick={() => musicRef.current?.click()}><Icon n="volume" size={15} /> Música de fondo</button>}
          <input ref={musicRef} type="file" accept="audio/mpeg,audio/mp4,audio/x-m4a,audio/wav,audio/ogg,.mp3,.m4a" hidden onChange={(e) => { void putMusic(e.target.files?.[0]); e.target.value = ""; }} />
        </div>
        {draft.music && (
          <div className={s.lab}>
            Música de fondo
            <p className={s.note}><b>{draft.music.name || "Tu música"}</b>. Suena durante toda la historia y se calla en las pantallas con su propio sonido. Empieza cuando la otra persona avanza la primera historia y puede silenciarla. Usa música tuya o libre de derechos.</p>
            <div className={s.chips}>
              <button type="button" className={s.chip} onClick={() => musicRef.current?.click()}><Icon n="volume" size={15} /> Cambiar</button>
              <button type="button" className={s.chip} onClick={() => set("music", undefined)}><Icon n="x" size={15} /> Quitar</button>
            </div>
          </div>
        )}
      </div>

      {saved === "ok" && <p className={s.saved}><Icon n="check" size={13} sw={3} /> Borrador guardado</p>}
      {saved === "full" && <p className={s.err}>Ya tienes 5 borradores sin pagar, así que este no se guardó. Continúa o paga uno desde el inicio de /wrapped.</p>}
      {upMsg && <p className={s.note}>{upMsg}</p>}
      <button type="button" className={s.big} onClick={() => void save()} disabled={step === "saving" || !!upMsg || !!rec}>{opening ? "Abriendo tu vista previa…" : step === "saving" ? "Guardando…" : upMsg ? "Subiendo…" : "Ver mi vista previa"}</button>
      {!chatUsed && (
        <p className={s.subtle}>
          ¿Tienes el chat? <button type="button" onClick={() => fileRef.current?.click()}>Subir por chat</button>
          <input ref={fileRef} type="file" accept=".txt,.zip,text/plain,application/zip" hidden onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
        </p>
      )}
      {pvKey && <PreviewDock view={pvView(pvKey)} only={pvKey} onClose={() => setPvKey(null)} />}
    </div></main>
  );
}
