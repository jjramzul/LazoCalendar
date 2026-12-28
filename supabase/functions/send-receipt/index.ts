// @ts-nocheck
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6";

// Envía el comprobante cuando se paga un calendario o un Wrapped (SMTP de Brevo). Una sola vez por compra.
// Después del comprobante, avisa al administrador de la compra (mismo "una sola vez": va dentro de la reclamación del comprobante).

const SITE = Deno.env.get("SITE_URL") ?? "https://tulazo.me";
const FROM_EMAIL = Deno.env.get("MAIL_FROM_EMAIL") ?? "notifications@billiapp.co";
const FROM_NAME = Deno.env.get("MAIL_FROM_NAME") ?? "Lazo";
const SMTP_HOST = Deno.env.get("SMTP_HOST") ?? "smtp-relay.brevo.com";
const SMTP_PORT = Number(Deno.env.get("SMTP_PORT") ?? "587");
const SUPPORT = "contacto@tulazo.me";
const ADMIN = Deno.env.get("ADMIN_NOTIFY_EMAIL") ?? "jjramzul@gmail.com";

// ===== Plantilla (copia de emails/templates.mjs) =====
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const C = { white: "#ffffff", muted: "#7a5a5c", outer: "#e4e9ee", ink: "#2a1214", line: "#f1d9da" };
const bgs = (c) => `background-color:${c};background-image:linear-gradient(${c},${c})`;
const F = "'Baloo 2','Trebuchet MS',Arial,Helvetica,sans-serif";
const row = (c, inner, pad = "0") => `<tr><td bgcolor="${c}" align="center" style="${bgs(c)};padding:${pad}">${inner}</td></tr>`;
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
const picFor = (S, theme) => (src, alt, href, th = "red") => { const url = src.startsWith("http") ? src : `${S}/email/${theme === "navidad" ? "" : `${theme}/`}${src}`; const t = `<img src="${esc(url)}" width="600" alt="${esc(alt)}" style="display:block;width:100%;max-width:600px;height:auto;border:0">`; return `<tr><td bgcolor="${PALETTES[theme][th]}" style="padding:0;line-height:0;font-size:0">${href ? `<a href="${esc(href)}" style="text-decoration:none">${t}</a>` : t}</td></tr>`; };
const bodyFor = (S, theme, offer) => (k, data) => `${S}/api/email-img?k=${k}&j=${encodeURIComponent(JSON.stringify({ ...data, ...(theme === "navidad" ? {} : { t: theme }), ...(offer && offer !== theme ? { o: offer } : {}) }))}`;
const foot = (t) => row(C.white, `<div style="font-family:${F};font-size:12px;line-height:1.6;color:${C.muted}">${t}<br>Lazo · Medellín, Colombia</div>`, "20px 24px");

function wrap(S, { title: t, pre, rows }) {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${esc(t)}</title></head>
<body bgcolor="${C.outer}" style="margin:0;padding:0;${bgs(C.outer)}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.outer}">${esc(pre)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.outer}" style="background-color:${C.outer}"><tr><td align="center" style="padding:20px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;border-radius:24px;overflow:hidden">
${rows.join("\n")}
</table></td></tr></table></body></html>`;
}

function receipt(S, d) {
  const theme = themeOf(d.theme);
  const pic = picFor(S, theme);
  const bodyImg = bodyFor(S, theme, d.offerTheme && themeOf(d.offerTheme));
  const rows = [
    pic("top-peach.jpg", "Lazo", S, "peach"),
    pic("h-receipt.png", "Gracias por tu compra", "", "peach"),
    pic(bodyImg("receipt", { num: d.num, lines: d.lines, notes: d.notes, ...(d.single ? { single: 1 } : {}) }), `Comprobante ${d.num}. ${d.lines.map((x) => `${x.l}: ${x.r}`).join(". ")}`, "", "peach"),
    // El botón "Crear mi calendario" solo va en la compra de un calendario; el Wrapped no lo lleva.
    ...(d.single ? [pic("btn-share-regalo-peach.png", "Compartir mi regalo", d.link, "peach")] : d.noBtn ? [] : [pic("btn-create.png", "Crear mi calendario", d.link, "peach")]),
    foot(`¿Alguna duda? Escríbenos a <a href="mailto:${d.support}" style="color:${PALETTES[theme].red};font-weight:700;text-decoration:none">${d.support}</a><br>Este es un comprobante de tu compra en Lazo, no una factura electrónica.`),
  ];
  return wrap(S, { title: "Lazo", pre: "Gracias por tu compra en Lazo", rows });
}

// Aviso interno para el administrador (texto simple, mismo marco rojo/blanco).
function adminNotice(S, d) {
  const theme = themeOf(d.theme);
  const RED = PALETTES[theme].red;
  const cell = (l, v) => `<tr><td style="padding:9px 0;border-bottom:1px solid ${C.line};font-family:${F};font-size:14px;color:${C.muted};text-align:left">${esc(l)}</td><td style="padding:9px 0;border-bottom:1px solid ${C.line};font-family:${F};font-size:15px;font-weight:700;color:${C.ink};text-align:right">${esc(v)}</td></tr>`;
  const body = `<div style="font-family:${F};text-align:left"><div style="font-size:12px;letter-spacing:.14em;text-transform:uppercase;font-weight:700;color:${RED}">Nueva compra${d.test ? " · de prueba" : ""}</div><div style="font-size:26px;line-height:1.2;font-weight:700;color:${C.ink};padding:6px 0 10px">${esc(d.headline)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${d.rows.map(([l, v]) => cell(l, v)).join("")}</table><div style="padding-top:18px"><a href="${esc(S)}/admin" style="display:inline-block;padding:12px 26px;border-radius:999px;background:${RED};color:#fff;font-size:15px;font-weight:700;text-decoration:none">Ver las métricas</a></div></div>`;
  return wrap(S, { title: "Nueva compra en Lazo", pre: d.headline, rows: [picFor(S, theme)("top-red.jpg", "Lazo", S), row(C.white, body, "26px 26px 28px"), foot("Aviso interno para el administrador de Lazo.")] });
}
// ===== fin plantilla =====
// Estilo del correo: adviento y cumpleaños conservan el suyo; lo demás usa el estilo activo de la app (Admin, Estilos).
async function activeTheme(sb) {
  try {
    const { data } = await sb.rpc("active_theme");
    return themeOf(data);
  } catch {
    return "navidad";
  }
}
const themeFor = (type, active) => ({ adviento: "navidad", cumpleanos: "cumpleanos" })[type] ?? active;

const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let id = "";
  try {
    id = String((await req.json())?.id ?? "");
  } catch {
    return json({ error: "bad_json" }, 400);
  }
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "bad_id" }, 400);

  const smtpUser = Deno.env.get("SMTP_USER");
  const smtpPass = Deno.env.get("SMTP_PASS");
  if (!smtpUser || !smtpPass) return json({ skipped: "no_smtp" });

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  const { data: p } = await sb
    .from("purchases")
    .select("id, user_id, kind, wrap_id, calendar_id, price_cents, percent, coupon_code, paid_cents, status, simulated, currency, cop_cents, fx_rate, created_at, receipt_sent_at")
    .eq("id", id)
    .maybeSingle();
  if (!p) return json({ skipped: "not_found" });
  if (p.status !== "paid") return json({ skipped: "not_paid" });
  if (p.receipt_sent_at) return json({ skipped: "already" });

  const u = await sb.auth.admin.getUserById(p.user_id);
  const to = u.data?.user?.email ?? null;
  if (!to) return json({ skipped: "no_email" });

  const { data: claimed } = await sb
    .from("purchases")
    .update({ receipt_sent_at: new Date().toISOString() })
    .eq("id", id)
    .is("receipt_sent_at", null)
    .select("id");
  if (!claimed || claimed.length === 0) return json({ skipped: "already" });

  const isCop = p.currency === "COP";
  const money = (c: number) =>
    isCop
      ? `$${new Intl.NumberFormat("es-CO").format(c)} COP`
      : `US$${(c / 100).toFixed(2).replace(".", ",")}`;
  const copCharged = p.cop_cents != null ? `$${new Intl.NumberFormat("es-CO").format(Math.round(Number(p.cop_cents) / 100))} COP` : null;
  const num = `LZ-${String(p.id).slice(0, 8).toUpperCase()}`;
  const date = new Intl.DateTimeFormat("es-CO", { dateStyle: "long", timeStyle: "short", timeZone: "America/Bogota" }).format(new Date(p.created_at));
  const discount = p.price_cents - p.paid_cents;
  const free = p.paid_cents === 0;
  const wrapped = p.kind === "wrapped" && !!p.wrap_id;
  const { data: cal } = p.calendar_id ? await sb.from("calendars").select("type, gift_code").eq("id", p.calendar_id).maybeSingle() : { data: null };
  const single = cal?.type === "unico";
  const item = single ? "Regalo único" : wrapped ? "Wrapped 2026 con esa persona especial" : "Calendario Lazo adicional";
  const link = single ? `${SITE}/c/${cal.gift_code}/editar` : wrapped ? `${SITE}/wrapped/${p.wrap_id}` : `${SITE}/crear`;
  const subject = `Gracias por tu compra en Lazo · ${num}`;

  const lines = [
    { l: item, r: money(p.price_cents) },
    ...(discount > 0 ? [{ l: `Descuento${p.coupon_code ? ` (${p.coupon_code} · ${p.percent}%)` : ""}`, r: `−${money(discount)}` }] : []),
    { l: free ? "Total" : "Total pagado", r: free ? "Gratis" : money(p.paid_cents), strong: true },
  ];
  const notes = [
    `Fecha: ${date} (hora de Colombia)`,
    ...(copCharged && !free ? [`Cobrado en pesos: ${copCharged}${p.fx_rate ? ` (tasa ${Number(p.fx_rate).toFixed(2).replace(".", ",")} COP/USD)` : ""}`] : []),
    ...(p.simulated ? ["Compra de prueba"] : []),
  ];
  const active = await activeTheme(sb);
  const theme = themeFor(cal?.type, active);
  const html = receipt(SITE, { num, link, support: SUPPORT, lines, notes, noBtn: wrapped, single, theme });

  const text = `¡Gracias por tu compra en Lazo!\n\nComprobante ${num}\nFecha: ${date} (hora de Colombia)\n\n${item}: ${money(p.price_cents)}${discount > 0 ? `\nDescuento${p.coupon_code ? ` (${p.coupon_code} · ${p.percent}%)` : ""}: -${money(discount)}` : ""}\n${free ? "Total: Gratis" : `Total pagado: ${money(p.paid_cents)}`}${copCharged && !free ? `\nCobrado en pesos: ${copCharged}` : ""}\n\n${single ? "Compartir tu regalo" : wrapped ? "Ver tu Wrapped" : "Crea tu calendario"}: ${link}\n\n¿Dudas? ${SUPPORT}\nEste es un comprobante de compra, no una factura electrónica.`;

  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_PORT === 465,
    auth: { user: smtpUser, pass: smtpPass },
  });
  try {
    await transport.sendMail({ from: `"${FROM_NAME}" <${FROM_EMAIL}>`, replyTo: SUPPORT, to, subject, html, text });
  } catch (e) {
    console.error("SMTP falló", String(e));
    await sb.from("purchases").update({ receipt_sent_at: null }).eq("id", id);
    return json({ error: "smtp" }, 502);
  }

  // Aviso al administrador. Si falla no afecta al comprobante del cliente.
  try {
    const prod = single ? "Regalo único" : wrapped ? "Wrapped" : "Calendario";
    const paidLabel = free ? "Gratis" : money(p.paid_cents);
    const { count } = await sb.from("purchases").select("id", { count: "exact", head: true }).eq("status", "paid").eq("simulated", false);
    const rowsA = [
      ["Producto", prod],
      ["Pagó", paidLabel],
      ...(copCharged && !free ? [["Cobrado en pesos", copCharged]] : []),
      ...(p.coupon_code ? [["Cupón", `${p.coupon_code}${p.percent ? ` (${p.percent} %)` : ""}`]] : discount > 0 && p.percent ? [["Promoción", `${p.percent} % de descuento`]] : []),
      ["Cliente", to],
      ["Fecha", date],
      ["Comprobante", num],
      ...(count ? [["Compras en total", String(count)]] : []),
    ];
    const headline = `${prod} · ${paidLabel}`;
    const htmlA = adminNotice(SITE, { headline, rows: rowsA, test: p.simulated, theme: active });
    const textA = `Nueva compra en Lazo${p.simulated ? " (de prueba)" : ""}\n\n${rowsA.map(([l, v]) => `${l}: ${v}`).join("\n")}\n\nMétricas: ${SITE}/admin`;
    await transport.sendMail({ from: `"${FROM_NAME}" <${FROM_EMAIL}>`, to: ADMIN, subject: `Nueva compra en Lazo · ${prod} · ${paidLabel}${p.simulated ? " (prueba)" : ""}`, html: htmlA, text: textA });
  } catch (e) {
    console.error("Aviso al admin falló", String(e));
  }
  return json({ ok: true });
});
