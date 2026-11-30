// Webhook de Wompi (transaction.updated). Verifica la firma, confirma la transacción con la API
// y entrega el cupo una sola vez. Siempre responde 200 salvo firma inválida.
import { createClient } from "npm:@supabase/supabase-js@2";

const env = (k: string) => (Deno.env.get(k) ?? "").trim();
const PUB = env("WOMPI_PUBLIC_KEY");
const IS_TEST = PUB.startsWith("pub_test_");
const BASE = IS_TEST ? "https://sandbox.wompi.co/v1" : "https://production.wompi.co/v1";

async function sha256(s: string) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const get = (o: any, path: string) => path.split(".").reduce((a, k) => (a == null ? a : a[k]), o);

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  const secret = env("WOMPI_EVENTS_SECRET");
  const prv = env("WOMPI_PRIVATE_KEY");
  if (!secret || !prv) return new Response("not_configured", { status: 500 });

  let ev: any;
  try { ev = await req.json(); } catch { return new Response("bad", { status: 400 }); }

  const props: string[] = ev?.signature?.properties ?? [];
  const concat = props.map((p) => String(get(ev.data, p) ?? "")).join("") + String(ev.timestamp ?? "") + secret;
  const expected = await sha256(concat);
  const given = String(ev?.signature?.checksum ?? req.headers.get("X-Event-Checksum") ?? "").toLowerCase();
  if (!props.length || expected !== given) return new Response("bad_signature", { status: 400 });

  if (ev.event !== "transaction.updated") return new Response("ok");
  if ((ev.environment === "test") !== IS_TEST) return new Response("ok");

  const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
  const tx = ev.data?.transaction;
  const { data: p } = await admin.from("purchases").select("*").eq("provider_ref", String(tx?.reference ?? "")).maybeSingle();
  if (!p || p.fulfilled_at) return new Response("ok");

  // No confiamos solo en el evento: confirmamos con la API de Wompi.
  const r = await fetch(`${BASE}/transactions/${encodeURIComponent(String(tx.id))}`, { headers: { Authorization: `Bearer ${prv}` } });
  const t = (await r.json().catch(() => null))?.data;
  if (!t) return new Response("ok");

  if (t.status === "APPROVED") {
    if (t.reference === p.provider_ref && Number(t.amount_in_cents) === Number(p.cop_cents) && t.currency === "COP") {
      await admin.from("purchases").update({ provider_txn_id: t.id }).eq("id", p.id);
      await admin.rpc("fulfill_purchase", { p_id: p.id });
    } else {
      await admin.from("purchases").update({ status: "error", status_message: "mismatch" }).eq("id", p.id).is("fulfilled_at", null);
    }
  } else if (["DECLINED", "VOIDED", "ERROR"].includes(t.status)) {
    await admin.from("purchases").update({ status: String(t.status).toLowerCase(), status_message: t.status_message ?? null }).eq("id", p.id).is("fulfilled_at", null);
  }
  return new Response("ok");
});
