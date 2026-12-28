import { DEFAULT_THEME, fixedThemeFor, isTheme, THEMES, type ThemeId } from "./themes";

// Decide qué estilo se ve en este navegador: el fijo del calendario abierto, si no la vista previa del admin, si no el activo.

export const PREVIEW_KEY = "lazo:theme-preview";
const calKey = (code: string) => `lazo:cal-theme:${code}`;
/** Marca de "este calendario no tiene look fijo" (sigue el estilo de la app). */
const FOLLOWS = "-";

let active: ThemeId = DEFAULT_THEME;
let preview: ThemeId | null = null;
let openCode: string | null = null;
let locked: ThemeId | null = null;
/** Falso hasta que ThemeSync avisa qué página está abierta. */
let synced = false;
const listeners = new Set<() => void>();

export const currentTheme = (): ThemeId => locked ?? preview ?? active;
/** El estilo de la app, sin contar el look fijo del calendario abierto. */
export const currentAppTheme = (): ThemeId => preview ?? active;
export const currentPreview = (): ThemeId | null => preview;
export const subscribeTheme = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

function read(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string | null) {
  try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch { /* sin almacenamiento */ }
}

function apply() {
  const t = currentTheme();
  document.documentElement.dataset.theme = t;
  // Las pantallas del Wrapped tienen su propia barra oscura.
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => { if (m.content !== "#120a08") m.content = THEMES[t].bar; });
  listeners.forEach((fn) => fn());
}
const ready = () => document.documentElement.removeAttribute("data-theme-wait");

export function setActiveTheme(t: ThemeId) {
  active = t;
  if (!synced) {
    // Al cargar, esto corre antes que ThemeSync: se respeta el look fijo que ya puso themeBootScript.
    const code = location.pathname.match(/^\/c\/([^/]+)/)?.[1];
    const saved = code ? read(calKey(decodeURIComponent(code).replace(/\s/g, "").toUpperCase())) : null;
    locked = isTheme(saved) ? saved : null;
  }
  const p = read(PREVIEW_KEY);
  preview = isTheme(p) ? p : null;
  apply();
}

export function setPreview(t: ThemeId | null) {
  preview = t;
  write(PREVIEW_KEY, t);
  apply();
}

/** Al entrar a un calendario (o salir: null). Devuelve false si todavía no se sabe de qué tipo es. */
export function enterCalendar(code: string | null): boolean {
  synced = true;
  openCode = code;
  const saved = code ? read(calKey(code)) : FOLLOWS;
  locked = isTheme(saved) ? saved : null;
  if (saved === null) document.documentElement.setAttribute("data-theme-wait", "");
  else ready();
  apply();
  return saved !== null;
}

/** Ya se sabe el tipo de un calendario (o no se pudo saber: null). */
export function calendarTypeKnown(code: string, type: string | null) {
  if (typeof document === "undefined") return;
  const fixed = fixedThemeFor(type);
  if (type) write(calKey(code), fixed ?? FOLLOWS);
  if (code !== openCode) return;
  if (type) locked = fixed;
  ready();
  apply();
}

/** Corre antes de pintar la página para que no se vea primero otro estilo. Repite en pequeño lo de arriba. */
export const themeBootScript = `(function(){try{var d=document.documentElement,ok=${JSON.stringify(Object.keys(THEMES))},p=localStorage.getItem("${PREVIEW_KEY}"),m=location.pathname.match(/^\\/c\\/([^/]+)/),t=ok.indexOf(p)>=0?p:null;if(m){var s=localStorage.getItem("lazo:cal-theme:"+decodeURIComponent(m[1]).replace(/\\s/g,"").toUpperCase());if(s===null)d.setAttribute("data-theme-wait","");else if(ok.indexOf(s)>=0)t=s}if(t)d.setAttribute("data-theme",t)}catch(e){}})()`;
