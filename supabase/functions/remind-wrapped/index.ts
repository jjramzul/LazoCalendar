// @ts-nocheck
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6";

// Recordatorio de Wrapped sin terminar: avisa UNA vez (por borrador) a quien dejó un Wrapped sin pagar
// y aceptó recibir promociones (profiles.marketing_consent). RPC wraps_to_remind decide a quién;
// tabla wrap_reminders evita repetir. Solo de día en Colombia.
// Body: { force?: true, dry?: true, test_to?: "correo" }  -> test_to manda UNA muestra a ese correo y no marca a nadie.
// Para enviar de verdad desde pg_cron hay que mandar { "live": true } (por seguridad, sin eso solo cuenta).

const SITE = Deno.env.get("SITE_URL") ?? "https://tulazo.me";
const FROM_EMAIL = Deno.env.get("MAIL_FROM_EMAIL") ?? "notifications@billiapp.co";
const FROM_NAME = Deno.env.get("MAIL_FROM_NAME") ?? "Lazo";
const SMTP_HOST = Deno.env.get("SMTP_HOST") ?? "smtp-relay.brevo.com";
const SMTP_PORT = Number(Deno.env.get("SMTP_PORT") ?? "587");
const SUPPORT = "contacto@tulazo.me";
const TEST_ADDRESS = "jjramzul@gmail.com";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
// Color de fondo de cada estilo (el "red" de src/lib/emailPalettes.json). Sus imágenes están en /email/<estilo>; las de Navidad, en /email.
const REDS = { "navidad": "#c1121f", "clasico": "#c1121f", "ano-nuevo": "#c1121f", "san-valentin": "#bd1029", "dia-madre": "#bd1029", "dia-padre": "#8c1c30", "halloween": "#b34d0c", "cumpleanos": "#c42f5b" };
const F = "'Baloo 2','Trebuchet MS',Arial,Helvetica,sans-serif";
function html(link, theme) {
  const RED = REDS[theme];
  const dir = `${SITE}/email/${theme === "navidad" ? "" : `${theme}/`}`;
  const redRow = (inner) => `<tr><td bgcolor="${RED}" background="${dir}bg-red.png" align="center" style="background-color:${RED};background-image:url(${dir}bg-red.png);padding:0">${inner}</td></tr>`;
  const img = (file, alt, href) => {
    const t = `<img src="${dir}${file}" width="600" alt="${esc(alt)}" style="display:block;width:100%;max-width:600px;height:auto;border:0">`;
    return redRow(href ? `<a href="${esc(href)}" style="text-decoration:none">${t}</a>` : t);
  };
  const rows = [
    img("top-red.jpg", "Lazo", SITE),
    img("h-wrapremind.png", "Tu Wrapped sigue esperando"),
    img("body-wrapremind.png", "Ya la tenías armada. Termínala y entrégasela a esa persona como un Wrapped de ustedes."),
    img("btn-wrapremind.png", "Terminar mi Wrapped", link),
    img("note-wrapremind.png", "Pago único, sin suscripción. Tu borrador está guardado."),
    `<tr><td bgcolor="#ffffff" align="center" style="background-color:#ffffff;background-image:linear-gradient(#ffffff,#ffffff);padding:20px 24px"><div style="font-family:${F};font-size:12px;line-height:1.6;color:#7a5a5c">Recibes este aviso porque aceptaste recibir novedades de Lazo y dejaste un Wrapped sin terminar.<br>Lazo · <a href="${SITE}" style="color:${RED};font-weight:700;text-decoration:none">tulazo.me</a> · Medellín, Colombia</div></td></tr>`,
  ];
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"></head>
<body bgcolor="#e4e9ee" style="margin:0;padding:0;background-color:#e4e9ee;background-image:linear-gradient(#e4e9ee,#e4e9ee)">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#e4e9ee">Tu borrador está guardado. Termínalo cuando quieras.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#e4e9ee" style="background-color:#e4e9ee"><tr><td align="center" style="padding:20px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;border-radius:24px;overflow:hidden">
${rows.join("\n")}
</table></td></tr></table></body></html>`;
}

// El Wrapped no tiene estilo propio: usa el estilo activo de la app (Admin, Estilos).
async function activeTheme(sb) {
  try {
    const { data } = await sb.rpc("active_theme");
    return Object.hasOwn(REDS, data ?? "") ? data : "navidad";
  } catch {
    return "navidad";
  }
}

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const body = await req.json().catch(() => ({}));
  const force = body?.force === true;
  const live = body?.live === true;
  const testTo = typeof body?.test_to === "string" ? body.test_to.trim().toLowerCase() : "";

  const smtpUser = Deno.env.get("SMTP_USER");
  const smtpPass = Deno.env.get("SMTP_PASS");
  const transport = smtpUser && smtpPass
    ? nodemailer.createTransport({ host: SMTP_HOST, port: SMTP_PORT, secure: SMTP_PORT === 465, auth: { user: smtpUser, pass: smtpPass } })
    : null;

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  const text = (link) => `Tu Wrapped sigue esperando.\n\nYa tenías tu historia casi lista. Termínala y entrégasela a esa persona como un Wrapped de ustedes.\n\nPago único, sin suscripción. Tu borrador está guardado.\n\nTerminar mi Wrapped: ${link}\n\nRecibes este aviso porque aceptaste recibir novedades de Lazo. Lazo · tulazo.me · Medellín, Colombia`;
  const send = (to, link, theme) => transport.sendMail({
    from: `"${FROM_NAME}" <${FROM_EMAIL}>`, replyTo: SUPPORT, to,
    subject: "Tu Wrapped sigue esperando", html: html(link, theme), text: text(link),
  });

  // Muestra de prueba: solo a la dirección dada, no toca a nadie más ni marca nada.
  if (testTo) {
    if (testTo !== TEST_ADDRESS) return json({ error: "test_address_only" }, 403);
    if (!transport) return json({ skipped: "no_smtp" });
    await send(testTo, `${SITE}/wrapped?utm_source=email&utm_campaign=recordatorio_wrapped`, await activeTheme(sb));
    return json({ test_sent: 1 });
  }

  // Contar o enviar de verdad solo con la clave de servicio (la anon no basta).
  const bearer = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!bearer || bearer !== Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")) return json({ error: "forbidden" }, 403);

  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "America/Bogota" }).format(new Date())) % 24;
  if (!force && (hour < 8 || hour >= 21)) return json({ skipped: "quiet_hours" });

  const { data: list, error } = await sb.rpc("wraps_to_remind");
  if (error) { console.error("wraps_to_remind", error.message); return json({ error: "query" }, 500); }
  if (!live) return json({ would_send: (list ?? []).length });
  if (!transport) return json({ skipped: "no_smtp" });

  const theme = await activeTheme(sb);
  let sent = 0;
  for (const w of (list ?? []) as any[]) {
    const u = await sb.auth.admin.getUserById(w.owner_id);
    const to = u.data?.user?.email;
    if (!to) continue;
    const { data: claimed } = await sb.from("wrap_reminders").upsert([{ wrap_id: w.wrap_id }], { onConflict: "wrap_id", ignoreDuplicates: true }).select("wrap_id");
    if (!claimed || claimed.length === 0) continue;
    try {
      await send(to, `${SITE}/wrapped/${w.wrap_id}?utm_source=email&utm_campaign=recordatorio_wrapped`, theme);
      sent++;
    } catch (e) {
      console.error("SMTP falló", String(e));
      await sb.from("wrap_reminders").delete().eq("wrap_id", w.wrap_id);
    }
  }
  return json({ sent });
});
