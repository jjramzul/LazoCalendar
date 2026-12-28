import { supabase } from "./supabase";
import { calendarTypeKnown } from "./themeStore";

export type Kind = "texto" | "foto" | "audio" | "spotify" | "video" | "quiz" | "reto" | "reclamar" | "mapa";
export type DayStatus = "locked" | "available" | "opened";

export type Day = {
  position: number;
  unlock_at: string;
  status: DayStatus;
  kind: Kind | null;
  title: string | null;
  tag: string | null;
};

export type Calendar = {
  unpaid?: boolean;
  type: string;
  title: string;
  from_name: string;
  to_name: string | null;
  start_date: string;
  timezone: string;
  gift_count: number;
  text_size?: number;
  server_now: string;
  today_position: number | null;
  next_unlock_at: string | null;
  days: Day[];
};

export type QuizQ = { q: string; options: string[]; answer: number };
export type MapIcon = "heart" | "star" | "home" | "plane" | "food" | "music" | "camera" | "gift";
/** Un lugar del regalo "Mapa de recuerdos". `media` es la ruta de una foto subida (opcional). */
export type MapPlace = { title: string; text: string; lat: number; lng: number; icon: MapIcon; place?: string; media?: string };
export const MAP_MAX_PLACES = 15;

export type GiftContent = {
  media?: string[]; url?: string; reactions?: boolean;
  places?: MapPlace[];
  quiz?: QuizQ[];
  game?: "sopa" | "respuesta";
  words?: string[];
  reply?: "texto" | "media";
};

export type Reaction = { icon: string; message: string | null; media?: string | null; created_at: string };

export type Gift =
  | { status: "locked"; position: number; unlock_at: string }
  | { status: "closed"; position: number; unlock_at: string }
  | {
      status: "opened";
      position: number;
      kind: Kind;
      title: string;
      tag: string | null;
      body: string;
      content: GiftContent & Record<string, unknown>;
      opened_at: string;
      reactions: Reaction[];
    };

export const cleanCode = (c: string) => c.replace(/\s/g, "").toUpperCase();

export async function getCalendar(code: string): Promise<Calendar | null> {
  const { data, error } = await supabase.rpc("get_calendar", { p_code: cleanCode(code) });
  calendarTypeKnown(cleanCode(code), (data as Calendar | null)?.type ?? null);
  if (error) throw error;
  return data as Calendar | null;
}

export async function getGift(code: string, position: number): Promise<Gift | null> {
  const { data, error } = await supabase.rpc("get_gift", { p_code: cleanCode(code), p_position: position });
  if (error) throw error;
  return data as Gift | null;
}

export async function openGift(code: string, position: number): Promise<Gift | null> {
  const { data, error } = await supabase.rpc("open_gift", { p_code: cleanCode(code), p_position: position });
  if (error) throw error;
  return data as Gift | null;
}

export async function addReaction(code: string, position: number, icon: string, message: string) {
  const { error } = await supabase.rpc("add_reaction", {
    p_code: cleanCode(code),
    p_position: position,
    p_icon: icon,
    p_message: message || null,
  });
  if (error) throw error;
}

const REPLY_ERR: Record<string, string> = {
  empty: "Escribe tu respuesta antes de enviarla.",
  too_long: "Tu respuesta es muy larga (máx. 5.000 letras).",
  too_many: "Ya enviaste varias respuestas a este reto.",
  bad_media: "No pude validar el archivo. Vuelve a elegirlo e inténtalo otra vez.",
  not_open: "Abre el regalo primero.",
  not_allowed: "Este reto no recibe respuestas.",
};

/** Guarda el resultado de un quiz para que el creador lo vea. Nunca lanza. */
export async function addQuizResult(code: string, position: number, answers: number[]): Promise<void> {
  try {
    await supabase.rpc("add_quiz_result", { p_code: cleanCode(code), p_position: position, p_answers: answers });
  } catch { /* no es crítico */ }
}

/** Envía la respuesta a un reto. Devuelve un texto de error, o null si salió bien. */
export async function addReply(code: string, position: number, text: string, media?: string | null): Promise<string | null> {
  const { data, error } = await supabase.rpc("add_reply", {
    p_code: cleanCode(code), p_position: position, p_text: text || null, p_media: media ?? null,
  });
  if (error) return "No se pudo enviar. Revisa tu conexión e inténtalo otra vez.";
  const e = (data as { error?: string } | null)?.error;
  return e ? REPLY_ERR[e] ?? "No se pudo enviar." : null;
}

/** "1 de diciembre" en la zona horaria del calendario */
export function dayLabel(iso: string, tz: string) {
  return new Date(iso).toLocaleDateString("es", { day: "numeric", month: "long", timeZone: tz });
}

export function monthLabel(iso: string, tz: string) {
  const s = new Date(iso).toLocaleDateString("es", { month: "long", year: "numeric", timeZone: tz });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ---------- Modo creador ----------
export type AdminGift = {
  position: number;
  kind: Kind;
  title: string;
  tag: string | null;
  body: string;
  content: GiftContent;
  opened_at: string | null;
  unlock_at: string;
  reactions: Reaction[];
  quiz_results?: QuizResult[];
};
export type QuizResult = { score: number; total: number; answers: number[]; at: string };
export type Activity =
  | { type: "open"; position: number; at: string }
  | { type: "reaction"; position: number; at: string; icon: string; message: string | null; media?: string | null };
export type Admin = {
  type: string;
  title: string;
  from_name: string;
  to_name: string | null;
  start_date: string;
  timezone: string;
  gift_count: number;
  gift_code: string;
  text_size?: number;
  notify_email?: boolean;
  server_now: string;
  is_owner?: boolean;
  paid?: boolean;
  gifts: AdminGift[];
  activity: Activity[];
};
export type AdminError = "bad_password" | "locked" | "not_found" | "too_big" | "too_many_files" | "bad_media" | "bad_places" | "too_short" | "network";

export async function adminGet(code: string, password: string): Promise<{ data?: Admin; error?: AdminError }> {
  try {
    const { data, error } = await supabase.rpc("get_admin", { p_code: cleanCode(code), p_password: password });
    if (error) return { error: "network" };
    if (data?.error) return { error: data.error as AdminError };
    calendarTypeKnown(cleanCode(code), (data as Admin).type);
    return { data: data as Admin };
  } catch {
    return { error: "network" };
  }
}

export async function adminSaveGift(
  code: string,
  password: string,
  g: { position: number; kind: Kind; title: string; tag: string | null; body: string; content: AdminGift["content"] },
): Promise<AdminError | null> {
  try {
    const { data, error } = await supabase.rpc("update_gift", {
      p_code: cleanCode(code),
      p_password: password,
      p_position: g.position,
      p_kind: g.kind,
      p_title: g.title,
      p_tag: g.tag,
      p_body: g.body,
      p_content: g.content,
    });
    if (error) return "network";
    return (data?.error as AdminError) ?? null;
  } catch {
    return "network";
  }
}

export async function adminChangePassword(code: string, oldPw: string, newPw: string): Promise<AdminError | null> {
  try {
    const { data, error } = await supabase.rpc("change_password", { p_code: cleanCode(code), p_old: oldPw, p_new: newPw });
    if (error) return "network";
    return (data?.error as AdminError) ?? null;
  } catch {
    return "network";
  }
}

export async function adminRename(code: string, password: string, a: Admin, title: string): Promise<AdminError | null> {
  try {
    const { data, error } = await supabase.rpc("update_calendar", {
      p_code: cleanCode(code), p_password: password, p_title: title,
      p_from_name: a.from_name, p_to_name: a.to_name, p_start_date: null,
    });
    if (error) return "network";
    return (data?.error as AdminError) ?? null;
  } catch {
    return "network";
  }
}

/** Tamaño de letra del calendario: 0 normal, 1 grande, 2 muy grande. */
export const TEXT_SCALES = [
  { id: 0, label: "Normal", body: 1, title: 1 },
  { id: 1, label: "Grande", body: 1.22, title: 1.1 },
  { id: 2, label: "Muy grande", body: 1.45, title: 1.2 },
] as const;
export function textScaleVars(size: number | undefined): Record<string, string | number> | undefined {
  const t = TEXT_SCALES[size === 1 || size === 2 ? size : 0];
  return t.id === 0 ? undefined : { "--ts": t.body, "--tt": t.title };
}

export async function adminSetTextSize(code: string, password: string, a: Admin, size: number): Promise<AdminError | null> {
  try {
    const { data, error } = await supabase.rpc("update_calendar", {
      p_code: cleanCode(code), p_password: password, p_title: null,
      p_from_name: null, p_to_name: a.to_name, p_start_date: null, p_text_size: size,
    });
    if (error) return "network";
    return (data?.error as AdminError) ?? null;
  } catch {
    return "network";
  }
}

export async function adminSetNotify(code: string, password: string, a: Admin, on: boolean): Promise<AdminError | null> {
  try {
    const { data, error } = await supabase.rpc("update_calendar", {
      p_code: cleanCode(code), p_password: password, p_title: null,
      p_from_name: null, p_to_name: a.to_name, p_start_date: null, p_notify_email: on,
    });
    if (error) return "network";
    return (data?.error as AdminError) ?? null;
  } catch {
    return "network";
  }
}

export const pwKey = (code: string) => `lazo:pw:${cleanCode(code)}`;
export function getSavedPw(code: string): string {
  try {
    return sessionStorage.getItem(pwKey(code)) ?? "";
  } catch {
    return "";
  }
}
export function savePw(code: string, pw: string) {
  try {
    sessionStorage.setItem(pwKey(code), pw);
  } catch {}
}
export function clearPw(code: string) {
  try {
    sessionStorage.removeItem(pwKey(code));
  } catch {}
}

export const ERROR_TEXT: Record<AdminError, string> = {
  bad_password: "Contraseña incorrecta.",
  locked: "Demasiados intentos. Espera 15 minutos e inténtalo de nuevo.",
  not_found: "No encontré ese calendario.",
  too_big: "El contenido es demasiado grande.",
  too_many_files: "Máximo 6 archivos por regalo.",
  bad_media: "Algún archivo no es válido. Quítalo y vuelve a subirlo.",
  bad_places: "Algún lugar del mapa no es válido. Revisa los títulos (máx. 60 letras) y los recuerdos (máx. 400).",
  too_short: "La contraseña debe tener al menos 6 caracteres.",
  network: "No pude conectarme. Revisa tu conexión.",
};

export const KIND_LABEL: Record<Kind, string> = {
  texto: "Texto",
  foto: "Foto",
  audio: "Nota de voz",
  spotify: "Canción / playlist",
  video: "Video (link)",
  quiz: "Quiz",
  reto: "Retos",
  reclamar: "Regalo para reclamar",
  mapa: "Mapa de recuerdos",
};

export const DEFAULT_TAG: Record<Kind, string> = {
  texto: "Mensaje",
  foto: "Foto",
  audio: "Nota de voz",
  spotify: "Música",
  video: "Video",
  quiz: "Quiz",
  reto: "Reto",
  reclamar: "Para reclamar",
  mapa: "Mapa",
};

export function timeAgo(iso: string, nowMs = Date.now()) {
  const s = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 1000));
  if (s < 60) return "hace un momento";
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  const d = Math.floor(s / 86400);
  return d === 1 ? "ayer" : `hace ${d} días`;
}

export function safeLinkClient(u: string): string | null {
  try {
    const x = new URL(u.trim());
    return x.protocol === "https:" || x.protocol === "http:" ? x.toString() : null;
  } catch {
    return null;
  }
}

export type NewCalendar = {
  type: "adviento" | "cumpleanos" | "personalizado" | "unico";
  title: string; from_name: string; to_name: string; start_date: string;
  timezone: string; gift_count: number; notify: boolean; marketing: boolean; password: string; text_size?: number;
};

export type MyCalendar = { gift_code: string; title: string; type: string; start_date: string; gift_count: number; paid?: boolean };

export type MyInfo = { max: number; marketing?: boolean; slots_left?: number; free_available?: boolean; drafts?: number; drafts_max?: number; calendars: MyCalendar[] };

export async function setMarketing(value: boolean): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc("set_marketing", { p_value: value });
    return !error && !!data?.ok;
  } catch {
    return false;
  }
}

export async function myCalendars(): Promise<MyInfo | null> {
  try {
    const { data, error } = await supabase.rpc("my_calendars");
    if (error || !data || data.error) return null;
    return data as MyInfo;
  } catch {
    return null;
  }
}

export async function claimCalendar(code: string, password: string): Promise<{ ok?: true; error?: string }> {
  try {
    const { data, error } = await supabase.rpc("claim_calendar", { p_code: cleanCode(code), p_password: password });
    if (error) return { error: "No pude conectarme. Revisa tu conexión." };
    if (data?.ok) return { ok: true };
    const map: Record<string, string> = {
      not_found: "No encontré ese calendario.",
      bad_password: "La contraseña de edición no es correcta.",
      locked: "Demasiados intentos. Espera 15 minutos.",
      already_owned: "Ese calendario ya pertenece a otra cuenta.",
      limit_reached: "Tu cuenta ya llegó a su límite de calendarios.",
    };
    return { error: map[data?.error as string] ?? "No se pudo vincular." };
  } catch {
    return { error: "No pude conectarme. Revisa tu conexión." };
  }
}

export async function createCalendar(n: NewCalendar): Promise<{ code?: string; locked?: boolean; error?: string }> {
  try {
    const { data, error } = await supabase.rpc("create_calendar", {
      p_type: n.type, p_title: n.title, p_from_name: n.from_name, p_to_name: n.to_name,
      p_start_date: n.start_date, p_timezone: n.timezone, p_gift_count: n.gift_count,
      p_notify: n.notify, p_marketing: n.marketing, p_password: n.password, p_text_size: n.text_size ?? 0,
    });
    if (data?.error === "limit_reached") return { error: "Ya usaste todos los cupos de tu cuenta. Añade otro desde tu perfil." };
    if (data?.error === "drafts_limit") return { error: "Tienes 3 calendarios sin compartir. Desbloquea uno desde tu perfil para crear otro." };
    if (data?.error === "auth_required") return { error: "Tu sesión venció. Entra de nuevo." };
    if (error || !data?.gift_code) return { error: "No se pudo crear. Inténtalo de nuevo." };
    return { code: data.gift_code as string, locked: !!data.locked };
  } catch {
    return { error: "No pude conectarme. Revisa tu conexión." };
  }
}

/** Normaliza una lista de palabras para la sopa de letras: MAYÚSCULAS, sin tildes, 3–12 letras, sin repetidas. */
export function parseWords(raw: string): { words: string[]; dropped: string[] } {
  const seen = new Set<string>();
  const words: string[] = [];
  const dropped: string[] = [];
  for (const part of raw.split(/[\n,;]+/)) {
    const t = part.trim();
    if (!t) continue;
    const w = t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z]/g, "");
    if (w.length < 3 || w.length > 12) { dropped.push(t); continue; }
    if (seen.has(w)) continue;
    seen.add(w);
    words.push(w);
  }
  return { words: words.slice(0, 12), dropped: dropped.concat(words.slice(12)) };
}

export type Quote = { price: number; percent: number; final: number; coupon?: string | null; currency?: string; promo_percent?: number; type?: string | null };

// Promoción global vigente (la configura app_config en la base de datos). Es pública: la usa el pop-up y el checkout.
export type Promo = { active: boolean; percent?: number; ends_at?: string | null; price?: number; final?: number; name?: string };
export async function getPromo(): Promise<Promo | null> {
  try {
    const { data, error } = await supabase.rpc("current_promo");
    if (error || !data) return null;
    return data as Promo;
  } catch {
    return null;
  }
}

const BUY_ERRORS: Record<string, string> = {
  invalid_coupon: "Ese cupón no es válido o ya no está disponible.",
  too_many: "Demasiados intentos con cupones. Espera unos minutos.",
  auth_required: "Tu sesión venció. Entra de nuevo.",
  payments_unavailable: "Los pagos aún no están habilitados.",
  not_found: "No encontré ese calendario en tu cuenta.",
  already_paid: "Ese calendario ya está desbloqueado.",
};

export async function quoteCalendar(coupon: string, code?: string): Promise<{ quote?: Quote; error?: string }> {
  try {
    const { data, error } = await supabase.rpc("quote_calendar", { p_coupon: coupon.trim() || null, ...(code ? { p_code: cleanCode(code) } : {}) });
    if (error || !data) return { error: "No pude conectarme. Revisa tu conexión." };
    if (data.error) return { error: BUY_ERRORS[data.error as string] ?? "No se pudo calcular el precio." };
    return { quote: data as Quote };
  } catch {
    return { error: "No pude conectarme. Revisa tu conexión." };
  }
}

export async function buyCalendar(coupon: string, code?: string): Promise<{ ok?: true; paid?: number; error?: string }> {
  try {
    const { data, error } = await supabase.rpc("buy_calendar", { p_coupon: coupon.trim() || null, p_code: code ? cleanCode(code) : null });
    if (error || !data) return { error: "No pude conectarme. Revisa tu conexión." };
    if (data.error) return { error: BUY_ERRORS[data.error as string] ?? "No se pudo completar la compra." };
    return { ok: true, paid: data.paid as number };
  } catch {
    return { error: "No pude conectarme. Revisa tu conexión." };
  }
}

// ---------- Cobro con tarjeta (Wompi) ----------
export type WompiQuote = Quote & {
  cop: number; rate: number; test?: boolean; quote_token?: string; public_key?: string; base?: string;
  wompi?: { acceptance_token: string; terms_url: string; accept_personal_auth: string; privacy_url: string };
};
export type CardInput = { number: string; cvc: string; exp_month: string; exp_year: string; card_holder: string };
export type PayStatus = { status: string; message?: string | null; challenge_html?: string | null };

const PAY_ERRORS: Record<string, string> = {
  not_configured: "Los pagos aún no están habilitados.",
  quote_expired: "El precio venció. Lo actualicé: revisa el total e inténtalo otra vez.",
  too_many: "Demasiados intentos. Espera unos minutos.",
  fx: "No pude calcular el precio en pesos. Inténtalo en un momento.",
  gateway: "No pude procesar el pago. Revisa los datos e inténtalo otra vez.",
  auth_required: "Tu sesión venció. Entra de nuevo.",
  not_found: "No encontré ese calendario en tu cuenta.",
  already_paid: "Ese calendario ya está desbloqueado.",
};
export const payError = (code: string | undefined) => (code && PAY_ERRORS[code]) || BUY_ERRORS[code ?? ""] || "No se pudo completar el pago.";

async function wompiCall<T>(body: Record<string, unknown>): Promise<{ data?: T; error?: string }> {
  try {
    const { data, error } = await supabase.functions.invoke("wompi", { body });
    if (error || !data) return { error: "network" };
    if (data.error) return { error: data.error as string };
    return { data: data as T };
  } catch {
    return { error: "network" };
  }
}

export async function wompiQuote(coupon: string, code?: string): Promise<{ quote?: WompiQuote; error?: string }> {
  const r = await wompiCall<WompiQuote>({ action: "quote", coupon: coupon.trim(), code: code ? cleanCode(code) : "" });
  if (r.data) return { quote: r.data };
  return { error: r.error === "network" ? "No pude conectarme. Revisa tu conexión." : payError(r.error) };
}

/** La tarjeta va directo del navegador a Wompi (clave pública); a nuestro servidor solo llega el token. */
export async function tokenizeCard(base: string, publicKey: string, c: CardInput): Promise<{ id?: string; error?: string }> {
  try {
    const r = await fetch(`${base}/tokens/cards`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${publicKey}` },
      body: JSON.stringify(c),
    });
    const j = await r.json().catch(() => null);
    if (r.ok && j?.data?.id) return { id: j.data.id as string };
    const msgs = j?.error?.messages as Record<string, string[]> | string[] | undefined;
    const reason = Array.isArray(msgs) ? msgs.join(" ") : msgs ? Object.entries(msgs).map(([k, v]) => `${k}: ${(v ?? []).join(", ")}`).join(" · ") : "";
    return { error: `Revisa los datos de la tarjeta.${reason ? ` (${reason})` : ` (código ${r.status})`}` };
  } catch {
    return { error: "No pude conectarme. Revisa tu conexión." };
  }
}

export async function wompiPay(q: WompiQuote, cardToken: string, holder: string): Promise<{ purchase_id?: string; error?: string }> {
  const r = await wompiCall<{ purchase_id: string }>({
    action: "pay",
    quote_token: q.quote_token,
    card_token: cardToken,
    card_holder: holder,
    acceptance_token: q.wompi?.acceptance_token,
    accept_personal_auth: q.wompi?.accept_personal_auth,
    browser_info: {
      color_depth: String(window.screen.colorDepth),
      screen_height: String(window.screen.height),
      screen_width: String(window.screen.width),
      language: navigator.language,
      user_agent: navigator.userAgent,
      tz: String(new Date().getTimezoneOffset()),
    },
  });
  if (r.data) return { purchase_id: r.data.purchase_id };
  return { error: r.error === "network" ? "No pude conectarme. Revisa tu conexión." : r.error === "quote_expired" ? "quote_expired" : payError(r.error) };
}

export async function wompiStatus(purchaseId: string): Promise<PayStatus> {
  const r = await wompiCall<PayStatus>({ action: "status", purchase_id: purchaseId });
  return r.data ?? { status: "PENDING" };
}

export const copMoney = (n: number) => `$${n.toLocaleString("es-CO")} COP`;

// Los precios viajan en centavos de dólar (699 = US$6.99).
export function money(cents: number): string {
  return cents === 0 ? "Gratis" : `US$${(cents / 100).toFixed(2)}`;
}

// ---------- Demo (vista del creador: todo desbloqueado, no guarda nada) ----------
const demoKey = (code: string) => `lazo:demo:${cleanCode(code)}`;

function demoOpened(code: string): number[] {
  try {
    const raw = sessionStorage.getItem(demoKey(code));
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter((n) => typeof n === "number") : [];
  } catch {
    return [];
  }
}

/** Vuelve a cerrar los regalos de la vista previa, para verlos desde la envoltura. */
export function demoReset(code: string) {
  try { sessionStorage.removeItem(demoKey(code)); } catch { /* nada */ }
}

export function demoMarkOpened(code: string, position: number) {
  try {
    const s = new Set(demoOpened(code));
    s.add(position);
    sessionStorage.setItem(demoKey(code), JSON.stringify([...s]));
  } catch {
    /* sin sessionStorage: solo se pierde el check visual */
  }
}

/** Carga el calendario completo con la clave guardada del creador */
export async function demoLoad(code: string): Promise<{ admin?: Admin; error?: AdminError }> {
  const r = await adminGet(code, getSavedPw(code));
  return { admin: r.data, error: r.error };
}

export function demoCalendar(a: Admin, code: string): Calendar {
  const opened = new Set(demoOpened(code));
  const days: Day[] = a.gifts.map((g) => {
    const open = opened.has(g.position);
    return {
      position: g.position,
      unlock_at: g.unlock_at,
      status: open ? "opened" : "available",
      kind: open ? g.kind : null,
      title: open ? g.title : null,
      tag: open ? g.tag : null,
    };
  });
  const firstClosed = days.find((d) => d.status === "available");
  return {
    type: a.type, title: a.title, from_name: a.from_name, to_name: a.to_name, start_date: a.start_date,
    timezone: a.timezone, gift_count: a.gift_count, text_size: a.text_size, server_now: a.server_now,
    today_position: firstClosed?.position ?? null, next_unlock_at: null, days,
  };
}

export function demoGift(a: Admin, code: string, position: number): Gift | null {
  const g = a.gifts.find((x) => x.position === position);
  if (!g) return null;
  if (!demoOpened(code).includes(position)) return { status: "closed", position, unlock_at: g.unlock_at };
  return demoOpenedGift(g);
}

export function demoOpenedGift(g: AdminGift): Gift {
  return {
    status: "opened", position: g.position, kind: g.kind, title: g.title, tag: g.tag, body: g.body,
    content: g.content as GiftContent & Record<string, unknown>, opened_at: new Date().toISOString(), reactions: [],
  };
}

/** Copia tipos de regalo y títulos (sin textos, fotos, audios ni links) de un calendario tuyo a otro tuyo. */
export async function duplicateStructure(from: string, to: string): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc("duplicate_structure", { p_from: cleanCode(from), p_to: cleanCode(to) });
    return !error && !!data?.ok;
  } catch {
    return false;
  }
}
