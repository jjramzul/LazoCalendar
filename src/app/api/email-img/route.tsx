import { ImageResponse } from "next/og";

// Bloque central de los correos de Lazo (nombre, mensaje, comprobante, pasos) dibujado como imagen.
// Va como imagen a propósito: el modo oscuro de Gmail/iOS cambia los colores de fondo del HTML pero no toca las imágenes,
// así el color queda idéntico al resto del correo. Solo dibuja texto que recibe (no lee la base de datos).
export const runtime = "nodejs";

const W = 1200;
const T = {
  red: { bg: "#c1121f", fg: "#ffffff", card: "#9e0d19", line: "#e8727b" },
  peach: { bg: "#ffe3cf", fg: "#2a1214", card: "#fff7f0", line: "#e9b9a0" },
  green: { bg: "#0f6b3f", fg: "#ffffff", card: "#0b5731", line: "#4f9a76" },
} as const;
type Theme = keyof typeof T;
const cut = (s: unknown, n: number) => String(s ?? "").slice(0, n);
const lines = (s: string, per: number) => Math.max(1, Math.ceil(s.length / per));

export async function GET(req: Request) {
  const u = new URL(req.url);
  const k = u.searchParams.get("k") ?? "reaction";
  let d: Record<string, unknown> = {};
  try {
    d = JSON.parse(u.searchParams.get("j") ?? "{}");
  } catch {}
  const th: Theme = k === "receipt" ? "peach" : k === "reminder" ? "green" : "red";
  const c = T[th];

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
    const title = cut(d.giftTitle, 80);
    const giftBuf = await fetch(new URL("/email/s-gift-cream.png", u.origin)).then((r) => r.arrayBuffer());
    const giftSrc = `data:image/png;base64,${Buffer.from(giftBuf).toString("base64")}`;
    height = 76 + lines(`Regalo ${d.pos} · ${title}`, 38) * 40 + 67 + 248 + (msg ? 36 + 60 + lines(msg, 48) * 51 : 0);
    el = (
      <div style={{ ...root, height }}>
        <div style={{ display: "flex", fontSize: 26, letterSpacing: 4, fontWeight: 700, textTransform: "uppercase", lineHeight: 1.5 }}>{`Regalo ${cut(d.pos, 4)} · ${title}`}</div>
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
  } else if (k === "receipt") {
    const ls = (Array.isArray(d.lines) ? d.lines : []).slice(0, 6) as { l: string; r: string; strong?: boolean }[];
    const notes = (Array.isArray(d.notes) ? d.notes : []).slice(0, 4).map((x) => cut(x, 120));
    height = 80 + 120 + ls.length * 92 + 30 + notes.length * 66 + 40;
    el = (
      <div style={{ ...root, height }}>
        <div style={{ display: "flex", fontSize: 26, letterSpacing: 5, fontWeight: 700, textTransform: "uppercase" }}>{`Comprobante ${cut(d.num, 20)}`}</div>
        <div style={{ display: "flex", fontSize: 36, marginTop: 14, lineHeight: 1.4 }}>Ya puedes crear tu calendario y llenarlo de regalos para esa persona especial.</div>
        <div style={{ display: "flex", flexDirection: "column", width: "100%", marginTop: 26, background: c.card, borderRadius: 30, padding: "10px 40px" }}>
          {ls.map((x, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "22px 0", borderBottom: i < ls.length - 1 ? `3px solid ${c.line}` : "none", fontSize: x.strong ? 40 : 32, fontWeight: x.strong ? 700 : 400 }}>
              <div style={{ display: "flex" }}>{cut(x.l, 60)}</div>
              <div style={{ display: "flex", color: x.strong ? "#c1121f" : c.fg }}>{cut(x.r, 24)}</div>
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
  } else {
    const cal = cut(d.calTitle, 80);
    const who = cut(d.who, 60);
    const intro = `Armaste “${cal}” con mucho cariño, pero todavía nadie lo ha abierto. Solo falta mandarle el link a ${who}.`;
    const steps: [string, string][] = [
      ["Copia tu link", "En tu perfil, toca “Compartir” junto a tu calendario."],
      ["Mándaselo por WhatsApp", "Cada día se abre un regalo nuevo: mientras antes lo reciba, más días disfruta."],
      ["Recibe sus reacciones", "Te avisamos por correo cada vez que reaccione."],
    ];
    height = 60 + lines(intro, 48) * 58 + 70 + 3 * 150 + 130;
    el = (
      <div style={{ ...root, height }}>
        <div style={{ display: "flex", fontSize: 36, lineHeight: 1.5 }}>{intro}</div>
        <div style={{ display: "flex", fontSize: 26, letterSpacing: 5, fontWeight: 700, textTransform: "uppercase", marginTop: 34, alignSelf: "flex-start" }}>Solo 3 pasos</div>
        {steps.map(([t, s], i) => (
          <div key={i} style={{ display: "flex", width: "100%", alignItems: "flex-start", marginTop: 24, textAlign: "left" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 76, height: 76, borderRadius: 38, background: "#ffffff", color: "#0f6b3f", fontSize: 44, fontWeight: 700, marginRight: 28, flexShrink: 0 }}>{i + 1}</div>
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
