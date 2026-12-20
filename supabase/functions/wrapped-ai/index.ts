// "Escribir con IA": redacta una frase corta y bonita para una pantalla del Wrapped a partir de cifras.
// Privacidad: solo recibe números y datos sueltos (nombres, mes, apodos). Nunca el chat ni textos íntimos.
// Solo con sesión iniciada y con tope de usos por día. La carta nunca la escribe la IA.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const env = (k: string) => (Deno.env.get(k) ?? "").trim();

const DAILY_LIMIT = 30;
const MODEL = "claude-haiku-5-5";
const SECTIONS: Record<string, string> = {
  numbers: "la pantalla de números (mensajes, días seguidos, etc.)",
  talk: "la pantalla de cómo se hablan (apodos, emojis, «te amo», «te extraño»)",
  day: "la pantalla del día en que más hablaron",
  summary: "el cierre del año",
};

const clean = (v: unknown, n: number) => String(v ?? "").replace(/[\r\n]+/g, " ").slice(0, n);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  let body: any;
  try { body = await req.json(); } catch { return json({ error: "bad_request" }); }

  const url = env("SUPABASE_URL");
  const userClient = createClient(url, env("SUPABASE_ANON_KEY"), { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data: u } = await userClient.auth.getUser();
  if (!u?.user) return json({ error: "auth_required" });

  const section = String(body.section ?? "");
  if (!SECTIONS[section]) return json({ error: "bad_request" });

  // Solo datos sueltos y cortos: se recortan para que no pasen textos largos o íntimos.
  const facts = body.facts && typeof body.facts === "object" ? body.facts : {};
  const lines: string[] = [];
  for (const [k, v] of Object.entries(facts).slice(0, 14)) {
    const val = Array.isArray(v) ? v.slice(0, 6).map((x) => clean(x, 24)).join(", ") : clean(v, 40);
    if (val) lines.push(`- ${clean(k, 30)}: ${val}`);
  }
  if (!lines.length) return json({ error: "bad_request" });
  const names = Array.isArray(body.names) ? body.names.slice(0, 2).map((x: unknown) => clean(x, 24)).join(" y ") : "";

  const admin = createClient(url, env("SUPABASE_SERVICE_ROLE_KEY"));
  const { data: ok, error: hitErr } = await admin.rpc("wrap_ai_hit", { p_user: u.user.id, p_limit: DAILY_LIMIT });
  if (hitErr) return json({ error: "server" });
  if (!ok) return json({ error: "too_many" });

  const key = env("ANTHROPIC_API_KEY");
  if (!key) return json({ error: "not_configured" });

  const system =
    "Escribes una sola frase corta (máximo 140 caracteres) para una pantalla de un Wrapped de WhatsApp entre dos personas que se quieren. " +
    "Español cercano, tuteando (tú), cálido y con un toque de humor suave. Usa solo los datos dados; no inventes cifras ni hechos. " +
    "Sin comillas, sin hashtags, máximo un emoji. Responde solo con la frase.";
  const prompt = `Pantalla: ${SECTIONS[section]}.${names ? `\nPersonas: ${names}.` : ""}\nDatos:\n${lines.join("\n")}`;

  let r: Response;
  try {
    r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL, max_tokens: 120, system, messages: [{ role: "user", content: prompt }] }),
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    return json({ error: "ai_unavailable" });
  }
  if (!r.ok) {
    console.error("anthropic", r.status, (await r.text()).slice(0, 300));
    return json({ error: r.status === 401 ? "not_configured" : "ai_unavailable" });
  }
  const out = await r.json();
  const text = clean(out?.content?.find((c: any) => c.type === "text")?.text, 200).trim().replace(/^["«]|["»]$/g, "");
  if (!text) return json({ error: "ai_unavailable" });
  return json({ text: text.slice(0, 160) });
});
