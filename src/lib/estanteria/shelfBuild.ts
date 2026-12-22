import * as THREE from "three";

/* Estantería cilíndrica de Lazo: tambor de madera con cajones irregulares, fondo de madera y luces cálidas.
   1 unidad = 1 px de la habitación (cámara ortográfica). */
export const R = 108; // radio exterior
export const R0 = 60; // radio del fondo de cada cajón
export const T = 6; // grosor de las tablas
export const MAX_FLOORS = 6;
export const MAX_H = 470;
export const floorsFor = (gifts: number) => Math.min(MAX_FLOORS, 2 + Math.floor(gifts / 8));
export const bandH = (floors: number) => Math.min(118, MAX_H / floors);

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
};

export type Cell = { id: string; band: number; sub: number; a0: number; a1: number; mid: number | null };
/** Cajones de una piso (independientes de cuántos pisos hay). Ángulos en radianes. */
export function bandCells(b: number): Cell[] {
  const r = rng(11 + b * 97);
  const start = r() * Math.PI * 2;
  const bounds: number[] = [];
  let acc = 0;
  while (acc < 360 - 24) {
    bounds.push(acc);
    acc += 30 + r() * 32;
  }
  const out: Cell[] = [];
  bounds.forEach((d0, i) => {
    const d1 = i + 1 < bounds.length ? bounds[i + 1] : 360;
    const mid = r() < 0.45 ? 0.38 + r() * 0.26 : null;
    out.push({ id: `${b}:${i}`, band: b, sub: 0, a0: start + (d0 * Math.PI) / 180, a1: start + (d1 * Math.PI) / 180, mid });
  });
  return out;
}
export type Slot = { cell: Cell; sub: number };
export function allSlots(floors: number): Slot[] {
  const s: Slot[] = [];
  for (let b = 0; b < floors; b++) for (const c of bandCells(b)) { s.push({ cell: c, sub: 0 }); if (c.mid !== null) s.push({ cell: c, sub: 1 }); }
  return s;
}
const slotId = (s: Slot) => `${s.cell.id}.${s.sub}`;

/** A cada regalo le toca un cajón fijo: reparte entre los pisos que existían cuando se sumó. */
export function giftSlots(n: number): string[] {
  const used = new Set<string>(), perBand = new Array(MAX_FLOORS).fill(0), res: string[] = [];
  for (let k = 0; k < n; k++) {
    const fl = floorsFor(k + 1);
    let b = 0;
    for (let i = 1; i < fl; i++) if (perBand[i] < perBand[b]) b = i;
    const cand = allSlots(MAX_FLOORS).filter((s) => s.cell.band === b && !used.has(slotId(s)) && (s.cell.a1 - s.cell.a0) > 0.45);
    cand.sort((x, y) => hash(slotId(x)) - hash(slotId(y)));
    const pick = cand[0] ?? allSlots(MAX_FLOORS).find((s) => !used.has(slotId(s)))!;
    used.add(slotId(pick)); perBand[b]++; res.push(slotId(pick));
  }
  return res;
}

/* ---------- materiales ---------- */
const mats = () => {
  const std = (c: number | string, rough = 0.62) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0 });
  return { std };
};
function backTexture() {
  const c = document.createElement("canvas"); c.width = 4; c.height = 128;
  const g = c.getContext("2d")!, gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, "#ffe7b4"); gr.addColorStop(0.35, "#efc98a"); gr.addColorStop(1, "#c9985a");
  g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function glowTexture() {
  const c = document.createElement("canvas"); c.width = 4; c.height = 128;
  const g = c.getContext("2d")!, gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, "rgba(255,196,96,.95)"); gr.addColorStop(0.5, "rgba(255,190,90,.25)"); gr.addColorStop(1, "rgba(255,190,90,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function sector(a0: number, a1: number, r0: number, r1: number, y: number, thick: number, mat: THREE.Material) {
  // a = ángulo de la habitación (x = r sinθ, z = r cosθ). En la forma 2D: ángulo = θ - 90°
  const s0 = a0 - Math.PI / 2, s1 = a1 - Math.PI / 2, sh = new THREE.Shape();
  sh.moveTo(r1 * Math.cos(s0), r1 * Math.sin(s0));
  sh.absarc(0, 0, r1, s0, s1, false);
  sh.lineTo(r0 * Math.cos(s1), r0 * Math.sin(s1));
  sh.absarc(0, 0, r0, s1, s0, true);
  const g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: false, curveSegments: Math.max(8, Math.ceil(((a1 - a0) / Math.PI) * 18)) });
  const m = new THREE.Mesh(g, mat); m.rotation.x = -Math.PI / 2; m.position.y = y; return m;
}

/* ---------- objetos 3D ---------- */
const M = mats();
export const GIFT_COLORS: [number, number][] = [[0x4f9aa2, 0xf4a6b8], [0xb8241a, 0xf0b02a], [0xf4a6b8, 0x4f9aa2], [0xd9622a, 0xfff1e3], [0xe0a526, 0xe0432c], [0xe0432c, 0xfff1e3], [0x6a2640, 0xf0b02a], [0x3f8f94, 0xf0b02a]];
export function makeGift(i: number) {
  const [body, rib] = GIFT_COLORS[i % GIFT_COLORS.length], g = new THREE.Group(), w = 46, h = 38, d = 40;
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M.std(body)); b.position.y = h / 2; g.add(b);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(w + 6, 11, d + 6), M.std(new THREE.Color(body).multiplyScalar(1.15).getHex())); lid.position.y = h + 3; g.add(lid);
  const rm = M.std(rib, 0.5);
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(10, h + 12, d + 7), rm); r1.position.y = (h + 12) / 2 - 1; g.add(r1);
  const r2 = new THREE.Mesh(new THREE.BoxGeometry(w + 7, h + 12, 10), rm); r2.position.y = (h + 12) / 2 - 1; r2.scale.y = 0.999; g.add(r2);
  for (const sx of [-1, 1]) { const t = new THREE.Mesh(new THREE.TorusGeometry(8, 2.6, 8, 18), rm); t.position.set(sx * 9, h + 17, 0); t.rotation.y = Math.PI / 2 * 0; t.scale.set(1, 0.8, 1); g.add(t); }
  const kn = new THREE.Mesh(new THREE.SphereGeometry(4, 10, 8), rm); kn.position.set(0, h + 12, 0); g.add(kn);
  g.userData = { h: 64, w: 54, d: 48, gift: true }; return g;
}
export function makeBall(c = 0xe0432c) {
  const g = new THREE.Group(), s = new THREE.Mesh(new THREE.SphereGeometry(16, 20, 16), M.std(c, 0.3)); s.position.y = 16; g.add(s);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.5, 5, 10), M.std(0xf0b02a, 0.4)); cap.position.y = 33; g.add(cap);
  g.userData = { h: 38, w: 34, d: 34 }; return g;
}
export function makeBear() {
  const g = new THREE.Group(), o = M.std(0xe8702a), dk = M.std(0xd9622a);
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), dk); body.scale.set(24, 20, 18); body.position.y = 20; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(23, 18, 14), o); head.position.y = 52; g.add(head);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(8.5, 10, 8), dk); ear.position.set(sx * 17, 72, 0); g.add(ear);
    const ei = new THREE.Mesh(new THREE.SphereGeometry(4.6, 8, 6), M.std(0xffb08a)); ei.position.set(sx * 17, 72, 4.5); g.add(ei);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(2.6, 8, 6), M.std(0x2a100b)); eye.position.set(sx * 8.5, 56, 21); g.add(eye);
  }
  const sn = new THREE.Mesh(new THREE.SphereGeometry(10, 12, 10), M.std(0xfbeab8)); sn.scale.z = 0.7; sn.position.set(0, 46, 19); g.add(sn);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(3.4, 8, 6), M.std(0x2a100b)); nose.position.set(0, 49, 25); g.add(nose);
  const sc = new THREE.Mesh(new THREE.TorusGeometry(15, 3.6, 8, 20), M.std(0xe0432c)); sc.rotation.x = Math.PI / 2; sc.position.y = 31; g.add(sc);
  g.userData = { h: 82, w: 52, d: 46 }; return g;
}
export function makeCandle() {
  const g = new THREE.Group(), c = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 34, 14), M.std(0xfff1e3)); c.position.y = 17; g.add(c);
  const f = new THREE.Mesh(new THREE.ConeGeometry(4, 15, 10), new THREE.MeshBasicMaterial({ color: 0xffb02a })); f.position.y = 42; g.add(f);
  const gl = new THREE.Mesh(new THREE.SphereGeometry(9, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.35, depthWrite: false })); gl.position.y = 41; g.add(gl);
  g.userData = { h: 52, w: 16, d: 16 }; return g;
}
export function makePlant() {
  const g = new THREE.Group(), pot = new THREE.Mesh(new THREE.CylinderGeometry(16, 11, 22, 16), M.std(0xd9622a)); pot.position.y = 11; g.add(pot);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(17.5, 17.5, 6, 16), M.std(0xe9772f)); rim.position.y = 24; g.add(rim);
  const cols = [0x2f7a50, 0x4f9d62, 0x63b072, 0x4f9d62, 0x2f7a50];
  cols.forEach((c, i) => {
    const l = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), M.std(c)); l.scale.set(6, 22, 2.2);
    const a = ((i - 2) * 36 * Math.PI) / 180, p = new THREE.Group(); p.add(l); l.position.y = 21; p.position.y = 26; p.rotation.z = a; p.rotation.y = i * 0.9; g.add(p);
  });
  g.userData = { h: 68, w: 54, d: 40 }; return g;
}
export function makeVase() {
  const pts = [[0, 0], [10, 0], [17, 12], [11, 26], [6, 38], [7, 40], [0, 40]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.Group(), v = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), M.std(0xfff1e3)); g.add(v);
  const st = new THREE.Mesh(new THREE.CylinderGeometry(17.3, 17.3, 5, 20, 1, true), M.std(0xe0a526)); st.position.y = 14; g.add(st);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 16, 6), M.std(0x7d8b3c)); stem.position.y = 48; g.add(stem);
  const fl = new THREE.Mesh(new THREE.SphereGeometry(5.5, 10, 8), M.std(0xe0432c)); fl.position.y = 58; g.add(fl);
  g.userData = { h: 64, w: 36, d: 36 }; return g;
}
export function makeBooks() {
  const g = new THREE.Group(), cols = [0x6a2640, 0x3f8f94, 0xe0a526];
  [[44, 10, 30, 0], [38, 9, 28, 0.12], [40, 9, 30, -0.08]].forEach(([w, h, d, r], i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M.std(cols[i])); b.position.y = 5 + i * 9.6; b.rotation.y = r; g.add(b);
    const pg = new THREE.Mesh(new THREE.BoxGeometry(w - 3, h - 3, d + 0.6), M.std(0xfff1e3, 0.6)); pg.position.copy(b.position); pg.position.x += 1.2; pg.rotation.y = r; g.add(pg);
  });
  g.userData = { h: 34, w: 50, d: 36 }; return g;
}
export function makeStar() {
  const g = new THREE.Group(), s = new THREE.Mesh(new THREE.OctahedronGeometry(17, 0), M.std(0xf0b02a, 0.35)); s.scale.set(1, 1.15, 0.55); s.position.y = 19; s.rotation.z = Math.PI / 4; g.add(s);
  const s2 = new THREE.Mesh(new THREE.OctahedronGeometry(17, 0), M.std(0xf0b02a, 0.35)); s2.scale.set(1, 1.15, 0.55); s2.position.y = 19; g.add(s2);
  g.userData = { h: 42, w: 40, d: 18 }; return g;
}
export function makeMug() {
  const g = new THREE.Group(), m = new THREE.Mesh(new THREE.CylinderGeometry(13, 11, 24, 18), M.std(0xe0432c, 0.5)); m.position.y = 12; g.add(m);
  const ch = new THREE.Mesh(new THREE.CylinderGeometry(11.4, 11.4, 1.5, 18), M.std(0x4a2a1c, 0.4)); ch.position.y = 23.6; g.add(ch);
  const h = new THREE.Mesh(new THREE.TorusGeometry(7, 2.4, 8, 16), M.std(0xe0432c, 0.5)); h.position.set(15, 12, 0); g.add(h);
  g.userData = { h: 30, w: 38, d: 28 }; return g;
}
export function makeTree() {
  const g = new THREE.Group(), tr = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 8, 8), M.std(0x7a4a26)); tr.position.y = 4; g.add(tr);
  [[19, 20, 14], [15, 18, 28], [11, 16, 41]].forEach(([r, h, y]) => { const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 14), M.std(0x2f7a50)); c.position.y = y; g.add(c); });
  const tp = new THREE.Mesh(new THREE.SphereGeometry(3.6, 10, 8), M.std(0xf0b02a, 0.35)); tp.position.y = 52; g.add(tp);
  g.userData = { h: 58, w: 40, d: 40 }; return g;
}
/** Adornos disponibles para los huecos vacíos de la estantería. */
export const DECOR_KINDS: { id: string; label: string; make: () => THREE.Group }[] = [
  { id: "bola_roja", label: "Esfera roja", make: () => makeBall(0xe0432c) },
  { id: "bola_dorada", label: "Esfera dorada", make: () => makeBall(0xf0b02a) },
  { id: "bola_verde", label: "Esfera verde", make: () => makeBall(0x3f8f94) },
  { id: "bola_rosa", label: "Esfera rosa", make: () => makeBall(0xf4a6b8) },
  { id: "osito", label: "Osito", make: () => makeBear() },
  { id: "vela", label: "Vela", make: () => makeCandle() },
  { id: "planta", label: "Planta", make: () => makePlant() },
  { id: "florero", label: "Florero", make: () => makeVase() },
  { id: "libros", label: "Libros", make: () => makeBooks() },
  { id: "estrella", label: "Estrella", make: () => makeStar() },
  { id: "taza", label: "Taza", make: () => makeMug() },
  { id: "arbol", label: "Arbolito", make: () => makeTree() },
];
const DEFAULT_PICK = ["bola_roja", "osito", "vela", "planta", "florero", "bola_dorada", "vela"];
export const NO_DECOR = "none";

export type Built = { group: THREE.Group; gifts: THREE.Object3D[]; slotInfo: Map<string, { gift: boolean; kind: string | null }>; dispose: () => void };
export function buildShelf(giftCount: number, overrides: Record<string, string> = {}): Built {
  const floors = floorsFor(giftCount), BH = bandH(floors), g = new THREE.Group(), gifts: THREE.Object3D[] = [], slotInfo = new Map<string, { gift: boolean; kind: string | null }>();
  const wood = M.std(0xeec98f, 0.7), woodL = M.std(0xf6dcae, 0.7), woodD = M.std(0xc9985a, 0.75), div = M.std(0xe6bf86, 0.7);
  woodL.polygonOffset = true; woodL.polygonOffsetFactor = -2; woodL.polygonOffsetUnits = -2;
  const bt = backTexture(), gt = glowTexture();
  const backMat = new THREE.MeshStandardMaterial({ map: bt, roughness: 0.8, side: THREE.FrontSide, emissive: 0xffa94a, emissiveIntensity: 0.12 });
  const glowMat = new THREE.MeshBasicMaterial({ map: gt, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, opacity: 0.6 });
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

  // plinto y tapa
  const base = new THREE.Mesh(new THREE.CylinderGeometry(R + 6, R + 6, 12, 48), woodD); base.position.y = -6; g.add(base);
  const baseTop = new THREE.Mesh(new THREE.CylinderGeometry(R + 6, R + 6, 1, 48), M.std(0xe6c38c, 0.7)); baseTop.position.y = 0.6; g.add(baseTop);
  const H = BH * floors;
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(R + 10, R + 10, 14, 48), M.std(0xd6a766, 0.7)); lid.position.y = H + T + 7; g.add(lid);
  const lidTop = new THREE.Mesh(new THREE.CylinderGeometry(R + 10, R + 10, 1, 48), M.std(0xf4dcae, 0.7)); lidTop.position.y = H + T + 14.5; g.add(lidTop);

  // tablas continuas (una por piso + la de arriba) y su luz
  for (let i = 0; i <= floors; i++) {
    const y = i * BH;
    const b = sector(0, Math.PI * 2, R0 - 8, R, y, T, i === floors ? woodD : wood); g.add(b);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 1.5, 10, 96), M.std(0xfff3d6, 0.5)); rim.rotation.x = Math.PI / 2; rim.position.y = y + T; g.add(rim);
    if (i > 0) {
      const led = new THREE.Mesh(new THREE.RingGeometry(R - 14, R - 4, 72), ledMat); led.rotation.x = Math.PI / 2; led.position.y = y - 0.3; g.add(led);
    }
  }
  const slots = giftSlots(giftCount), gmap = new Map<string, number>();
  slots.forEach((sid, i) => gmap.set(sid, i));
  const rI = R0 + 26;

  for (let b = 0; b < floors; b++) {
    const yb = b * BH + T, ytop = (b + 1) * BH;
    for (const c of bandCells(b)) {
      const subs: [number, number, number][] = c.mid === null ? [[0, yb, ytop]] : [[0, yb, yb + (ytop - yb) * c.mid], [1, yb + (ytop - yb) * c.mid + T, ytop]];
      if (c.mid !== null) g.add(sector(c.a0, c.a1, R0, R, yb + (ytop - yb) * c.mid, T, wood));
      for (const [sub, y0, y1] of subs) {
        // fondo de madera curvo + resplandor
        const back = new THREE.Mesh(new THREE.CylinderGeometry(R0, R0, y1 - y0, 14, 1, true, c.a0, c.a1 - c.a0), backMat); back.position.y = (y0 + y1) / 2; g.add(back);
        const gh = Math.min(48, (y1 - y0) * 0.7);
        const glow = new THREE.Mesh(new THREE.CylinderGeometry(R0 + 2.5, R0 + 2.5, gh, 14, 1, true, c.a0, c.a1 - c.a0), glowMat); glow.position.y = y1 - gh / 2; g.add(glow);
        // contenido
        const sid = `${c.id}.${sub}`, ac = (c.a0 + c.a1) / 2, span = c.a1 - c.a0, gi = gmap.get(sid);
        let it: THREE.Group | null = null, kind: string | null = null;
        if (gi !== undefined) it = makeGift(gi);
        else {
          const ov = overrides[sid];
          if (ov !== undefined) kind = ov === NO_DECOR ? null : ov;
          else { const h = hash(sid + "d"); if (h > 0.38 && span > 0.5) kind = DEFAULT_PICK[Math.floor(hash(sid + "k") * DEFAULT_PICK.length)]; }
          const dk = kind ? DECOR_KINDS.find((x) => x.id === kind) : null;
          if (dk && span > 0.3) it = dk.make(); else kind = null;
        }
        slotInfo.set(sid, { gift: gi !== undefined, kind });
        back.userData.slot = sid; glow.userData.slot = sid;
        if (it) {
          const u = it.userData, ch = y1 - y0 - 8, w = 2 * rI * Math.sin(Math.min(span, 2.5) / 2) - 8;
          const s = Math.max(0.36, Math.min(ch / u.h, w / u.w, (R - R0 - 10) / u.d, 1));
          it.scale.setScalar(s); it.position.set(rI * Math.sin(ac), y0, rI * Math.cos(ac)); it.rotation.y = ac + (hash(sid) - 0.5) * 0.35;
          it.userData.slot = sid;
          if (u.gift) { it.userData.index = gi; gifts.push(it); }
          g.add(it);
        }
      }
    }
    // divisores del piso (radiales, de tabla a tabla)
    for (const c of bandCells(b)) {
      const d = new THREE.Mesh(new THREE.BoxGeometry(4.4, ytop - yb, R - R0), div), rc = (R + R0) / 2;
      d.position.set(rc * Math.sin(c.a0), (yb + ytop) / 2, rc * Math.cos(c.a0)); d.rotation.y = c.a0; g.add(d);
      const face = new THREE.Mesh(new THREE.BoxGeometry(5, ytop - yb, 1.2), woodL); face.position.set((R - 0.6) * Math.sin(c.a0), (yb + ytop) / 2, (R - 0.6) * Math.cos(c.a0)); face.rotation.y = c.a0; g.add(face);
    }
  }
  const dispose = () => g.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); });
  return { group: g, gifts, slotInfo, dispose };
}
