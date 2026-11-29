// Datos de ejemplo (se reemplazan por Supabase en el Paso 2)
export const TODAY = 5;
export const TOTAL = 24;

export type DemoGift = { title: string; tag: string; text: string };

const GIFTS: Record<number, DemoGift> = {
  1: { title: "Nuestro primer plan", tag: "Recuerdo", text: "Todo empezó con un plan sencillo y mira dónde estamos. Gracias por cada día desde entonces." },
  2: { title: "Una canción para ti", tag: "Música", text: "Esta canción suena en mi cabeza cuando pienso en ti. Dale play y bailas un ratico." },
  3: { title: "Reto del día", tag: "Reto", text: "Hoy tu reto es mandarme una foto de lo más bonito que veas. Sin pensarlo mucho." },
  4: { title: "Regalo para reclamar", tag: "Para reclamar", text: "Vale por una cena donde tú elijas. Reclámalo cuando quieras." },
  5: { title: "Nuestra foto favorita", tag: "Foto con historia", text: "Esta foto la elegí porque [lo que recuerdas de ese día]. Cada vez que la veo me acuerdo de [lo que sentiste]." },
};

export function giftFor(day: number): DemoGift {
  return GIFTS[day] ?? { title: `Regalo ${day}`, tag: "Sorpresa", text: "Aquí irá el contenido de este regalo." };
}

export const ICONS = ["gift_cream", "ball", "cane", "star"];
export const FROM = "Juan";
