// @ts-nocheck
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6";

// Recordatorio: 24 h después de crear un calendario, si nadie lo ha abierto, avisa al creador para que lo comparta.
// Una sola vez por calendario (reminder_sent_at). Lo invoca pg_cron cada hora. Solo de día en Colombia.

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
const THEME = { red: "#c1121f", peach: "#ffe3cf", green: "#0f6b3f" };
const pic = (S, src, alt, href, th = "red") => { const url = src.startsWith("http") ? src : `${S}/email/${src}`; const t = `<img src="${esc(url)}" width="600" alt="${esc(alt)}" style="display:block;width:100%;max-width:600px;height:auto;border:0">`; return `<tr><td bgcolor="${THEME[th]}" style="padding:0;line-height:0;font-size:0">${href ? `<a href="${esc(href)}" style="text-decoration:none">${t}</a>` : t}</td></tr>`; };
const bodyImg = (S, k, data) => `${S}/api/email-img?k=${k}&j=${encodeURIComponent(JSON.stringify(data))}`;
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

function reminder(S, d) {
  const rows = [
    pic(S, "top-green.jpg", "Lazo", S, "green"),
    d.single ? pic(S, "h-reminder-regalo.png", "Tu regalo está esperando a alguien", "", "green") : pic(S, "h-reminder.png", "Tu calendario está esperando a alguien", "", "green"),
    pic(S, bodyImg(S, "reminder", { ...(d.single ? { single: 1 } : {}), calTitle: d.calTitle, who: d.who }), `Armaste “${d.calTitle}”, pero todavía nadie lo ha abierto. Solo falta mandarle el link a ${d.who}.`, "", "green"),
    d.single ? pic(S, "btn-share-regalo.png", "Compartir mi regalo", d.link, "green") : pic(S, "btn-share.png", "Compartir mi calendario", d.link, "green"),
    foot(`Recibes este aviso porque activaste las notificaciones al crear ${d.single ? "el regalo" : "el calendario"} “${esc(d.calTitle)}” en tulazo.me.`),
  ];
  return wrap(S, { title: `Tu ${d.single ? "regalo" : "calendario"} de Lazo está esperando`, pre: `Solo falta mandarle el link a ${d.who}`, rows });
}
// ===== fin plantilla =====

const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });

function build(toName: string, title: string, single: boolean) {
  const thing = single ? "regalo" : "calendario";
  const who = toName || "esa persona especial";
  const link = `${SITE}/perfil?utm_source=email&utm_campaign=recordatorio_compartir`;
  const html = reminder(SITE, { calTitle: title, who, link, single });
  const text = `Tu ${thing} “${title}” está esperando a alguien.\n\nTodavía nadie lo ha abierto. Solo falta un paso: mandarle el link a ${who}.\n\n1. Copia tu link: en tu perfil, toca “Compartir” junto a tu ${thing}.\n2. Mándaselo por WhatsApp.\n3. Te avisamos por correo cada vez que reaccione.\n\nCompartir mi ${thing}: ${link}\n\n¿Algo no funcionó? Responde este correo.\nJuan, creador de Lazo`;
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
  const { data: list, error } = await sb.rpc("calendars_to_remind");
  if (error) {
    console.error("calendars_to_remind", error.message);
    return json({ error: "query" }, 500);
  }
  if (!list || list.length === 0) return json({ sent: 0 });

  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_PORT === 465,
    auth: { user: smtpUser, pass: smtpPass },
  });

  let sent = 0;
  for (const c of list as any[]) {
    let to: string | null = null;
    if (c.owner_id) {
      const u = await sb.auth.admin.getUserById(c.owner_id);
      to = u.data?.user?.email ?? null;
    }
    to = to ?? c.recovery_email ?? null;
    if (!to) continue;

    const { data: claimed } = await sb
      .from("calendars")
      .update({ reminder_sent_at: new Date().toISOString() })
      .eq("id", c.id)
      .is("reminder_sent_at", null)
      .select("id");
    if (!claimed || claimed.length === 0) continue;

    const { data: t } = await sb.from("calendars").select("type").eq("id", c.id).maybeSingle();
    const single = t?.type === "unico";
    const { html, text } = build(String(c.to_name ?? "").trim(), String(c.title ?? "Tus regalos"), single);
    try {
      await transport.sendMail({
        from: `"${FROM_NAME}" <${FROM_EMAIL}>`,
        replyTo: SUPPORT,
        to,
        subject: `Tu ${single ? "regalo" : "calendario"} de Lazo está esperando a alguien`,
        html,
        text,
      });
      sent++;
    } catch (e) {
      console.error("SMTP falló", String(e));
      await sb.from("calendars").update({ reminder_sent_at: null }).eq("id", c.id);
    }
  }
  return json({ sent });
});
