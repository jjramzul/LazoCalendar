// Enlaces temporales (1 h) a las fotos y medios de un Wrapped, que viven en un bucket privado.
// - El dueño (con sesión) recibe sus fotos siempre; el audio/video de la carta solo cuando ya está pagado.
// - Quien abre el enlace privado (slug) recibe todo, pero solo si el Wrapped está pagado.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const env = (k: string) => (Deno.env.get(k) ?? "").trim();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  let body: any;
  try { body = await req.json(); } catch { return json({ error: "bad_request" }); }

  const url = env("SUPABASE_URL");
  const admin = createClient(url, env("SUPABASE_SERVICE_ROLE_KEY"));

  let w: any = null;
  if (body.slug) {
    const slug = String(body.slug);
    if (slug.length < 20) return json({ error: "not_found" });
    const { data } = await admin.from("wraps").select("id,status,data").eq("slug", slug).eq("status", "pagado").maybeSingle();
    w = data;
  } else if (body.wrap_id) {
    const auth = req.headers.get("Authorization") ?? "";
    const userClient = createClient(url, env("SUPABASE_ANON_KEY"), { global: { headers: { Authorization: auth } } });
    const { data: u } = await userClient.auth.getUser();
    if (!u?.user) return json({ error: "auth_required" });
    const { data } = await admin.from("wraps").select("id,status,data").eq("id", String(body.wrap_id)).eq("owner_id", u.user.id).maybeSingle();
    w = data;
  } else {
    return json({ error: "bad_request" });
  }
  if (!w) return json({ error: "not_found" });

  const d = w.data ?? {};
  const paid = w.status === "pagado";
  const paths: string[] = [];
  const add = (p: unknown) => { if (typeof p === "string" && p.startsWith(`${w.id}/`) && !paths.includes(p)) paths.push(p); };
  add(d.photoPath);
  for (const m of Array.isArray(d.moments) ? d.moments : []) add(m?.path);
  for (const b of Array.isArray(d.blocks) ? d.blocks : []) if (b?.type === "photo") add(b?.path);
  if (paid) add(d.letter?.media?.path);
  if (!paths.length) return json({ urls: {} });

  const { data: signed, error } = await admin.storage.from("wraps").createSignedUrls(paths.slice(0, 40), 3600);
  if (error || !signed) return json({ error: "server" });
  const urls: Record<string, string> = {};
  for (const s of signed) if (s.path && s.signedUrl) urls[s.path] = s.signedUrl;
  return json({ urls });
});
