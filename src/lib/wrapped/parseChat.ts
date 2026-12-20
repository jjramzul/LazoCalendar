// Parser de chats exportados de WhatsApp (iPhone y Android, español e inglés).
// Corre en el navegador: el texto del chat nunca sale del teléfono en este paso.
// Sin dependencias en tiempo de ejecución, para poder probarlo con `node --test`.

import type { DateOrder, Msg, MsgKind, ParseOptions, ParseResult } from "./types";

const DEFAULT_YEAR = 2026;

// Marcas invisibles que WhatsApp mete al inicio de las líneas (LRM, RLM, BOM, controles bidi).
const INVISIBLE_START = /^[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]+/;
const INVISIBLE_ALL = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;

// iPhone: [12/03/26, 8:15:32 p. m.] Juan: Hola
const IOS = /^\[(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4}),?\s+(\d{1,2})[:.](\d{2})(?::(\d{2}))?\s*(?:([ap])\.?\s?m\.?)?\]\s?(.*)$/i;
// Android: 12/3/26, 8:15 p. m. - Juan: Hola   |   12/03/2026 20:15 - Juan: Hola
const ANDROID = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4}),?\s+(\d{1,2})[:.](\d{2})(?::(\d{2}))?\s*(?:([ap])\.?\s?m\.?)?\s+[-–—]\s+(.*)$/i;

type Raw = {
  a: number;
  b: number;
  year: number;
  h: number;
  mi: number;
  s: number;
  rest: string;
  extra: string[];
};

const strip = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function parseHeader(line: string): { raw: Raw; ios: boolean } | null {
  let ios = true;
  let m = IOS.exec(line);
  if (!m) {
    ios = false;
    m = ANDROID.exec(line);
  }
  if (!m) return null;
  let year = Number(m[3]);
  if (m[3].length <= 2) year += 2000;
  let h = Number(m[4]);
  const ap = m[7]?.toLowerCase();
  if (ap) h = (h % 12) + (ap === "p" ? 12 : 0);
  return { ios, raw: { a: Number(m[1]), b: Number(m[2]), year, h, mi: Number(m[5]), s: Number(m[6] ?? 0), rest: m[8], extra: [] } };
}

/** Cuenta cuántas veces el orden de fechas "retrocede" si se lee en un orden dado. Menos es mejor. */
function violations(raws: Raw[], order: DateOrder): number {
  let prev = -Infinity;
  let bad = 0;
  for (const r of raws) {
    const d = order === "dmy" ? r.a : r.b;
    const mo = order === "dmy" ? r.b : r.a;
    if (mo < 1 || mo > 12 || d < 1 || d > 31) {
      bad += 1000;
      continue;
    }
    const t = Date.UTC(r.year, mo - 1, d, r.h, r.mi, r.s);
    if (t < prev) bad++;
    else prev = t;
  }
  return bad;
}

const KNOWN_SYSTEM = [
  "cifrados de extremo a extremo",
  "end-to-end encrypted",
  "messages and calls are end-to-end",
];

const DELETED = [
  "se elimino este mensaje",
  "mensaje eliminado",
  "eliminaste este mensaje",
  "this message was deleted",
  "you deleted this message",
];

const CALL = /^(videollamada|llamada|missed (voice|video) call|(voice|video) call)/;

const PHOTO_EXT = new Set(["jpg", "jpeg", "png", "heic", "heif", "bmp", "tif", "tiff"]);
const AUDIO_EXT = new Set(["opus", "m4a", "aac", "mp3", "ogg", "amr", "wav", "caf", "oga"]);
const VIDEO_EXT = new Set(["mp4", "mov", "3gp", "mkv", "webm", "avi", "m4v"]);
const DOC_EXT = new Set(["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "zip", "rar", "txt", "csv", "vcf", "apk"]);

function kindFromFile(file: string): MsgKind {
  const n = file.toLowerCase();
  const ext = n.split(".").pop() ?? "";
  if (/(^|[^a-z])stk-|sticker/.test(n)) return "sticker";
  if (ext === "webp") return "sticker";
  if (PHOTO_EXT.has(ext)) return "photo";
  if (AUDIO_EXT.has(ext)) return "audio";
  if (VIDEO_EXT.has(ext)) return "video";
  if (DOC_EXT.has(ext)) return "doc";
  return "media";
}

const OMITTED: [RegExp, MsgKind][] = [
  [/^(imagen|foto|image|photo) (omitida|omitted)$/, "photo"],
  [/^audio (omitido|omitted)$/, "audio"],
  [/^video (omitido|omitted)$/, "video"],
  [/^sticker (omitido|omitted)$/, "sticker"],
  [/^gif (omitido|omitted)$/, "gif"],
  [/^(documento|document|contacto|contact) (omitido|omitted)$/, "doc"],
  [/^(multimedia|media|archivo|file) (omitido|omitted)$/, "media"],
];

const ATTACH_IOS = /^<(?:adjunto|attached):\s*([^>]+)>/i;
const ATTACH_ANDROID = /^(.+?\.[a-z0-9]{2,5})\s*\((?:archivo adjunto|file attached)\)/i;

function classify(textRaw: string): { kind: MsgKind; text: string } {
  const text = textRaw.replace(INVISIBLE_ALL, "").replace(/<(?:Se editó este mensaje|This message was edited)>/gi, "").trim();
  const first = text.split("\n")[0].trim();
  const norm = strip(first).replace(/^<|>$/g, "").trim();

  if (DELETED.some((d) => norm.startsWith(d))) return { kind: "deleted", text: "" };
  if (CALL.test(norm) && text.length < 80) return { kind: "call", text: "" };

  for (const [re, kind] of OMITTED) if (re.test(norm)) return { kind, text: text.split("\n").slice(1).join("\n").trim() };

  const ai = ATTACH_IOS.exec(first);
  if (ai) return { kind: kindFromFile(ai[1]), text: text.split("\n").slice(1).join("\n").trim() };
  const aa = ATTACH_ANDROID.exec(first);
  if (aa) {
    const afterAttach = first.slice(aa[0].length).trim();
    const rest = [afterAttach, ...text.split("\n").slice(1)].join("\n").trim();
    return { kind: kindFromFile(aa[1]), text: rest };
  }
  return { kind: "text", text };
}

function splitSender(rest: string): { sender: string; body: string } | null {
  const m = /^([^:]{1,60}?):\s([\s\S]*)$/.exec(rest);
  if (!m) return null;
  const sender = m[1].replace(INVISIBLE_ALL, "").replace(/^~\s*/, "").trim();
  if (!sender || sender.split(/\s+/).length > 5) return null;
  return { sender, body: m[2] };
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function parseChat(input: string, opts: ParseOptions = {}): ParseResult {
  const year = opts.year ?? DEFAULT_YEAR;
  const lines = input.replace(/\r\n?/g, "\n").split("\n");

  const raws: Raw[] = [];
  let iosVotes = 0;
  let androidVotes = 0;
  let cur: Raw | null = null;
  for (const lineRaw of lines) {
    const line = lineRaw.replace(INVISIBLE_START, "");
    const h = parseHeader(line);
    if (h) {
      if (h.ios) iosVotes++;
      else androidVotes++;
      cur = h.raw;
      raws.push(cur);
    } else if (cur) {
      cur.extra.push(lineRaw.replace(INVISIBLE_START, ""));
    }
  }

  const format: ParseResult["format"] = raws.length === 0 ? "unknown" : iosVotes >= androidVotes ? "ios" : "android";

  // Orden de la fecha: se elige el que deja el chat en orden cronológico.
  let dateOrder: DateOrder = opts.dateOrder ?? "dmy";
  let ambiguousDate = false;
  if (!opts.dateOrder && raws.length > 0) {
    const vd = violations(raws, "dmy");
    const vm = violations(raws, "mdy");
    if (vd < vm) dateOrder = "dmy";
    else if (vm < vd) dateOrder = "mdy";
    else {
      ambiguousDate = true;
      // Sin pistas: español → día/mes; inglés → mes/día.
      let es = 0;
      let en = 0;
      for (const r of raws) {
        const t = strip(r.rest);
        if (/omitid|adjunto|eliminad|perdida|cifrados/.test(t)) es++;
        if (/omitted|attached|deleted|missed|encrypted/.test(t)) en++;
      }
      dateOrder = en > es ? "mdy" : "dmy";
    }
  }

  const years: Record<string, number> = {};
  type Tmp = Msg;
  const all: Tmp[] = [];
  let totalMessages = 0;
  for (const r of raws) {
    const d = dateOrder === "dmy" ? r.a : r.b;
    const mo = dateOrder === "dmy" ? r.b : r.a;
    if (mo < 1 || mo > 12 || d < 1 || d > 31) continue;

    const sp = splitSender([r.rest, ...r.extra].join("\n"));
    if (!sp) continue; // mensaje del sistema (sin remitente)
    if (KNOWN_SYSTEM.some((k) => strip(sp.body).includes(k))) continue;

    totalMessages++;
    years[String(r.year)] = (years[String(r.year)] ?? 0) + 1;
    if (r.year !== year) continue;

    const { kind, text } = classify(sp.body);
    all.push({ y: r.year, mo, d, h: r.h, mi: r.mi, s: r.s, day: `${r.year}-${pad(mo)}-${pad(d)}`, sender: sp.sender, kind, text });
  }

  // Remitentes con un solo mensaje y varios compañeros más activos son líneas del sistema mal leídas
  // (por ejemplo, "Juan cambió el asunto a "Hola: mundo"").
  const counts = new Map<string, number>();
  for (const m of all) counts.set(m.sender, (counts.get(m.sender) ?? 0) + 1);
  const ranked = [...counts.entries()].sort((x, y) => y[1] - x[1]);
  const minKeep = ranked.length > 2 ? 2 : 1;
  const keep = new Set(ranked.filter(([, n], i) => i < 2 || n >= minKeep).map(([name]) => name));
  const messages = all.filter((m) => keep.has(m.sender));
  const participants = ranked.filter(([name]) => keep.has(name)).map(([name]) => name);

  return { messages, participants, format, dateOrder, ambiguousDate, years, totalMessages };
}

/** Atajo: ¿parece un chat de WhatsApp? (para avisar antes de procesar nada). */
export function looksLikeWhatsApp(input: string): boolean {
  const head = input.slice(0, 20000).split("\n");
  let hits = 0;
  for (const l of head) if (parseHeader(l.replace(INVISIBLE_START, ""))) hits++;
  return hits >= 2;
}
