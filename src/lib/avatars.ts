export type AvatarCat = { id: string; label: string; items: { id: string; label: string }[] };

export const AVATAR_CATS: AvatarCat[] = [
  { id: "personas", label: "Personas", items: [
    { id: "hombre_rubio", label: "Hombre rubio" }, { id: "mujer_rubia", label: "Mujer rubia" },
    { id: "hombre_negro", label: "Hombre de cabello negro" }, { id: "mujer_negra", label: "Mujer de cabello negro" },
    { id: "hombre_oscuro", label: "Hombre de tez oscura" }, { id: "mujer_oscura", label: "Mujer de tez oscura" },
    { id: "nino", label: "Niño" }, { id: "nina", label: "Niña" },
    { id: "abuelo", label: "Abuelo" }, { id: "abuela", label: "Abuela" },
    { id: "papa", label: "Papá" }, { id: "mama", label: "Mamá" },
    { id: "bebe", label: "Bebé" }, { id: "pareja", label: "Pareja" },
  ] },
  { id: "navidad", label: "Navidad", items: [
    { id: "santa", label: "Santa" }, { id: "duende", label: "Duende" }, { id: "muneco", label: "Muñeco de nieve" },
    { id: "ciervo", label: "Ciervo" }, { id: "panda", label: "Panda con gorro" }, { id: "angel", label: "Ángel" },
  ] },
  { id: "natividad", label: "Natividad y Reyes", items: [
    { id: "nino_jesus", label: "Niño Jesús" }, { id: "maria", label: "María" }, { id: "jose", label: "José" },
    { id: "melchor", label: "Melchor" }, { id: "gaspar", label: "Gaspar" }, { id: "baltasar", label: "Baltasar" },
    { id: "pastorcito", label: "Pastorcito" },
  ] },
  { id: "amor", label: "Amor", items: [
    { id: "osito_corazon", label: "Osito con corazón" }, { id: "pinguinos", label: "Pingüinos enamorados" },
    { id: "cupido", label: "Cupido" }, { id: "conejo_rosa", label: "Conejo con rosa" }, { id: "gatito_carta", label: "Gatito con carta" },
  ] },
  { id: "animales", label: "Animales", items: [
    { id: "oso", label: "Oso" }, { id: "zorro", label: "Zorro" }, { id: "conejo", label: "Conejo" },
    { id: "pinguino", label: "Pingüino" }, { id: "gatito", label: "Gatito" }, { id: "perrito", label: "Perrito" },
    { id: "buho", label: "Búho" }, { id: "panda_simple", label: "Panda" },
  ] },
  { id: "celebracion", label: "Celebración", items: [
    { id: "cumple", label: "Cumpleaños" }, { id: "graduado", label: "Graduado" },
  ] },
];

export const AVATAR_BGS: { id: string; label: string; a: string; b: string }[] = [
  { id: "rojo", label: "Rojo", a: "#e0432c", b: "#b82a18" },
  { id: "crema", label: "Crema", a: "#fff1e3", b: "#f0d6b4" },
  { id: "dorado", label: "Dorado", a: "#f9c64a", b: "#d9921a" },
  { id: "verde", label: "Verde pino", a: "#2a8a60", b: "#154a34" },
  { id: "azul", label: "Azul noche", a: "#2c4a9a", b: "#16275e" },
  { id: "rosa", label: "Rosa", a: "#ffb8c8", b: "#ee86a0" },
  { id: "morado", label: "Morado", a: "#8a52b0", b: "#522a78" },
  { id: "vino", label: "Vino", a: "#6a2640", b: "#3a1224" },
];

const ALL_IDS = AVATAR_CATS.flatMap((c) => c.items.map((i) => i.id));

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

/** Avatar elegido por el usuario, o uno estable derivado de su id si aún no eligió. */
export function resolveAvatar(uid: string, md: Record<string, unknown> | undefined): { id: string; bg: string; chosen: boolean } {
  const a = typeof md?.avatar === "string" ? md.avatar : "";
  const b = typeof md?.avatar_bg === "string" ? md.avatar_bg : "";
  const okA = ALL_IDS.includes(a);
  const okB = AVATAR_BGS.some((x) => x.id === b);
  const h = hash(uid);
  return {
    id: okA ? a : ALL_IDS[h % ALL_IDS.length],
    bg: okB ? b : AVATAR_BGS[(h >>> 4) % AVATAR_BGS.length].id,
    chosen: okA,
  };
}
