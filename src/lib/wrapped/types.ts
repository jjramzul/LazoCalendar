// Tipos del Wrapped. Este archivo solo exporta tipos: no tiene código que se ejecute.

export type MsgKind =
  | "text"
  | "photo"
  | "audio"
  | "video"
  | "sticker"
  | "gif"
  | "doc"
  | "media" // adjunto omitido sin tipo (Android: "<Multimedia omitido>")
  | "deleted"
  | "call";

export type Msg = {
  /** Fecha local del mensaje, tal como sale en el chat. */
  y: number;
  mo: number;
  d: number;
  h: number;
  mi: number;
  s: number;
  /** "2026-03-12" */
  day: string;
  sender: string;
  kind: MsgKind;
  /** Texto del mensaje (o el pie de foto). Vacío si es solo un adjunto. */
  text: string;
};

export type DateOrder = "dmy" | "mdy";

export type ParseOptions = {
  /** Año que se conserva. Por defecto 2026. */
  year?: number;
  /** Fuerza el orden de la fecha (cuando el chat es ambiguo y la persona lo confirmó). */
  dateOrder?: DateOrder;
};

export type ParseResult = {
  /** Solo los mensajes del año pedido, en orden. */
  messages: Msg[];
  /** Participantes de más a menos mensajes (ya sin mensajes del sistema). */
  participants: string[];
  format: "ios" | "android" | "unknown";
  dateOrder: DateOrder;
  /** true si el chat no permite saber si 05/06 es 5 de junio o 6 de mayo. La app debe preguntar. */
  ambiguousDate: boolean;
  /** Mensajes por año, de todo el archivo (para avisar "tu chat es de 2025"). */
  years: Record<string, number>;
  /** Líneas de mensaje reconocidas en todo el archivo. */
  totalMessages: number;
};

export type Counted = { key: string; count: number };

export type SenderStats = {
  name: string;
  messages: number;
  pct: number;
  photos: number;
  audios: number;
  videos: number;
  stickers: number;
};

export type Stats = {
  year: number;
  total: number;
  /** Las dos personas que más escriben (la segunda puede faltar). */
  pair: [string, string];
  /** true si hay un tercero con más del 10 % de los mensajes (parece un grupo). */
  looksLikeGroup: boolean;
  senders: SenderStats[];
  photos: number;
  audios: number;
  videos: number;
  stickers: number;
  /** Adjuntos omitidos de los que no se sabe el tipo (Android). */
  mediaUnknown: number;
  firstDay: string;
  lastDay: string;
  daysTalked: number;
  longestStreak: { days: number; from: string; to: string };
  busiestDay: { day: string; count: number };
  emojis: { emoji: string; count: number }[];
  nicknames: Record<string, { word: string; count: number }[]>;
  loves: Record<string, { teAmo: number; teQuiero: number; teExtrano: number }>;
  spotify: { url: string; count: number }[];
};

export type Excerpt = { id: string; sender: string; day: string; text: string };
