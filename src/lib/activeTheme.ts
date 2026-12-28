import { cacheLife, cacheTag } from "next/cache";
import { supabase } from "./supabase";
import { DEFAULT_THEME, isTheme, THEMES, type ThemeId } from "./themes";

export const THEME_TAG = "app-theme";

/** Último estilo leído con éxito: evita volver a Navidad por un fallo pasajero. */
let last: ThemeId = DEFAULT_THEME;

/** Estilo activo, elegido en el admin. Se vuelve a consultar cada minuto; si no se puede leer, es el navideño. */
export async function getActiveTheme(): Promise<ThemeId> {
  "use cache";
  cacheTag(THEME_TAG);
  // En desarrollo, Next muestra un error falso ("uncached data") cuando el dato pasa de `revalidate` y lo renueva por detrás:
  // ahí dura más, y al activar un estilo se renueva con refreshActiveTheme.
  cacheLife({ stale: 60, revalidate: process.env.NODE_ENV === "development" ? 43200 : 60, expire: 86400 });
  for (let i = 0; i < 2; i++) {
    try {
      const { data, error } = await supabase.rpc("active_theme").abortSignal(AbortSignal.timeout(3000));
      if (!error) return (last = isTheme(data) && THEMES[data].selectable ? data : DEFAULT_THEME);
    } catch { /* se intenta otra vez */ }
  }
  return last;
}
