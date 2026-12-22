"use client";
import { supabase } from "./supabase";

/** Colección de regalos recibidos ("Mi estantería"). Cada persona ve solo lo suyo (RLS en la base). */
export type CollectionKind = "day" | "calendar" | "wrapped";
export type NewItem = { kind: CollectionKind; ref: string; position?: number; title: string; from_name?: string | null };
export type CollectionItem = { id: string; kind: CollectionKind; ref: string; position: number | null; title: string; from_name: string | null; seen: boolean; created_at: string };
export type SaveResult = { status: "saved" | "exists" | "login" | "error"; id?: string };

const COLS = "id,kind,ref,position,title,from_name,seen,created_at";
const skipKey = (kind: string, ref: string) => `lazo:col-skip:${kind}:${ref}`;

/** Si la persona deshizo un guardado automático, no se vuelve a guardar solo. */
export function wasSkipped(kind: CollectionKind, ref: string): boolean {
  try { return localStorage.getItem(skipKey(kind, ref)) === "1"; } catch { return false; }
}
export function setSkipped(kind: CollectionKind, ref: string, on: boolean) {
  try { if (on) localStorage.setItem(skipKey(kind, ref), "1"); else localStorage.removeItem(skipKey(kind, ref)); } catch { /* sin almacenamiento */ }
}

export async function userId(): Promise<string | null> {
  try { return (await supabase.auth.getSession()).data.session?.user.id ?? null; } catch { return null; }
}

export async function isSaved(kind: CollectionKind, ref: string, position?: number): Promise<boolean> {
  try {
    let q = supabase.from("collection_items").select("id", { head: true, count: "exact" }).eq("kind", kind).eq("ref", ref);
    q = position ? q.eq("position", position) : q.is("position", null);
    const { count, error } = await q;
    return !error && (count ?? 0) > 0;
  } catch { return false; }
}

export async function saveItem(it: NewItem): Promise<SaveResult> {
  const uid = await userId();
  if (!uid) return { status: "login" };
  try {
    const { data, error } = await supabase.from("collection_items")
      .insert({ kind: it.kind, ref: it.ref, position: it.kind === "day" ? it.position : null, title: it.title.slice(0, 120), from_name: it.from_name?.slice(0, 40) ?? null })
      .select("id").single();
    if (error) return { status: error.code === "23505" ? "exists" : "error" };
    return { status: "saved", id: data.id as string };
  } catch { return { status: "error" }; }
}

/** Deshacer un guardado: quita ese regalo de la colección (nunca el original). */
export async function undoSave(r: SaveResult, it: NewItem): Promise<void> {
  try {
    if (r.id) await supabase.from("collection_items").delete().eq("id", r.id);
    setSkipped(it.kind, it.ref, true);
  } catch { /* nada */ }
}

export async function listItems(): Promise<CollectionItem[]> {
  try {
    const { data, error } = await supabase.from("collection_items").select(COLS).order("created_at", { ascending: true }).limit(500);
    return error || !data ? [] : (data as CollectionItem[]);
  } catch { return []; }
}

export async function removeItem(id: string): Promise<boolean> {
  try { const { error } = await supabase.from("collection_items").delete().eq("id", id); return !error; } catch { return false; }
}

export async function countUnseen(): Promise<number> {
  try {
    const { count, error } = await supabase.from("collection_items").select("id", { head: true, count: "exact" }).eq("seen", false);
    return error ? 0 : (count ?? 0);
  } catch { return 0; }
}

export async function markAllSeen(): Promise<void> {
  try { await supabase.from("collection_items").update({ seen: true }).eq("seen", false); } catch { /* nada */ }
}

/** Dónde se abre un regalo de la colección. */
export function itemHref(i: Pick<CollectionItem, "kind" | "ref" | "position">): string {
  if (i.kind === "wrapped") return `/wrapped/${i.ref}`;
  if (i.kind === "day") return `/c/${i.ref}/${i.position}`;
  return `/c/${i.ref}`;
}

export const KIND_LABEL: Record<CollectionKind, string> = { day: "Regalo de calendario", calendar: "Calendario completo", wrapped: "Wrapped 2026" };

/** Aviso corto abajo ("Guardado en tu estantería · Deshacer"). Lo dibuja <CollectionToast /> (montado en el layout). */
export type CollectionNotice = { text: string; undo?: () => void; href?: string };
export function notifyCollection(n: CollectionNotice) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent<CollectionNotice>("lazo:collection", { detail: n }));
}

/** Guarda y avisa. `auto` = guardado sin que la persona toque nada (no insiste si no hay cuenta). */
export async function saveWithNotice(it: NewItem, auto: boolean): Promise<SaveResult> {
  const r = await saveItem(it);
  if (r.status === "saved") {
    notifyCollection({
      text: it.kind === "day" ? "Guardado en tu estantería" : `${it.kind === "wrapped" ? "Wrapped" : "Calendario"} guardado en tu estantería`,
      href: "/estanteria",
      undo: () => { void undoSave(r, it); notifyCollection({ text: "Quitado de tu estantería" }); },
    });
  } else if (r.status === "login" && !auto) {
    notifyCollection({ text: "Crea tu cuenta gratis para guardarlo", href: "/perfil" });
  } else if (r.status === "error" && !auto) {
    notifyCollection({ text: "No pude guardarlo. Inténtalo otra vez." });
  }
  return r;
}
