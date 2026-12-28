// @ts-nocheck
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6";

// Recordatorio de regalo vacío: el día antes de que se abra un regalo que sigue vacío, avisa al creador para que lo llene.
// Un aviso por regalo como máximo (tabla fill_reminders). Lo invoca pg_cron cada hora. Solo de día en Colombia.
// Si un calendario tiene varios regalos vacíos en la misma ventana, se manda un solo correo con todos.

const SITE = Deno.env.get("SITE_URL") ?? "https://tulazo.me";
const FROM_EMAIL = Deno.env.get("MAIL_FROM_EMAIL") ?? "notifications@billiapp.co";
const FROM_NAME = Deno.env.get("MAIL_FROM_NAME") ?? "Lazo";
const SMTP_HOST = Deno.env.get("SMTP_HOST") ?? "smtp-relay.brevo.com";
const SMTP_PORT = Number(Deno.env.get("SMTP_PORT") ?? "587");
const SUPPORT = "contacto@tulazo.me";

// ===== Plantilla (copia de emails/templates.mjs) =====
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const C = { white: "#ffffff", muted: "#7a5a5c", outer: "#e4e9ee" };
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

// ---------- 4) Regalo vacío (verde) ----------
// d: { calTitle, who, days: [{ pos, when }], link }
function fillReminder(S, d) {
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

const whenLabel = (iso: string, tz: string) =>
  new Intl.DateTimeFormat("es", { timeZone: tz || "America/Bogota", weekday: "long", day: "numeric", month: "long" }).format(new Date(iso));

function build(code: string, toName: string, title: string, days: { pos: number; when: string }[], theme: string) {
  const who = toName || "esa persona especial";
  const path = days.length === 1 ? `/c/${code}/editar/${days[0].pos}` : `/c/${code}/editar`;
  const link = `${SITE}${path}?utm_source=email&utm_campaign=recordatorio_llenar`;
  const html = fillReminder(SITE, { calTitle: title, who, days, link, theme });
  const list = days.map((d) => `- Día ${d.pos}: se abre el ${d.when}`).join("\n");
  const text = `Mañana se abre ${days.length === 1 ? "un regalo vacío" : "regalos vacíos"} en “${title}”.\n\n${list}\n\n${days.length === 1 ? "Llénalo" : "Llénalos"} a tiempo para que ${who} no encuentre una caja vacía.\n\nLlenar ${days.length === 1 ? "el regalo" : "los regalos"}: ${link}\n\n¿Algo no funcionó? Responde este correo.\nJuan, creador de Lazo`;
  return { html, text };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const body = await req.json().catch(() => ({}));
  const force = body?.force === true;

  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "America/Bogota" }).format(new Date())) % 24;
  if (!force && (hour < 8 || hour >= 21)) return json({ skipped: "quiet_hours" });

  const smtpUser = Deno.env.get("SMTP_USER");
  const smtpPass = Deno.env.get("SMTP_PASS");
  if (!smtpUser || !smtpPass) return json({ skipped: "no_smtp" });

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const { data: list, error } = await sb.rpc("gifts_to_fill");
  if (error) {
    console.error("gifts_to_fill", error.message);
    return json({ error: "query" }, 500);
  }
  if (!list || list.length === 0) return json({ sent: 0 });

  // Agrupa por calendario: un solo correo aunque haya varios regalos vacíos.
  const byCal = new Map<string, any[]>();
  for (const g of list as any[]) {
    const arr = byCal.get(g.calendar_id) ?? [];
    arr.push(g);
    byCal.set(g.calendar_id, arr);
  }

  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_PORT === 465,
    auth: { user: smtpUser, pass: smtpPass },
  });

  const active = await activeTheme(sb);
  let sent = 0;
  for (const gifts of byCal.values()) {
    const c = gifts[0];
    let to: string | null = null;
    if (c.owner_id) {
      const u = await sb.auth.admin.getUserById(c.owner_id);
      to = u.data?.user?.email ?? null;
    }
    to = to ?? c.recovery_email ?? null;
    if (!to) continue;

    // Reclama los regalos (evita duplicados si dos corridas se cruzan).
    const { data: claimed } = await sb
      .from("fill_reminders")
      .upsert(gifts.map((g) => ({ gift_id: g.gift_id })), { onConflict: "gift_id", ignoreDuplicates: true })
      .select("gift_id");
    const ids = new Set((claimed ?? []).map((r: any) => r.gift_id));
    const mine = gifts.filter((g) => ids.has(g.gift_id));
    if (mine.length === 0) continue;

    const days = mine.map((g) => ({ pos: g.position, when: whenLabel(g.unlock_at, c.timezone) }));
    const { data: t } = await sb.from("calendars").select("type").eq("id", c.calendar_id).maybeSingle();
    const { html, text } = build(String(c.gift_code), String(c.to_name ?? "").trim(), String(c.title ?? "Tus regalos"), days, themeFor(t?.type, active));
    try {
      await transport.sendMail({
        from: `"${FROM_NAME}" <${FROM_EMAIL}>`,
        replyTo: SUPPORT,
        to,
        subject: mine.length === 1 ? `Mañana se abre el día ${mine[0].position} y está vacío` : "Mañana se abren regalos vacíos en tu calendario",
        html,
        text,
      });
      sent++;
    } catch (e) {
      console.error("SMTP falló", String(e));
      await sb.from("fill_reminders").delete().in("gift_id", mine.map((g) => g.gift_id));
    }
  }
  return json({ sent });
});
