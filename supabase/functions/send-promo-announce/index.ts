// @ts-nocheck
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6";

// Anuncio de la promo vigente. Solo a cuentas que aceptaron promociones (profiles.marketing_consent),
// una sola vez por persona y por promo (promo_emails, campaña announce-<id>). Es idempotente.
// Body opcional: { "to": "correo@..." } envía solo una prueba a ese correo (sin reservar ni marcar como enviado).

const SITE = Deno.env.get("SITE_URL") ?? "https://tulazo.me";
const FROM_EMAIL = Deno.env.get("MAIL_FROM_EMAIL") ?? "notifications@billiapp.co";
const FROM_NAME = Deno.env.get("MAIL_FROM_NAME") ?? "Lazo";
const SMTP_HOST = Deno.env.get("SMTP_HOST") ?? "smtp-relay.brevo.com";
const SMTP_PORT = Number(Deno.env.get("SMTP_PORT") ?? "587");

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const C = { white: "#ffffff", muted: "#7a5a5c", outer: "#e4e9ee" };
const bgs = (c) => `background-color:${c};background-image:linear-gradient(${c},${c})`;
const F = "'Baloo 2','Trebuchet MS',Arial,Helvetica,sans-serif";
// Color de fondo de cada estilo (el "red" de src/lib/emailPalettes.json). Sus imágenes están en /email/<estilo>; las de Navidad, en /email.
const REDS = { "navidad": "#c1121f", "clasico": "#c1121f", "ano-nuevo": "#c1121f", "san-valentin": "#bd1029", "dia-madre": "#bd1029", "dia-padre": "#8c1c30", "halloween": "#b34d0c", "cumpleanos": "#c42f5b" };
const dirOf = (theme) => (theme === "navidad" ? "" : `${theme}/`);
// Usa el estilo activo de la app (Admin, Estilos).
async function activeTheme(sb) {
  try {
    const { data } = await sb.rpc("active_theme");
    return Object.hasOwn(REDS, data ?? "") ? data : "navidad";
  } catch {
    return "navidad";
  }
}
const picFor = (S, theme) => (src, alt, href) => { const url = src.startsWith("http") ? src : `${S}/email/${dirOf(theme)}${src}`; const t = `<img src="${esc(url)}" width="600" alt="${esc(alt)}" style="display:block;width:100%;max-width:600px;height:auto;border:0">`; return `<tr><td bgcolor="${REDS[theme]}" style="padding:0;line-height:0;font-size:0">${href ? `<a href="${esc(href)}" style="text-decoration:none">${t}</a>` : t}</td></tr>`; };
const bodyImg = (S, k, data) => `${S}/api/email-img?k=${k}&j=${encodeURIComponent(JSON.stringify(data))}`;
const usd = (cents: number) => `US$${(cents / 100).toFixed(2).replace(".", ",")}`;
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });

function mail(S, d) {
  const pic = picFor(S, d.theme);
  const rows = [
    pic("top-red.jpg", "Lazo", S),
    pic(bodyImg(S, "lastcall", { eyebrow: d.eyebrow, pct: d.pct, title: d.title, price: d.price, now: d.now, sub: d.sub, ...(d.theme === "navidad" ? {} : { t: d.theme }) }), `${d.eyebrow}. ${d.title}. ${d.sub}`, d.link),
    pic("btn-another.png", "Crear otro calendario", d.link),
    `<tr><td bgcolor="${C.white}" align="center" style="${bgs(C.white)};padding:20px 24px"><div style="font-family:${F};font-size:12px;line-height:1.6;color:${C.muted}">Recibes este correo porque aceptaste recibir novedades y promociones de Lazo. Puedes retirarlo cuando quieras en <a href="${esc(S)}/perfil" style="color:${C.muted};text-decoration:underline">Mi perfil</a>.<br>Lazo · Medellín, Colombia</div></td></tr>`,
  ];
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>Lazo</title></head>
<body bgcolor="${C.outer}" style="margin:0;padding:0;${bgs(C.outer)}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.outer}">${esc(d.pre)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.outer}" style="background-color:${C.outer}"><tr><td align="center" style="padding:20px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;border-radius:24px;overflow:hidden">
${rows.join("\n")}
</table></td></tr></table></body></html>`;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const smtpUser = Deno.env.get("SMTP_USER");
  const smtpPass = Deno.env.get("SMTP_PASS");
  if (!smtpUser || !smtpPass) return json({ skipped: "no_smtp" });
  let body: any = {};
  try { body = await req.json(); } catch { /* sin body */ }
  const testTo = typeof body?.to === "string" && body.to.includes("@") ? body.to.trim() : null;

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  const { data: cp } = await sb.rpc("current_promo");
  const price = Number(cp?.price);
  if (!cp?.active || !price || !Number(cp.final)) return json({ skipped: "no_promo" });
  const nowIso = new Date().toISOString();
  const { data: rows } = await sb.from("promotions").select("id,name,percent,starts_at,ends_at")
    .lte("starts_at", nowIso).gt("ends_at", nowIso).order("percent", { ascending: false }).order("ends_at", { ascending: true }).limit(1);
  const p = rows?.[0];
  if (!p) return json({ skipped: "no_promo" });
  const msLeft = new Date(p.ends_at).getTime() - Date.now();
  if (msLeft < 24 * 3600e3) return json({ skipped: "too_late" });

  const endDate = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", timeZone: "America/Bogota" }).format(new Date(new Date(p.ends_at).getTime() - 60e3));
  const pct = Number(p.percent);
  const campaign = `announce-${p.id}`;
  const link = `${SITE}/comprar?utm_source=email&utm_medium=anuncio&utm_campaign=${campaign}`;
  const subject = `${pct} % de descuento en tu próximo calendario de Lazo`;
  const d = {
    theme: await activeTheme(sb),
    eyebrow: p.name, pct, price: usd(price), now: usd(Number(cp.final)), link,
    title: `${pct} % menos en tu próximo calendario`,
    sub: `Hasta el ${endDate}. Regala otro calendario a alguien especial. Un solo pago, sin suscripción.`,
    pre: `${p.name}: ${pct} % de descuento hasta el ${endDate}`,
  };
  const html = mail(SITE, d);
  const text = `${p.name}: ${pct} % de descuento en tu próximo calendario, hasta el ${endDate}. ${usd(price)} → ${usd(Number(cp.final))}. Un solo pago, sin suscripción.\n\nCrear otro calendario: ${link}\n\nRecibes este correo porque aceptaste recibir novedades y promociones de Lazo. Puedes retirarlo en ${SITE}/perfil`;
  const transport = nodemailer.createTransport({ host: SMTP_HOST, port: SMTP_PORT, secure: SMTP_PORT === 465, auth: { user: smtpUser, pass: smtpPass } });
  const send = (to) => transport.sendMail({ from: `"${FROM_NAME}" <${FROM_EMAIL}>`, to, subject: testTo ? `[PRUEBA] ${subject}` : subject, html, text });

  if (testTo) {
    try { await send(testTo); return json({ ok: true, test: true, to: testTo }); } catch (e) { return json({ error: String(e) }, 500); }
  }

  const { data: users } = await sb.from("profiles").select("user_id").eq("marketing_consent", true);
  let sent = 0, skipped = 0, failed = 0;
  for (const u of users ?? []) {
    try {
      const got = await sb.auth.admin.getUserById(u.user_id);
      const to = got.data?.user?.email;
      if (!to) { skipped++; continue; }
      const { error: claimErr } = await sb.from("promo_emails").insert({ user_id: u.user_id, campaign });
      if (claimErr) { skipped++; continue; }
      try {
        await send(to);
        sent++;
      } catch (e) {
        console.error("SMTP falló", String(e));
        await sb.from("promo_emails").delete().eq("user_id", u.user_id).eq("campaign", campaign);
        failed++;
      }
    } catch (e) {
      console.error("usuario falló", String(e));
      failed++;
    }
  }
  return json({ ok: true, campaign, sent, skipped, failed });
});
