// @ts-nocheck
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6";

// Correo de último llamado de la promo vigente (tabla promotions). Se envía solo si la promo tiene lastcall_email=true,
// solo a cuentas que aceptaron promociones (profiles.marketing_consent), una vez por persona y por promo (promo_emails),
// y solo en las últimas ~80 h de la promo (o la mitad de su duración si es corta). Lo dispara un cron diario; es idempotente.

const SITE = Deno.env.get("SITE_URL") ?? "https://tulazo.me";
const FROM_EMAIL = Deno.env.get("MAIL_FROM_EMAIL") ?? "notifications@billiapp.co";
const FROM_NAME = Deno.env.get("MAIL_FROM_NAME") ?? "Lazo";
const SMTP_HOST = Deno.env.get("SMTP_HOST") ?? "smtp-relay.brevo.com";
const SMTP_PORT = Number(Deno.env.get("SMTP_PORT") ?? "587");
const WINDOW_HOURS = 80;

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

function lastcall(S, d) {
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

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  // Promo ganadora ahora mismo (la misma que ve el cliente: mayor %).
  const { data: cp } = await sb.rpc("current_promo");
  const price = Number(cp?.price);
  if (!cp?.active || !price || !Number(cp.final)) return json({ skipped: "no_promo" });
  const nowIso = new Date().toISOString();
  const { data: rows } = await sb.from("promotions").select("id,name,percent,starts_at,ends_at,lastcall_email")
    .lte("starts_at", nowIso).gt("ends_at", nowIso).order("percent", { ascending: false }).order("ends_at", { ascending: true }).limit(1);
  const p = rows?.[0];
  if (!p) return json({ skipped: "no_promo" });
  if (!p.lastcall_email) return json({ skipped: "lastcall_off" });

  const msLeft = new Date(p.ends_at).getTime() - Date.now();
  const durationMs = new Date(p.ends_at).getTime() - new Date(p.starts_at).getTime();
  const windowMs = Math.min(WINDOW_HOURS * 3600e3, durationMs / 2);
  if (msLeft <= 0 || msLeft > windowMs) return json({ skipped: "outside_window" });

  const days = Math.ceil(msLeft / 86400e3);
  const eyebrow = days <= 1 ? "Último día" : `Últimos ${days} días`;
  const endDate = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", timeZone: "America/Bogota" }).format(new Date(new Date(p.ends_at).getTime() - 60e3));
  const pct = Number(p.percent);
  const campaign = `lastcall-${p.id}`;
  const link = `${SITE}/comprar?utm_source=email&utm_medium=ultimos_dias&utm_campaign=${campaign}`;
  const subject = `${eyebrow}: ${pct} % de descuento en tu próximo calendario`;
  const d = {
    theme: await activeTheme(sb),
    eyebrow, pct, price: usd(price), now: usd(Number(cp.final)), link,
    title: `Tu descuento termina el ${endDate}`,
    sub: "Compra un segundo calendario para alguien especial. Un solo pago, sin suscripción.",
    pre: `${eyebrow}: ${pct} % de descuento en tu próximo calendario`,
  };
  const html = lastcall(SITE, d);
  const text = `${eyebrow}: ${pct} % de descuento en tu próximo calendario.\n\nTu descuento termina el ${endDate}. ${usd(price)} → ${usd(Number(cp.final))}. Un solo pago, sin suscripción.\n\nCrear otro calendario: ${link}\n\nRecibes este correo porque aceptaste recibir novedades y promociones de Lazo. Puedes retirarlo en ${SITE}/perfil`;

  const { data: users } = await sb.from("profiles").select("user_id").eq("marketing_consent", true);
  const transport = nodemailer.createTransport({ host: SMTP_HOST, port: SMTP_PORT, secure: SMTP_PORT === 465, auth: { user: smtpUser, pass: smtpPass } });

  let sent = 0, skipped = 0, failed = 0;
  for (const u of users ?? []) {
    try {
      const got = await sb.auth.admin.getUserById(u.user_id);
      const to = got.data?.user?.email;
      if (!to) { skipped++; continue; }
      const { error: claimErr } = await sb.from("promo_emails").insert({ user_id: u.user_id, campaign });
      if (claimErr) { skipped++; continue; } // ya se le envió (o no se pudo reservar)
      try {
        await transport.sendMail({ from: `"${FROM_NAME}" <${FROM_EMAIL}>`, to, subject, html, text });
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
