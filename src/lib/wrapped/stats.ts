// Números del Wrapped, calculados en el teléfono a partir de los mensajes ya leídos.
// No importa nada en tiempo de ejecución (solo tipos) para poder probarlo con `node --test`.

import type { Msg, SenderStats, Stats } from "./types";

const strip = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const dayIndex = (day: string) => {
  const [y, m, d] = day.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
};
const dayFromIndex = (i: number) => new Date(i * 86400000).toISOString().slice(0, 10);

// ---------- Emojis ----------
const EMOJI = /\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*/gu;
const SKIN_OR_VS = /[\u{1F3FB}-\u{1F3FF}\uFE0F]/gu;

function isRealEmoji(e: string): boolean {
  if (e.includes("\uFE0F")) return true;
  const cp = e.codePointAt(0) ?? 0;
  return cp >= 0x1f000 || (cp >= 0x2600 && cp <= 0x27bf) || cp === 0x2b50 || cp === 0x2b55 || cp === 0x231a || cp === 0x231b;
}

export function countEmojis(texts: string[]): { emoji: string; count: number }[] {
  const map = new Map<string, { emoji: string; count: number }>();
  for (const t of texts) {
    for (const m of t.matchAll(EMOJI)) {
      const e = m[0];
      if (!isRealEmoji(e)) continue;
      const key = e.replace(SKIN_OR_VS, "");
      const cur = map.get(key);
      if (cur) cur.count++;
      else map.set(key, { emoji: e, count: 1 });
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count);
}

// ---------- Apodos ----------
// Lista corta de cariños comunes. Los de una sola palabra solo cuentan si van al inicio o al final del
// mensaje (o pegados a una coma), para no contar "la vida es bella" ni "el cielo está azul".
const NICK_COMPOUND = [
  "mi amor", "mi vida", "mi cielo", "mi corazon", "mi rey", "mi reina", "mi princesa", "mi principe",
  "mi nina", "mi bebe", "mi gordo", "mi gorda", "mi negro", "mi negra", "mi cari", "mi amorcito",
  "my love", "my darling",
];
const NICK_SINGLE = [
  "amor", "amorcito", "vida", "cielo", "corazon", "bebe", "bebesito", "baby", "babe", "princesa", "principe",
  "reina", "rey", "hermosa", "hermoso", "preciosa", "precioso", "linda", "lindo", "bonita", "bonito",
  "tesoro", "carino", "gordi", "gordito", "gordita", "flaca", "flaco", "negra", "negro", "mami", "papi",
  "mor", "chiquita", "chiquito", "nena", "nene", "honey", "sweetheart", "darling", "love", "handsome", "beautiful",
];

function countNicknames(texts: string[]): { word: string; count: number }[] {
  const counts = new Map<string, number>();
  const bump = (w: string) => counts.set(w, (counts.get(w) ?? 0) + 1);
  for (const raw of texts) {
    let t = ` ${strip(raw).replace(/[^\p{L}\p{N}\s,]/gu, " ").replace(/\s+/g, " ").trim()} `;
    for (const c of NICK_COMPOUND) {
      // Sin lookbehind: Safari anterior a 16.4 no lo soporta.
      const re = new RegExp(`(^|[\\s,])${c}(?=[\\s,]|$)`, "g");
      t = t.replace(re, (_m, pre: string) => {
        bump(c);
        return `${pre} `;
      });
    }
    const tokens = t.trim().split(" ").filter(Boolean);
    if (tokens.length === 0) continue;
    const last = tokens.length - 1;
    tokens.forEach((tok, i) => {
      const clean = tok.replace(/,/g, "");
      if (!NICK_SINGLE.includes(clean)) return;
      const edge = i === 0 || i === last;
      const comma = tok.endsWith(",") || (i > 0 && tokens[i - 1].endsWith(","));
      if (edge || comma) bump(clean === "carino" ? "cariño" : clean);
    });
  }
  return [...counts.entries()]
    .filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([word, count]) => ({ word, count }));
}

// ---------- Frases de cariño ----------
const RE_TE_AMO = /\b(?:te\s+amo+|i\s+love\s+(?:you|u))\b/g;
const RE_TE_QUIERO = /\bte\s+quiero+\b(?!\s+(?:ver|decir|preguntar|pedir|contar|llamar|mostrar|presentar|invitar|proponer|comentar|hablar|dar|pasar|mandar|enviar|compartir|consultar|cobrar)\b)/g;
const RE_TE_EXTRANO = /\b(?:te\s+extran[o]+|i\s+miss\s+(?:you|u))\b/g;

const count = (re: RegExp, s: string) => (s.match(re) ?? []).length;

// ---------- Spotify ----------
const SPOTIFY = /https?:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album|playlist|episode)\/([A-Za-z0-9]{10,})/g;

export function computeStats(messages: Msg[], year = 2026): Stats {
  const real = messages.filter((m) => m.kind !== "call" && m.kind !== "deleted");

  const per = new Map<string, SenderStats>();
  const get = (name: string) => {
    let s = per.get(name);
    if (!s) {
      s = { name, messages: 0, pct: 0, photos: 0, audios: 0, videos: 0, stickers: 0 };
      per.set(name, s);
    }
    return s;
  };
  let mediaUnknown = 0;
  for (const m of real) {
    const s = get(m.sender);
    s.messages++;
    if (m.kind === "photo") s.photos++;
    else if (m.kind === "audio") s.audios++;
    else if (m.kind === "video" || m.kind === "gif") s.videos++;
    else if (m.kind === "sticker") s.stickers++;
    else if (m.kind === "media") mediaUnknown++;
  }
  const senders = [...per.values()].sort((a, b) => b.messages - a.messages);
  const pair: [string, string] = [senders[0]?.name ?? "", senders[1]?.name ?? ""];
  const pairTotal = (senders[0]?.messages ?? 0) + (senders[1]?.messages ?? 0);
  for (const s of senders) s.pct = pairTotal ? Math.round((s.messages / pairTotal) * 100) : 0;
  const total = real.length;
  const looksLikeGroup = senders.length > 2 && senders[2].messages / Math.max(total, 1) > 0.1;

  // Días
  const perDay = new Map<string, number>();
  for (const m of real) perDay.set(m.day, (perDay.get(m.day) ?? 0) + 1);
  const days = [...perDay.keys()].sort();
  let busiest = { day: "", count: 0 };
  for (const [day, n] of perDay) if (n > busiest.count || (n === busiest.count && day < busiest.day)) busiest = { day, count: n };

  const idx = days.map(dayIndex);
  let best = { days: 0, from: "", to: "" };
  let runStart = 0;
  for (let i = 0; i < idx.length; i++) {
    if (i > 0 && idx[i] !== idx[i - 1] + 1) runStart = i;
    const len = i - runStart + 1;
    if (len > best.days) best = { days: len, from: dayFromIndex(idx[runStart]), to: dayFromIndex(idx[i]) };
  }

  // Emojis, apodos y frases por persona
  const texts = real.filter((m) => m.text).map((m) => m.text);
  const emojis = countEmojis(texts).slice(0, 5);

  const nicknames: Stats["nicknames"] = {};
  const loves: Stats["loves"] = {};
  for (const name of pair.filter(Boolean)) {
    const mine = real.filter((m) => m.sender === name && m.text).map((m) => m.text);
    nicknames[name] = countNicknames(mine);
    const joined = mine.map(strip).join("\n");
    loves[name] = { teAmo: count(RE_TE_AMO, joined), teQuiero: count(RE_TE_QUIERO, joined), teExtrano: count(RE_TE_EXTRANO, joined) };
  }

  // Spotify: enlaces compartidos, canciones primero
  const links = new Map<string, number>();
  for (const t of texts) {
    for (const m of t.matchAll(SPOTIFY)) {
      const url = `https://open.spotify.com/${m[1]}/${m[2]}`;
      links.set(url, (links.get(url) ?? 0) + 1);
    }
  }
  const spotify = [...links.entries()]
    .sort((a, b) => b[1] - a[1] || Number(b[0].includes("/track/")) - Number(a[0].includes("/track/")))
    .slice(0, 5)
    .map(([url, c]) => ({ url, count: c }));

  const sum = (f: (s: SenderStats) => number) => senders.reduce((n, s) => n + f(s), 0);
  return {
    year,
    total,
    pair,
    looksLikeGroup,
    senders,
    photos: sum((s) => s.photos),
    audios: sum((s) => s.audios),
    videos: sum((s) => s.videos),
    stickers: sum((s) => s.stickers),
    mediaUnknown,
    firstDay: days[0] ?? "",
    lastDay: days[days.length - 1] ?? "",
    daysTalked: days.length,
    longestStreak: best,
    busiestDay: busiest,
    emojis,
    nicknames,
    loves,
    spotify,
  };
}
