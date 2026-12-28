// @ts-nocheck
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6";

// Correo promocional del Wrapped. Solo a quienes activaron las promociones (profiles.marketing_consent).
// Un correo por persona y por campaña como máximo (tabla promo_sends): llamarla dos veces no repite envíos.
const CAMPAIGN = "wrapped_2026_promo";
const S = "https://tulazo.me";
const FROM_EMAIL = Deno.env.get("MAIL_FROM_EMAIL") ?? "notifications@billiapp.co";
const FROM_NAME = Deno.env.get("MAIL_FROM_NAME") ?? "Lazo";
const SMTP_HOST = Deno.env.get("SMTP_HOST") ?? "smtp-relay.brevo.com";
const SMTP_PORT = Number(Deno.env.get("SMTP_PORT") ?? "587");

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const C = { white: "#ffffff", muted: "#7a5a5c", outer: "#e4e9ee" };
const bgs = (c) => `background-color:${c};background-image:linear-gradient(${c},${c})`;
const F = "'Baloo 2','Trebuchet MS',Arial,Helvetica,sans-serif";
const U = "?utm_source=email&utm_campaign=wrapped_promo";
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
const picFor = (theme) => (file, alt, href) => { const t = `<img src="${S}/email/${dirOf(theme)}${file}" width="600" alt="${esc(alt)}" style="display:block;width:100%;max-width:600px;height:auto;border:0">`; return `<tr><td bgcolor="${REDS[theme]}" style="padding:0;line-height:0;font-size:0">${href ? `<a href="${esc(href)}" style="text-decoration:none">${t}</a>` : t}</td></tr>`; };
const foot = (t) => `<tr><td bgcolor="${C.white}" align="center" style="${bgs(C.white)};padding:20px 24px"><div style="font-family:${F};font-size:12px;line-height:1.6;color:${C.muted}">${t}<br>Lazo · Medellín, Colombia</div></td></tr>`;

function build(theme) {
const pic = picFor(theme);
const rows = [
  pic("top-red.jpg", "Lazo", S + U),
  pic("h-wrapped.png", "Nuestro año juntos"),
  pic("body-wrapped.png", "Todo lo que se dijeron este año se queda guardado en un chat. Conviértelo en una historia: cada «te amo», cada risa, cada recuerdo. Y regálasela a esa persona especial para que lo sienta. Sube tu chat de WhatsApp, cuéntala a tu manera y mira cómo la recibe."),
  pic("btn-wrapped.png", "Crear nuestro Wrapped", `${S}/wrapped${U}`),
  foot(`Recibes este correo porque activaste las promociones en tulazo.me.<br>Puedes desactivarlas en <a href="${S}/perfil" style="color:${REDS[theme]};font-weight:700;text-decoration:none">tu perfil</a>.`),
];

const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>Nuestro año juntos</title></head>
<body bgcolor="${C.outer}" style="margin:0;padding:0;${bgs(C.outer)}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.outer}">Cada «te amo», cada risa, cada recuerdo de este año. Regálasela.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.outer}" style="background-color:${C.outer}"><tr><td align="center" style="padding:20px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;border-radius:24px;overflow:hidden">
${rows.join("\n")}
</table></td></tr></table></body></html>`;
return html;
}

const text = `Nuestro año juntos\n\nTodo lo que se dijeron este año se queda guardado en un chat. Conviértelo en una historia: cada «te amo», cada risa, cada recuerdo. Y regálasela a esa persona especial para que lo sienta.\n\n1. Sube tu chat de WhatsApp. Se lee en tu teléfono; tu chat nunca se sube a Lazo.\n2. Cuéntala a tu manera: fotos, una canción y una carta tuya.\n3. Mira cómo la recibe: vista previa gratis y enlace privado.\n\nCrear nuestro Wrapped: ${S}/wrapped${U}\n\nRecibes este correo porque activaste las promociones en tulazo.me. Puedes desactivarlas en tu perfil: ${S}/perfil`;

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });

Deno.serve(async () => {
  const user = Deno.env.get("SMTP_USER"), pass = Deno.env.get("SMTP_PASS");
  if (!user || !pass) return json({ error: "no_smtp" }, 500);
  const sb = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  const { data: list, error } = await sb.rpc("promo_recipients");
  if (error) return json({ error: "recipients" }, 500);
  const t = nodemailer.createTransport({ host: SMTP_HOST, port: SMTP_PORT, secure: SMTP_PORT === 465, auth: { user, pass } });
  const html = build(await activeTheme(sb));
  let sent = 0, skipped = 0, failed = 0;
  for (const r of list ?? []) {
    const email = String(r.email).trim().toLowerCase();
    const { data: claimed } = await sb.from("promo_sends").upsert({ campaign: CAMPAIGN, email }, { onConflict: "campaign,email", ignoreDuplicates: true }).select("email");
    if (!claimed || claimed.length === 0) { skipped++; continue; }
    try {
      await t.sendMail({ from: `"${FROM_NAME}" <${FROM_EMAIL}>`, replyTo: "contacto@tulazo.me", to: email, subject: "Nuestro año juntos, en una historia", html, text });
      sent++;
    } catch (e) {
      failed++;
      console.error("SMTP falló", String(e));
      await sb.from("promo_sends").delete().eq("campaign", CAMPAIGN).eq("email", email);
    }
  }
  return json({ total: (list ?? []).length, sent, skipped, failed });
});
