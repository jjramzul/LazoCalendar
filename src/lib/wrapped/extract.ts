// Extractos mínimos para las pantallas con IA (5, 6 y 8).
// Lo único que sale del teléfono hacia el servidor son estos fragmentos cortos, nunca el chat completo.
// La IA solo elige entre estos ids; no puede inventar mensajes.

import type { Excerpt, Msg } from "./types";

const strip = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const URL_RE = /https?:\/\/|www\./i;

export const MAX_EXCERPT_CHARS = 240;
export const MAX_PHRASES = 40;
export const MAX_DAY_LINES = 30;
export const MAX_PLANS = 30;

const trim = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

const AFFECTION = [
  "te amo", "te quiero", "te extrano", "mi vida", "mi amor", "eres lo mejor", "gracias por", "me haces",
  "orgullo", "orgullos", "feliz", "contigo", "juntos", "siempre", "pienso en ti", "lo mas bonito",
  "i love you", "i miss you", "proud", "happy", "with you", "forever", "thank you for", "you make me",
];

const PLAN_RE =
  /(tenemos que|tendriamos que|deberiamos|algun dia|cuando (?:podamos|viajemos|tengamos)|nos falta|quiero (?:que )?(?:vayamos|ir|conocer)|vamos a ir|pendiente|we should|someday|one day|let'?s go|we need to go|i want us to)/;

function plain(m: Msg): boolean {
  return m.kind === "text" && !!m.text && !URL_RE.test(m.text);
}

function spreadByMonth(items: { m: Msg; score: number }[], perMonth: number, max: number): Msg[] {
  const byMonth = new Map<number, { m: Msg; score: number }[]>();
  for (const it of items) {
    const arr = byMonth.get(it.m.mo) ?? [];
    arr.push(it);
    byMonth.set(it.m.mo, arr);
  }
  const picked: { m: Msg; score: number }[] = [];
  for (const arr of byMonth.values()) picked.push(...arr.sort((a, b) => b.score - a.score).slice(0, perMonth));
  return picked
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .map((x) => x.m)
    .sort((a, b) => (a.day + a.h * 60 + a.mi > b.day + b.h * 60 + b.mi ? 1 : -1));
}

const asExcerpt = (prefix: string, list: Msg[]): Excerpt[] =>
  list.map((m, i) => ({ id: `${prefix}${i + 1}`, sender: m.sender, day: m.day, text: trim(m.text.replace(/\s+/g, " ").trim(), MAX_EXCERPT_CHARS) }));

/** Mensajes bonitos candidatos para la pantalla 6 (la IA sugiere 6, la persona elige 3). */
export function phraseCandidates(messages: Msg[]): Excerpt[] {
  const seen = new Set<string>();
  const scored: { m: Msg; score: number }[] = [];
  for (const m of messages) {
    if (!plain(m)) continue;
    const len = m.text.length;
    if (len < 35 || len > 400) continue;
    const t = strip(m.text);
    if (seen.has(t)) continue;
    seen.add(t);
    let score = 0;
    for (const a of AFFECTION) if (t.includes(a)) score += 3;
    if (score === 0) continue;
    score += Math.min(len, 200) / 100;
    scored.push({ m, score });
  }
  return asExcerpt("f", spreadByMonth(scored, 5, MAX_PHRASES));
}

/** Mensajes de un día para que la IA diga en una línea qué pasó (pantalla 5). */
export function dayExcerpt(messages: Msg[], day: string): Excerpt[] {
  const list = messages.filter((m) => m.day === day && plain(m) && m.text.length >= 8);
  if (list.length <= MAX_DAY_LINES) return asExcerpt("d", list);
  const step = list.length / MAX_DAY_LINES;
  return asExcerpt("d", Array.from({ length: MAX_DAY_LINES }, (_, i) => list[Math.floor(i * step)]));
}

/** Planes mencionados y no hechos, candidatos para la pantalla 8. */
export function planCandidates(messages: Msg[]): Excerpt[] {
  const seen = new Set<string>();
  const scored: { m: Msg; score: number }[] = [];
  for (const m of messages) {
    if (!plain(m)) continue;
    const len = m.text.length;
    if (len < 20 || len > 300) continue;
    const t = strip(m.text);
    if (!PLAN_RE.test(t) || seen.has(t)) continue;
    seen.add(t);
    scored.push({ m, score: 1 + Math.min(len, 160) / 100 });
  }
  return asExcerpt("p", spreadByMonth(scored, 4, MAX_PLANS));
}

/** Tamaño en caracteres de lo que se enviaría al servidor (para asegurar que sea poco). */
export function payloadSize(parts: Excerpt[][]): number {
  return parts.reduce((n, p) => n + p.reduce((k, e) => k + e.text.length + e.sender.length + e.day.length, 0), 0);
}
