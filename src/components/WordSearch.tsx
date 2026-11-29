"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import styles from "./WordSearch.module.css";

type Placed = { word: string; cells: number[] };
type Puzzle = { size: number; grid: string[]; placed: Placed[] };

function rng(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

// → ↓ ↘ ↗
const DIRS: [number, number][] = [[0, 1], [1, 0], [1, 1], [-1, 1]];
const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Mismo set de palabras ⇒ misma sopa, siempre (así se ve igual cada vez que la abre). */
function build(words: string[]): Puzzle {
  const sorted = [...words].sort((a, b) => b.length - a.length);
  const longest = sorted[0]?.length ?? 3;
  const letters = words.reduce((n, w) => n + w.length, 0);
  let size = Math.min(12, Math.max(9, longest, Math.ceil(Math.sqrt(letters * 2.4))));
  const seed = words.join("|");

  for (; size <= 14; size++) {
    const rand = rng(seed + size);
    const grid: string[] = Array(size * size).fill("");
    const placed: Placed[] = [];
    let ok = true;
    for (const w of sorted) {
      let done = false;
      for (let t = 0; t < 300 && !done; t++) {
        const [dr, dc] = DIRS[Math.floor(rand() * DIRS.length)];
        const r0 = Math.floor(rand() * size);
        const c0 = Math.floor(rand() * size);
        const r1 = r0 + dr * (w.length - 1);
        const c1 = c0 + dc * (w.length - 1);
        if (r1 < 0 || r1 >= size || c1 < 0 || c1 >= size) continue;
        const cells: number[] = [];
        let fits = true;
        for (let k = 0; k < w.length; k++) {
          const idx = (r0 + dr * k) * size + (c0 + dc * k);
          if (grid[idx] && grid[idx] !== w[k]) { fits = false; break; }
          cells.push(idx);
        }
        if (!fits) continue;
        cells.forEach((idx, k) => (grid[idx] = w[k]));
        placed.push({ word: w, cells });
        done = true;
      }
      if (!done) { ok = false; break; }
    }
    if (ok) {
      const fill = rng(seed + "fill" + size);
      for (let i = 0; i < grid.length; i++) if (!grid[i]) grid[i] = ABC[Math.floor(fill() * 26)];
      return { size, grid, placed };
    }
  }
  return { size: 14, grid: Array(196).fill("A"), placed: [] };
}

const COLORS = ["#ffd98a", "#7be0a4", "#ffb08f", "#a9d2ff", "#f5a6d7", "#d9c2ff"];

export default function WordSearch({ words: wordsProp, storageKey }: { words: string[]; storageKey: string }) {
  const sig = wordsProp.join("|");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const words = useMemo(() => wordsProp, [sig]);
  const puzzle = useMemo(() => build(words), [words]);
  const { size, grid, placed } = puzzle;
  const [found, setFound] = useState<string[]>([]);
  const [sel, setSel] = useState<number[]>([]);
  const [bad, setBad] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const start = useRef<[number, number] | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) setFound((JSON.parse(raw) as string[]).filter((w) => words.includes(w)));
      } catch {}
    }, 0);
    return () => clearTimeout(t);
  }, [storageKey, words]);

  function save(next: string[]) {
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch {}
  }

  function cellAt(e: React.PointerEvent): [number, number] | null {
    const el = box.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const c = Math.floor(((e.clientX - rect.left) / rect.width) * size);
    const r = Math.floor(((e.clientY - rect.top) / rect.height) * size);
    return [Math.min(size - 1, Math.max(0, r)), Math.min(size - 1, Math.max(0, c))];
  }

  function line(a: [number, number], b: [number, number]): number[] {
    const dr = b[0] - a[0];
    const dc = b[1] - a[1];
    if (dr === 0 && dc === 0) return [a[0] * size + a[1]];
    const step = Math.round(Math.atan2(dr, dc) / (Math.PI / 4));
    const sr = Math.round(Math.sin((step * Math.PI) / 4));
    const sc = Math.round(Math.cos((step * Math.PI) / 4));
    const len = Math.max(Math.abs(dr), Math.abs(dc));
    const out: number[] = [];
    for (let i = 0; i <= len; i++) {
      const r = a[0] + sr * i;
      const c = a[1] + sc * i;
      if (r < 0 || r >= size || c < 0 || c >= size) break;
      out.push(r * size + c);
    }
    return out;
  }

  function down(e: React.PointerEvent) {
    const c = cellAt(e);
    if (!c) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = c;
    setBad(false);
    setSel([c[0] * size + c[1]]);
  }
  function move(e: React.PointerEvent) {
    if (!start.current) return;
    const c = cellAt(e);
    if (c) setSel(line(start.current, c));
  }
  function up() {
    if (!start.current) return;
    start.current = null;
    const text = sel.map((i) => grid[i]).join("");
    const rev = [...text].reverse().join("");
    const hit = placed.find((p) => !found.includes(p.word) && (p.word === text || p.word === rev));
    if (hit) {
      const next = [...found, hit.word];
      setFound(next);
      save(next);
      if ("vibrate" in navigator) navigator.vibrate?.(15);
    } else if (sel.length > 1) {
      setBad(true);
      setTimeout(() => setBad(false), 350);
    }
    setSel([]);
  }

  const colorOf = new Map<number, string>();
  placed.forEach((p) => {
    if (found.includes(p.word)) p.cells.forEach((i) => colorOf.set(i, COLORS[words.indexOf(p.word) % COLORS.length]));
  });
  const selSet = new Set(sel);
  const all = found.length === words.length;

  return (
    <div className={styles.wrap}>
      <div className={styles.top}>
        <span className={styles.kicker}>Sopa de letras</span>
        <span className={styles.count}>{found.length} de {words.length}</span>
      </div>
      <div
        ref={box}
        className={`${styles.grid} ${bad ? styles.bad : ""}`}
        style={{ gridTemplateColumns: `repeat(${size}, 1fr)`, fontSize: `${Math.min(22, 300 / size)}px` }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        role="application"
        aria-label="Sopa de letras. Desliza el dedo sobre las letras para marcar una palabra."
      >
        {grid.map((ch, i) => (
          <span key={i} className={`${styles.cell} ${selSet.has(i) ? styles.sel : ""}`} style={colorOf.has(i) && !selSet.has(i) ? { background: colorOf.get(i), color: "#3a2118" } : undefined}>{ch}</span>
        ))}
      </div>
      <ul className={styles.words}>
        {words.map((w, k) => (
          <li key={w} className={found.includes(w) ? styles.done : undefined} style={found.includes(w) ? { background: COLORS[k % COLORS.length] } : undefined}>{w}</li>
        ))}
      </ul>
      <p role="status" className={styles.win}>{all ? "¡Las encontraste todas!" : ""}</p>
    </div>
  );
}
