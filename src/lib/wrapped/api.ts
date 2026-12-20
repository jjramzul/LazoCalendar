import { supabase } from "@/lib/supabase";
import { tokenizeCard, payError, type PayStatus } from "@/lib/api";
import type { WrappedView } from "./view";

export type WrapQuote = {
  price: number; final: number; percent: number; has_calendar: boolean; currency: "USD"; coupon?: string | null; promo_percent?: number;
  cop: number; rate: number; test?: boolean; quote_token: string; public_key: string; base: string;
  banks: { code: string; name: string }[];
  wompi: { acceptance_token: string; terms_url: string; accept_personal_auth: string; privacy_url: string };
};
export type WrapPayStatus = PayStatus & { bank_url?: string | null };
export type PayMethod =
  | { method: "card"; cardToken: string; holder: string }
  | { method: "nequi"; phone: string }
  | { method: "pse"; bank: string; userType: 0 | 1; legalIdType: string; legalId: string; phone?: string };

const NET = "No pude conectarme. Revisa tu conexión.";
const ERR: Record<string, string> = {
  already_paid: "Este Wrapped ya está pagado.",
  not_found: "No encontré ese Wrapped.",
  bad_phone: "Revisa el número de Nequi (10 dígitos, empieza por 3).",
  bad_legal_id: "Revisa el tipo y número de documento.",
  invalid_coupon: "Ese cupón no es válido o ya no está disponible.",
  too_many: "Demasiados intentos. Espera unos minutos.",
};
const msg = (e?: string) => (e === "network" ? NET : (e && ERR[e]) || payError(e));

async function call<T>(body: Record<string, unknown>): Promise<{ data?: T; error?: string }> {
  try {
    const { data, error } = await supabase.functions.invoke("wompi-wrapped", { body });
    if (error || !data) return { error: "network" };
    if (data.error) return { error: data.error as string };
    return { data: data as T };
  } catch {
    return { error: "network" };
  }
}

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<{ data?: T; error?: string }> {
  // Sin respuesta en 25 s se da por perdida, para que ninguna pantalla se quede esperando para siempre.
  const slow = new Promise<{ data: null; error: { message: string } }>((res) => setTimeout(() => res({ data: null, error: { message: "timeout" } }), 25000));
  const { data, error } = await Promise.race([supabase.rpc(fn, args), slow]);
  if (error || !data) return { error: "network" };
  if ((data as { error?: string }).error) return { error: (data as { error: string }).error };
  return { data: data as T };
}

export const createWrap = () => rpc<{ id: string }>("wrap_create");
export const saveWrap = (id: string, data: unknown) => rpc<{ ok: true }>("wrap_save", { p_id: id, p_data: data });
export const getWrapEdit = (id: string) =>
  rpc<{ id: string; status: "borrador" | "pagado"; slug: string | null; data: Omit<WrappedView, "mode">; opens: number }>("wrap_get_edit", { p_id: id });

/** Vista previa del dueño. Mientras no esté pagado, el servidor NO manda el texto íntimo. */
export async function getWrapPreview(id: string): Promise<{ status?: "borrador" | "pagado"; view?: WrappedView; error?: string }> {
  const r = await rpc<{ status: "borrador" | "pagado"; data: WrappedView }>("wrap_get_preview", { p_id: id });
  return r.data ? { status: r.data.status, view: r.data.data } : { error: r.error };
}

/** Enlace privado de la pareja. Solo responde si el Wrapped está pagado. */
export async function getWrapPublic(slug: string): Promise<WrappedView | null> {
  const r = await rpc<{ data: WrappedView }>("wrap_get_public", { p_slug: slug });
  return r.data?.data ?? null;
}

export async function wrapQuote(wrapId: string, coupon = ""): Promise<{ quote?: WrapQuote; error?: string }> {
  const r = await call<WrapQuote>({ action: "quote", wrap_id: wrapId, coupon: coupon.trim() });
  return r.data ? { quote: r.data } : { error: msg(r.error) };
}

export { tokenizeCard };

export async function wrapPay(q: WrapQuote, p: PayMethod): Promise<{ purchase_id?: string; error?: string }> {
  const common = {
    action: "pay", quote_token: q.quote_token,
    acceptance_token: q.wompi.acceptance_token, accept_personal_auth: q.wompi.accept_personal_auth,
    browser_info: {
      color_depth: String(window.screen.colorDepth), screen_height: String(window.screen.height), screen_width: String(window.screen.width),
      language: navigator.language, user_agent: navigator.userAgent, tz: String(new Date().getTimezoneOffset()),
    },
  };
  const body =
    p.method === "card" ? { ...common, method: "card", card_token: p.cardToken, holder: p.holder }
    : p.method === "nequi" ? { ...common, method: "nequi", phone: p.phone }
    : { ...common, method: "pse", bank: p.bank, user_type: p.userType, legal_id_type: p.legalIdType, legal_id: p.legalId, phone: p.phone };
  const r = await call<{ purchase_id: string }>(body);
  return r.data ? { purchase_id: r.data.purchase_id } : { error: r.error === "quote_expired" ? "quote_expired" : msg(r.error) };
}

export async function wrapStatus(purchaseId: string): Promise<WrapPayStatus> {
  const r = await call<WrapPayStatus>({ action: "status", purchase_id: purchaseId });
  return r.data ?? { status: "PENDING" };
}

/** Con un cupón del 100 % no hay nada que cobrar: el Wrapped queda pagado de una vez. */
export async function wrapBuyFree(wrapId: string, coupon: string): Promise<{ ok?: true; error?: string }> {
  const r = await rpc<{ ok: true }>("wrap_buy_free", { p_id: wrapId, p_coupon: coupon.trim() || null });
  return r.data ? { ok: true } : { error: msg(r.error) };
}

const AI_ERR: Record<string, string> = {
  auth_required: "Inicia sesión para usar la IA.",
  too_many: "Hoy ya usaste la IA varias veces. Inténtalo mañana.",
  not_configured: "La IA no está disponible por ahora.",
  ai_unavailable: "La IA no respondió. Inténtalo otra vez.",
};

/** Pide una frase corta a la IA. Solo manda cifras y datos sueltos, nunca el chat. */
export async function wrapAi(section: "numbers" | "talk" | "day" | "summary", names: string[], facts: Record<string, string | number | string[]>): Promise<{ text?: string; error?: string }> {
  try {
    const { data, error } = await supabase.functions.invoke("wrapped-ai", { body: { section, names, facts } });
    if (error) return { error: NET };
    if (data?.text) return { text: String(data.text) };
    return { error: AI_ERR[data?.error as string] ?? "No pude escribirla. Inténtalo otra vez." };
  } catch {
    return { error: NET };
  }
}

export type DraftItem = { id: string; updated_at: string; names?: string[] };
export const listMyDrafts = () => rpc<{ drafts: DraftItem[] }>("wrap_list_mine");

export type WrapItem = { id: string; status: "borrador" | "pagado"; updated_at: string; names?: string[]; slug?: string | null };
export const listMyWraps = () => rpc<{ wraps: WrapItem[] }>("wrap_list_all");
