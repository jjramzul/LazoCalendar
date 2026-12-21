// Lo que el visor necesita para dibujar un Wrapped.
// En vista previa, los textos íntimos (frases, planes, carta) NO viajan al navegador:
// solo llega la primera palabra (`first`) y `text` queda sin definir.

export type WrappedViewMode = "preview" | "full";

/** Pantallas sugeridas (con datos del chat o a mano). Solo van las que la persona agrega. */
export const BUILTIN = ["song", "numbers", "talk", "day", "phrases", "moments", "plans", "letter"] as const;
export type BuiltinKey = (typeof BUILTIN)[number];

/** Pantalla propia: una cifra grande con su título, o un texto. */
export type Block = {
  id: string; type: "stat" | "text" | "photo" | "song" | "audio"; title: string;
  value?: string; body?: string; first?: string; // stat / text
  path?: string; src?: string; // photo: ruta guardada y enlace temporal ya firmado
  url?: string; // song: enlace de Spotify o YouTube
  v?: number; // estilo de la pantalla (texto, foto y canción tienen varios)
};

/** Cuántos estilos tiene cada tipo de pantalla propia. */
export const BLOCK_STYLES: Record<Block["type"], number> = { stat: 1, text: 4, photo: 4, song: 3, audio: 2 };
export const STYLE_THEME: Record<Block["type"], string[]> = { stat: [], text: ["t9", "t5", "t4", "t7"], photo: ["t5", "t7", "t1", "t9"], song: ["t2", "t5", "t6"], audio: ["t4", "t8"] };

export type WrappedView = {
  mode: WrappedViewMode;
  /** Orden de las pantallas del medio: claves de BUILTIN o "b:<id>" de un bloque propio.
   *  La portada (nombres) y el resumen siempre van. Sin definir = las sugeridas de siempre. */
  sections?: string[];
  /** Solo para el editor: pantallas agregadas aunque estén vacías (la carta, momentos). No se muestran. */
  editSections?: string[];
  /** true si ya se analizó un chat para este Wrapped (solo se permite una vez). */
  chat?: boolean;
  blocks?: Block[];
  names: [string, string];
  photoPath?: string; // ruta en el almacenamiento privado
  photoUrl?: string; // enlace temporal ya firmado (lo pone el visor)
  song?: { title?: string; count: number; url?: string };
  totals: {
    messages: number;
    pctFirst: number; // % de mensajes de names[0]
    photos: number;
    audios: number;
    streak: { days: number; label: string };
  };
  talk: {
    emojis: string[];
    nicknames: [string, string]; // apodo que usa names[0], apodo que usa names[1]
    teAmo: [number, number];
    teExtrano: [number, number];
  };
  day: { month: string; dayNum: string; count: number; line?: string };
  phrases: { first: string; text?: string; who: string; date: string }[];
  moments: { label: string; path?: string; src?: string }[];
  plans: { first: string; text?: string; note: string }[];
  /** Música de fondo opcional (archivo que sube quien lo crea). `src` es el enlace temporal ya firmado. */
  music?: { name?: string; path?: string; src?: string };
  letter?: { first: string; text?: string; link?: string; media?: { kind: "audio" | "video"; path?: string; src?: string } };
};

export const sectionsOf = (v: Pick<WrappedView, "sections">): string[] => v.sections ?? [...BUILTIN];

/** Hasta 3 cifras para el resumen: las de las pantallas que agregaron, o sus cifras propias. */
export function cardStats(v: WrappedView): [string, string][] {
  const on = new Set(sectionsOf(v));
  const n = (x: number) => x.toLocaleString("es-CO");
  const out: [string, string][] = [];
  if (on.has("numbers") && v.totals.messages > 0) out.push([n(v.totals.messages), "mensajes"]);
  if (on.has("numbers") && v.totals.streak.days > 0) out.push([String(v.totals.streak.days), "días seguidos hablando"]);
  const amo = v.talk.teAmo[0] + v.talk.teAmo[1];
  if (on.has("talk") && amo > 0) out.push([n(amo), "veces nos dijimos «te amo»"]);
  for (const id of sectionsOf(v)) {
    const b = id.startsWith("b:") ? v.blocks?.find((x) => `b:${x.id}` === id) : undefined;
    if (b?.type === "stat" && b.value?.trim()) out.push([b.value.trim().slice(0, 12), b.title.slice(0, 40)]);
  }
  return out.slice(0, 3);
}

export const DEMO_VIEW: WrappedView = {
  mode: "preview",
  names: ["Sofía", "Juan"],
  blocks: [
    { id: "d1", type: "stat", title: "Veces que nos vimos", value: "61" },
    { id: "d2", type: "text", title: "Lo que aprendí de ti", body: "Que se puede ser fuerte y tierna a la vez.", first: "Que" },
  ],
  sections: ["song", "numbers", "talk", "day", "phrases", "moments", "b:d1", "plans", "b:d2", "letter"],
  song: { title: "Eso que suena cuando nos vemos", count: 14 },
  totals: { messages: 48213, pctFirst: 56, photos: 2310, audios: 1045, streak: { days: 73, label: "del 3 mar al 14 may" } },
  talk: { emojis: ["😂", "❤️", "🥺", "😭", "🙏"], nicknames: ["mi vida", "bebé"], teAmo: [312, 287], teExtrano: [96, 54] },
  day: { month: "febrero", dayNum: "14", count: 612, line: "Ese día no soltamos el teléfono ni para comer." },
  phrases: [
    { first: "Contigo", text: "Contigo hasta el lunes se siente domingo.", who: "Sofía", date: "9 mar" },
    { first: "Si", text: "Si me preguntan dónde vivo, digo tu nombre.", who: "Juan", date: "2 jul" },
    { first: "Gracias", text: "Gracias por quedarte cuando todo estaba raro.", who: "Sofía", date: "21 sep" },
  ],
  moments: [{ label: "Cartagena · 12 jun" }, { label: "Su cumple · 3 ago" }, { label: "El concierto · 19 oct" }],
  plans: [
    { first: "Ir", text: "Ir a San Andrés", note: "Dicho 6 veces, aún sin hacer" },
    { first: "Aprender", text: "Aprender salsa juntos", note: "Dicho 3 veces" },
    { first: "Adoptar", text: "Adoptar un perrito", note: "Dicho 4 veces" },
  ],
  letter: { first: "Para", text: "Para ti,\nEscrita por quien creó el Wrapped, nunca por la IA. Aquí va la carta completa, con sus palabras." },
};

/** Quita lo íntimo para la vista previa (úsalo en el servidor antes de enviar al navegador). */
export function toPreview(v: WrappedView): WrappedView {
  return {
    ...v,
    mode: "preview",
    phrases: v.phrases.map(({ text: _t, ...p }) => p),
    plans: v.plans.map(({ text: _t, ...p }) => p),
    letter: v.letter ? { first: v.letter.first, link: v.letter.link, media: v.letter.media ? { kind: v.letter.media.kind } : undefined } : undefined,
    blocks: v.blocks?.map(({ body, ...b }) => (b.type === "text" ? { ...b, first: (body ?? "").trim().split(/\s+/)[0] ?? "" } : b)),
  };
}

/** Dirección de la tarjeta 1080x1920 para compartir. Lleva solo datos no íntimos. */
export function cardUrl(v: WrappedView): string {
  const j = { a: v.names[0], b: v.names[1], s: cardStats(v), p: v.photoUrl };
  return `/api/wrapped-card?j=${encodeURIComponent(JSON.stringify(j))}`;
}
