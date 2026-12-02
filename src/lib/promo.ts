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
