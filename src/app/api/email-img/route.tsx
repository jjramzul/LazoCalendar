import { ImageResponse } from "next/og";
import palettes from "@/lib/emailPalettes.json";
import { DEFAULT_THEME, isTheme, THEMES, type ThemeId } from "@/lib/themes";

// Bloque central de los correos de Lazo (nombre, mensaje, comprobante, pasos) dibujado como imagen.
// Va como imagen a propósito: el modo oscuro de Gmail/iOS cambia los colores de fondo del HTML pero no toca las imágenes,
// así el color queda idéntico al resto del correo. Solo dibuja texto que recibe (no lee la base de datos).

const W = 1200;
type Rgb = [number, number, number];
const rgb = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
/** Mezcla `a` con `b`: k=0 es `a`, k=1 es `b`. */
const mix = (a: string, b: string, k: number) => `#${rgb(a).map((x, i) => Math.round(x + (rgb(b)[i] - x) * k).toString(16).padStart(2, "0")).join("")}`;

/** Colores de cada fondo del correo según el estilo. Navidad conserva los suyos exactos. */
function colorsFor(theme: ThemeId) {
  if (theme === DEFAULT_THEME) return {
    red: { bg: "#c1121f", fg: "#ffffff", card: "#9e0d19", line: "#e8727b" },
    peach: { bg: "#ffe3cf", fg: "#2a1214", card: "#fff7f0", line: "#e9b9a0" },
    green: { bg: "#0f6b3f", fg: "#ffffff", card: "#0b5731", line: "#4f9a76" },
  };
  const p = palettes[theme];
  const dark = (bg: string) => ({ bg, fg: "#ffffff", card: theme === "halloween" && bg === p.green ? mix(bg, "#ffffff", 0.1) : mix(bg, "#000000", 0.2), line: mix(bg, "#ffffff", 0.4) });
  return { red: dark(p.red), peach: { bg: p.peach, fg: "#2a1214", card: mix(p.peach, "#ffffff", 0.7), line: mix(p.peach, p.red, 0.2) }, green: dark(p.green) };
}
type Slot = keyof ReturnType<typeof colorsFor>;
const cut = (s: unknown, n: number) => String(s ?? "").slice(0, n);
const lines = (s: string, per: number) => Math.max(1, Math.ceil(s.length / per));

export async function GET(req: Request) {
  const u = new URL(req.url);
  const k = u.searchParams.get("k") ?? "reaction";
  let d: Record<string, unknown> = {};
  try {
    d = JSON.parse(u.searchParams.get("j") ?? "{}");
  } catch {}
  // d.t = estilo del correo; d.o = estilo activo de la app, para el nombre de la oferta.
  const theme: ThemeId = isTheme(d.t) ? d.t : DEFAULT_THEME;
  const offer = THEMES[isTheme(d.o) ? d.o : theme].offer;
  const th: Slot = k === "receipt" ? "peach" : k === "reminder" || k === "fill" ? "green" : "red";
  const colors = colorsFor(theme);
  const c = colors[th];
  const accent = colors.red.bg;

  const [f4, f7] = await Promise.all(
    ["baloo-400", "baloo-700"].map((n) => fetch(new URL(`/email/fonts/${n}.woff`, u.origin)).then((r) => r.arrayBuffer())),
  );
  const fonts = [
    { name: "Baloo", data: f4, weight: 400 as const, style: "normal" as const },
    { name: "Baloo", data: f7, weight: 700 as const, style: "normal" as const },
  ];
  const root = { display: "flex", flexDirection: "column", alignItems: "center", width: W, background: c.bg, color: c.fg, fontFamily: "Baloo", padding: "20px 70px 56px", textAlign: "center" } as const;

  let height = 600;
  let el;

  if (k === "reaction") {
    const msg = cut(d.msg, 280);
    const tag = d.single ? "Regalo" : `Regalo ${cut(d.pos, 4)}`; // el regalo único no tiene número
    const title = cut(d.giftTitle, 80);
    const giftBuf = await fetch(new URL(`/email/${theme === DEFAULT_THEME ? "" : `${theme}/`}s-gift-cream.png`, u.origin)).then((r) => r.arrayBuffer());
    const giftSrc = `data:image/png;base64,${Buffer.from(giftBuf).toString("base64")}`;
    height = 76 + lines(`${tag} · ${title}`, 38) * 40 + 67 + 248 + (msg ? 36 + 60 + lines(msg, 48) * 51 : 0);
    el = (
      <div style={{ ...root, height }}>
        <div style={{ display: "flex", fontSize: 26, letterSpacing: 4, fontWeight: 700, textTransform: "uppercase", lineHeight: 1.5 }}>{`${tag} · ${title}`}</div>
        <div style={{ display: "flex", fontSize: 38, marginTop: 14, lineHeight: 1.4 }}>
          <b style={{ marginRight: 10 }}>{cut(d.who, 60)}</b>
          {`${cut(d.verb, 30)} ${cut(d.target, 30)}.`}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={giftSrc} width={220} height={220} style={{ marginTop: 28 }} alt="" />
        {msg ? (
          <div style={{ display: "flex", width: "100%", marginTop: 36, background: c.card, borderRadius: 30, padding: "30px 36px", fontSize: 34, lineHeight: 1.5, textAlign: "left" }}>{`“${msg}”`}</div>
        ) : null}
      </div>
    );
  } else if (k === "upsell") {
    const who = cut(d.who, 60);
    const pct = Number(d.pct) || 0;
    const title = `${who} abrió tu regalo. ¿Quién más merece un calendario?`;
    const price = cut(d.price, 16);
    const now = cut(d.now, 16);
    const ends = cut(d.ends, 24);
    const sub = `Compra un segundo calendario para otra persona especial.${pct > 0 && ends ? ` Hasta el ${ends}.` : ""} Un solo pago, sin suscripción.`;
    // Alto con margen de sobra (estimación conservadora); la tarjeta rellena todo el alto y centra el contenido,
    // así nunca se corta y se ve igual con nombres cortos o largos.
    height = 120 + (pct > 0 ? 50 : 0) + lines(title, 26) * 58 + 24 + 110 + 24 + lines(sub, 48) * 40 + 60;
    el = (
      <div style={{ ...root, height, padding: "20px 70px" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: "100%", height: "100%", background: "#fff1e3", color: "#2a1214", borderRadius: 40, padding: "30px 44px" }}>
          {pct > 0 ? (
            <div style={{ display: "flex", fontSize: 24, letterSpacing: 5, fontWeight: 700, textTransform: "uppercase", color: accent, marginBottom: 16 }}>{offer}</div>
          ) : null}
          <div style={{ display: "flex", fontSize: 46, fontWeight: 700, lineHeight: 1.2, textAlign: "center" }}>{title}</div>
          <div style={{ display: "flex", alignItems: "center", marginTop: 24 }}>
            {pct > 0 ? (
              <div style={{ display: "flex", alignItems: "baseline", fontSize: 96, fontWeight: 700, color: accent, marginRight: 30, lineHeight: 1 }}>{`${pct}%`}</div>
            ) : null}
            <div style={{ display: "flex", flexDirection: "column", alignItems: pct > 0 ? "flex-start" : "center" }}>
              {pct > 0 ? <div style={{ display: "flex", fontSize: 30, opacity: 0.6, textDecoration: "line-through" }}>{price}</div> : null}
              <div style={{ display: "flex", fontSize: pct > 0 ? 56 : 64, fontWeight: 700, lineHeight: 1.1 }}>{pct > 0 ? now : price}</div>
            </div>
          </div>
          <div style={{ display: "flex", fontSize: 28, lineHeight: 1.4, marginTop: 20, opacity: 0.8, textAlign: "center" }}>{sub}</div>
        </div>
      </div>
    );
  } else if (k === "lastcall") {
    const eyebrow = cut(d.eyebrow, 40);
    const pct = Number(d.pct) || 0;
    const title = cut(d.title, 90);
    const price = cut(d.price, 16);
    const now = cut(d.now, 16);
    const sub = cut(d.sub, 140);
    height = 120 + 50 + lines(title, 26) * 58 + 24 + 110 + 24 + lines(sub, 48) * 40 + 60;
    el = (
      <div style={{ ...root, height, padding: "20px 70px" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: "100%", height: "100%", background: "#fff1e3", color: "#2a1214", borderRadius: 40, padding: "30px 44px" }}>
          <div style={{ display: "flex", fontSize: 24, letterSpacing: 5, fontWeight: 700, textTransform: "uppercase", color: accent, marginBottom: 16 }}>{eyebrow}</div>
          <div style={{ display: "flex", fontSize: 46, fontWeight: 700, lineHeight: 1.2, textAlign: "center" }}>{title}</div>
          <div style={{ display: "flex", alignItems: "center", marginTop: 24 }}>
            {pct > 0 ? <div style={{ display: "flex", alignItems: "baseline", fontSize: 96, fontWeight: 700, color: accent, marginRight: 30, lineHeight: 1 }}>{`${pct}%`}</div> : null}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
              <div style={{ display: "flex", fontSize: 30, opacity: 0.6, textDecoration: "line-through" }}>{price}</div>
              <div style={{ display: "flex", fontSize: 56, fontWeight: 700, lineHeight: 1.1 }}>{now}</div>
            </div>
          </div>
          <div style={{ display: "flex", fontSize: 28, lineHeight: 1.4, marginTop: 20, opacity: 0.8, textAlign: "center" }}>{sub}</div>
        </div>
      </div>
    );
  } else if (k === "receipt") {
    const ls = (Array.isArray(d.lines) ? d.lines : []).slice(0, 6) as { l: string; r: string; strong?: boolean }[];
    const notes = (Array.isArray(d.notes) ? d.notes : []).slice(0, 4).map((x) => cut(x, 120));
    height = 80 + 120 + ls.length * 92 + 30 + notes.length * 66 + 40;
    el = (
      <div style={{ ...root, height }}>
        <div style={{ display: "flex", fontSize: 26, letterSpacing: 5, fontWeight: 700, textTransform: "uppercase" }}>{`Comprobante ${cut(d.num, 20)}`}</div>
        <div style={{ display: "flex", fontSize: 36, marginTop: 14, lineHeight: 1.4 }}>{d.single ? "Tu regalo ya está desbloqueado. Solo falta mandárselo a esa persona especial." : "Ya puedes crear tu calendario y llenarlo de regalos para esa persona especial."}</div>
        <div style={{ display: "flex", flexDirection: "column", width: "100%", marginTop: 26, background: c.card, borderRadius: 30, padding: "10px 40px" }}>
          {ls.map((x, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "22px 0", borderBottom: i < ls.length - 1 ? `3px solid ${c.line}` : "none", fontSize: x.strong ? 40 : 32, fontWeight: x.strong ? 700 : 400 }}>
              <div style={{ display: "flex" }}>{cut(x.l, 60)}</div>
              <div style={{ display: "flex", color: x.strong ? accent : c.fg }}>{cut(x.r, 24)}</div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 26, fontSize: 28, lineHeight: 1.6, opacity: 0.85 }}>
          {notes.map((n, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "center" }}>{n}</div>
          ))}
        </div>
      </div>
    );
  } else if (k === "fill") {
    const cal = cut(d.calTitle, 80);
    const who = cut(d.who, 60);
    const days = (Array.isArray(d.days) ? d.days : []).slice(0, 4) as { pos: number; when: string }[];
    const one = days.length <= 1;
    const head = one ? "Mañana se abre un regalo vacío" : "Mañana se abren regalos vacíos";
    const intro = `En “${cal}” ${one ? "hay un regalo que todavía no tiene nada" : "hay regalos que todavía no tienen nada"}. ${one ? "Llénalo" : "Llénalos"} a tiempo para que ${who} no encuentre una caja vacía.`;
    height = 60 + 70 + lines(intro, 48) * 58 + 30 + days.length * 110 + 40 + 100 + 20;
    el = (
      <div style={{ ...root, height }}>
        <div style={{ display: "flex", fontSize: 26, letterSpacing: 5, fontWeight: 700, textTransform: "uppercase", marginTop: 20 }}>{head}</div>
        <div style={{ display: "flex", fontSize: 36, lineHeight: 1.5, marginTop: 20 }}>{intro}</div>
        <div style={{ display: "flex", flexDirection: "column", width: "100%", marginTop: 30, background: c.card, borderRadius: 30, padding: "10px 40px" }}>
          {days.map((x, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "26px 0", borderBottom: i < days.length - 1 ? `3px solid ${c.line}` : "none", fontSize: 34 }}>
              <div style={{ display: "flex", fontWeight: 700 }}>{`Día ${cut(x.pos, 4)}`}</div>
              <div style={{ display: "flex" }}>{`Se abre el ${cut(x.when, 40)}`}</div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", marginTop: 40, padding: "22px 60px", borderRadius: 999, background: "#ffffff", color: c.bg, fontSize: 38, fontWeight: 700 }}>{one ? "Llenar el regalo" : "Llenar los regalos"}</div>
      </div>
    );
  } else {
    const cal = cut(d.calTitle, 80);
    const who = cut(d.who, 60);
    const intro = `Armaste “${cal}” con mucho cariño, pero todavía nadie lo ha abierto. Solo falta mandarle el link a ${who}.`;
    const steps: [string, string][] = [
      ["Copia tu link", `En tu perfil, toca “Compartir” junto a tu ${d.single ? "regalo" : "calendario"}.`],
      ["Mándaselo por WhatsApp", d.single ? "Lo abre desde el link, sin crear una cuenta." : "Cada día se abre un regalo nuevo: mientras antes lo reciba, más días disfruta."],
      ["Recibe sus reacciones", "Te avisamos por correo cada vez que reaccione."],
    ];
    height = 60 + lines(intro, 48) * 58 + 70 + 3 * 150 + 130;
    el = (
      <div style={{ ...root, height }}>
        <div style={{ display: "flex", fontSize: 36, lineHeight: 1.5 }}>{intro}</div>
        <div style={{ display: "flex", fontSize: 26, letterSpacing: 5, fontWeight: 700, textTransform: "uppercase", marginTop: 34, alignSelf: "flex-start" }}>Solo 3 pasos</div>
        {steps.map(([t, s], i) => (
          <div key={i} style={{ display: "flex", width: "100%", alignItems: "flex-start", marginTop: 24, textAlign: "left" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 76, height: 76, borderRadius: 38, background: "#ffffff", color: c.bg, fontSize: 44, fontWeight: 700, marginRight: 28, flexShrink: 0 }}>{i + 1}</div>
            <div style={{ display: "flex", flexDirection: "column", fontSize: 32, lineHeight: 1.4, maxWidth: 900 }}>
              <div style={{ display: "flex", fontWeight: 700, fontSize: 36 }}>{t}</div>
              <div style={{ display: "flex" }}>{s}</div>
            </div>
          </div>
        ))}
        <div style={{ display: "flex", flexDirection: "column", alignSelf: "flex-start", marginTop: 34, fontSize: 28, lineHeight: 1.5, textAlign: "left" }}>
          <div style={{ display: "flex" }}>¿Algo no funcionó o no te quedó claro? Respóndeme este correo, que lo leo yo.</div>
          <div style={{ display: "flex", fontWeight: 700 }}>Juan, creador de Lazo</div>
        </div>
      </div>
    );
  }

  return new ImageResponse(el, { width: W, height, fonts, headers: { "cache-control": "public, max-age=31536000, immutable" } });
}
