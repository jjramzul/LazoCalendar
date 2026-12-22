// Dibujos SVG de la habitación (mismos que el diseño). Todo es arte propio de Lazo.
export const RED = "#e0432c", CREAM = "#fff1e3", GOLD = "#f0b02a", PINK = "#f4a6b8", TEAL = "#4f9aa2";
export const MUS = "#e0a526", ORA = "#d9622a", OLI = "#7d8b3c", WINE = "#6a2640";
const n = (v: number) => Math.round(v * 10) / 10;

export function shade(h: string, f: number) {
  const c = h.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16));
  const k = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
  return "#" + [r, g, b].map((v) => k(v).toString(16).padStart(2, "0")).join("");
}

export function gift(x: number, y: number, s: number, body: string, rib: string, plaid = false) {
  const w = 46 * s, h = 38 * s;
  let o = `<ellipse cx="${x}" cy="${y}" rx="${n(w * 0.62)}" ry="${n(w * 0.14)}" fill="#000" opacity=".18"/>`;
  o += `<rect x="${n(x - w / 2)}" y="${n(y - h)}" width="${n(w)}" height="${n(h)}" rx="${n(5 * s)}" fill="${body}"/>`;
  o += `<rect x="${n(x - w / 2)}" y="${n(y - h * 0.45)}" width="${n(w)}" height="${n(h * 0.45)}" rx="${n(5 * s)}" fill="${shade(body, 0.82)}" opacity=".55"/>`;
  if (plaid) for (const i of [1, 3]) o += `<rect x="${n(x - w / 2 + (i * w) / 5)}" y="${n(y - h)}" width="${n(w / 10)}" height="${n(h)}" fill="#fff" opacity=".22"/>`;
  o += `<rect x="${n(x - w / 2 - 3 * s)}" y="${n(y - h - 10 * s)}" width="${n(w + 6 * s)}" height="${n(12 * s)}" rx="${n(4 * s)}" fill="${shade(body, 1.12)}"/>`;
  o += `<rect x="${n(x - 5 * s)}" y="${n(y - h - 10 * s)}" width="${n(10 * s)}" height="${n(h + 10 * s)}" fill="${rib}"/>`;
  for (const dx of [-9, 9]) o += `<ellipse cx="${n(x + dx * s)}" cy="${n(y - h - 16 * s)}" rx="${n(9 * s)}" ry="${n(6 * s)}" fill="none" stroke="${rib}" stroke-width="${n(4 * s)}"/>`;
  o += `<rect x="${n(x - w / 2 + 5 * s)}" y="${n(y - h + 4 * s)}" width="${n(6 * s)}" height="${n(h * 0.45)}" rx="${n(3 * s)}" fill="#fff" opacity=".35"/>`;
  return o;
}
export function ball(x: number, y: number, r: number, c: string) {
  return (
    `<ellipse cx="${x}" cy="${y}" rx="${n(r * 0.8)}" ry="${n(r * 0.2)}" fill="#000" opacity=".16"/><circle cx="${x}" cy="${n(y - r)}" r="${r}" fill="${c}"/>` +
    `<circle cx="${x}" cy="${n(y - r)}" r="${r}" fill="url(#lz-bshade)"/><ellipse cx="${n(x - r * 0.35)}" cy="${n(y - r * 1.4)}" rx="${n(r * 0.3)}" ry="${n(r * 0.2)}" fill="#fff" opacity=".75"/>` +
    `<rect x="${n(x - r * 0.22)}" y="${n(y - 2 * r - r * 0.2)}" width="${n(r * 0.44)}" height="${n(r * 0.3)}" rx="2" fill="${GOLD}"/>`
  );
}
export function bear(x: number, y: number, s: number) {
  let o = `<ellipse cx="${x}" cy="${y}" rx="${30 * s}" ry="${6 * s}" fill="#000" opacity=".18"/>`;
  o += `<ellipse cx="${x}" cy="${n(y - 18 * s)}" rx="${24 * s}" ry="${20 * s}" fill="#d9622a"/>`;
  for (const dx of [-17, 17]) o += `<circle cx="${n(x + dx * s)}" cy="${n(y - 58 * s)}" r="${9 * s}" fill="#d9622a"/><circle cx="${n(x + dx * s)}" cy="${n(y - 57 * s)}" r="${5 * s}" fill="#ffb08a"/>`;
  o += `<circle cx="${x}" cy="${n(y - 42 * s)}" r="${25 * s}" fill="#e8702a"/><ellipse cx="${x}" cy="${n(y - 35 * s)}" rx="${11 * s}" ry="${8 * s}" fill="#fbeab8"/>`;
  o += `<circle cx="${n(x - 9 * s)}" cy="${n(y - 47 * s)}" r="${3 * s}" fill="#2a100b"/><circle cx="${n(x + 9 * s)}" cy="${n(y - 47 * s)}" r="${3 * s}" fill="#2a100b"/><ellipse cx="${x}" cy="${n(y - 39 * s)}" rx="${4 * s}" ry="${3 * s}" fill="#2a100b"/>`;
  o += `<rect x="${n(x - 20 * s)}" y="${n(y - 26 * s)}" width="${40 * s}" height="${8 * s}" rx="${4 * s}" fill="${RED}"/><rect x="${n(x + 6 * s)}" y="${n(y - 22 * s)}" width="${8 * s}" height="${18 * s}" rx="${3 * s}" fill="${CREAM}"/>`;
  return o;
}
export function candle(x: number, y: number, s = 1) {
  return (
    `<ellipse cx="${x}" cy="${y}" rx="${9 * s}" ry="${2.5 * s}" fill="#000" opacity=".18"/><rect x="${n(x - 6 * s)}" y="${n(y - 34 * s)}" width="${12 * s}" height="${34 * s}" rx="${3 * s}" fill="${CREAM}"/>` +
    `<path d="M${x} ${n(y - 52 * s)} q${n(-7 * s)} ${n(9 * s)} 0 ${n(16 * s)} q${n(7 * s)} ${n(-7 * s)} 0 ${n(-16 * s)}Z" fill="#ffb02a"/>`
  );
}
export function heart(x: number, y: number, s: number, c = RED, rot = 0) {
  return (
    `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><path d="M0 14 C-26 -4 -18 -22 -5 -14 C-2 -12 0 -8 0 -8 C0 -8 2 -12 5 -14 C18 -22 26 -4 0 14Z" fill="${c}" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"/>` +
    `<ellipse cx="-9" cy="-9" rx="4" ry="2.4" fill="#fff" opacity=".8"/></g>`
  );
}
export function star(x: number, y: number, r: number, c = GOLD) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = ((-90 + i * 36) * Math.PI) / 180, rr = i % 2 === 0 ? r : r * 0.45;
    pts.push(`${n(x + rr * Math.cos(a))},${n(y + rr * Math.sin(a))}`);
  }
  return `<polygon points="${pts.join(" ")}" fill="${c}" stroke="${shade(c, 0.85)}" stroke-width="1.5" stroke-linejoin="round"/>`;
}
export function vase(x: number, y: number, s = 1, c = CREAM) {
  return (
    `<ellipse cx="${x}" cy="${y}" rx="${16 * s}" ry="${4 * s}" fill="#000" opacity=".18"/>` +
    `<path d="M${n(x - 10 * s)} ${y} C${n(x - 22 * s)} ${n(y - 14 * s)} ${n(x - 8 * s)} ${n(y - 26 * s)} ${n(x - 6 * s)} ${n(y - 38 * s)} h${12 * s} C${n(x + 8 * s)} ${n(y - 26 * s)} ${n(x + 22 * s)} ${n(y - 14 * s)} ${n(x + 10 * s)} ${y}Z" fill="${c}"/>` +
    `<path d="M${n(x - 17 * s)} ${n(y - 16 * s)} h${34 * s}" stroke="${MUS}" stroke-width="${5 * s}"/><path d="M${n(x - 14 * s)} ${n(y - 8 * s)} h${28 * s}" stroke="${ORA}" stroke-width="${3 * s}"/>` +
    `<path d="M${x} ${n(y - 38 * s)} v${-14 * s}" stroke="${OLI}" stroke-width="${2.5 * s}"/><circle cx="${x}" cy="${n(y - 54 * s)}" r="${5 * s}" fill="${RED}"/>`
  );
}
export function potplant(x: number, y: number, s = 1, pot = ORA) {
  let o = `<ellipse cx="${x}" cy="${y}" rx="${17 * s}" ry="${3.5 * s}" fill="#000" opacity=".18"/>`;
  for (const [a, c] of [[-40, "#2f7a50"], [40, "#2f7a50"], [-18, "#4f9d62"], [18, "#4f9d62"], [0, "#63b072"]] as [number, string][])
    o += `<ellipse cx="${x}" cy="${n(y - 36 * s)}" rx="${6 * s}" ry="${19 * s}" fill="${c}" transform="rotate(${a} ${x} ${n(y - 20 * s)})"/>`;
  o += `<path d="M${n(x - 14 * s)} ${n(y - 22 * s)} h${28 * s} l${-4 * s} ${22 * s} h${-20 * s}Z" fill="${pot}"/><rect x="${n(x - 16 * s)}" y="${n(y - 26 * s)}" width="${32 * s}" height="${7 * s}" rx="${3 * s}" fill="${shade(pot, 1.12)}"/>`;
  return o;
}
export function frame(x: number, y: number, w: number, h: number, kind = 0) {
  let o = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="#7a4a26"/><rect x="${x + 5}" y="${y + 5}" width="${w - 10}" height="${h - 10}" fill="${CREAM}"/>`;
  const ix = x + 11, iy = y + 11, iw = w - 22, ih = h - 22;
  if (kind === 0) o += `<rect x="${ix}" y="${iy}" width="${iw}" height="${ih}" fill="#f2b27a"/><circle cx="${n(ix + iw / 2)}" cy="${n(iy + ih * 0.45)}" r="${n(iw * 0.26)}" fill="${RED}"/><rect x="${ix}" y="${n(iy + ih * 0.62)}" width="${iw}" height="${n(ih * 0.38)}" fill="${TEAL}"/>`;
  else o += `<rect x="${ix}" y="${iy}" width="${iw}" height="${ih}" fill="${MUS}"/><path d="M${ix} ${iy + ih} v${n(-ih * 0.45)} a${n(iw / 2)} ${n(iw / 2)} 0 0 1 ${iw} 0 v${n(ih * 0.45)}Z" fill="${ORA}"/><path d="M${n(ix + iw * 0.2)} ${iy + ih} v${n(-ih * 0.25)} a${n(iw * 0.3)} ${n(iw * 0.3)} 0 0 1 ${n(iw * 0.6)} 0 v${n(ih * 0.25)}Z" fill="${WINE}"/>`;
  return o;
}
export function armchair(x: number, y: number, c = MUS) {
  const d = shade(c, 0.8), l = shade(c, 1.12);
  let o = `<ellipse cx="${x}" cy="${y + 2}" rx="62" ry="9" fill="#000" opacity=".2"/>`;
  o += `<path d="M${x - 36} ${y - 12} l-5 14 M${x + 36} ${y - 12} l5 14" stroke="#5e3719" stroke-width="7" stroke-linecap="round"/>`;
  o += `<rect x="${x - 44}" y="${y - 92}" width="88" height="62" rx="26" fill="${d}"/>`;
  o += `<rect x="${x - 60}" y="${y - 62}" width="26" height="48" rx="13" fill="${c}"/><rect x="${x + 34}" y="${y - 62}" width="26" height="48" rx="13" fill="${c}"/>`;
  o += `<rect x="${x - 46}" y="${y - 44}" width="92" height="32" rx="14" fill="${c}"/><rect x="${x - 38}" y="${y - 54}" width="76" height="20" rx="10" fill="${l}"/>`;
  for (const dx of [-18, 0, 18]) o += `<circle cx="${x + dx}" cy="${y - 70}" r="3" fill="${d}"/>`;
  o += `<rect x="${x - 56}" y="${y - 56}" width="8" height="30" rx="4" fill="#fff" opacity=".22"/>`;
  return o;
}
export function lamp(x: number, y: number, c = ORA, glow = true) {
  let o = "";
  if (glow) o += `<ellipse cx="${x}" cy="${y - 190}" rx="90" ry="110" fill="url(#lz-lampglow)"/>`;
  o += `<ellipse cx="${x}" cy="${y + 1}" rx="30" ry="6" fill="#000" opacity=".2"/>`;
  o += `<path d="M${x} ${y - 130} L${x - 26} ${y} M${x} ${y - 130} L${x + 26} ${y} M${x} ${y - 130} L${x} ${y - 6}" stroke="#5e3719" stroke-width="5" stroke-linecap="round"/>`;
  o += `<rect x="${x - 2.5}" y="${y - 180}" width="5" height="54" fill="#5e3719"/>`;
  o += `<path d="M${x - 34} ${y - 170} L${x + 34} ${y - 170} L${x + 22} ${y - 218} L${x - 22} ${y - 218}Z" fill="${c}"/><path d="M${x - 34} ${y - 170} L${x - 22} ${y - 218} L${x - 12} ${y - 218} L${x - 22} ${y - 170}Z" fill="#fff" opacity=".25"/>`;
  o += `<ellipse cx="${x}" cy="${y - 170}" rx="34" ry="6" fill="${shade(c, 0.7)}"/><ellipse cx="${x}" cy="${y - 218}" rx="22" ry="4" fill="${shade(c, 1.15)}"/>`;
  return o;
}
export function sidetable(x: number, y: number, c = RED) {
  let o = `<ellipse cx="${x}" cy="${y + 1}" rx="42" ry="6" fill="#000" opacity=".2"/>`;
  o += `<path d="M${x - 30} ${y - 56} l-8 56 M${x + 30} ${y - 56} l8 56" stroke="#5e3719" stroke-width="6" stroke-linecap="round"/>`;
  o += `<rect x="${x - 42}" y="${y - 64}" width="84" height="10" rx="5" fill="#b57d46"/>`;
  o += `<rect x="${x - 28}" y="${y - 96}" width="56" height="34" rx="7" fill="${c}"/><circle cx="${x - 10}" cy="${y - 79}" r="11" fill="${CREAM}"/><circle cx="${x - 10}" cy="${y - 79}" r="6" fill="none" stroke="#c9a37a" stroke-width="1.6"/>`;
  o += `<circle cx="${x + 14}" cy="${y - 87}" r="4" fill="${GOLD}"/><circle cx="${x + 14}" cy="${y - 74}" r="4" fill="${GOLD}"/><path d="M${x + 6} ${y - 96} L${x + 22} ${y - 116}" stroke="#555" stroke-width="2" stroke-linecap="round"/>`;
  return o;
}
export function rug(cx: number, cy: number, rx: number, ry: number, c = ORA) {
  let o = "";
  [c, CREAM, TEAL, CREAM, MUS].forEach((col, k) => {
    const f = 1 - k * 0.16;
    o += `<ellipse cx="${cx}" cy="${cy}" rx="${n(rx * f)}" ry="${n(ry * f)}" fill="${col}"/>`;
  });
  return o;
}
export function windowArt(x: number, y: number, w: number, h: number, c = MUS) {
  let o = `<line x1="${x - 14}" y1="${y - 14}" x2="${x + w + 14}" y2="${y - 14}" stroke="#5e3719" stroke-width="5" stroke-linecap="round"/>`;
  o += `<rect x="${x - 6}" y="${y - 6}" width="${w + 12}" height="${h + 12}" rx="6" fill="#7a4a26"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#lz-sky)"/>`;
  o += `<circle cx="${n(x + w * 0.7)}" cy="${n(y + h * 0.28)}" r="8" fill="#fff1e3"/>`;
  for (const [a, b] of [[12, 14], [30, 30], [50, 10], [20, 56], [60, 50]]) o += `<circle cx="${x + a}" cy="${y + b}" r="1.8" fill="#fff"/>`;
  o += `<rect x="${x + w / 2 - 2.5}" y="${y}" width="5" height="${h}" fill="#7a4a26"/><rect x="${x}" y="${y + h / 2 - 2.5}" width="${w}" height="5" fill="#7a4a26"/>`;
  o += `<path d="M${x - 16} ${y - 10} h26 q8 ${n(h * 0.45)} -2 ${h + 14} h-24Z" fill="${c}"/><path d="M${x + w + 16} ${y - 10} h-26 q-8 ${n(h * 0.45)} 2 ${h + 14} h24Z" fill="${c}"/>`;
  o += `<path d="M${x - 8} ${y - 10} q4 ${n(h * 0.4)} -2 ${h + 14}M${x + w + 8} ${y - 10} q-4 ${n(h * 0.4)} 2 ${h + 14}" stroke="${shade(c, 0.78)}" stroke-width="2" fill="none"/>`;
  return o;
}
export const GARLANDS = [
  { id: "luces", name: "Luces" }, { id: "banderines", name: "Banderines" }, { id: "estrellas", name: "Estrellas" },
  { id: "corazones", name: "Corazones" }, { id: "ninguna", name: "Ninguna" },
];
/** Guirnalda de pared: se repite cada 97.5 px, de -390 a 780, para que siga más allá de la escena. */
export function garland(kind: string, y0 = 124) {
  if (kind === "ninguna") return "";
  const cols = [RED, GOLD, TEAL, PINK, ORA], w = 97.5;
  let o = "";
  for (let i = -4; i < 8; i++) {
    const x0 = i * w, x1 = x0 + w, xm = (x0 + x1) / 2, cy = y0 + 30;
    o += `<path d="M${x0} ${y0} Q${xm} ${cy + 16} ${x1} ${y0}" stroke="#5e3719" stroke-width="2" fill="none"/>`;
    for (let j = 1; j <= 5; j++) {
      const t = j / 6, bx = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * xm + t * t * x1;
      const by = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * (cy + 16) + t * t * y0, c = cols[(((i * 5 + j) % 5) + 5) % 5];
      if (kind === "banderines") o += `<path d="M${n(bx - 8)} ${n(by + 1)} L${n(bx + 8)} ${n(by + 1)} L${n(bx)} ${n(by + 21)}Z" fill="${c}"/><path d="M${n(bx - 8)} ${n(by + 1)} L${n(bx + 8)} ${n(by + 1)} L${n(bx)} ${n(by + 6)}Z" fill="#fff" opacity=".22"/>`;
      else if (kind === "estrellas") o += `<path d="M${n(bx)} ${n(by)} v7" stroke="#5e3719" stroke-width="1.4"/>${star(n(bx), n(by + 15), 9, j % 2 ? GOLD : c)}`;
      else if (kind === "corazones") o += heart(n(bx), n(by + 12), 0.4, c, 0);
      else o += `<circle cx="${n(bx)}" cy="${n(by + 6)}" r="8" fill="${c}" opacity=".25"/><circle cx="${n(bx)}" cy="${n(by + 6)}" r="4.2" fill="${c}"/>`;
    }
  }
  return o;
}

/* ----- Muebles nuevos ----- */
export function sofa(c = TEAL) {
  const d = shade(c, 0.8), l = shade(c, 1.12);
  let o = `<ellipse cx="0" cy="2" rx="96" ry="9" fill="#000" opacity=".2"/>`;
  o += `<path d="M-70 -8 l-3 10 M70 -8 l3 10" stroke="#5e3719" stroke-width="7" stroke-linecap="round"/>`;
  o += `<rect x="-82" y="-86" width="164" height="62" rx="24" fill="${d}"/>`;
  o += `<rect x="-94" y="-58" width="30" height="50" rx="15" fill="${c}"/><rect x="64" y="-58" width="30" height="50" rx="15" fill="${c}"/>`;
  o += `<rect x="-72" y="-44" width="144" height="34" rx="14" fill="${c}"/>`;
  o += `<rect x="-68" y="-54" width="66" height="24" rx="10" fill="${l}"/><rect x="2" y="-54" width="66" height="24" rx="10" fill="${l}"/>`;
  o += `<rect x="-60" y="-80" width="26" height="28" rx="8" fill="${MUS}" transform="rotate(-10 -47 -66)"/><rect x="34" y="-78" width="24" height="26" rx="8" fill="${PINK}" transform="rotate(8 46 -65)"/>`;
  return o;
}
export function coffeeTable(c = TEAL) {
  let o = `<ellipse cx="0" cy="1" rx="54" ry="6" fill="#000" opacity=".2"/>`;
  o += `<path d="M-38 -26 l-6 26 M38 -26 l6 26 M-18 -22 l-3 22 M18 -22 l3 22" stroke="#5e3719" stroke-width="6" stroke-linecap="round"/>`;
  o += `<ellipse cx="0" cy="-28" rx="54" ry="11" fill="#8a5a30"/><ellipse cx="0" cy="-33" rx="54" ry="11" fill="#b57d46"/>`;
  o += `<ellipse cx="-12" cy="-34" rx="17" ry="4.5" fill="${c}"/><circle cx="26" cy="-38" r="5" fill="${CREAM}"/><path d="M26 -43 v-7" stroke="${OLI}" stroke-width="2"/>`;
  return o;
}
export function dresser(c = "#b57d46") {
  const l = shade(c, 1.12), d = shade(c, 0.72);
  let o = `<ellipse cx="0" cy="2" rx="58" ry="6" fill="#000" opacity=".2"/>`;
  o += `<rect x="-46" y="-10" width="9" height="11" rx="2" fill="#5e3719"/><rect x="37" y="-10" width="9" height="11" rx="2" fill="#5e3719"/>`;
  o += `<rect x="-50" y="-72" width="100" height="64" rx="6" fill="${c}"/><rect x="-55" y="-78" width="110" height="11" rx="5" fill="${l}"/>`;
  [-62, -44, -26].forEach((y) => { o += `<rect x="-43" y="${y}" width="86" height="16" rx="3" fill="${shade(c, 1.05)}" stroke="${d}" stroke-width="1.6"/><circle cx="0" cy="${y + 8}" r="3" fill="${GOLD}"/>`; });
  return o;
}
export function pouf(c = ORA) {
  let o = `<ellipse cx="0" cy="2" rx="38" ry="5" fill="#000" opacity=".2"/>`;
  o += `<rect x="-33" y="-36" width="66" height="36" rx="17" fill="${c}"/><ellipse cx="0" cy="-36" rx="33" ry="10" fill="${shade(c, 1.14)}"/>`;
  o += `<circle cx="0" cy="-36" r="3" fill="${shade(c, 0.7)}"/><path d="M-30 -18 q30 9 60 0" stroke="${shade(c, 0.72)}" stroke-width="2" fill="none" stroke-dasharray="4 3"/>`;
  return o;
}
export function wallClock(c = "#7a4a26") {
  let o = `<circle cx="0" cy="0" r="32" fill="${c}"/><circle cx="0" cy="0" r="25" fill="${CREAM}"/>`;
  for (let i = 0; i < 12; i++) o += `<path d="M0 -20 V-23" stroke="${c}" stroke-width="${i % 3 === 0 ? 3 : 1.6}" transform="rotate(${i * 30})" stroke-linecap="round"/>`;
  o += `<path d="M0 0 V-15" stroke="#3a1224" stroke-width="3" stroke-linecap="round"/><path d="M0 0 L10 5" stroke="#3a1224" stroke-width="3" stroke-linecap="round"/><circle r="3" fill="${RED}"/>`;
  return o;
}
export function roundMirror(c = MUS) {
  let o = `<circle cx="0" cy="0" r="37" fill="${c}"/><circle cx="0" cy="0" r="31" fill="#dcecee"/>`;
  o += `<path d="M-19 -14 a24 24 0 0 1 15 -11" stroke="#fff" stroke-width="4.5" stroke-linecap="round" fill="none" opacity=".85"/><path d="M-23 -2 a24 24 0 0 1 2 -6" stroke="#fff" stroke-width="4.5" stroke-linecap="round" fill="none" opacity=".85"/>`;
  return o;
}

/* ----- Objetos nuevos ----- */
export function books() {
  let o = `<ellipse cx="0" cy="2" rx="30" ry="4" fill="#000" opacity=".18"/>`;
  o += `<rect x="-26" y="-12" width="52" height="12" rx="3" fill="${WINE}"/><rect x="-23" y="-9" width="46" height="6" rx="2" fill="${CREAM}" opacity=".9"/>`;
  o += `<rect x="-22" y="-24" width="44" height="12" rx="3" fill="${TEAL}" transform="rotate(-3 0 -18)"/><rect x="-19" y="-21" width="38" height="6" rx="2" fill="${CREAM}" opacity=".9" transform="rotate(-3 0 -18)"/>`;
  o += `<rect x="-24" y="-35" width="46" height="11" rx="3" fill="${MUS}" transform="rotate(2 0 -30)"/><path d="M-12 -35 v11" stroke="${shade(MUS, 0.75)}" stroke-width="2" transform="rotate(2 0 -30)"/>`;
  return o;
}
export function mug(c = RED) {
  let o = `<ellipse cx="0" cy="2" rx="22" ry="4" fill="#000" opacity=".18"/>`;
  o += `<path d="M16 -28 q15 0 13 12 q-2 10 -13 8" stroke="${c}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  o += `<path d="M-17 -36 h34 l-3 32 q-1 4 -5 4 h-18 q-4 0 -5 -4Z" fill="${c}"/><ellipse cx="0" cy="-36" rx="17" ry="4.5" fill="#4a2a1c"/>`;
  o += `<path d="M-10 -26 v14" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".35"/>`;
  o += `<path d="M-5 -44 q-6 -7 0 -13 q6 -6 0 -13 M7 -44 q-6 -7 0 -13" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".75"/>`;
  return o;
}
export function cactus(c = ORA) {
  const g = "#4f9d62";
  let o = `<ellipse cx="0" cy="2" rx="20" ry="4" fill="#000" opacity=".18"/>`;
  o += `<rect x="-10" y="-64" width="20" height="46" rx="10" fill="${g}"/>`;
  o += `<rect x="-26" y="-54" width="9" height="26" rx="4.5" fill="${g}"/><rect x="-26" y="-38" width="19" height="9" rx="4.5" fill="${g}"/>`;
  o += `<rect x="17" y="-48" width="9" height="22" rx="4.5" fill="${g}"/><rect x="7" y="-34" width="19" height="9" rx="4.5" fill="${g}"/>`;
  o += `<path d="M-3 -56 v14 M4 -50 v10" stroke="#2f7a50" stroke-width="2" stroke-linecap="round"/><circle cx="0" cy="-66" r="4.5" fill="${PINK}"/>`;
  o += `<path d="M-16 -22 h32 l-4 22 h-24Z" fill="${c}"/><rect x="-18" y="-26" width="36" height="7" rx="3" fill="${shade(c, 1.12)}"/>`;
  return o;
}
export function xtree() {
  let o = `<ellipse cx="0" cy="2" rx="30" ry="4.5" fill="#000" opacity=".18"/><rect x="-5" y="-12" width="10" height="13" rx="2" fill="#7a4a26"/>`;
  o += `<path d="M-32 -10 L0 -52 L32 -10Z" fill="#2f7a50"/><path d="M-25 -34 L0 -74 L25 -34Z" fill="#3d8f5f"/><path d="M-18 -58 L0 -92 L18 -58Z" fill="#4f9d62"/>`;
  o += star(0, -94, 9, GOLD);
  [[-11, -20, RED], [12, -26, GOLD], [-4, -46, PINK], [9, -58, TEAL], [-6, -74, RED], [4, -30, CREAM]].forEach(([x, y, c]) => { o += `<circle cx="${x}" cy="${y}" r="3.6" fill="${c as string}"/>`; });
  return o;
}
export function stocking(c = RED) {
  let o = `<path d="M-12 -52 H10 V-22 Q10 -18 14 -16 L28 -10 Q36 -6 34 2 Q32 10 22 8 L-4 -2 Q-12 -6 -12 -14 Z" fill="${c}"/>`;
  o += `<path d="M24 -10 Q36 -6 34 2 Q32 10 22 8Z" fill="${CREAM}"/><rect x="-15" y="-60" width="28" height="12" rx="5" fill="${CREAM}"/>`;
  o += `<path d="M-6 -44 v18" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".28"/><path d="M-2 -60 q0 -8 8 -8" stroke="#5e3719" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
  return o;
}
export function wreath(c = RED) {
  let o = `<circle cx="0" cy="0" r="24" fill="none" stroke="#2f7a50" stroke-width="15"/><circle cx="0" cy="0" r="24" fill="none" stroke="#4f9d62" stroke-width="7" stroke-dasharray="5 4"/>`;
  [20, 100, 170, 250, 320].forEach((a) => { const r = (a * Math.PI) / 180; o += `<circle cx="${n(24 * Math.cos(r))}" cy="${n(24 * Math.sin(r))}" r="3.4" fill="${RED}"/>`; });
  o += `<path d="M0 22 C-14 12 -24 18 -20 26 C-16 32 -6 28 0 22Z M0 22 C14 12 24 18 20 26 C16 32 6 28 0 22Z" fill="${c}"/><path d="M-2 26 l-8 16 l7 -3 l3 6Z M2 26 l8 16 l-7 -3 l-3 6Z" fill="${shade(c, 0.85)}"/><circle cx="0" cy="23" r="4" fill="${shade(c, 0.75)}"/>`;
  return o;
}
export function lantern() {
  let o = `<ellipse cx="0" cy="-30" rx="32" ry="38" fill="url(#lz-lampglow)"/><ellipse cx="0" cy="2" rx="16" ry="3" fill="#000" opacity=".2"/>`;
  o += `<circle cx="0" cy="-64" r="4" fill="none" stroke="#5e3719" stroke-width="2.4"/><path d="M-16 -50 L0 -61 L16 -50Z" fill="#5e3719"/>`;
  o += `<rect x="-13" y="-50" width="26" height="46" rx="4" fill="#ffd27a" fill-opacity=".38" stroke="#5e3719" stroke-width="2.6"/><rect x="-14" y="-6" width="28" height="6" rx="2.5" fill="#5e3719"/>`;
  o += `<path d="M0 -50 v44" stroke="#5e3719" stroke-width="1.6"/><rect x="-3.5" y="-24" width="7" height="18" rx="2" fill="${CREAM}"/><path d="M0 -38 q-5 6 0 12 q5 -6 0 -12Z" fill="#ffb02a"/>`;
  return o;
}

/* ----- Stickers nuevos (contorno blanco como los demás) ----- */
const sticker = (shapes: string, c: string) => `<g fill="#fff" stroke="#fff" stroke-width="7" stroke-linejoin="round">${shapes}</g><g fill="${c}">${shapes}</g>`;
export function moon(c = GOLD) { return sticker(`<path d="M6 -21 A22 22 0 1 0 20 9 A17 17 0 1 1 6 -21Z"/>`, c); }
export function cloud(c = CREAM) { return sticker(`<circle cx="-14" cy="4" r="12"/><circle cx="1" cy="-5" r="16"/><circle cx="16" cy="4" r="12"/><rect x="-14" y="4" width="30" height="12"/>`, c); }
export function snowflake(c = TEAL) {
  const arm = `<path d="M0 0 V-22 M0 -13 L-6 -19 M0 -13 L6 -19" />`;
  let o = "";
  for (let i = 0; i < 6; i++) o += `<g transform="rotate(${i * 60})">${arm}</g>`;
  return `<g fill="none" stroke="#fff" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round">${o}</g><g fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${o}</g>`;
}
export function flower(c = PINK) {
  let p = "";
  for (let i = 0; i < 6; i++) { const r = (i * 60 * Math.PI) / 180; p += `<circle cx="${n(13 * Math.sin(r))}" cy="${n(-13 * Math.cos(r))}" r="9.5"/>`; }
  return sticker(p, c) + `<circle r="7.5" fill="${GOLD}" stroke="${shade(GOLD, 0.8)}" stroke-width="1.5"/>`;
}
export function sun(c = GOLD) {
  let r = "";
  for (let i = 0; i < 8; i++) r += `<rect x="-2.6" y="-31" width="5.2" height="10" rx="2.6" transform="rotate(${i * 45})"/>`;
  return sticker(`<circle r="15"/>${r}`, c) + `<circle cx="-4" cy="-4" r="4" fill="#fff" opacity=".4"/>`;
}
export function butterfly(c = ORA) {
  const wings = `<ellipse cx="-13" cy="-9" rx="13" ry="16" transform="rotate(-22 -13 -9)"/><ellipse cx="13" cy="-9" rx="13" ry="16" transform="rotate(22 13 -9)"/><ellipse cx="-9" cy="10" rx="8.5" ry="11" transform="rotate(18 -9 10)"/><ellipse cx="9" cy="10" rx="8.5" ry="11" transform="rotate(-18 9 10)"/>`;
  return sticker(wings, c) + `<circle cx="-14" cy="-10" r="4.5" fill="${CREAM}" opacity=".8"/><circle cx="14" cy="-10" r="4.5" fill="${CREAM}" opacity=".8"/><rect x="-2.6" y="-14" width="5.2" height="30" rx="2.6" fill="#3a1224"/><path d="M-1 -14 q-4 -9 -9 -10 M1 -14 q4 -9 9 -10" stroke="#3a1224" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
}
export function bow(c = RED) {
  const loops = `<path d="M0 0 C-14 -20 -34 -14 -28 0 C-34 14 -14 20 0 0Z"/><path d="M0 0 C14 -20 34 -14 28 0 C34 14 14 20 0 0Z"/><path d="M-3 4 L-15 24 L-6 20 L-1 26Z"/><path d="M3 4 L15 24 L6 20 L1 26Z"/>`;
  return sticker(loops, c) + `<circle r="6" fill="${shade(c, 0.8)}"/><path d="M-22 -2 q-3 -4 -1 -7" stroke="#fff" stroke-width="2.4" stroke-linecap="round" fill="none" opacity=".5"/>`;
}
export function candyCane(c = RED) {
  const d = "M10 32 V-12 a12 12 0 0 0 -24 0";
  return `<path d="${d}" stroke="#fff" stroke-width="16" stroke-linecap="round" fill="none"/>` +
    `<path d="${d}" stroke="#fff1e3" stroke-width="10" stroke-linecap="round" fill="none"/>` +
    `<path d="${d}" stroke="${c}" stroke-width="10" fill="none" stroke-dasharray="5 7"/>`;
}

export const DEFS =
  `<defs><radialGradient id="lz-bshade" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#fff" stop-opacity=".25"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></radialGradient>` +
  `<radialGradient id="lz-lampglow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffd27a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>` +
  `<linearGradient id="lz-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f5f9a"/><stop offset="1" stop-color="#f2b27a"/></linearGradient>` +
  `<linearGradient id="lz-glowfloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs>`;

/* ----- Paredes y pisos ----- */
export const WALLS = [
  { id: "crema", name: "Crema", a: "#f4e1c3", b: "#efd6ae", dot: "#e6c48f", wain: "#6a2640" },
  { id: "menta", name: "Menta", a: "#e6ecd3", b: "#dce4c0", dot: "#c5d29b", wain: "#2f6f73" },
  { id: "rosa", name: "Rosa", a: "#f9e1dc", b: "#f3cfc8", dot: "#e8b4aa", wain: "#8c2f3b" },
  { id: "mostaza", name: "Mostaza", a: "#f6e3a8", b: "#f0d78e", dot: "#e5c26c", wain: "#7a3a22" },
];
export const FLOORS = [
  { id: "roble", name: "Roble", a: "#b9783f", b: "#d6975a", line: "#8a5a30" },
  { id: "nogal", name: "Nogal", a: "#7a4a2c", b: "#9a6540", line: "#4f2f19" },
  { id: "claro", name: "Claro", a: "#d9b48a", b: "#ead0ab", line: "#b88f62" },
];
export const BASE_Y = 700; // y de la base de la estantería en la habitación (390 x 844)
export const FLOOR_TOP = BASE_Y - 110;

export function roomBg(wallId: string, floorId: string) {
  const w = WALLS.find((x) => x.id === wallId) ?? WALLS[0], f = FLOORS.find((x) => x.id === floorId) ?? FLOORS[0];
  const ft = FLOOR_TOP, H = 844, vp = ft - 250;
  let o = `<defs><pattern id="lz-stripes" width="30" height="20" patternUnits="userSpaceOnUse"><rect width="30" height="20" fill="${w.a}"/><rect width="14" height="20" fill="${w.b}"/><circle cx="22" cy="10" r="2.2" fill="${w.dot}"/></pattern>` +
    `<linearGradient id="lz-flr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${f.a}"/><stop offset="1" stop-color="${f.b}"/></linearGradient></defs>`;
  o += `<rect width="390" height="${ft}" fill="url(#lz-stripes)"/>`;
  o += `<rect y="${ft - 92}" width="390" height="92" fill="${w.wain}"/><rect y="${ft - 96}" width="390" height="8" fill="${CREAM}"/>`;
  for (let i = 0; i < 390; i += 65) o += `<rect x="${i + 8}" y="${ft - 78}" width="49" height="62" rx="5" fill="none" stroke="#fff1e3" stroke-opacity=".28" stroke-width="2"/>`;
  o += `<rect y="${ft - 6}" width="390" height="10" fill="#fff1e3" opacity=".9"/>`;
  o += `<rect y="${ft + 4}" width="390" height="${H - ft}" fill="url(#lz-flr)"/>`;
  for (let xb = -500; xb <= 900; xb += 80) {
    const xt = 195 + ((xb - 195) * (ft - vp)) / (H - vp);
    o += `<line x1="${n(xt)}" y1="${ft + 4}" x2="${xb}" y2="${H}" stroke="${f.line}" stroke-opacity=".35" stroke-width="2"/>`;
  }
  o += `<rect y="${ft + 4}" width="390" height="14" fill="#000" opacity=".1"/>`;
  return o;
}

/* Habitación extendida: el fondo sigue más allá de los 390 x 844 (espejo a los lados, pared arriba y piso abajo)
   para que la escena entre completa en cualquier pantalla sin franjas vacías. */
export function roomBgWide(wallId: string, floorId: string, garlandId = "luces") {
  const f = FLOORS.find((x) => x.id === floorId) ?? FLOORS[0];
  const one = roomBg(wallId, floorId), noLines = one.replace(/<line [^>]*\/>/g, "");
  const body = noLines.replace(/<defs>[\s\S]*?<\/defs>/, "");
  const ft = FLOOR_TOP, H = 844, vp = ft - 250, Y2 = 1344;
  let lines = "";
  for (let xb = -900; xb <= 1300; xb += 80) {
    const xt = 195 + ((xb - 195) * (ft - vp)) / (H - vp), k = (Y2 - (ft + 4)) / (H - (ft + 4));
    lines += `<line x1="${n(xt)}" y1="${ft + 4}" x2="${n(xt + (xb - xt) * k)}" y2="${Y2}" stroke="${f.line}" stroke-opacity=".35" stroke-width="2"/>`;
  }
  return noLines +
    `<g transform="translate(.8 0) scale(-1 1)">${body}</g><g transform="translate(779.2 0) scale(-1 1)">${body}</g>` +
    `<rect x="-400" y="-500" width="1190" height="501" fill="url(#lz-stripes)"/>` +
    `<rect x="-400" y="${H - 1}" width="1190" height="600" fill="${f.b}"/>` + lines + garland(garlandId);
}

/* ----- Catálogo de objetos movibles ----- */
export type Cat = "Muebles" | "Objetos" | "Stickers";
export type Def = { kind: string; label: string; cat: Cat; bbox: [number, number, number, number]; color?: string; svg: (c: string) => string; s0: number };
export const COLORS = [
  { n: "Rojo", c: "#e0432c" }, { n: "Crema", c: "#fff1e3" }, { n: "Mostaza", c: "#e0a526" }, { n: "Naranja", c: "#d9622a" },
  { n: "Oliva", c: "#7d8b3c" }, { n: "Verde azulado", c: "#3f8f94" }, { n: "Rosa", c: "#f4a6b8" }, { n: "Vino", c: "#6a2640" },
];
export const CATALOG: Def[] = [
  { kind: "sillon", label: "Sillón", cat: "Muebles", bbox: [-66, -100, 132, 108], color: MUS, svg: (c) => armchair(0, 0, c), s0: 1 },
  { kind: "lampara", label: "Lámpara", cat: "Muebles", bbox: [-42, -226, 84, 234], color: ORA, svg: (c) => lamp(0, 0, c), s0: 1 },
  { kind: "planta", label: "Planta", cat: "Muebles", bbox: [-30, -66, 60, 70], color: ORA, svg: (c) => potplant(0, 0, 1.15, c), s0: 1 },
  { kind: "mesa", label: "Mesa con radio", cat: "Muebles", bbox: [-48, -118, 96, 122], color: RED, svg: (c) => sidetable(0, 0, c), s0: 1 },
  { kind: "cuadro1", label: "Cuadro sol", cat: "Muebles", bbox: [-34, -42, 68, 84], svg: () => frame(-32, -40, 64, 80, 0), s0: 1 },
  { kind: "cuadro2", label: "Cuadro arco", cat: "Muebles", bbox: [-24, -30, 48, 60], svg: () => frame(-22, -28, 44, 56, 1), s0: 1 },
  { kind: "tapete", label: "Tapete", cat: "Muebles", bbox: [-150, -52, 300, 104], color: ORA, svg: (c) => rug(0, 0, 150, 50, c), s0: 1 },
  { kind: "ventana", label: "Ventana", cat: "Muebles", bbox: [-62, -80, 124, 160], color: MUS, svg: (c) => windowArt(-42, -58, 84, 118, c), s0: 1 },
  { kind: "florero", label: "Florero", cat: "Objetos", bbox: [-24, -66, 48, 70], color: CREAM, svg: (c) => vase(0, 0, 1.2, c), s0: 1 },
  { kind: "osito", label: "Osito", cat: "Objetos", bbox: [-34, -76, 68, 82], svg: () => bear(0, 0, 1.1), s0: 1 },
  { kind: "bola", label: "Bola", cat: "Objetos", bbox: [-18, -40, 36, 44], color: RED, svg: (c) => ball(0, 0, 18, c), s0: 1 },
  { kind: "vela", label: "Vela", cat: "Objetos", bbox: [-14, -72, 28, 76], svg: () => candle(0, 0, 1.3), s0: 1 },
  { kind: "corazon", label: "Corazón", cat: "Stickers", bbox: [-34, -30, 68, 60], color: RED, svg: (c) => heart(0, 0, 1.6, c, -10), s0: 1 },
  { kind: "estrella", label: "Estrella", cat: "Stickers", bbox: [-26, -26, 52, 52], color: GOLD, svg: (c) => star(0, 0, 22, c), s0: 1 },
  { kind: "sofa", label: "Sofá", cat: "Muebles", bbox: [-98, -92, 196, 102], color: TEAL, svg: (c) => sofa(c), s0: 0.9 },
  { kind: "mesacentro", label: "Mesa de centro", cat: "Muebles", bbox: [-58, -48, 116, 52], color: TEAL, svg: (c) => coffeeTable(c), s0: 1 },
  { kind: "comoda", label: "Cómoda", cat: "Muebles", bbox: [-58, -82, 116, 90], color: "#b57d46", svg: (c) => dresser(c), s0: 1 },
  { kind: "puf", label: "Puf", cat: "Muebles", bbox: [-38, -48, 76, 54], color: ORA, svg: (c) => pouf(c), s0: 1 },
  { kind: "reloj", label: "Reloj de pared", cat: "Muebles", bbox: [-36, -36, 72, 72], color: "#7a4a26", svg: (c) => wallClock(c), s0: 1 },
  { kind: "espejo", label: "Espejo", cat: "Muebles", bbox: [-40, -40, 80, 80], color: MUS, svg: (c) => roundMirror(c), s0: 1 },
  { kind: "libros", label: "Libros", cat: "Objetos", bbox: [-30, -38, 60, 42], svg: () => books(), s0: 1 },
  { kind: "taza", label: "Taza", cat: "Objetos", bbox: [-22, -72, 54, 76], color: RED, svg: (c) => mug(c), s0: 1 },
  { kind: "cactus", label: "Cactus", cat: "Objetos", bbox: [-30, -74, 60, 78], color: ORA, svg: (c) => cactus(c), s0: 1 },
  { kind: "arbolito", label: "Arbolito", cat: "Objetos", bbox: [-36, -106, 72, 112], svg: () => xtree(), s0: 1 },
  { kind: "calcetin", label: "Calcetín", cat: "Objetos", bbox: [-18, -70, 56, 82], color: RED, svg: (c) => stocking(c), s0: 1 },
  { kind: "corona", label: "Corona", cat: "Objetos", bbox: [-36, -36, 72, 82], color: RED, svg: (c) => wreath(c), s0: 1 },
  { kind: "farol", label: "Farol", cat: "Objetos", bbox: [-34, -70, 68, 76], svg: () => lantern(), s0: 1 },
  { kind: "luna", label: "Luna", cat: "Stickers", bbox: [-30, -30, 56, 56], color: GOLD, svg: (c) => moon(c), s0: 1 },
  { kind: "nube", label: "Nube", cat: "Stickers", bbox: [-36, -26, 72, 48], color: CREAM, svg: (c) => cloud(c), s0: 1 },
  { kind: "copo", label: "Copo de nieve", cat: "Stickers", bbox: [-30, -30, 60, 60], color: TEAL, svg: (c) => snowflake(c), s0: 1 },
  { kind: "flor", label: "Flor", cat: "Stickers", bbox: [-30, -30, 60, 60], color: PINK, svg: (c) => flower(c), s0: 1 },
  { kind: "sol", label: "Sol", cat: "Stickers", bbox: [-36, -36, 72, 72], color: GOLD, svg: (c) => sun(c), s0: 1 },
  { kind: "mariposa", label: "Mariposa", cat: "Stickers", bbox: [-32, -30, 64, 60], color: ORA, svg: (c) => butterfly(c), s0: 1 },
  { kind: "lazo", label: "Lazo", cat: "Stickers", bbox: [-36, -24, 72, 54], color: RED, svg: (c) => bow(c), s0: 1 },
  { kind: "baston", label: "Bastón dulce", cat: "Stickers", bbox: [-26, -36, 44, 76], color: RED, svg: (c) => candyCane(c), s0: 1 },
];
export type Item = { id: string; kind: string; x: number; y: number; s: number; c: string; layer: "back" | "front" };
const mk = (kind: string, x: number, y: number, layer: "back" | "front", s = 1, c?: string): Item => ({ id: kind + "-" + x + "-" + y, kind, x, y, s, c: c ?? CATALOG.find((d) => d.kind === kind)?.color ?? "", layer });
export const DEFAULT_ITEMS: Item[] = [
  mk("tapete", 195, BASE_Y + 22, "back", 1),
  mk("ventana", 76, 286, "back"), mk("cuadro1", 322, 258, "back"), mk("cuadro2", 322, 342, "back"),
  mk("corazon", 176, 262, "back", 0.6, RED), mk("estrella", 238, 280, "back", 0.55, GOLD),
  mk("planta", 44, FLOOR_TOP - 4, "back", 1),
  mk("lampara", 350, BASE_Y - 34, "back"), mk("mesa", 330, BASE_Y + 40, "back"),
  mk("sillon", 56, BASE_Y + 86, "front"),
];
