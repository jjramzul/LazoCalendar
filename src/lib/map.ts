import type { MapIcon, MapPlace } from "./api";

/** Mapa base gratis y sin llave (datos de OpenStreetMap). Estilo claro y minimalista. */
export const MAP_STYLE = "https://tiles.openfreemap.org/styles/positron";

export const MAP_LOCALE = {
  "CooperativeGesturesHandler.WindowsHelpText": "Usa Ctrl + rueda para acercar el mapa",
  "CooperativeGesturesHandler.MacHelpText": "Usa ⌘ + rueda para acercar el mapa",
  "CooperativeGesturesHandler.MobileHelpText": "Usa dos dedos para mover el mapa",
};

export const MAP_ICONS: Record<MapIcon, { label: string; d: string }> = {
  heart: { label: "Corazón", d: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" },
  star: { label: "Estrella", d: "M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" },
  home: { label: "Casa", d: "M4 11l8-7 8 7M6 10v9h12v-9M10 19v-5h4v5" },
  plane: { label: "Viaje", d: "M21 3L3 10.5l7 2.5 2.5 7L21 3zM10 13l11-10" },
  food: { label: "Comida", d: "M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 2-2 6 0 8v10" },
  music: { label: "Música", d: "M9 18V6l10-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM19 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" },
  camera: { label: "Foto", d: "M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z" },
  gift: { label: "Regalo", d: "M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-2 0-4-1-4-3 2 0 4 1 4 3zM12 7c2 0 4-1 4-3-2 0-4 1-4 3z" },
};
export const MAP_ICON_IDS = Object.keys(MAP_ICONS) as MapIcon[];

/** SVG como texto (para los pines del mapa, que se crean fuera de React). Usa el color del texto. */
export function iconSvg(icon: MapIcon, size = 22): string {
  const d = (MAP_ICONS[icon] ?? MAP_ICONS.heart).d;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
}

export function reducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
}

/** Limpia lo que llega del servidor: solo lugares con coordenadas válidas y textos acotados. */
export function cleanPlaces(raw: unknown): MapPlace[] {
  if (!Array.isArray(raw)) return [];
  const out: MapPlace[] = [];
  for (const x of raw) {
    if (!x || typeof x !== "object") continue;
    const o = x as Record<string, unknown>;
    const lat = Number(o.lat);
    const lng = Number(o.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;
    const icon = typeof o.icon === "string" && o.icon in MAP_ICONS ? (o.icon as MapIcon) : "heart";
    const media = typeof o.media === "string" && o.media && !/^https?:/i.test(o.media) ? o.media : undefined;
    const place = typeof o.place === "string" ? o.place.trim().slice(0, 80) : "";
    out.push({
      title: typeof o.title === "string" ? o.title.slice(0, 60) : "",
      text: typeof o.text === "string" ? o.text.slice(0, 400) : "",
      lat, lng, icon, ...(place ? { place } : {}), ...(media ? { media } : {}),
    });
    if (out.length >= 15) break;
  }
  return out;
}

/** Carga MapLibre y apunta su worker al archivo estático (Turbopack no resuelve bien el worker interno). */
export async function loadMapLibre() {
  const ml = await import("maplibre-gl");
  try { ml.setWorkerUrl(`${window.location.origin}/maplibre/maplibre-gl-worker.mjs`); } catch { /* ya fijado */ }
  return ml;
}
