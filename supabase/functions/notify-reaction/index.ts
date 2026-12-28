// @ts-nocheck
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6";

// Envía un correo al creador cuando el destinatario reacciona a un regalo o responde a un reto (por SMTP de Brevo).
// Solo recibe el id de la reacción: todo lo demás se lee de la base de datos.
// Si el creador aceptó recibir promociones (profiles.marketing_consent), el correo lleva además la oferta de un segundo calendario.

const SITE = Deno.env.get("SITE_URL") ?? "https://tulazo.me";
const FROM_EMAIL = Deno.env.get("MAIL_FROM_EMAIL") ?? "notifications@billiapp.co";
const FROM_NAME = Deno.env.get("MAIL_FROM_NAME") ?? "Lazo";
const SMTP_HOST = Deno.env.get("SMTP_HOST") ?? "smtp-relay.brevo.com";
const SMTP_PORT = Number(Deno.env.get("SMTP_PORT") ?? "587");
const DAILY_CAP = 40;

const REACTIONS: Record<string, string> = {
  heart: "Me encantó",
  smile: "Me hizo reír",
  spark: "Qué lindo",
  drop: "Me emocionó",
  msg: "Te escribió un mensaje",
  reply: "Respondió a tu reto",
};

// ===== Plantilla (copia de emails/templates.mjs) =====
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const C = { red: "#c1121f", redD: "#8e0d17", white: "#ffffff", ink: "#2a1214", muted: "#7a5a5c", tint: "#fdeced", line: "#f1d9da", outer: "#e4e9ee" };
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
// La imagen del correo solo muestra un adelanto (280 letras): se recorta aquí para que la URL no se haga enorme con respuestas largas.
const short = (s) => { const t = String(s ?? ""); return t.length > 280 ? t.slice(0, 279).trimEnd() + "…" : t; };

function wrap(S, { title: t, pre, rows }) {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${esc(t)}</title></head>
<body bgcolor="${C.outer}" style="margin:0;padding:0;${bgs(C.outer)}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.outer}">${esc(pre)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.outer}" style="background-color:${C.outer}"><tr><td align="center" style="padding:20px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;border-radius:24px;overflow:hidden">
${rows.join("\n")}
</table></td></tr></table></body></html>`;
}

function reaction(S, d) {
  const theme = themeOf(d.theme);
  const pic = picFor(S, theme);
  const bodyImg = bodyFor(S, theme, d.offerTheme && themeOf(d.offerTheme));
  const alt = `${d.who} ${d.verb} ${d.target}.${d.msg ? ` “${short(d.msg)}”` : ""}`;
  const u = d.upsell;
  const rows = [
    pic("top-red.jpg", "Lazo", S),
    pic(`h-${d.icon}.png`, d.label),
    pic(bodyImg("reaction", { ...(d.single ? { single: 1 } : {}), pos: d.pos, giftTitle: d.giftTitle, who: d.who, verb: d.verb, target: d.target, msg: short(d.msg || "") }), alt),
    d.mediaUrl ? pic(d.isVideo ? "btn-video.png" : "btn-photo.png", d.isVideo ? "Ver su video" : "Ver su foto", d.mediaUrl) : "",
    d.single ? pic("btn-regalo.png", "Ver mi regalo", d.link) : pic("btn-calendar.png", "Ver mi calendario", d.link),
    u ? pic(bodyImg("upsell", { who: d.who, pct: u.pct, price: u.price, now: u.now, ends: u.ends }), `${d.who} abrió tu regalo. ¿Quién más merece un calendario?${u.pct > 0 ? ` Compra un segundo calendario con ${u.pct} % de descuento.` : ""}`) : "",
    u ? pic("btn-another.png", "Crear otro calendario", u.link) : "",
    foot(`Recibes este aviso porque activaste las notificaciones al crear ${d.single ? "el regalo" : "el calendario"} “${esc(d.calTitle)}”.`),
  ].filter(Boolean);
  return wrap(S, { title: "Lazo", pre: `${d.who} ${d.verb} ${d.target}`, rows });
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

const usd = (cents: number) => `US$${(cents / 100).toFixed(2).replace(".", ",")}`;

// Arma la oferta de un segundo calendario (siempre con el precio/descuento vigente y enlace a comprar).
// Solo si el dueño de la cuenta aceptó promociones (consentimiento de la cuenta, no del calendario).
// Nunca lanza: si algo falla, el aviso sale sin oferta.
async function buildUpsell(sb: any, cal: any) {
  try {
    if (!cal.owner_id) return null;
    const { data: prof } = await sb.from("profiles").select("marketing_consent").eq("user_id", cal.owner_id).maybeSingle();
    if (!prof?.marketing_consent) return null;
    const { data: p } = await sb.rpc("current_promo");
    const price = Number(p?.price);
    if (!price) return null;
    const active = p?.active === true && Number(p?.percent) > 0 && Number(p?.final) > 0;
    const pct = active ? Number(p.percent) : 0;
    let ends = "";
    if (active && p.ends_at) {
      const e = new Date(new Date(p.ends_at).getTime() - 60e3);
      ends = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", timeZone: "America/Bogota" }).format(e);
    }
    return {
      pct,
      price: usd(price),
      now: active ? usd(Number(p.final)) : usd(price),
      ends,
      link: `${SITE}/comprar?utm_source=email&utm_medium=reaccion&utm_campaign=otro_calendario`,
    };
  } catch (e) {
    console.error("upsell falló", String(e));
    return null;
  }
}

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
  if (!smtpUser || !smtpPass) {
    console.error("Faltan los secretos SMTP_USER / SMTP_PASS: no se envía el aviso");
    return json({ skipped: "no_smtp" });
  }

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  const { data: r, error } = await sb
    .from("reactions")
    .select("id, icon, message, media, notified_at, gifts(id, position, title, calendar_id, calendars(id, title, from_name, to_name, gift_code, notify_email, marketing_consent, owner_id, recovery_email, type))")
    .eq("id", id)
    .maybeSingle();
  if (error || !r) return json({ skipped: "not_found" });
  const gift: any = Array.isArray(r.gifts) ? r.gifts[0] : r.gifts;
  const cal = Array.isArray(gift?.calendars) ? gift.calendars[0] : gift?.calendars;
  if (!gift || !cal) return json({ skipped: "no_calendar" });
  if (r.notified_at) return json({ skipped: "already" });
  if (!cal.notify_email) return json({ skipped: "opted_out" });

  let to: string | null = null;
  if (cal.owner_id) {
    const u = await sb.auth.admin.getUserById(cal.owner_id);
    to = u.data?.user?.email ?? null;
  }
  to = to ?? cal.recovery_email ?? null;
  if (!to) return json({ skipped: "no_email" });

  const since = new Date(Date.now() - 24 * 3600e3).toISOString();
  const { data: giftIds } = await sb.from("gifts").select("id").eq("calendar_id", cal.id);
  const { count } = await sb
    .from("reactions")
    .select("id", { count: "exact", head: true })
    .in("gift_id", (giftIds ?? []).map((g: { id: string }) => g.id))
    .gte("notified_at", since);
  if ((count ?? 0) >= DAILY_CAP) return json({ skipped: "cap" });

  const { data: claimed } = await sb
    .from("reactions")
    .update({ notified_at: new Date().toISOString() })
    .eq("id", id)
    .is("notified_at", null)
    .select("id");
  if (!claimed || claimed.length === 0) return json({ skipped: "already" });

  const single = cal.type === "unico"; // regalo único: no se habla de días ni de calendario
  const icon = r.icon in REACTIONS ? r.icon : "heart";
  const label = REACTIONS[icon] ?? "Reaccionó";
  const who = cal.to_name || (single ? "Quien recibe tu regalo" : "Quien recibe tu calendario");
  const msg = (r.message ?? "").trim();
  const link = `${SITE}/c/${cal.gift_code}/editar`;
  const isReply = r.icon === "reply";
  const verb = isReply ? "respondió a" : r.icon === "msg" ? "te escribió en" : "reaccionó a";
  const what = single ? (isReply ? "tu reto" : "tu regalo") : `${isReply ? "tu reto del día" : "tu regalo del día"} ${gift.position}`;
  const subject = `${who} ${verb} ${what}`;
  const mediaUrl = r.media ? `${Deno.env.get("SUPABASE_URL")}/storage/v1/object/public/${r.media}` : null;
  const isVideo = !!r.media && /\.(mp4|mov|webm)$/i.test(r.media);
  const target = isReply ? "este reto" : "este regalo";

  const upsell = await buildUpsell(sb, cal);

  const active = await activeTheme(sb);
  const html = reaction(SITE, {
    theme: themeFor(cal.type, active),
    offerTheme: active,
    single,
    icon,
    pos: gift.position,
    giftTitle: String(gift.title ?? ""),
    label,
    who,
    verb,
    target,
    msg,
    mediaUrl,
    isVideo,
    link,
    calTitle: String(cal.title ?? ""),
    upsell,
  });

  const upsellText = upsell
    ? `\n\nCompra un segundo calendario para otra persona especial${upsell.pct > 0 ? ` con ${upsell.pct} % de descuento (${upsell.now}${upsell.ends ? `, hasta el ${upsell.ends}` : ""})` : ` (${upsell.price})`}: ${upsell.link}`
    : "";
  const text = `${who} ${verb} ${what} (${gift.title}): ${label}.${msg ? `\n\n“${msg}”` : ""}${mediaUrl ? `\n\n${isVideo ? "Video" : "Foto"}: ${mediaUrl}` : ""}\n\n${single ? "Ver mi regalo" : "Ver mi calendario"}: ${link}${upsellText}`;

  try {
    const transport = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: SMTP_PORT === 465,
      auth: { user: smtpUser, pass: smtpPass },
    });
    await transport.sendMail({ from: `"${FROM_NAME}" <${FROM_EMAIL}>`, to, subject, html, text });
  } catch (e) {
    console.error("SMTP falló", String(e));
    await sb.from("reactions").update({ notified_at: null }).eq("id", id);
    return json({ error: "smtp" }, 502);
  }
  if (upsell) {
    try {
      await sb.from("calendars").update({ upsell_sent_at: new Date().toISOString() }).eq("id", cal.id);
    } catch (e) {
      console.error("upsell_sent_at falló", String(e));
    }
  }
  return json({ ok: true, upsell: !!upsell });
});
