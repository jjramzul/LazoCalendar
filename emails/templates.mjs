// Plantillas de correo de Lazo (reacción, comprobante, recordatorio). Fuente única: de aquí se copian a las Edge Functions.
// Estilo: rojo puro + blanco, tipografía de la app (Mountains of Christmas / Baloo 2), sin emojis.
export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const C = { red: "#c1121f", redD: "#8e0d17", white: "#ffffff", ink: "#2a1214", muted: "#7a5a5c", tint: "#fdeced", line: "#f1d9da", outer: "#e4e9ee" };
const bgs = (c) => `background-color:${c};background-image:linear-gradient(${c},${c})`;
const F = "'Baloo 2','Trebuchet MS',Arial,Helvetica,sans-serif";
const FD = "'Mountains of Christmas',Georgia,'Times New Roman',serif";

const img = (S, f, w, alt = "", style = "") => `<img src="${esc(S)}/email/${f}" width="${w}" alt="${esc(alt)}" style="display:block;border:0;outline:none;${style}">`;
const fullImg = (S, f) => `<img src="${esc(S)}/email/${f}" width="600" alt="" style="display:block;width:100%;max-width:600px;height:auto;border:0">`;
const btn = (href, label) => `<a href="${esc(href)}" style="display:inline-block;padding:15px 38px;border-radius:999px;${bgs(C.white)};color:${C.red};font-family:${F};font-size:18px;font-weight:700;text-decoration:none">${label}</a>`;
const row = (c, inner, pad = "0") => `<tr><td bgcolor="${c}" align="center" style="${bgs(c)};padding:${pad}">${inner}</td></tr>`;
const bar = (t) => row(C.redD, `<div style="font-family:${F};font-size:12px;line-height:1.4;color:${C.white}">${t}</div>`, "9px 16px");
const head = (S) => row(C.red, `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="left" style="padding:14px 22px 6px">${img(S, "logo-white.png", 84, "Lazo")}</td><td align="right" style="padding:14px 22px 6px;font-family:${F};font-size:13px"><a href="${esc(S)}" style="color:${C.white};text-decoration:underline">tulazo.me</a></td></tr></table>`);
const title = (kicker, h, sub) => row(C.red, `${kicker ? `<div style="font-family:${F};font-size:12px;letter-spacing:.16em;text-transform:uppercase;font-weight:700;color:${C.white};opacity:.85">${kicker}</div>` : ""}<div style="font-family:${FD};font-size:44px;line-height:1.1;font-weight:700;color:${C.white};padding-top:10px">${h}</div>${sub ? `<div style="font-family:${F};font-size:17px;line-height:1.55;color:${C.white};padding-top:12px">${sub}</div>` : ""}`, "8px 30px 24px");
const card = (inner) => row(C.red, `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td bgcolor="${C.white}" align="center" style="${bgs(C.white)};border-radius:22px;padding:24px 24px 26px">${inner}</td></tr></table>`, "0 22px");
// Estilos del correo (copia de src/lib/emailPalettes.json). Las imágenes de cada uno están en /email/<estilo>; las de Navidad, en /email.
const PALETTES = {
  "navidad": { red: "#c1121f", peach: "#ffe3cf", green: "#0f6b3f" },
  "clasico": { red: "#c1121f", peach: "#ffe3cf", green: "#8a1a10" },
  "ano-nuevo": { red: "#c1121f", peach: "#ffedc9", green: "#8a6012" },
  "san-valentin": { red: "#bd1029", peach: "#ffe3dc", green: "#a63d57" },
  "dia-madre": { red: "#bd1029", peach: "#ffe3dc", green: "#a63d57" },
  "dia-padre": { red: "#8c1c30", peach: "#ffe9d0", green: "#6e4424" },
  "halloween": { red: "#b34d0c", peach: "#ffe6c8", green: "#241c2b" },
  "cumpleanos": { red: "#c42f5b", peach: "#ffe9de", green: "#1b7082" },
};
const themeOf = (t) => (Object.hasOwn(PALETTES, t ?? "") ? t : "navidad");
// Todo bloque de color es una imagen (el modo oscuro de Gmail/iOS no las toca). `src` puede ser un archivo de /email o una URL completa.
const picFor = (S, theme) => (src, alt, href, th = "red") => { const url = src.startsWith("http") ? src : `${S}/email/${theme === "navidad" ? "" : `${theme}/`}${src}`; const t = `<img src="${esc(url)}" width="600" alt="${esc(alt)}" style="display:block;width:100%;max-width:600px;height:auto;border:0">`; return `<tr><td bgcolor="${PALETTES[theme][th]}" style="padding:0;line-height:0;font-size:0">${href ? `<a href="${esc(href)}" style="text-decoration:none">${t}</a>` : t}</td></tr>`; };
const bodyFor = (S, theme, offer) => (k, data) => `${S}/api/email-img?k=${k}&j=${encodeURIComponent(JSON.stringify({ ...data, ...(theme === "navidad" ? {} : { t: theme }), ...(offer && offer !== theme ? { o: offer } : {}) }))}`;
const foot = (t) => row(C.white, `<div style="font-family:${F};font-size:12px;line-height:1.6;color:${C.muted}">${t}<br>Lazo · Medellín, Colombia</div>`, "20px 24px");

function wrap(S, { title: t, pre, rows }) {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${esc(t)}</title>
<style>@font-face{font-family:'Mountains of Christmas';font-weight:700;src:url(${S}/email/fonts/moc-700.woff2) format('woff2')}</style></head>
<body bgcolor="${C.outer}" style="margin:0;padding:0;${bgs(C.outer)}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.outer}">${esc(pre)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.outer}" style="background-color:${C.outer}"><tr><td align="center" style="padding:20px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;border-radius:24px;overflow:hidden">
${rows.join("\n")}
</table></td></tr></table></body></html>`;
}

// ---------- 1) Reacción (rojo) ----------
export function reaction(S, d) {
  const theme = themeOf(d.theme);
  const pic = picFor(S, theme);
  const bodyImg = bodyFor(S, theme, d.offerTheme && themeOf(d.offerTheme));
  const alt = `${d.who} ${d.verb} ${d.target}.${d.msg ? ` “${d.msg}”` : ""}`;
  const rows = [
    pic("top-red.jpg", "Lazo", S),
    pic(`h-${d.icon}.png`, d.label),
    pic(bodyImg("reaction", { ...(d.single ? { single: 1 } : {}), pos: d.pos, giftTitle: d.giftTitle, who: d.who, verb: d.verb, target: d.target, msg: d.msg || "" }), alt),
    d.mediaUrl ? pic(d.isVideo ? "btn-video.png" : "btn-photo.png", d.isVideo ? "Ver su video" : "Ver su foto", d.mediaUrl) : "",
    d.single ? pic("btn-regalo.png", "Ver mi regalo", d.link) : pic("btn-calendar.png", "Ver mi calendario", d.link),
    d.upsell ? pic(bodyImg("upsell", { who: d.who, pct: d.upsell.pct, price: d.upsell.price, now: d.upsell.now, ends: d.upsell.ends, free: d.upsell.free }), `${d.who} abrió tu regalo. ¿Quién más merece uno?${d.upsell.pct ? ` ${d.upsell.pct} % de descuento en tu próximo calendario.` : ""}`) : "",
    d.upsell ? pic("btn-another.png", "Crear otro calendario", d.upsell.link) : "",
    foot(`Recibes este aviso porque activaste las notificaciones al crear el calendario “${esc(d.calTitle)}”.`),
  ].filter(Boolean);
  return wrap(S, { title: "Lazo", pre: `${d.who} ${d.verb} ${d.target}`, rows });
}

// ---------- 2) Comprobante (durazno) ----------
export function receipt(S, d) {
  const theme = themeOf(d.theme);
  const pic = picFor(S, theme);
  const bodyImg = bodyFor(S, theme, d.offerTheme && themeOf(d.offerTheme));
  const rows = [
    pic("top-peach.jpg", "Lazo", S, "peach"),
    pic("h-receipt.png", "Gracias por tu compra", "", "peach"),
    pic(bodyImg("receipt", { num: d.num, lines: d.lines, notes: d.notes, ...(d.single ? { single: 1 } : {}) }), `Comprobante ${d.num}. ${d.lines.map((x) => `${x.l}: ${x.r}`).join(". ")}`, "", "peach"),
    d.single ? pic("btn-share-regalo-peach.png", "Compartir mi regalo", d.link, "peach") : pic("btn-create.png", "Crear mi calendario", d.link, "peach"),
    foot(`¿Alguna duda? Escríbenos a <a href="mailto:${d.support}" style="color:${PALETTES[theme].red};font-weight:700;text-decoration:none">${d.support}</a><br>Este es un comprobante de tu compra en Lazo, no una factura electrónica.`),
  ];
  return wrap(S, { title: "Lazo", pre: "Gracias por tu compra en Lazo", rows });
}

// ---------- 3) Recordatorio (verde) ----------
export function reminder(S, d) {
  const theme = themeOf(d.theme);
  const pic = picFor(S, theme);
  const bodyImg = bodyFor(S, theme, d.offerTheme && themeOf(d.offerTheme));
  const rows = [
    pic("top-green.jpg", "Lazo", S, "green"),
    d.single ? pic("h-reminder-regalo.png", "Tu regalo está esperando a alguien", "", "green") : pic("h-reminder.png", "Tu calendario está esperando a alguien", "", "green"),
    pic(bodyImg("reminder", { ...(d.single ? { single: 1 } : {}), calTitle: d.calTitle, who: d.who }), `Armaste “${d.calTitle}”, pero todavía nadie lo ha abierto. Solo falta mandarle el link a ${d.who}.`, "", "green"),
    d.single ? pic("btn-share-regalo.png", "Compartir mi regalo", d.link, "green") : pic("btn-share.png", "Compartir mi calendario", d.link, "green"),
    foot(`Recibes este aviso porque activaste las notificaciones al crear el calendario “${esc(d.calTitle)}” en tulazo.me.`),
  ];
  return wrap(S, { title: `Tu ${d.single ? "regalo" : "calendario"} de Lazo está esperando`, pre: `Solo falta mandarle el link a ${d.who}`, rows });
}

// ---------- 4) Regalo vacío (verde) ----------
// d: { calTitle, who, days: [{ pos, when }], link }
export function fillReminder(S, d) {
  const theme = themeOf(d.theme);
  const pic = picFor(S, theme);
  const bodyImg = bodyFor(S, theme, d.offerTheme && themeOf(d.offerTheme));
  const n = d.days.length;
  const which = n === 1 ? `el regalo del día ${d.days[0].pos}` : `los regalos de los días ${d.days.map((x) => x.pos).join(", ")}`;
  const rows = [
    pic("top-green.jpg", "Lazo", S, "green"),
    pic(bodyImg("fill", { calTitle: d.calTitle, who: d.who, days: d.days }), `Mañana se abre ${which} de “${d.calTitle}” y todavía está vacío. ${n === 1 ? "Llénalo" : "Llénalos"} a tiempo para que ${d.who} no encuentre una caja vacía.`, d.link, "green"),
    foot(`Recibes este aviso porque activaste las notificaciones al crear el calendario “${esc(d.calTitle)}” en tulazo.me.`),
  ];
  return wrap(S, { title: "Un regalo de tu calendario está vacío", pre: `Se abre pronto y aún no tiene nada. Llénalo a tiempo.`, rows });
}
