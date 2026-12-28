"use server";

import { updateTag } from "next/cache";
import { THEME_TAG } from "./activeTheme";

/** Vuelve a leer el estilo activo sin esperar el minuto de caché. No cambia nada en la base de datos. */
export async function refreshActiveTheme(): Promise<void> {
  updateTag(THEME_TAG);
}
