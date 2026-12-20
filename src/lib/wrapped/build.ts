import type { Excerpt, Stats } from "./types";
import type { WrappedView } from "./view";

export type Draft = Omit<WrappedView, "mode">;

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const MONTHS_LONG = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** "2026-03-09" → "9 mar" */
export function shortDay(day: string): string {
  const [, m, d] = day.split("-").map(Number);
  return m >= 1 && m <= 12 ? `${d} ${MONTHS[m - 1]}` : day;
}

/** Borrador con todo lo que se puede calcular en el teléfono. La persona lo revisa y lo edita. */
export function draftFromStats(st: Stats, photoUrl?: string): Draft {
  const [a, b] = st.pair;
  const pctFirst = st.senders.find((x) => x.name === a)?.pct ?? 50;
  const [, bm, bd] = st.busiestDay.day.split("-").map(Number);
  const loves = (n: string) => st.loves[n] ?? { teAmo: 0, teQuiero: 0, teExtrano: 0 };
  const nick = (n: string) => st.nicknames[n]?.[0]?.word ?? "";
  const song = st.spotify[0];
  return {
    names: [a, b ?? ""],
    photoUrl,
    song: song ? { count: song.count, url: song.url } : undefined,
    totals: {
      messages: st.total,
      pctFirst,
      photos: st.photos,
      audios: st.audios,
      streak: { days: st.longestStreak.days, label: `del ${shortDay(st.longestStreak.from)} al ${shortDay(st.longestStreak.to)}` },
    },
    talk: {
      emojis: st.emojis.slice(0, 5).map((e) => e.emoji),
      nicknames: [nick(a), nick(b ?? "")],
      teAmo: [loves(a).teAmo, loves(b ?? "").teAmo],
      teExtrano: [loves(a).teExtrano, loves(b ?? "").teExtrano],
    },
    day: { month: MONTHS_LONG[bm - 1] ?? "", dayNum: String(bd ?? ""), count: st.busiestDay.count },
    phrases: [],
    moments: [],
    plans: [],
  };
}

export const emptyDraft = (a = "", b = ""): Draft => ({
  names: [a, b],
  totals: { messages: 0, pctFirst: 50, photos: 0, audios: 0, streak: { days: 0, label: "" } },
  talk: { emojis: [], nicknames: ["", ""], teAmo: [0, 0], teExtrano: [0, 0] },
  day: { month: "", dayNum: "", count: 0 },
  phrases: [],
  moments: [],
  plans: [],
});

export const phraseFromExcerpt = (e: Excerpt) => ({ text: e.text, who: e.sender, date: shortDay(e.day) });

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

/** ¿Este nombre escrito a mano es la misma persona que ese nombre del chat? ("Juan" ~ "Juan Ramírez") */
export function sameName(typed: string, chat: string): boolean {
  const a = norm(typed), b = norm(chat);
  if (!a || !b) return false;
  return a === b || a.split(" ")[0] === b.split(" ")[0] || b.includes(a) || a.includes(b);
}

/** Intercambia lo que va por persona (primero ↔ segundo) para que cada número quede con su dueño. */
export function swapPeople(d: Draft): Draft {
  const rev = <T,>(x: [T, T]): [T, T] => [x[1], x[0]];
  return {
    ...d,
    totals: { ...d.totals, pctFirst: 100 - d.totals.pctFirst },
    talk: { ...d.talk, nicknames: rev(d.talk.nicknames), teAmo: rev(d.talk.teAmo), teExtrano: rev(d.talk.teExtrano) },
  };
}
