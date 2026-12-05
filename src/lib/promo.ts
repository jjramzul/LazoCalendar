import type { Promo } from "./api";

/** Clave para recordar (por navegador) que ya se mostró esta promoción. Si cambia el % o la fecha, vuelve a salir. */
export const promoKey = (p: Promo) => `lazo:promo-seen:${p.percent}:${p.ends_at ?? "sin-fin"}`;

/** "24 de diciembre" en hora de Colombia. */
export function promoEnd(p: Promo): string {
  if (!p.ends_at) return "";
  return new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", timeZone: "America/Bogota" }).format(new Date(new Date(p.ends_at).getTime() - 60e3));
}

/** Días que quedan (mínimo 1 mientras esté vigente). */
export function promoDaysLeft(p: Promo): number | null {
  if (!p.ends_at) return null;
  return Math.max(1, Math.ceil((new Date(p.ends_at).getTime() - Date.now()) / 86400e3));
}

/** Número de día (calendario de Colombia) de un instante, para contar "días que faltan" igual que las fechas especiales. */
function bogotaDayNumber(ms: number): number {
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms)).split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400e3);
}

/** Texto de cuenta regresiva escalonado: "quedan N días" → "termina en 2 d 14 h" (menos de 3 días) → "hoy termina" (último día). */
export function promoCountdown(p: Promo | null | undefined, now = Date.now()): string | null {
  if (!p?.active || !p.ends_at) return null;
  const ms = new Date(p.ends_at).getTime() - now;
  if (ms <= 0) return null;
  const H = 3600e3;
  const D = 24 * H;
  if (ms < D) return "hoy termina";
  if (ms < 3 * D) return `termina en ${Math.floor(ms / D)} d ${Math.floor((ms % D) / H)} h`;
  // Días de calendario hasta el último día de la promo (la promo termina a las 11:59 p. m. de ese día).
  const days = bogotaDayNumber(new Date(p.ends_at).getTime() - 60e3) - bogotaDayNumber(now);
  return `quedan ${Math.max(3, days)} días`;
}

/** Horas que faltan para que termine la promo (null si no hay promo vigente con fecha). */
export function promoHoursLeft(p: Promo | null | undefined, now = Date.now()): number | null {
  if (!p?.active || !p.ends_at) return null;
  const ms = new Date(p.ends_at).getTime() - now;
  return ms > 0 ? ms / 3600e3 : null;
}

/** Regalos que alcanza un adviento creado hoy (el primero se abre mañana o el 1 de dic., el último el 24). null si ya alcanza los 24 o no queda tiempo. */
export function adventLeft(now = new Date()): number | null {
  const y = now.getFullYear();
  const today = new Date(y, now.getMonth(), now.getDate()).getTime();
  const start = Math.max(today + 86400000, new Date(y, 11, 1).getTime());
  const n = Math.round((new Date(y, 11, 24).getTime() - start) / 86400000) + 1;
  return n >= 1 && n < 24 ? n : null;
}
