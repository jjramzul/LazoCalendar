// Cobro del Wrapped (tarjeta, Nequi y PSE). Función aparte de `wompi` para no tocar la compra de calendarios.
// Con tarjeta, el cliente tokeniza la tarjeta directo con Wompi (clave pública);
// aquí solo se calcula el precio en COP, se crea la transacción y se entrega el cupo cuando Wompi aprueba.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const env = (k: string) => (Deno.env.get(k) ?? "").trim();
const PUB = env("WOMPI_PUBLIC_KEY");
const PRV = env("WOMPI_PRIVATE_KEY");
const INTEGRITY = env("WOMPI_INTEGRITY_SECRET");
const IS_TEST = PUB.startsWith("pub_test_");
const BASE = IS_TEST ? "https://sandbox.wompi.co/v1" : "https://production.wompi.co/v1";

async function sha256(s: string) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function hmac(key: string, msg: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg)));
  return btoa(String.fromCharCode(...sig)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
const b64u = (s: string) => btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s: string) => atob(s.replace(/-/g, "+").replace(/_/g, "/"));
const QKEY = () => `lazo-quote:${INTEGRITY}`;

async function signQuote(p: Record<string, unknown>) {
  const body = b64u(JSON.stringify(p));
  return `${body}.${await hmac(QKEY(), body)}`;
}
async function readQuote(t: string): Promise<Record<string, any> | null> {
  const [body, sig] = String(t ?? "").split(".");
  if (!body || !sig || (await hmac(QKEY(), body)) !== sig) return null;
  try {
    const p = JSON.parse(unb64u(body));
    return Date.now() < p.exp ? p : null;
  } catch {
    return null;
  }
}

// deno-lint-ignore no-explicit-any
type Admin = any;

async function getRate(admin: Admin): Promise<number> {
  const { data: row } = await admin.from("fx_rates").select("usd_cop,fetched_at").eq("id", 1).maybeSingle();
  if (row && Date.now() - new Date(row.fetched_at).getTime() < 6 * 3600e3) return Number(row.usd_cop);
  const ok = (n: number) => n > 1000 && n < 20000;
  let rate = 0;
  let source = "";
  try {
    const r = await fetch("https://www.datos.gov.co/resource/32sa-8pi3.json?$limit=1&$order=vigenciahasta%20DESC");
    rate = Number((await r.json())?.[0]?.valor);
    source = "trm";
  } catch { /* sigue al respaldo */ }
  if (!ok(rate)) {
    try {
      const r = await fetch("https://open.er-api.com/v6/latest/USD");
      rate = Number((await r.json())?.rates?.COP);
      source = "er-api";
    } catch { /* sin respaldo */ }
  }
  if (!ok(rate)) {
    if (row) return Number(row.usd_cop);
    throw new Error("fx_unavailable");
  }
  await admin.from("fx_rates").upsert({ id: 1, usd_cop: rate, source, fetched_at: new Date().toISOString() });
  return rate;
}

async function cfg(admin: Admin, key: string, def: string) {
  const { data } = await admin.from("app_config").select("value").eq("key", key).maybeSingle();
  return data?.value ?? def;
}

// Busca una clave en cualquier nivel (la estructura de 3DS de Wompi anida estos campos).
function find(o: any, key: string): any {
  if (!o || typeof o !== "object") return undefined;
  if (key in o) return o[key];
  for (const v of Object.values(o)) {
    const r = find(v, key);
    if (r !== undefined) return r;
  }
  return undefined;
}

const FINAL_BAD = ["DECLINED", "VOIDED", "ERROR"];

async function settle(admin: Admin, p: any, txn: any): Promise<string> {
  const t = txn?.data;
  if (!t) return "PENDING";
  if (t.status === "APPROVED") {
    if (t.reference !== p.provider_ref || Number(t.amount_in_cents) !== Number(p.cop_cents) || t.currency !== "COP") {
      await admin.from("purchases").update({ status: "error", status_message: "mismatch" }).eq("id", p.id).is("fulfilled_at", null);
      return "ERROR";
    }
    await admin.rpc("fulfill_purchase", { p_id: p.id });
    return "APPROVED";
  }
  if (FINAL_BAD.includes(t.status)) {
    await admin.from("purchases")
      .update({ status: String(t.status).toLowerCase(), status_message: t.status_message ?? null })
      .eq("id", p.id).is("fulfilled_at", null);
    return t.status;
  }
  return "PENDING";
}


const SITE = env("SITE_URL") || "https://tulazo.me";
const PSE_ID_TYPES = ["CC", "CE", "NIT", "PP", "TI", "DNI", "RG", "OTHER"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  if (!PUB || !PRV || !INTEGRITY) return json({ error: "not_configured" });

  const url = env("SUPABASE_URL");
  const auth = req.headers.get("Authorization") ?? "";
  const userClient = createClient(url, env("SUPABASE_ANON_KEY"), { global: { headers: { Authorization: auth } } });
  const { data: u } = await userClient.auth.getUser();
  const user = u?.user;
  if (!user) return json({ error: "auth_required" });
  const admin = createClient(url, env("SUPABASE_SERVICE_ROLE_KEY"));

  let body: any;
  try { body = await req.json(); } catch { return json({ error: "bad_request" }); }

  try {
    // ---------- Cotización ----------
    if (body.action === "quote") {
      const wrapId = String(body.wrap_id ?? "");
      const coupon = String(body.coupon ?? "").slice(0, 40);
      const { data: q, error } = await userClient.rpc("wrap_quote", { p_id: wrapId, p_coupon: coupon || null });
      if (error || !q) return json({ error: "network" });
      if (q.error) return json({ error: q.error, price: q.price });

      // Cupón del 100 %: no hay nada que cobrar; el cliente llama a wrap_buy_free.
      if (q.final === 0) return json({ ...q, cop: 0, rate: 0, test: IS_TEST });

      const rate = await getRate(admin);
      const margin = Number(await cfg(admin, "fx_margin_percent", "2"));
      const pesos = Math.ceil(((q.final / 100) * rate * (1 + margin / 100)) / 100) * 100;
      const quote_token = await signQuote({ u: user.id, w: wrapId, f: q.final, c: q.coupon ?? "", cop: pesos, r: rate, exp: Date.now() + 15 * 60e3 });

      const m = await fetch(`${BASE}/merchants/${PUB}`);
      const mj = await m.json();
      const acc = mj?.data?.presigned_acceptance;
      const per = mj?.data?.presigned_personal_data_auth;
      if (!acc?.acceptance_token || !per?.acceptance_token) return json({ error: "gateway" });

      let banks: { code: string; name: string }[] = [];
      try {
        const b = await fetch(`${BASE}/pse/financial_institutions`, { headers: { Authorization: `Bearer ${PUB}` } });
        const bj = await b.json();
        banks = (bj?.data ?? [])
          .map((x: any) => ({ code: String(x.financial_institution_code), name: String(x.financial_institution_name) }))
          .filter((x: any) => x.code !== "0");
      } catch { /* PSE queda sin bancos; la tarjeta y Nequi siguen */ }

      return json({
        ...q, cop: pesos, rate, quote_token, test: IS_TEST, public_key: PUB, base: BASE, banks,
        wompi: {
          acceptance_token: acc.acceptance_token, terms_url: acc.permalink,
          accept_personal_auth: per.acceptance_token, privacy_url: per.permalink,
        },
      });
    }

    // ---------- Cobro ----------
    if (body.action === "pay") {
      const qt = await readQuote(body.quote_token);
      if (!qt || qt.u !== user.id || !qt.w) return json({ error: "quote_expired" });
      if (!body.acceptance_token || !body.accept_personal_auth) return json({ error: "bad_request" });
      const method = String(body.method ?? "card");

      // Revalidar precio y que el Wrapped siga sin pagar
      const { data: q } = await userClient.rpc("wrap_quote", { p_id: qt.w, p_coupon: qt.c || null });
      if (!q || q.error || q.final !== qt.f || q.final <= 0) return json({ error: "quote_expired" });

      const since = new Date(Date.now() - 10 * 60e3).toISOString();
      const { count } = await admin.from("purchases").select("id", { count: "exact", head: true })
        .eq("user_id", user.id).eq("status", "pending").gte("created_at", since);
      if ((count ?? 0) >= 5) return json({ error: "too_many" });

      let pm: Record<string, unknown>;
      if (method === "card") {
        if (!body.card_token) return json({ error: "bad_request" });
        pm = { type: "CARD", token: String(body.card_token), installments: 1 };
      } else if (method === "nequi") {
        const phone = String(body.phone ?? "").replace(/\D/g, "");
        if (!/^3\d{9}$/.test(phone)) return json({ error: "bad_phone" });
        pm = { type: "NEQUI", phone_number: phone };
      } else if (method === "pse") {
        const idType = String(body.legal_id_type ?? "CC");
        const idNum = String(body.legal_id ?? "").replace(/\s/g, "");
        if (!PSE_ID_TYPES.includes(idType) || !/^[A-Za-z0-9-]{4,20}$/.test(idNum)) return json({ error: "bad_legal_id" });
        if (!body.bank) return json({ error: "bad_request" });
        pm = {
          type: "PSE",
          user_type: Number(body.user_type) === 1 ? 1 : 0,
          user_legal_id_type: idType,
          user_legal_id: idNum,
          financial_institution_code: String(body.bank),
          payment_description: "Wrapped 2026 - Lazo",
        };
      } else {
        return json({ error: "bad_request" });
      }

      const id = crypto.randomUUID();
      const reference = `LAZO-${id}`;
      const amount = Number(qt.cop) * 100;
      const ins = await admin.from("purchases").insert({
        id, user_id: user.id, kind: "wrapped", wrap_id: qt.w, price_cents: q.price, percent: q.percent, coupon_code: qt.c || null,
        paid_cents: q.final, status: "pending", simulated: false, currency: "USD", provider: "wompi",
        provider_ref: reference, cop_cents: amount, fx_rate: qt.r,
      });
      if (ins.error) return json({ error: "network" });

      const bi = body.browser_info ?? {};
      const use3ds = method === "card" && (await cfg(admin, "wompi_3ds", "true")) === "true";
      const txBody: Record<string, unknown> = {
        acceptance_token: body.acceptance_token,
        accept_personal_auth: body.accept_personal_auth,
        amount_in_cents: amount,
        currency: "COP",
        customer_email: user.email,
        reference,
        signature: await sha256(`${reference}${amount}COP${INTEGRITY}`),
        payment_method: pm,
        customer_data: { full_name: String(body.holder ?? "").slice(0, 80), phone_number: String(body.phone ?? "").replace(/\D/g, "") || undefined },
      };
      if (method === "pse") txBody.redirect_url = `${SITE}/wrapped/${qt.w}?pago=${id}`;
      if (use3ds) {
        txBody.is_three_ds = true;
        (txBody.customer_data as any).browser_info = {
          browser_color_depth: String(bi.color_depth ?? "24"),
          browser_screen_height: String(bi.screen_height ?? "800"),
          browser_screen_width: String(bi.screen_width ?? "400"),
          browser_language: String(bi.language ?? "es-CO"),
          browser_user_agent: String(bi.user_agent ?? "").slice(0, 400),
          browser_tz: String(bi.tz ?? "300"),
        };
        if (IS_TEST) txBody.three_ds_auth_type = env("WOMPI_3DS_TEST_TYPE") || "no_challenge_success";
      }

      const r = await fetch(`${BASE}/transactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${PRV}` },
        body: JSON.stringify(txBody),
      });
      const tj = await r.json().catch(() => ({}));
      if (!r.ok || !tj?.data?.id) {
        const msg = JSON.stringify(tj?.error ?? tj).slice(0, 380);
        await admin.from("purchases").update({ status: "error", status_message: msg }).eq("id", id);
        return json({ error: /acceptance/i.test(msg) ? "quote_expired" : "gateway", message: msg });
      }
      await admin.from("purchases").update({ provider_txn_id: tj.data.id }).eq("id", id);
      return json({ purchase_id: id, status: tj.data.status });
    }

    // ---------- Estado (el cliente lo consulta cada pocos segundos) ----------
    if (body.action === "status") {
      const { data: p } = await admin.from("purchases").select("*").eq("id", String(body.purchase_id ?? "")).eq("user_id", user.id).eq("kind", "wrapped").maybeSingle();
      if (!p) return json({ error: "not_found" });
      if (p.fulfilled_at) return json({ status: "APPROVED" });
      if (p.status !== "pending") return json({ status: String(p.status).toUpperCase(), message: p.status_message });
      if (!p.provider_txn_id) return json({ status: "PENDING" });

      const r = await fetch(`${BASE}/transactions/${p.provider_txn_id}`, { headers: { Authorization: `Bearer ${PRV}` } });
      const tj = await r.json().catch(() => null);
      const status = await settle(admin, p, tj);
      const extra = tj?.data?.payment_method?.extra;
      const step = find(extra, "current_step");
      const stepStatus = find(extra, "current_step_status");
      const html = step === "CHALLENGE" && stepStatus === "PENDING" ? find(extra, "three_ds_method_data") : undefined;
      const bank_url = status === "PENDING" ? find(extra, "async_payment_url") : undefined;
      return json({ status, message: tj?.data?.status_message ?? null, challenge_html: html ?? null, bank_url: bank_url ?? null });
    }

    return json({ error: "bad_request" });
  } catch (e) {
    return json({ error: e instanceof Error && e.message === "fx_unavailable" ? "fx" : "server" });
  }
});
