"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext, useLayoutEffect, useSyncExternalStore } from "react";
import { cleanCode, getCalendar } from "@/lib/api";
import { themeImage, THEMES, type Theme, type ThemeId, type ThemeImage } from "@/lib/themes";
import { calendarTypeKnown, currentAppTheme, currentPreview, currentTheme, enterCalendar, setActiveTheme, setPreview, subscribeTheme } from "@/lib/themeStore";
import styles from "./Theme.module.css";

const Active = createContext<ThemeId>("navidad");

export function ThemeProvider({ active, children }: { active: ThemeId; children: React.ReactNode }) {
  useLayoutEffect(() => { setActiveTheme(active); }, [active]);
  return <Active.Provider value={active}>{children}</Active.Provider>;
}

/** Estilo que se está viendo ahora. */
export function useTheme(): Theme {
  const active = useContext(Active);
  return THEMES[useSyncExternalStore(subscribeTheme, currentTheme, () => active)];
}

/** Estilo de la app, aunque el calendario abierto tenga un look fijo. */
export function useAppTheme(): Theme {
  const active = useContext(Active);
  return THEMES[useSyncExternalStore(subscribeTheme, currentAppTheme, () => active)];
}

/** Ruta de una imagen 3D en el estilo actual. */
export function useThemeImage(): (name: ThemeImage) => string {
  const { id } = useTheme();
  return (name) => themeImage(id, name);
}

/** Sigue la página abierta: dentro de un calendario pone su look fijo, si tiene. También muestra el aviso de vista previa. */
export function ThemeSync() {
  const path = usePathname();
  const m = path.match(/^\/c\/([^/]+)(\/.*)?$/);
  const code = m ? cleanCode(decodeURIComponent(m[1])) : null;
  // La vista del calendario y la de cada regalo ya consultan el calendario; las demás (editar, respuestas, demo) no.
  const pageLoadsIt = !m?.[2] || /^\/\d+\/?$/.test(m[2]);
  const preview = useSyncExternalStore(subscribeTheme, currentPreview, () => null);

  useLayoutEffect(() => {
    if (enterCalendar(code) || !code) return;
    if (!pageLoadsIt) void getCalendar(code).catch(() => {});
    const t = setTimeout(() => calendarTypeKnown(code, null), 5000); // nunca se queda la pantalla en blanco
    return () => clearTimeout(t);
  }, [code, pageLoadsIt, path]);

  if (!preview) return null;
  return (
    <div className={styles.preview} role="status">
      <span>Vista previa: <b>{THEMES[preview].label}</b>. Solo la ves tú.</span>
      <button type="button" onClick={() => setPreview(null)}>Salir</button>
    </div>
  );
}
