import { createClient } from "@supabase/supabase-js";

// Valores públicos (la anon key está pensada para ir en el navegador; la seguridad está en la base de datos).
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://idwglmhxqlswjfisarbc.supabase.co";
const KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imlkd2dsbWh4cWxzd2pmaXNhcmJjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5NTY2NTAsImV4cCI6MjExMTUzMjY1MH0.2zHpQeu44pY_NMNT8T0ybmaY_dLWm7oDKYJr-2W1jDo";

export const supabase = createClient(URL, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });

/** URL pública de un archivo subido al bucket "gifts" (o la misma URL si ya es completa). */
export function mediaUrl(p: string) {
  if (/^https?:\/\//i.test(p)) return p;
  return `${URL}/storage/v1/object/public/gifts/${p}`;
}

/** URL pública de un archivo de respuesta; la ruta ya incluye el bucket (ej. "replies/abc.mp4"). */
export function storageUrl(p: string) {
  if (/^https?:\/\//i.test(p)) return p;
  return `${URL}/storage/v1/object/public/${p}`;
}

/** Solo permite enlaces http(s) (evita javascript: y similares). */
export function safeLink(u: unknown): string | null {
  if (typeof u !== "string") return null;
  try {
    const x = new globalThis.URL(u.trim());
    return x.protocol === "https:" || x.protocol === "http:" ? x.toString() : null;
  } catch {
    return null;
  }
}
