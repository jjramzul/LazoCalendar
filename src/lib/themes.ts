// Estilos de la app. Los colores y la letra de cada uno están en src/app/themes.css; las imágenes, en public/3d.

export type ThemeId = "clasico" | "navidad" | "ano-nuevo" | "san-valentin" | "dia-madre" | "dia-padre" | "halloween" | "cumpleanos";

/** Nombres de las imágenes 3D: cada estilo tiene la suya con el mismo nombre (ej. en Año Nuevo, "tree" es la champaña). */
export type ThemeImage = "tree" | "star" | "cane" | "ball" | "gift_red" | "gift_green" | "gift_cream";

/** Lo que se puede crear: los tipos de calendario y el Wrapped. */
export type GiftType = "adviento" | "cumpleanos" | "personalizado" | "wrapped";

export type Theme = {
  id: ThemeId;
  label: string;
  text: string;
  /** Se puede elegir en el admin como estilo de la app. Los que no, solo se usan en un tipo de calendario. */
  selectable: boolean;
  /** Color de la barra del navegador en el celular. */
  bar: string;
  colors: string[];
  offer: string;
  promo: string;
  /** Tipo de regalo que sale primero y ya elegido al crear. */
  gift: GiftType;
  confetti: string[];
};

export const DEFAULT_THEME: ThemeId = "navidad";

export const THEMES: Record<ThemeId, Theme> = {
  clasico: {
    id: "clasico", label: "Todo el año", text: "El rojo de siempre, con lazos, regalos y cartas.", selectable: true, bar: "#231612",
    colors: ["#231612", "#cf3520", "#14a352", "#ffd98a", "#fff1e3"],
    offer: "Oferta especial", promo: "Promo", gift: "personalizado",
    confetti: ["#cf3520", "#ffd36b", "#fff1e3", "#ff8a5c", "#f7c3a2", "#e2452c"],
  },
  navidad: {
    id: "navidad", label: "Navidad", text: "Rojo, verde y dorado, con árbol y bastones.", selectable: true, bar: "#231612",
    colors: ["#231612", "#cf3520", "#14a352", "#ffd98a", "#fff1e3"],
    offer: "Oferta de Navidad", promo: "Promo Navidad", gift: "adviento",
    confetti: ["#cf3520", "#ffd36b", "#fff1e3", "#14a352", "#ff8a5c", "#f7c3a2"],
  },
  "ano-nuevo": {
    id: "ano-nuevo", label: "Año Nuevo", text: "El rojo de siempre con dorado, champaña, copas y reloj.", selectable: true, bar: "#320e0b",
    colors: ["#320e0b", "#cf3520", "#d9a21b", "#ffd98a", "#fff1e3"],
    offer: "Oferta de Año Nuevo", promo: "Promo Año Nuevo", gift: "wrapped",
    confetti: ["#cf3520", "#ffd36b", "#fff1e3", "#ffb938", "#ff8a5c", "#ffd98a"],
  },
  "san-valentin": {
    id: "san-valentin", label: "San Valentín", text: "Rubí y crema, con rosas, corazones y chocolates.", selectable: true, bar: "#320810",
    colors: ["#320810", "#cd1c34", "#d65c74", "#ffc85c", "#fff1df"],
    offer: "Oferta de San Valentín", promo: "Promo San Valentín", gift: "personalizado",
    confetti: ["#e0233c", "#ff8d9c", "#fff1df", "#ffc85c", "#bd1029", "#ffdccb"],
  },
  "dia-madre": {
    id: "dia-madre", label: "Día de la Madre", text: "Rubí y crema, con tulipanes, margaritas y una taza de té.", selectable: true, bar: "#320810",
    colors: ["#320810", "#cd1c34", "#d65c74", "#ffc85c", "#fff1df"],
    offer: "Oferta del Día de la Madre", promo: "Promo Día de la Madre", gift: "personalizado",
    confetti: ["#e0233c", "#ff8d9c", "#fffaf0", "#ffc85c", "#bd1029", "#ffdccb"],
  },
  "dia-padre": {
    id: "dia-padre", label: "Día del Padre", text: "Vino y dorado, con trofeo, corbata, café y balón.", selectable: true, bar: "#2a0d12",
    colors: ["#2a0d12", "#a62236", "#b67442", "#ffd98a", "#fff1df"],
    offer: "Oferta del Día del Padre", promo: "Promo Día del Padre", gift: "personalizado",
    confetti: ["#9c1f33", "#ffb938", "#fff1df", "#c8405a", "#ffd98a", "#b67442"],
  },
  halloween: {
    id: "halloween", label: "Halloween", text: "Naranja y negro, con calabaza, fantasma y dulces.", selectable: true, bar: "#15120f",
    colors: ["#15120f", "#be540e", "#f57f1f", "#ffcf4d", "#fff1df"],
    offer: "Oferta de Halloween", promo: "Promo de Halloween", gift: "personalizado",
    confetti: ["#f57f1f", "#ffcf4d", "#fffaf0", "#7d4cc8", "#ffa23e", "#746a7c"],
  },
  cumpleanos: {
    id: "cumpleanos", label: "Cumpleaños", text: "Ciruela, coral y dorado, con pastel y globos.", selectable: false, bar: "#2b0f33",
    colors: ["#2b0f33", "#d63a64", "#2a9fb4", "#ffd76e", "#ffe9de"],
    offer: "Oferta especial", promo: "Promo", gift: "cumpleanos",
    confetti: ["#ff5f82", "#ffd76e", "#38c2d6", "#a874f0", "#ff9d5c", "#7ddc8a"],
  },
};

/** Tipos de calendario con look fijo: no cambian con el estilo activo. */
const FIXED_BY_TYPE: Record<string, ThemeId> = { adviento: "navidad", cumpleanos: "cumpleanos" };

export const fixedThemeFor = (type: string | null | undefined): ThemeId | null => (type ? FIXED_BY_TYPE[type] ?? null : null);

export const isTheme = (x: unknown): x is ThemeId => typeof x === "string" && Object.hasOwn(THEMES, x);

export const themeImage = (theme: ThemeId, name: ThemeImage) => (theme === DEFAULT_THEME ? `/3d/${name}.png` : `/3d/${theme}/${name}.png`);
