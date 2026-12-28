"use client";
import { supabase } from "./supabase";
import { userId } from "./collection";

/** Estantería compartible: la decoración se guarda en la cuenta; el link público solo muestra decoración + cantidad de regalos. */
export type ShelfLayout = { items?: unknown; wall?: unknown; floor?: unknown; garland?: unknown; slots?: unknown };
export type MyShelf = { code: string; enabled: boolean; layout: ShelfLayout | null; gifts: number; name: string | null };
export type PublicShelf = { name: string | null; layout: ShelfLayout; gifts: number };

export async function ownerName(): Promise<string | null> {
  try {
    const u = (await supabase.auth.getSession()).data.session?.user;
    const md = (u?.user_metadata ?? {}) as Record<string, unknown>;
    const n = String(md.full_name ?? md.name ?? "").trim();
    return n ? n.slice(0, 60) : null;
  } catch { return null; }
}

/** `ok: false` = no se pudo leer. No es lo mismo que "no tiene": en ese caso nunca hay que guardar encima. */
export async function getMyShelf(): Promise<{ ok: boolean; shelf: MyShelf | null }> {
  try {
    const { data, error } = await supabase.from("shelf_shares").select("code,enabled,layout,gifts,display_name").maybeSingle();
    if (error) return { ok: false, shelf: null };
    if (!data) return { ok: true, shelf: null };
    const lay = data.layout as ShelfLayout | null;
    return { ok: true, shelf: { code: data.code as string, enabled: !!data.enabled, layout: lay && Object.keys(lay).length ? lay : null, gifts: Number(data.gifts), name: (data.display_name as string | null) ?? null } };
  } catch { return { ok: false, shelf: null }; }
}

/** Actualiza solo la cantidad de regalos y el nombre: no toca la decoración. */
export async function saveShelfGifts(gifts: number, name: string | null): Promise<boolean> {
  const uid = await userId();
  if (!uid) return false;
  try {
    const { error } = await supabase.from("shelf_shares").update({ gifts: Math.max(0, Math.min(500, Math.round(gifts))), display_name: name, updated_at: new Date().toISOString() }).eq("user_id", uid);
    return !error;
  } catch { return false; }
}

/** Guarda la decoración y la cantidad de regalos (y el nombre, si se conoce). `enabled` solo se cambia si se pasa. */
export async function saveMyShelf(layout: ShelfLayout, gifts: number, name: string | null, enabled?: boolean): Promise<MyShelf | null> {
  const uid = await userId();
  if (!uid) return null;
  try {
    const row: Record<string, unknown> = { user_id: uid, layout, gifts: Math.max(0, Math.min(500, Math.round(gifts))), display_name: name, updated_at: new Date().toISOString() };
    if (enabled !== undefined) row.enabled = enabled;
    const { data, error } = await supabase.from("shelf_shares").upsert(row, { onConflict: "user_id" }).select("code,enabled").single();
    if (error || !data) return null;
    return { code: data.code as string, enabled: !!data.enabled, layout, gifts: row.gifts as number, name };
  } catch { return null; }
}

export async function getPublicShelf(code: string): Promise<PublicShelf | null> {
  try {
    const { data, error } = await supabase.rpc("get_shelf", { p_code: code });
    if (error || !data) return null;
    return data as PublicShelf;
  } catch { return null; }
}
