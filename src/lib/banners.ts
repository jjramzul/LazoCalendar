import type { MyCalendar } from "./api";
import type { Intent } from "./intent";

export type BannerId = "ocasion" | "repetir" | "cumple";
export type BannerData = {
  id: BannerId;
  key: string; // identifica este banner concreto (para el tope de 1 al día)
  theme: "rose" | "green" | "gold";
  eyebrow: string;
  title: string;
  sub: string;
  cta: string;
  intent: Intent;
};

const DAY = 86400000;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** n-ésimo día de la semana (0=domingo) de un mes (0=enero). */
function nthWeekday(year: number, month: number, weekday: number, n: number): Date {
  const first = new Date(year, month, 1);
  const shift = (weekday - first.getDay() + 7) % 7;
  return new Date(year, month, 1 + shift + (n - 1) * 7);
}

export type Occ = { label: string; date: Date; days: number };

/** Próximas fechas especiales (Colombia) y cuántos días faltan. */
export function upcomingOccasions(now: Date): Occ[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const out: Occ[] = [];
  for (const y of [now.getFullYear(), now.getFullYear() + 1]) {
    const list: [string, Date][] = [
      ["San Valentín", new Date(y, 1, 14)],
      ["el Día de la Madre", nthWeekday(y, 4, 0, 2)],
      ["el Día del Padre", nthWeekday(y, 5, 0, 3)],
      ["Amor y Amistad", nthWeekday(y, 8, 6, 3)],
      ["la Navidad", new Date(y, 11, 24)],
    ];
    for (const [label, date] of list) {
      const days = Math.round((date.getTime() - today.getTime()) / DAY);
      if (days >= 0) out.push({ label, date, days });
    }
  }
  return out.sort((a, b) => a.days - b.days);
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Elige el banner a mostrar: primero la fecha más cercana, luego repetir, luego cumpleaños. */
export function pickBanner(calendars: MyCalendar[], now = new Date()): BannerData | null {
  const near = upcomingOccasions(now).find((o) => o.days >= 3 && o.days <= 28);
  if (near) {
    return {
      id: "ocasion",
      key: `ocasion:${near.label}:${near.date.getFullYear()}`,
      theme: "rose",
      eyebrow: `Faltan ${near.days} días`,
      title: `${cap(near.label)} se acerca`,
      sub: "Prepárale un calendario de regalos con cuenta regresiva hasta ese día.",
      cta: "Crear para esta fecha",
      intent: { occ: { type: "personalizado", label: cap(near.label), date: iso(near.date) } },
    };
  }
  const copiable = calendars.filter((c) => c.type !== "unico"); // el regalo único no se duplica
  if (copiable.length > 0) {
    const today = iso(now);
    const last = copiable[copiable.length - 1];
    const [y, m, d] = last.start_date.split("-").map(Number);
    const end = iso(new Date(y, m - 1, d + last.gift_count - 1));
    const ended = end < today;
    return {
      id: "repetir",
      key: `repetir:${last.gift_code}`,
      theme: "green",
      eyebrow: ended ? "Ya terminó" : "Repite lo que ya hiciste",
      title: ended ? `¿Repetimos «${last.title}»?` : `Copia «${last.title}» para otra persona`,
      sub: "Te copiamos los tipos de regalo y los títulos. Los textos los escribes tú, para que sea único.",
      cta: "Duplicar mi calendario",
      intent: { dup: last.gift_code },
    };
  }
  return {
    id: "cumple",
    key: "cumple",
    theme: "gold",
    eyebrow: "Para un cumpleaños",
    title: "¿Se acerca un cumpleaños?",
    sub: "Hazle una cuenta regresiva con un regalo por día hasta su cumpleaños.",
    cta: "Crear calendario de cumpleaños",
    intent: { occ: { type: "cumpleanos", label: "Feliz cumpleaños" } },
  };
}

/** Si ya hay un calendario de cumpleaños y no hay fecha cercana, solo se ofrece repetir. */
export function pickBannerFor(calendars: MyCalendar[], now = new Date()): BannerData | null {
  const b = pickBanner(calendars, now);
  if (b?.id === "cumple" && calendars.some((c) => c.type === "cumpleanos")) return null;
  return b;
}
