// Pruebas del parser, las estadísticas y los extractos del Wrapped.
// Uso: npm run test:wrapped   (Node 22+, ejecuta los .ts directamente)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { zipSync, strToU8 } from "fflate";
import { parseChat, looksLikeWhatsApp } from "../src/lib/wrapped/parseChat.ts";
import { computeStats, countEmojis } from "../src/lib/wrapped/stats.ts";
import { phraseCandidates, dayExcerpt, planCandidates, payloadSize, MAX_EXCERPT_CHARS } from "../src/lib/wrapped/extract.ts";
import { sameName, swapPeople, draftFromStats } from "../src/lib/wrapped/build.ts";
import { readChatText, ChatFileError } from "../src/lib/wrapped/readChatFile.ts";

const fx = (n) => readFileSync(new URL(`../src/lib/wrapped/fixtures/${n}`, import.meta.url), "utf8");
const kinds = (r) => r.messages.map((m) => m.kind);

// ---------- Chats de ejemplo ----------
test("iPhone en español: p. m., marcas invisibles, multilínea, adjuntos, sistema", () => {
  const r = parseChat(fx("iphone-es.txt"));
  assert.equal(r.format, "ios");
  assert.equal(r.dateOrder, "dmy");
  assert.equal(r.ambiguousDate, false);
  assert.deepEqual(r.years, { 2025: 1, 2026: 10 });
  assert.equal(r.totalMessages, 11);
  assert.deepEqual(r.participants, ["Mi amor", "Juan"]);
  assert.deepEqual(kinds(r), ["text", "text", "photo", "audio", "photo", "sticker", "deleted", "text", "video", "call"]);
  assert.equal(r.messages[1].text, "Te amo muchooo\ny quiero que este año sea el mejor\ncon vos mi vida");
  assert.equal(r.messages[0].h, 0); // 12:02 a. m.
  assert.equal(r.messages[7].h, 13); // 1:30 p. m. con espacio angosto (U+202F)
  assert.equal(r.messages[7].day, "2026-01-03");
  assert.ok(!r.messages.some((m) => m.text.includes("cifrados")), "el aviso de cifrado no es un mensaje");
});

test("iPhone en inglés: mm/dd/aa, AM/PM, 12 AM y 12 PM", () => {
  const r = parseChat(fx("iphone-en.txt"));
  assert.equal(r.dateOrder, "mdy");
  assert.equal(r.ambiguousDate, false);
  assert.equal(r.messages.length, 9);
  assert.deepEqual(kinds(r), ["text", "text", "photo", "gif", "text", "deleted", "text", "text", "text"]);
  assert.deepEqual(r.messages.map((m) => m.h), [9, 9, 9, 9, 18, 18, 0, 12, 23]);
  assert.equal(r.messages[0].day, "2026-12-25");
  assert.equal(r.messages.at(-1).day, "2026-12-31");
  assert.equal(r.messages.at(-1).s, 59);
});

test("Android en español, 24 h: adjuntos por nombre de archivo, omitidos y sistema", () => {
  const r = parseChat(fx("android-es-24h.txt"));
  assert.equal(r.format, "android");
  assert.equal(r.dateOrder, "dmy");
  assert.deepEqual(r.participants.sort(), ["Juan", "Mamor"]);
  assert.equal(r.totalMessages, 8, '"Juan cambió el asunto a "Hola: mundo"" no es un remitente');
  assert.deepEqual(kinds(r), ["text", "text", "photo", "audio", "video", "sticker", "media", "text"]);
  assert.equal(r.messages[2].text, "Mira qué foto más bonita", "el pie de foto se conserva");
  assert.equal(r.messages[0].h, 20);
});

test("Android en español, 12 h con p. m. y espacio angosto", () => {
  const r = parseChat(fx("android-es-12h.txt"));
  assert.equal(r.dateOrder, "dmy");
  assert.deepEqual(r.messages.map((m) => m.h), [20, 20, 7, 12]);
  assert.equal(r.messages[0].day, "2026-03-12");
  assert.equal(r.messages[2].day, "2026-03-13");
});

test("Android en inglés: m/d/aa y <Media omitted>", () => {
  const r = parseChat(fx("android-en-12h.txt"));
  assert.equal(r.dateOrder, "mdy");
  assert.equal(r.ambiguousDate, false);
  assert.deepEqual(kinds(r), ["text", "media", "text", "text"]);
  assert.deepEqual(r.messages.map((m) => m.day), ["2026-03-12", "2026-03-12", "2026-03-25", "2026-03-25"]);
});

test("Fechas ambiguas: se resuelven por el orden cronológico; si no hay pistas, se avisa", () => {
  const a = parseChat(fx("ambiguous-monotonic.txt"));
  assert.equal(a.dateOrder, "dmy");
  assert.equal(a.ambiguousDate, false);
  assert.deepEqual(a.messages.map((m) => m.day), ["2026-03-01", "2026-03-05", "2026-04-02", "2026-05-10"]);

  const b = parseChat(fx("ambiguous-single.txt"));
  assert.equal(b.ambiguousDate, true);
  assert.equal(b.dateOrder, "dmy");
  assert.equal(b.messages[0].day, "2026-06-05");
  const forced = parseChat(fx("ambiguous-single.txt"), { dateOrder: "mdy" });
  assert.equal(forced.messages[0].day, "2026-05-06");
  assert.equal(forced.ambiguousDate, false);
});

test("Solo se conserva el año pedido", () => {
  const r = parseChat(fx("iphone-es.txt"), { year: 2025 });
  assert.equal(r.messages.length, 1);
  assert.equal(r.messages[0].sender, "Mi amor");
});

test("looksLikeWhatsApp distingue un chat de un texto cualquiera", () => {
  assert.equal(looksLikeWhatsApp(fx("iphone-es.txt")), true);
  assert.equal(looksLikeWhatsApp(fx("android-en-12h.txt")), true);
  assert.equal(looksLikeWhatsApp("Hola, esto es una carta de amor.\nSegunda línea."), false);
  assert.equal(parseChat("nada que ver").messages.length, 0);
  assert.equal(parseChat("nada que ver").format, "unknown");
});

// ---------- Ida y vuelta: se genera un chat, se escribe en cada formato y se lee igual ----------
const pad2 = (n) => String(n).padStart(2, "0");
function base() {
  const out = [];
  const senders = ["Juan", "Mi amor"];
  for (let i = 0; i < 60; i++) {
    const t = new Date(Date.UTC(2026, 0, 2, 0, 0, 0) + i * 6 * 86400000 + (i % 24) * 3600000 + (i % 60) * 60000 + (i % 50) * 1000);
    const text = i % 5 === 0 ? `línea uno ${i}\nlínea dos con ñ y 😂\nlínea tres` : `mensaje número ${i}, te quiero`;
    out.push({ y: t.getUTCFullYear(), mo: t.getUTCMonth() + 1, d: t.getUTCDate(), h: t.getUTCHours(), mi: t.getUTCMinutes(), s: t.getUTCSeconds(), sender: senders[i % 3 === 0 ? 1 : 0], text });
  }
  return out;
}
const h12 = (h) => ({ h: h % 12 === 0 ? 12 : h % 12, pm: h >= 12 });
const FORMATS = {
  "iPhone es": (m) => { const { h, pm } = h12(m.h); return `[${pad2(m.d)}/${pad2(m.mo)}/${String(m.y).slice(2)}, ${h}:${pad2(m.mi)}:${pad2(m.s)} ${pm ? "p. m." : "a. m."}] ${m.sender}: ${m.text}`; },
  "iPhone es 24h": (m) => `[${pad2(m.d)}/${pad2(m.mo)}/${m.y}, ${pad2(m.h)}:${pad2(m.mi)}:${pad2(m.s)}] ${m.sender}: ${m.text}`,
  "iPhone en": (m) => { const { h, pm } = h12(m.h); return `[${m.mo}/${m.d}/${String(m.y).slice(2)}, ${h}:${pad2(m.mi)}:${pad2(m.s)} ${pm ? "PM" : "AM"}] ${m.sender}: ${m.text}`; },
  "Android es 24h": (m) => `${pad2(m.d)}/${pad2(m.mo)}/${m.y} ${pad2(m.h)}:${pad2(m.mi)} - ${m.sender}: ${m.text}`,
  "Android es 12h": (m) => { const { h, pm } = h12(m.h); return `${m.d}/${m.mo}/${String(m.y).slice(2)}, ${h}:${pad2(m.mi)} ${pm ? "p. m." : "a. m."} - ${m.sender}: ${m.text}`; },
  "Android en 12h": (m) => { const { h, pm } = h12(m.h); return `${m.mo}/${m.d}/${String(m.y).slice(2)}, ${h}:${pad2(m.mi)} ${pm ? "PM" : "AM"} - ${m.sender}: ${m.text}`; },
};
for (const [name, render] of Object.entries(FORMATS)) {
  test(`Ida y vuelta: ${name}`, () => {
    const src = base();
    const r = parseChat(src.map(render).join("\n"));
    assert.equal(r.ambiguousDate, false);
    assert.equal(r.messages.length, src.length);
    const hasSeconds = name.startsWith("iPhone");
    src.forEach((m, i) => {
      const g = r.messages[i];
      assert.deepEqual([g.y, g.mo, g.d, g.h, g.mi, hasSeconds ? g.s : 0], [m.y, m.mo, m.d, m.h, m.mi, hasSeconds ? m.s : 0], `fecha del mensaje ${i}`);
      assert.equal(g.sender, m.sender);
      assert.equal(g.text, m.text);
      assert.equal(g.kind, "text");
    });
  });
}

// ---------- Estadísticas ----------
function ios(lines) {
  return lines.map(([d, h, who, text]) => `[${d}/01/26, ${h}:00:00 p. m.] ${who}: ${text}`).join("\n");
}

test("Estadísticas: racha, día con más mensajes, porcentajes, medios", () => {
  const chat = ios([
    ["01", 1, "Juan", "hola ❤️"],
    ["02", 1, "Mi amor", "hola amor 😂"],
    ["03", 1, "Juan", "buenos días amor"],
    ["03", 2, "Juan", "foto ❤️"],
    ["03", 3, "Juan", "otro ❤️ 😂"],
    ["05", 1, "Mi amor", "te amo"],
    ["06", 1, "Juan", "te amo"],
  ]);
  const s = computeStats(parseChat(chat).messages);
  assert.equal(s.total, 7);
  assert.deepEqual(s.longestStreak, { days: 3, from: "2026-01-01", to: "2026-01-03" });
  assert.equal(s.daysTalked, 5);
  assert.deepEqual(s.busiestDay, { day: "2026-01-03", count: 3 });
  assert.equal(s.pair[0], "Juan");
  assert.deepEqual(s.senders.map((x) => x.pct), [71, 29]); // Juan 5 de 7; Mi amor 2 de 7
  assert.equal(s.emojis[0].count, 3);
  assert.equal(s.emojis[0].emoji.replace(/\uFE0F/g, ""), "❤");
  assert.equal(s.emojis[1].count, 2);
});

test("Estadísticas del chat de ejemplo en español", () => {
  const s = computeStats(parseChat(fx("iphone-es.txt")).messages);
  assert.equal(s.total, 8);
  assert.equal(s.photos, 2);
  assert.equal(s.audios, 1);
  assert.equal(s.videos, 1);
  assert.equal(s.stickers, 1);
  assert.equal(s.longestStreak.days, 3);
  assert.equal(s.busiestDay.day, "2026-01-01");
  assert.equal(s.loves["Mi amor"].teAmo, 1);
  assert.equal(s.loves["Juan"].teAmo, 0);
  assert.deepEqual(s.spotify, [{ url: "https://open.spotify.com/track/7Ad0uc6P5lXT5EmAHnDtpu", count: 1 }]);
});

test("Te amo / te quiero / te extraño, en español e inglés, sin falsos positivos", () => {
  const chat = ios([
    ["01", 1, "Juan", "Te amo"],
    ["01", 2, "Juan", "TE AMOOO mucho"],
    ["01", 3, "Juan", "te quiero"],
    ["01", 4, "Juan", "te quiero ver mañana"],
    ["01", 5, "Juan", "Te extraño"],
    ["01", 6, "Juan", "I love you"],
    ["01", 7, "Juan", "i miss you"],
    ["01", 8, "Mi amor", "me encanta la tela"],
  ]);
  const s = computeStats(parseChat(chat).messages);
  assert.deepEqual(s.loves["Juan"], { teAmo: 3, teQuiero: 1, teExtrano: 2 });
});

test("Apodos: cuentan al inicio o al final del mensaje, no dentro de otra frase", () => {
  const chat = ios([
    ["01", 1, "Juan", "buenos días amor"],
    ["01", 2, "Juan", "amor, ¿cómo vas?"],
    ["01", 3, "Juan", "la vida es bella"],
    ["01", 4, "Juan", "te amo mi amor"],
    ["01", 5, "Juan", "hola mi amor, ya llegué"],
    ["01", 6, "Juan", "el cielo está azul hoy"],
    ["01", 7, "Mi amor", "gracias bebé"],
    ["01", 8, "Mi amor", "bebé ya voy"],
  ]);
  const s = computeStats(parseChat(chat).messages);
  const juan = Object.fromEntries(s.nicknames["Juan"].map((n) => [n.word, n.count]));
  assert.equal(juan["mi amor"], 2);
  assert.equal(juan["amor"], 2);
  assert.equal(juan["vida"], undefined);
  assert.equal(juan["cielo"], undefined);
  assert.deepEqual(s.nicknames["Mi amor"], [{ word: "bebe", count: 2 }]);
});

test("Emojis: agrupa tonos de piel y variantes, ignora símbolos de texto", () => {
  const r = countEmojis(["👍 👍🏽 ❤️ ❤️ ❤️ © ® ™ ‼ 👩‍❤️‍👨"]);
  assert.equal(r[0].count, 3);
  assert.equal(r.find((x) => x.emoji.startsWith("👍")).count, 2);
  assert.ok(!r.some((x) => ["©", "®", "™", "‼"].includes(x.emoji)));
  assert.ok(r.some((x) => x.emoji.includes("\u200d")), "la secuencia con ZWJ cuenta como un solo emoji");
});

test("Spotify: propone el enlace más compartido", () => {
  const a = "https://open.spotify.com/track/AAAAAAAAAAAAAAAAAAAAAA?si=1";
  const b = "https://open.spotify.com/intl-es/track/BBBBBBBBBBBBBBBBBBBBBB?si=2";
  const chat = ios([["01", 1, "Juan", a], ["02", 1, "Mi amor", b], ["03", 1, "Juan", b], ["04", 1, "Juan", "https://open.spotify.com/playlist/CCCCCCCCCCCCCCCCCCCCCC"]]);
  const s = computeStats(parseChat(chat).messages);
  assert.equal(s.spotify[0].url, "https://open.spotify.com/track/BBBBBBBBBBBBBBBBBBBBBB");
  assert.equal(s.spotify[0].count, 2);
  assert.equal(s.spotify.length, 3);
});

// ---------- Extractos para la IA ----------
function bigChat(n) {
  const lines = [];
  const phrases = ["te amo con todo mi corazón, gracias por estar siempre conmigo", "hoy fui muy feliz contigo, me haces mejor persona cada día", "tenemos que ir a Cartagena algún día, quiero que vayamos juntos"];
  for (let i = 0; i < n; i++) {
    const mo = 1 + (i % 12);
    const d = 1 + (i % 28);
    lines.push(`[${pad2(d)}/${pad2(mo)}/26, ${1 + (i % 11)}:${pad2(i % 60)}:00 p. m.] ${i % 2 ? "Juan" : "Mi amor"}: ${i % 7 === 0 ? phrases[i % 3] : `mensaje ${i} normal sin nada especial para el chat`}`);
  }
  return lines.join("\n");
}

test("Extractos: pocos, cortos, con id y sin enlaces", () => {
  const msgs = parseChat(bigChat(5000)).messages;
  const f = phraseCandidates(msgs);
  const p = planCandidates(msgs);
  const day = dayExcerpt(msgs, msgs[0].day);
  assert.ok(f.length > 0 && f.length <= 40);
  assert.ok(p.length > 0 && p.length <= 30);
  assert.ok(day.length <= 30);
  for (const e of [...f, ...p, ...day]) {
    assert.ok(e.text.length <= MAX_EXCERPT_CHARS);
    assert.ok(/^[fpd]\d+$/.test(e.id));
  }
  assert.equal(new Set(f.map((e) => e.id)).size, f.length);
  assert.ok(payloadSize([f, p, day]) < 20000, "lo que sale del teléfono debe ser poco");
  assert.ok(p.every((e) => /cartagena/i.test(e.text)));
});

test("Extractos: el chat de Android en español propone el plan de Cartagena", () => {
  const p = planCandidates(parseChat(fx("android-es-24h.txt")).messages);
  assert.equal(p.length, 1);
  assert.match(p[0].text, /Cartagena/);
});

// ---------- Rendimiento ----------
test("Un chat de 200.000 líneas se procesa en pocos segundos", () => {
  const text = bigChat(200000);
  const t0 = performance.now();
  const r = parseChat(text);
  const s = computeStats(r.messages);
  const ms = performance.now() - t0;
  assert.equal(r.messages.length, 200000);
  assert.ok(s.total === 200000);
  assert.ok(ms < 8000, `tardó ${Math.round(ms)} ms`);
});

// ---------- .zip y .txt ----------
test("readChatText: lee el .txt dentro de un .zip y se salta los adjuntos", async () => {
  const text = fx("iphone-es.txt");
  for (const level of [0, 6]) {
    const zip = zipSync({ "IMG-0001.jpg": new Uint8Array(2_000_000).fill(7), "_chat.txt": strToU8(text), "PTT-0002.opus": new Uint8Array(500_000) }, { level });
    const out = await readChatText(new File([zip], "WhatsApp Chat.zip"));
    assert.equal(out, text, `nivel ${level}`);
  }
});

test("readChatText: .txt directo, zip sin chat y archivo vacío", async () => {
  const text = fx("android-en-12h.txt");
  assert.equal(await readChatText(new File([text], "chat.txt")), text);
  const noTxt = zipSync({ "foto.jpg": new Uint8Array(1000) });
  await assert.rejects(() => readChatText(new File([noTxt], "x.zip")), (e) => e instanceof ChatFileError && e.code === "no_chat_in_zip");
  await assert.rejects(() => readChatText(new File([], "x.txt")), (e) => e instanceof ChatFileError && e.code === "empty");
});

test("cada número queda con su dueño: sameName y swapPeople", () => {
  assert.ok(sameName("Juan", "Juan Ramírez"));
  assert.ok(sameName("bela", "Bela ❤️"));
  assert.ok(!sameName("Bela", "Mi amor"));
  const st = computeStats(parseChat(fx("iphone-es.txt")).messages, 2026);
  const d = draftFromStats(st);
  const sw = swapPeople(d);
  assert.deepEqual(sw.talk.teAmo, [d.talk.teAmo[1], d.talk.teAmo[0]]);
  assert.deepEqual(sw.talk.teExtrano, [d.talk.teExtrano[1], d.talk.teExtrano[0]]);
  assert.equal(sw.totals.pctFirst, 100 - d.totals.pctFirst);
  assert.deepEqual(swapPeople(sw).talk, d.talk);
  // los números de cada nombre coinciden con lo que ese remitente escribió
  const [a, b] = st.pair;
  assert.equal(d.talk.teAmo[0], st.loves[a].teAmo);
  assert.equal(d.talk.teAmo[1], st.loves[b].teAmo);
});
