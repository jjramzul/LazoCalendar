"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import styles from "./Admin.module.css";
import AdminThemes from "./AdminThemes";

type Promo = {
  id: string; name: string; percent: number; starts_at: string; ends_at: string;
  lastcall_email: boolean; status: "active" | "scheduled" | "ended"; emails_sent: number;
};
type Coupon = {
  code: string; percent: number; max_uses: number | null; uses: number; active: boolean; expires_at: string | null;
  status: "live" | "off" | "expired" | "exhausted";
};
type Metrics = {
  users: number; users_marketing: number; calendars: number;
  paid: { n: number; cents: number }; paid_all: { n: number; cents: number };
  by_promo: { name: string; percent: number; starts_at: string; ends_at: string; n: number; cents: number }[];
  events: { event: string; place: string | null; tpl: string | null; n: number; users: number }[];
  emails: { campaign: string; n: number }[];
};

const usd = (c: number) => `US$${(c / 100).toFixed(2)}`;
const CSTATUS: Record<Coupon["status"], string> = { live: "Activo", off: "Apagado", expired: "Vencido", exhausted: "Agotado" };
const STATUS: Record<Promo["status"], string> = { active: "Activa", scheduled: "Programada", ended: "Terminada" };
const ERR: Record<string, string> = {
  forbidden: "No tienes permiso.", bad_name: "Ponle un nombre (máx. 60 caracteres).", bad_percent: "El porcentaje debe estar entre 1 y 90.",
  bad_code: "El código debe tener 3 a 20 caracteres: letras, números, guion o guion bajo.", exists: "Ya existe un cupón con ese código.",
  bad_uses: "Los usos máximos deben ser 1 o más (o déjalo vacío para ilimitado).", uses_below_used: "Los usos máximos no pueden ser menores a los ya usados.",
  bad_price: "El precio debe estar entre US$1 y US$100.", bad_dates: "La fecha de fin debe ser posterior al inicio.", already_ended: "Esa promoción ya terminó.", not_found: "No se encontró la promoción.",
};

// Todas las fechas del panel son hora de Colombia (UTC-5, sin horario de verano).
function toLocal(iso: string): string {
  return new Date(iso).toLocaleString("sv-SE", { timeZone: "America/Bogota" }).replace(" ", "T").slice(0, 16);
}
function fromLocal(v: string): string {
  return new Date(`${v}:00-05:00`).toISOString();
}
function fmt(iso: string): string {
  return new Date(iso).toLocaleString("es-CO", { timeZone: "America/Bogota", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}
function lastDay(start: string, days: number): string {
  const [y, m, d] = start.slice(0, 10).split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days - 1));
  return `${t.toISOString().slice(0, 10)}T23:59`;
}
function left(iso: string, now: number): string {
  const ms = new Date(iso).getTime() - now;
  const h = Math.max(0, Math.floor(ms / 36e5));
  return h >= 48 ? `${Math.floor(h / 24)} días` : h >= 1 ? `${h} h` : "menos de 1 h";
}

function PromoForm({ promo, price, onDone, onCancel }: { promo: Promo | null; price: number; onDone: () => void; onCancel: () => void }) {
  const [name, setName] = useState(promo?.name ?? "");
  const [percent, setPercent] = useState(String(promo?.percent ?? 20));
  const [starts, setStarts] = useState(() => (promo ? toLocal(promo.starts_at) : toLocal(new Date().toISOString())));
  const [ends, setEnds] = useState(() => (promo ? toLocal(promo.ends_at) : lastDay(toLocal(new Date().toISOString()), 7)));
  const [lastcall, setLastcall] = useState(promo?.lastcall_email ?? true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const pct = Number(percent);
  const valid = pct >= 1 && pct <= 90;
  const final = valid && price ? Math.round((price * (100 - pct)) / 100) : 0;

  async function save() {
    setErr("");
    if (!starts || !ends) { setErr("Completa las fechas."); return; }
    setBusy(true);
    const { data, error } = await supabase.rpc("admin_save_promo", {
      p_id: promo?.id ?? null, p_name: name, p_percent: pct,
      p_starts: fromLocal(starts), p_ends: fromLocal(ends), p_lastcall: lastcall,
    });
    setBusy(false);
    if (error) { setErr(error.message); return; }
    const e = (data as { error?: string } | null)?.error;
    if (e) { setErr(ERR[e] ?? e); return; }
    onDone();
  }

  return (
    <>
      <div className={styles.sec}><h2 className={styles.h2}>{promo ? "Editar promoción" : "Nueva promoción"}</h2></div>
      <div className={styles.form}>
        <label className={styles.field}>
          <span>Nombre (lo ve el cliente)</span>
          <input type="text" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Ej. Promo San Valentín" />
        </label>

        <div className={styles.field}>
          <span>Descuento</span>
          <div className={styles.opts}>
            {[10, 15, 20, 25, 30, 50].map((v) => (
              <button key={v} type="button" className={`${styles.opt} ${pct === v ? styles.optOn : ""}`} onClick={() => setPercent(String(v))}>{v} %</button>
            ))}
          </div>
          <input type="number" min={1} max={90} value={percent} onChange={(e) => setPercent(e.target.value)} aria-label="Porcentaje de descuento" />
          {price > 0 && (
            <div className={styles.preview}>
              {valid ? <>Precio normal <s>{usd(price)}</s> → <b>{usd(final)}</b></> : "Ingresa un porcentaje entre 1 y 90."}
            </div>
          )}
        </div>

        <div className={styles.two}>
          <label className={styles.field}>
            <span>Empieza</span>
            <input type="datetime-local" value={starts} onChange={(e) => setStarts(e.target.value)} />
          </label>
          <label className={styles.field}>
            <span>Termina</span>
            <input type="datetime-local" value={ends} onChange={(e) => setEnds(e.target.value)} />
          </label>
        </div>
        <div className={styles.field}>
          <div className={styles.opts}>
            {[3, 7, 14, 30].map((d) => (
              <button key={d} type="button" className={styles.opt} onClick={() => setEnds(lastDay(starts, d))}>{d} días</button>
            ))}
          </div>
          <div className={styles.hint}>Hora de Colombia. Los botones fijan el fin a las 11:59 p. m. del último día.</div>
        </div>

        <label className={styles.tog}>
          <input type="checkbox" checked={lastcall} onChange={(e) => setLastcall(e.target.checked)} />
          <span className={styles.sw} aria-hidden="true" />
          <span>
            <b>Correo de último llamado</b>
            <span className={styles.hint}>Sale solo, 9:00 a. m., en las últimas ~80 h. Una vez por persona y solo a quienes aceptaron promos. Si hay varias promos a la vez, gana la de mayor %.</span>
          </span>
        </label>

        {err && <div className={styles.err} role="alert">{err}</div>}
        <div className={styles.foot}>
          <button className={styles.ghost} disabled={busy} onClick={onCancel}>Cancelar</button>
          <button className={styles.btn} disabled={busy || !valid} onClick={save}>{busy ? "Guardando…" : promo ? "Guardar cambios" : "Crear promoción"}</button>
        </div>
      </div>
    </>
  );
}

const PLACE_LABEL: Record<string, string> = {
  creado: "Justo después de crear un calendario",
  completo: "En el panel, con todos los regalos listos",
  perfil: "En Mi perfil",
};
const WHO_LABEL: Record<string, string> = {
  mama: "mamá", papa: "papá", pareja: "pareja", amigo: "un amigo", hermano: "un hermano", hijo: "un hijo",
};

/** Traduce los eventos internos (view, chip, banner_view…) a frases que se entienden. */
function eventLabel(e: { event: string; place: string | null; tpl: string | null }): { what: string; where: string } {
  const where = e.place ? PLACE_LABEL[e.place] ?? e.place : "";
  switch (e.event) {
    case "view": return { what: "Vieron la tarjeta “¿Para quién más?”", where };
    case "chip": return { what: `Tocaron “${WHO_LABEL[e.tpl ?? ""] ?? e.tpl ?? "una opción"}” en esa tarjeta`, where };
    case "preview_cta": return { what: `Pulsaron “Crear” para ${WHO_LABEL[e.tpl ?? ""] ?? "otro calendario"} (van a comprar)`, where };
    case "banner_view": return { what: "Vieron el banner de oferta", where };
    case "banner_click": return { what: "Tocaron el banner de oferta", where };
    case "banner_close": return { what: "Cerraron el banner de oferta", where };
    default: return { what: e.event, where: [where, e.tpl].filter(Boolean).join(" · ") };
  }
}

function PriceCard({ price, onChanged }: { price: number; onChanged: () => void }) {
  const [edit, setEdit] = useState(false);
  const [val, setVal] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function save() {
    setErr("");
    const cents = Math.round(Number(val.replace(",", ".")) * 100);
    if (!Number.isFinite(cents) || cents < 100 || cents > 10000) { setErr(ERR.bad_price); return; }
    if (cents === price) { setEdit(false); return; }
    if (!window.confirm(`Cambiar el precio base de ${usd(price)} a ${usd(cents)}. Aplica ya a nuevas compras. ¿Seguro?`)) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("admin_set_price", { p_cents: cents });
    setBusy(false);
    const e = error?.message ?? (data as { error?: string } | null)?.error;
    if (e) { setErr(ERR[e] ?? e); return; }
    setEdit(false);
    onChanged();
  }

  return (
    <div className={styles.priceCard}>
      <div className={styles.priceRow}>
        <div>
          <div className={styles.priceLbl}>Precio base por calendario</div>
          <div className={styles.priceBig}>{price ? usd(price) : "…"}</div>
        </div>
        {!edit && <button className={styles.ghost} style={{ height: 40, fontSize: 14 }} onClick={() => { setVal((price / 100).toFixed(2)); setErr(""); setEdit(true); }}>Cambiar</button>}
      </div>
      {edit && (
        <div className={styles.priceEdit}>
          <label className={styles.field}>
            <span>Nuevo precio en dólares</span>
            <input type="text" inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} placeholder="6.99" />
          </label>
          <div className={styles.hint}>Aplica ya a nuevas compras, a las promos y a los cupones (se calculan sobre este precio). Las compras anteriores no cambian. Rango: US$1 a US$100.</div>
          {err && <div className={styles.err} role="alert">{err}</div>}
          <div className={styles.foot}>
            <button className={styles.ghost} disabled={busy} onClick={() => setEdit(false)}>Cancelar</button>
            <button className={styles.btn} disabled={busy} onClick={save}>{busy ? "Guardando…" : "Guardar precio"}</button>
          </div>
        </div>
      )}
    </div>
  );
}

function CouponForm({ coupon, price, onDone, onCancel }: { coupon: Coupon | null; price: number; onDone: () => void; onCancel: () => void }) {
  const [code, setCode] = useState(coupon?.code ?? "");
  const [percent, setPercent] = useState(String(coupon?.percent ?? 20));
  const [maxUses, setMaxUses] = useState(coupon?.max_uses ? String(coupon.max_uses) : "");
  const [expires, setExpires] = useState(coupon?.expires_at ? toLocal(coupon.expires_at) : "");
  const [active, setActive] = useState(coupon?.active ?? true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const pct = Number(percent);
  const valid = pct >= 1 && pct <= 100;
  const final = valid && price ? Math.round((price * (100 - pct)) / 100) : 0;

  async function save() {
    setErr("");
    setBusy(true);
    const { data, error } = await supabase.rpc("admin_save_coupon", {
      p_code: code, p_percent: pct, p_max_uses: maxUses.trim() ? Number(maxUses) : null,
      p_expires: expires ? fromLocal(expires) : null, p_active: active, p_new: !coupon,
    });
    setBusy(false);
    const e = error?.message ?? (data as { error?: string } | null)?.error;
    if (e) { setErr(ERR[e] ?? e); return; }
    onDone();
  }

  return (
    <>
      <div className={styles.sec}><h2 className={styles.h2}>{coupon ? "Editar cupón" : "Nuevo cupón"}</h2></div>
      <div className={styles.form}>
        <label className={styles.field}>
          <span>Código</span>
          <input type="text" value={code} disabled={!!coupon} maxLength={20} autoCapitalize="characters" onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s/g, ""))} placeholder="AMIGOS20" />
        </label>
        <div className={styles.field}>
          <span>Descuento</span>
          <div className={styles.opts}>
            {[10, 20, 30, 50, 100].map((v) => (
              <button key={v} type="button" className={`${styles.opt} ${pct === v ? styles.optOn : ""}`} onClick={() => setPercent(String(v))}>{v} %</button>
            ))}
          </div>
          <input type="number" min={1} max={100} value={percent} onChange={(e) => setPercent(e.target.value)} aria-label="Porcentaje de descuento" />
          {price > 0 && <div className={styles.preview}>{valid ? <>Precio normal <s>{usd(price)}</s> → <b>{usd(final)}</b></> : "Ingresa un porcentaje entre 1 y 100."}</div>}
          <div className={styles.hint}>Si hay una promo activa, el cliente recibe el mayor de los dos descuentos (no se suman).</div>
        </div>
        <div className={styles.two}>
          <label className={styles.field}>
            <span>Usos máximos</span>
            <input type="number" min={1} value={maxUses} onChange={(e) => setMaxUses(e.target.value)} placeholder="Ilimitado" />
          </label>
          <label className={styles.field}>
            <span>Vence (opcional)</span>
            <input type="datetime-local" value={expires} onChange={(e) => setExpires(e.target.value)} />
          </label>
        </div>
        <div className={styles.hint}>Hora de Colombia. Deja vacío usos o vencimiento si no aplican.{coupon ? ` Ya se ha usado ${coupon.uses} ${coupon.uses === 1 ? "vez" : "veces"}.` : ""}</div>
        <label className={styles.tog}>
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
          <span className={styles.sw} aria-hidden="true" />
          <span><b>Cupón activo</b><span className={styles.hint}>Apágalo para pausarlo sin borrarlo.</span></span>
        </label>
        {err && <div className={styles.err} role="alert">{err}</div>}
        <div className={styles.foot}>
          <button className={styles.ghost} disabled={busy} onClick={onCancel}>Cancelar</button>
          <button className={styles.btn} disabled={busy || !valid || code.length < 3} onClick={save}>{busy ? "Guardando…" : coupon ? "Guardar cambios" : "Crear cupón"}</button>
        </div>
      </div>
    </>
  );
}

function Promos() {
  const [list, setList] = useState<Promo[] | null>(null);
  const [price, setPrice] = useState(0);
  const [form, setForm] = useState<Promo | "new" | null>(null);
  const [coupons, setCoupons] = useState<Coupon[] | null>(null);
  const [cform, setCform] = useState<Coupon | "new" | null>(null);
  const [msg, setMsg] = useState("");
  const [now, setNow] = useState(0);
  const [tick, setTick] = useState(0);
  const load = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let live = true;
    void supabase.rpc("admin_promos").then(({ data }) => {
      if (live) { setNow(Date.now()); setList(((data as { promos?: Promo[] } | null)?.promos) ?? []); }
    });
    void supabase.rpc("admin_coupons").then(({ data }) => {
      if (live) setCoupons(((data as { coupons?: Coupon[] } | null)?.coupons) ?? []);
    });
    void supabase.rpc("current_promo").then(({ data }) => {
      if (live) setPrice(Number((data as { price?: number } | null)?.price) || 0);
    });
    return () => { live = false; };
  }, [tick]);

  async function end(p: Promo) {
    const label = p.status === "scheduled" ? "Se cancelará y se borrará" : "Terminará ahora mismo";
    if (!window.confirm(`${label}: ${p.name}. ¿Seguro?`)) return;
    const { data } = await supabase.rpc("admin_end_promo", { p_id: p.id });
    const e = (data as { error?: string } | null)?.error;
    setMsg(e ? (ERR[e] ?? e) : "Listo.");
    load();
  }

  async function toggleCoupon(c: Coupon) {
    const { data } = await supabase.rpc("admin_save_coupon", {
      p_code: c.code, p_percent: c.percent, p_max_uses: c.max_uses, p_expires: c.expires_at, p_active: !c.active, p_new: false,
    });
    const e = (data as { error?: string } | null)?.error;
    setMsg(e ? (ERR[e] ?? e) : c.active ? "Cupón apagado." : "Cupón activado.");
    load();
  }

  if (cform) return <CouponForm coupon={cform === "new" ? null : cform} price={price} onCancel={() => setCform(null)} onDone={() => { setCform(null); setMsg("Cupón guardado."); load(); }} />;

  if (form) return <PromoForm promo={form === "new" ? null : form} price={price} onCancel={() => setForm(null)} onDone={() => { setForm(null); setMsg("Guardada."); load(); }} />;

  return (
    <>
      <PriceCard price={price} onChanged={() => { setMsg("Precio actualizado."); load(); }} />
      <div className={styles.sec}>
        <h2 className={styles.h2}>Promociones</h2>
        <button className={styles.add} onClick={() => { setMsg(""); setForm("new"); }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          Nueva
        </button>
      </div>
      {msg && <div className={styles.ok} role="status">{msg}</div>}
      {list === null && <div className={styles.meta}>Cargando…</div>}
      {list?.length === 0 && <div className={styles.empty}>Aún no hay promociones. Crea la primera con “Nueva”.</div>}
      {list?.map((p) => {
        const total = new Date(p.ends_at).getTime() - new Date(p.starts_at).getTime();
        const done = Math.min(1, Math.max(0, (now - new Date(p.starts_at).getTime()) / total));
        return (
          <div key={p.id} className={`${styles.card} ${p.status === "active" ? styles.pAct : p.status === "scheduled" ? styles.pSch : ""}`}>
            <div className={styles.promo}>
              <div className={styles.pct}>{p.percent}<small>% OFF</small></div>
              <div className={styles.body}>
                <div className={styles.top}>
                  <div className={styles.name}>{p.name}</div>
                  <span className={styles.pill}>{STATUS[p.status]}</span>
                </div>
                <div className={styles.meta}>
                  {fmt(p.starts_at)} → {fmt(p.ends_at)}
                  {p.status === "active" && <> · termina en {left(p.ends_at, now)}</>}
                </div>
                {p.status === "active" && <div className={styles.bar}><i style={{ width: `${Math.round(done * 100)}%` }} /></div>}
                <div className={styles.chips}>
                  <span className={styles.chip}>Último llamado: {p.lastcall_email ? "sí" : "no"}</span>
                  <span className={styles.chip}>{p.emails_sent} correos</span>
                </div>
                {p.status !== "ended" && (
                  <div className={styles.links}>
                    <button className={styles.link} onClick={() => { setMsg(""); setForm(p); }}>Editar</button>
                    <button className={`${styles.link} ${styles.danger}`} onClick={() => void end(p)}>{p.status === "scheduled" ? "Cancelar" : "Terminar ya"}</button>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}

      <div className={styles.sec} style={{ marginTop: 32 }}>
        <h2 className={styles.h2}>Cupones</h2>
        <button className={styles.add} onClick={() => { setMsg(""); setCform("new"); }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          Nuevo
        </button>
      </div>
      {coupons === null && <div className={styles.meta}>Cargando…</div>}
      {coupons?.length === 0 && <div className={styles.empty}>Aún no hay cupones.</div>}
      {coupons?.map((c) => (
        <div key={c.code} className={`${styles.cpCard} ${c.status === "live" ? styles.cLive : ""}`}>
          <div className={styles.top}>
            <div className={styles.code}>{c.code}</div>
            <span className={styles.pill}>{CSTATUS[c.status]}</span>
          </div>
          <div className={styles.meta}>
            {c.percent} % de descuento · {c.uses}{c.max_uses ? ` / ${c.max_uses}` : ""} {c.uses === 1 && !c.max_uses ? "uso" : "usos"}
            {c.expires_at ? ` · vence ${fmt(c.expires_at)}` : " · sin vencimiento"}
          </div>
          <div className={styles.links}>
            <button className={styles.link} onClick={() => { setMsg(""); setCform(c); }}>Editar</button>
            <button className={`${styles.link} ${c.active ? styles.danger : ""}`} onClick={() => void toggleCoupon(c)}>{c.active ? "Apagar" : "Activar"}</button>
          </div>
        </div>
      ))}
    </>
  );
}

type WrapMetrics = {
  total: number; created: number; creators: number; creators_all: number; drafts: number; paid_all: number; paid: number; paid_cohort: number;
  revenue: { n: number; cents: number }; revenue_all: { n: number; cents: number }; free: number; free_coupon?: number; tests?: number;
  content: { chat: number; photo: number; song: number; letter: number; moments: number };
  opens: number; opened_wraps: number; opens_all: number;
  by_coupon: { coupon: string; percent: number | null; n: number; cents: number }[];
  by_day: { day: string; created: number; paid: number; free?: number }[];
};

const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)} %` : "—");

type Funnel = {
  wrap_created: number; wrap_edited: number; wrap_price_view: number; wrap_price_view_users: number; wrap_paid: number; wrap_free?: number; chat_fail: number;
  cal_created: number; cal_extra_unpaid: number; cal_extra_paid: number; cal_extra_owners: number;
};

type CalType = { type: string; n: number; users: number; total: number };
const CAL_TYPE: Record<string, string> = { adviento: "Adviento", cumpleanos: "Cumpleaños", personalizado: "A tu manera", unico: "Una sola sorpresa" };

type Scope = "all" | "cal" | "wrap";
const SCOPES: [Scope, string, React.ReactNode][] = [
  ["all", "Todo", <path key="a" d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" />],
  ["cal", "Calendarios", <path key="b" d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" />],
  ["wrap", "Wrapped", <path key="c" d="M12 3l2.4 5.2 5.6.7-4.1 3.9 1 5.6L12 15.7 7.1 18.4l1-5.6L4 8.9l5.6-.7z" />],
];
const RANGES: [number, string][] = [[7, "7 días"], [30, "30 días"], [90, "90 días"], [0, "Histórico"]];

function Kpi({ big, label }: { big: React.ReactNode; label: React.ReactNode }) {
  return <div className={styles.kpi}><b>{big}</b><span>{label}</span></div>;
}
function Block({ title, empty, children }: { title: string; empty?: string; children?: React.ReactNode }) {
  return (
    <>
      <div className={styles.sec}><h2 className={styles.h2}>{title}</h2></div>
      <div className={`${styles.card} ${styles.pad}`}>
        {empty ? <div className={styles.hint} style={{ padding: "8px 0" }}>{empty}</div> : children}
      </div>
    </>
  );
}

function MetricsView() {
  const [days, setDays] = useState(30); // 0 = todo el histórico
  const [scope, setScope] = useState<Scope>("all");
  const [open, setOpen] = useState(false); // filtros plegados por defecto
  const [m, setM] = useState<Metrics | null>(null);
  const [w, setW] = useState<WrapMetrics | null>(null);
  const [fn, setFn] = useState<Funnel | null>(null);
  const [types, setTypes] = useState<CalType[] | null>(null);
  useEffect(() => {
    let live = true;
    void Promise.all([supabase.rpc("admin_metrics", { p_days: days || 36500 }), supabase.rpc("admin_wrapped_metrics", { p_days: days || 36500 }), supabase.rpc("admin_funnel", { p_days: days || 36500 }), supabase.rpc("admin_calendar_types", { p_days: days || 36500 })]).then(([a, b, c, d]) => {
      if (!live) return;
      setM(a.data as Metrics);
      setW(b.data as WrapMetrics);
      setFn((c.data as Funnel | null) && !(c.data as { error?: string }).error ? (c.data as Funnel) : null);
      setTypes(Array.isArray(d.data) ? (d.data as CalType[]) : null);
    });
    return () => { live = false; };
  }, [days]);

  const rl = days ? `en ${days} días` : "en todo el histórico";
  // admin_metrics cuenta todas las compras; los calendarios son el total menos las de Wrapped.
  const cal = m && w ? { n: m.paid.n - w.revenue.n, cents: m.paid.cents - w.revenue.cents, nAll: m.paid_all.n - w.revenue_all.n } : null;

  return (
    <>
      <div className={styles.fbar}>
        <button type="button" className={`${styles.fbtn} ${open ? styles.fbtnOn : ""}`} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
          Filtros
          <svg className={styles.fchev} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
        </button>
        <span className={styles.fsum}>{SCOPES.find(([k]) => k === scope)?.[1]} · {RANGES.find(([d]) => d === days)?.[1]}</span>
      </div>
      {open && <div className={styles.fpanel}>
      <div className={styles.scopes} role="tablist" aria-label="Qué métricas ver">
        {SCOPES.map(([k, l, icon]) => (
          <button key={k} role="tab" aria-selected={scope === k} className={`${styles.scope} ${scope === k ? styles.scopeOn : ""}`} onClick={() => setScope(k)}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icon}</svg>
            {l}
          </button>
        ))}
      </div>
      <div className={styles.period}>
        <span className={styles.periodLbl}>Periodo</span>
        <div className={styles.pseg} role="tablist" aria-label="Periodo">
          {RANGES.map(([d, l]) => (
            <button key={d} role="tab" aria-selected={days === d} className={days === d ? styles.pOn : ""} onClick={() => { setM(null); setW(null); setDays(d); }}>{l}</button>
          ))}
        </div>
      </div>
      </div>}
      {!m || !w || !cal ? <div className={styles.meta} style={{ marginTop: 14 }}>Cargando…</div> : (
        <>
          {scope === "all" && (
            <>
              <div className={styles.grid}>
                <Kpi big={usd(m.paid.cents)} label={`ingresos ${rl}`} />
                <Kpi big={m.paid.n} label={`compras ${rl}`} />
                <Kpi big={m.users} label={`cuentas · ${m.users_marketing} aceptan promos`} />
                <Kpi big={usd(m.paid_all.cents)} label={`ingresos en total · ${m.paid_all.n} compras`} />
              </div>
              <Block title="Por producto">
                <table className={styles.table}>
                  <thead><tr><th>Producto</th><th>Compras</th><th>Ingresos</th></tr></thead>
                  <tbody>
                    <tr><td>Calendarios</td><td>{cal.n}</td><td>{usd(cal.cents)}</td></tr>
                    <tr><td>Wrapped</td><td>{w.revenue.n}</td><td>{usd(w.revenue.cents)}</td></tr>
                  </tbody>
                </table>
              </Block>
              <Block title="Lo creado">
                <table className={styles.table}>
                  <thead><tr><th>Producto</th><th>{days ? `En ${days} días` : "Histórico"}</th><th>En total</th></tr></thead>
                  <tbody>
                    <tr><td>Calendarios</td><td>—</td><td>{m.calendars}</td></tr>
                    <tr><td>Wrapped</td><td>{w.created}</td><td>{w.total}</td></tr>
                  </tbody>
                </table>
              </Block>
            </>
          )}

          {scope === "cal" && (
            <>
              <div className={styles.grid}>
                <Kpi big={cal.n} label={`compras ${rl}`} />
                <Kpi big={usd(cal.cents)} label={`ingresos ${rl}`} />
                <Kpi big={m.calendars} label={`calendarios · ${cal.nAll} compras en total`} />
                <Kpi big={m.users} label={`cuentas · ${m.users_marketing} aceptan promos`} />
              </div>
              {types && (
                <Block title="Tipo de calendario" empty={types.length === 0 ? "Aún no hay calendarios." : undefined}>
                  <table className={styles.table}>
                    <thead><tr><th>Tipo</th><th>{days ? `En ${days} días` : "Creados"}</th><th>Personas</th>{days > 0 && <th>En total</th>}</tr></thead>
                    <tbody>{types.map((t) => <tr key={t.type}><td>{CAL_TYPE[t.type] ?? t.type}</td><td>{t.n}</td><td>{t.users}</td>{days > 0 && <td>{t.total}</td>}</tr>)}</tbody>
                  </table>
                </Block>
              )}
              {fn && (
                <Block title="Calendarios extra (después del primero)">
                  <table className={styles.table}>
                    <tbody>
                      <tr><td>Calendarios creados {rl}</td><td>{fn.cal_created}</td></tr>
                      <tr><td>Personas que crearon uno extra</td><td>{fn.cal_extra_owners}</td></tr>
                      <tr><td>Extras sin pagar (bloqueados)</td><td>{fn.cal_extra_unpaid}</td></tr>
                      <tr><td>Calendarios pagados</td><td>{fn.cal_extra_paid}</td></tr>
                    </tbody>
                  </table>
                </Block>
              )}
              <Block title="Por promoción">
                <table className={styles.table}>
                  <thead><tr><th>Promo</th><th>Compras</th><th>Ingresos</th></tr></thead>
                  <tbody>{m.by_promo.map((p, i) => <tr key={i}><td>{p.name} ({p.percent} %)</td><td>{p.n}</td><td>{usd(p.cents)}</td></tr>)}</tbody>
                </table>
              </Block>
              <Block title="Embudo" empty={m.events.length === 0 ? "Sin eventos en este rango." : undefined}>
                <table className={styles.table}>
                  <thead><tr><th>Qué hicieron</th><th>Veces</th><th>Personas</th></tr></thead>
                  <tbody>
                    {[...m.events].sort((a, b) => b.n - a.n || b.users - a.users).map((e, i) => {
                      const l = eventLabel(e);
                      return (
                        <tr key={i}>
                          <td>{l.what}{l.where && <small style={{ display: "block", opacity: 0.65, fontSize: 12, marginTop: 1 }}>{l.where}</small>}</td>
                          <td>{e.n}</td>
                          <td>{e.users}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Block>
              <Block title="Correos de promo" empty={m.emails.length === 0 ? "Aún no se ha enviado ninguno." : undefined}>
                <table className={styles.table}>
                  <thead><tr><th>Campaña</th><th>Enviados</th></tr></thead>
                  <tbody>{m.emails.map((e, i) => <tr key={i}><td>{e.campaign.startsWith("announce-") ? "Anuncio de la promoción" : e.campaign.startsWith("lastcall-") ? "Último llamado de la promoción" : e.campaign}</td><td>{e.n}</td></tr>)}</tbody>
                </table>
              </Block>
            </>
          )}

          {scope === "wrap" && (
            <>
              <div className={styles.grid}>
                <Kpi big={w.created} label={`Wrapped creados ${rl} · ${w.creators} ${w.creators === 1 ? "persona" : "personas"}`} />
                <Kpi big={w.paid} label={`pagados ${rl} · ${pct(w.paid_cohort, w.created)} de los creados`} />
                <Kpi big={w.free} label={`compartidos gratis ${rl}${w.free_coupon ? ` · ${w.free_coupon} con cupón` : ""}`} />
                <Kpi big={usd(w.revenue.cents)} label={`ingresos ${rl} · ${usd(w.revenue_all.cents)} en total`} />
                <Kpi big={w.drafts} label={`borradores sin compartir · ${w.total} Wrapped en total`} />
                <Kpi big={w.opens} label={`aperturas ${rl} · ${w.opened_wraps} ${w.opened_wraps === 1 ? "Wrapped abierto" : "Wrapped abiertos"}`} />
              </div>
              <div className={styles.hint} style={{ marginTop: 8 }}>Pagados e ingresos cuentan solo cobros reales por Wompi.{w.tests ? ` Tus pruebas (${w.tests}) no cuentan.` : ""}</div>
              <Block title="Qué le ponen a su historia">
                <table className={styles.table}>
                  <thead><tr><th>Contenido</th><th>Wrapped</th><th>%</th></tr></thead>
                  <tbody>
                    {([["Usaron el chat", w.content.chat], ["Foto de portada", w.content.photo], ["Canción", w.content.song], ["Momentos", w.content.moments], ["Carta final", w.content.letter]] as [string, number][]).map(([l, n]) => (
                      <tr key={l}><td>{l}</td><td>{n}</td><td>{pct(n, w.created)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </Block>
              {fn && (
                <Block title="Embudo del Wrapped">
                  <table className={styles.table}>
                    <thead><tr><th>Paso</th><th>Wrapped</th><th>% de los creados</th></tr></thead>
                    <tbody>
                      <tr><td>Creados</td><td>{fn.wrap_created}</td><td>100 %</td></tr>
                      <tr><td>Con los dos nombres (editados)</td><td>{fn.wrap_edited}</td><td>{pct(fn.wrap_edited, fn.wrap_created)}</td></tr>
                      <tr><td>Vieron el precio</td><td>{fn.wrap_price_view}</td><td>{pct(fn.wrap_price_view, fn.wrap_created)}</td></tr>
                      <tr><td>Pagaron</td><td>{fn.wrap_paid}</td><td>{pct(fn.wrap_paid, fn.wrap_created)}</td></tr>
                      {fn.wrap_free != null && <tr><td>Compartidos gratis</td><td>{fn.wrap_free}</td><td>{pct(fn.wrap_free, fn.wrap_created)}</td></tr>}
                    </tbody>
                  </table>
                  <div className={styles.hint}>Fallos al leer el chat: {fn.chat_fail}. El paso «vieron el precio» solo cuenta desde que se activó el registro.</div>
                </Block>
              )}
              <Block title="Cupones y descuentos" empty={w.by_coupon.length === 0 ? "Sin compras en este rango." : undefined}>
                <table className={styles.table}>
                  <thead><tr><th>Cupón</th><th>Compras</th><th>Ingresos</th></tr></thead>
                  <tbody>{w.by_coupon.map((c, i) => <tr key={i}><td>{c.coupon}{c.percent ? ` (${c.percent} %)` : ""}</td><td>{c.n}</td><td>{usd(c.cents)}</td></tr>)}</tbody>
                </table>
              </Block>
              <Block title="Por día" empty={w.by_day.length === 0 ? "Sin actividad en este rango." : undefined}>
                <table className={styles.table}>
                  <thead><tr><th>Día</th><th>Creados</th><th>Pagados</th><th>Gratis</th></tr></thead>
                  <tbody>{[...w.by_day].reverse().map((d) => <tr key={d.day}><td>{d.day}</td><td>{d.created}</td><td>{d.paid}</td><td>{d.free ?? 0}</td></tr>)}</tbody>
                </table>
              </Block>
            </>
          )}
        </>
      )}
    </>
  );
}

export default function Admin() {
  const [sess, setSess] = useState<Session | null | undefined>(undefined);
  const [ok, setOk] = useState<boolean | null>(null);
  const [tab, setTab] = useState<"promos" | "metrics" | "themes">("promos");

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSess(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSess(s));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!sess) return;
    void supabase.rpc("is_admin").then(({ data }) => setOk(data === true));
  }, [sess]);

  if (sess === undefined || (sess && ok === null)) return <div className={styles.wrap}><div className={styles.meta}>Cargando…</div></div>;
  if (!sess || !ok) return <div className={styles.wrap}><h1 className={styles.h1}>404</h1><div className={styles.meta}>Esta página no existe.</div></div>;

  return (
    <div className={styles.wrap}>
      <Link href="/perfil" className={styles.back}>← Mi perfil</Link>
      <h1 className={styles.h1}>Admin</h1>
      <div className={styles.seg} style={{ gridTemplateColumns: "repeat(3,1fr)" }} role="tablist">
        <button role="tab" aria-selected={tab === "promos"} className={tab === "promos" ? styles.on : ""} onClick={() => setTab("promos")}>Promociones</button>
        <button role="tab" aria-selected={tab === "metrics"} className={tab === "metrics" ? styles.on : ""} onClick={() => setTab("metrics")}>Métricas</button>
        <button role="tab" aria-selected={tab === "themes"} className={tab === "themes" ? styles.on : ""} onClick={() => setTab("themes")}>Estilos</button>
      </div>
      {tab === "promos" ? <Promos /> : tab === "metrics" ? <MetricsView /> : <AdminThemes />}
    </div>
  );
}
