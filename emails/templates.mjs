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
const pic = (S, f, alt, href) => { const t = `<img src="${esc(S)}/email/${f}" width="600" alt="${esc(alt)}" style="display:block;width:100%;max-width:600px;height:auto;border:0">`; return `<tr><td bgcolor="${C.red}" style="padding:0;line-height:0;font-size:0">${href ? `<a href="${esc(href)}" style="text-decoration:none">${t}</a>` : t}</td></tr>`; };
const rbg = (S, f, c) => `bgcolor="${c}" background="${esc(S)}/email/${f}" style="background-color:${c};background-image:url(${esc(S)}/email/${f});`;
const body = (S, inner) => `<tr><td ${rbg(S, "bg-red.png", C.red)}padding:6px 30px 30px;text-align:center" align="center">${inner}</td></tr>`;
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

// Los bloques rojos son imágenes a propósito: el modo oscuro de Gmail/iOS invierte los colores de fondo, pero no toca las imágenes.
// ---------- 1) Reacción ----------
export function reaction(S, d) {
  const quote = d.msg ? `<div ${rbg(S, "bg-red-dark.png", "#9e0d19")}margin-top:18px;padding:14px 18px;border-radius:14px;font-family:${F};font-size:16px;line-height:1.5;color:#ffffff;text-align:left;white-space:pre-wrap">“${esc(d.msg)}”</div>` : "";
  const media = d.mediaUrl ? `<div style="margin-top:16px"><a href="${esc(d.mediaUrl)}" style="display:inline-block;padding:10px 24px;border-radius:999px;border:2px solid #ffffff;color:#ffffff;font-family:${F};font-size:15px;font-weight:700;text-decoration:none">${d.isVideo ? "Ver su video" : "Ver su foto"}</a></div>` : "";
  const rows = [
    pic(S, "top-red.jpg", "Lazo", S),
    pic(S, `h-${d.icon}.png`, d.label),
    body(S, `<div style="font-family:${F};font-size:12px;letter-spacing:.14em;text-transform:uppercase;font-weight:700;color:#ffffff">Regalo ${d.pos} · ${esc(d.giftTitle)}</div>
<div style="font-family:${F};font-size:18px;line-height:1.5;color:#ffffff;padding-top:8px"><b>${esc(d.who)}</b> ${d.verb} ${d.target}.</div>
<div style="padding-top:18px">${img(S, "s-gift-cream.png", 110, "", "margin:0 auto")}</div>${quote}${media}`),
    pic(S, "btn-calendar.png", "Ver mi calendario", d.link),
    foot(`Recibes este aviso porque activaste las notificaciones al crear el calendario “${esc(d.calTitle)}”.`),
  ];
  return wrap(S, { title: "Lazo", pre: `${d.who} ${d.verb} ${d.target}`, rows });
}

// ---------- 2) Comprobante ----------
export function receipt(S, d) {
  const L = "#e8727b";
  const r = (l, v, strong) => `<tr><td style="padding:10px 0;border-bottom:1px solid ${L};font-family:${F};font-size:${strong ? 18 : 15}px;color:#ffffff;font-weight:${strong ? 700 : 400};text-align:left">${l}</td><td align="right" style="padding:10px 0;border-bottom:1px solid ${L};font-family:${F};font-size:${strong ? 22 : 15}px;color:#ffffff;font-weight:${strong ? 700 : 400}">${v}</td></tr>`;
  const rows = [
    pic(S, "top-red.jpg", "Lazo", S),
    pic(S, "h-receipt.png", "Gracias por tu compra"),
    body(S, `<div style="font-family:${F};font-size:12px;letter-spacing:.16em;text-transform:uppercase;font-weight:700;color:#ffffff">Comprobante ${esc(d.num)}</div>
<div style="font-family:${F};font-size:17px;line-height:1.5;color:#ffffff;padding:8px 0 14px">Ya puedes crear tu calendario y llenarlo de regalos para esa persona especial.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${d.lines.map((x) => r(x.l, x.r, x.strong)).join("")}</table><div style="font-family:${F};font-size:13px;line-height:1.6;color:#ffffff;padding-top:12px;text-align:left">${d.notes.join("<br>")}</div>`),
    pic(S, "btn-create.png", "Crear mi calendario", d.link),
    foot(`¿Alguna duda? Escríbenos a <a href="mailto:${d.support}" style="color:${C.red};font-weight:700;text-decoration:none">${d.support}</a><br>Este es un comprobante de tu compra en Lazo, no una factura electrónica.`),
  ];
  return wrap(S, { title: "Lazo", pre: "Gracias por tu compra en Lazo", rows });
}

// ---------- 3) Recordatorio ----------
export function reminder(S, d) {
  const step = (n, t, s) => `<tr><td width="48" valign="top" style="padding:9px 0">${img(S, `n-${n}.png`, 36, String(n))}</td><td align="left" style="padding:9px 0;font-family:${F};font-size:16px;line-height:1.45;color:#ffffff"><b>${t}</b><br>${s}</td></tr>`;
  const rows = [
    pic(S, "top-red.jpg", "Lazo", S),
    pic(S, "h-reminder.png", "Tu calendario está esperando a alguien"),
    body(S, `<div style="font-family:${F};font-size:17px;line-height:1.55;color:#ffffff;padding-bottom:14px">Armaste “${esc(d.calTitle)}” con mucho cariño, pero todavía nadie lo ha abierto. Solo falta mandarle el link a <b>${esc(d.who)}</b>.</div>
<div style="font-family:${F};font-size:12px;letter-spacing:.16em;text-transform:uppercase;font-weight:700;color:#ffffff;padding-bottom:4px;text-align:left">Solo 3 pasos</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${step("1", "Copia tu link", "En tu perfil, toca “Compartir” junto a tu calendario.")}${step("2", "Mándaselo por WhatsApp", "Cada día se abre un regalo nuevo: mientras antes lo reciba, más días disfruta.")}${step("3", "Recibe sus reacciones", "Te avisamos por correo cada vez que reaccione.")}</table>
<div style="font-family:${F};font-size:14px;line-height:1.5;color:#ffffff;padding-top:14px;text-align:left">¿Algo no funcionó o no te quedó claro? Respóndeme este correo, que lo leo yo.<br><b>Juan, creador de Lazo</b></div>`),
    pic(S, "btn-share.png", "Compartir mi calendario", d.link),
    foot(`Recibes este aviso porque activaste las notificaciones al crear el calendario “${esc(d.calTitle)}” en tulazo.me.`),
  ];
  return wrap(S, { title: "Tu calendario de Lazo está esperando", pre: `Solo falta mandarle el link a ${d.who}`, rows });
}
