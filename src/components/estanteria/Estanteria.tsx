"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Shelf3D from "./Shelf3D";
import { KIND_LABEL, itemHref, listItems, markAllSeen, notifyCollection, removeItem, saveItem, userId, type CollectionItem } from "@/lib/collection";
import s from "./Estanteria.module.css";
import { DECOR_KINDS, NO_DECOR, floorsFor } from "@/lib/estanteria/shelfBuild";
import { CATALOG, COLORS, DEFAULT_ITEMS, DEFS, FLOORS, GARLANDS, WALLS, roomBgWide, type Cat, type Item } from "@/lib/estanteria/art";

import { getMyShelf, ownerName, saveMyShelf, saveShelfGifts, type MyShelf, type ShelfLayout } from "@/lib/shelfShare";
import { useThemeImage } from "../Theme";

export type SharedShelf = { name: string | null; layout: ShelfLayout; gifts: number };
const KEY = "lazo.estanteria.v1";
const OWNER_KEY = "lazo.estanteria.owner";
/** Id de la cuenta que tiene en este dispositivo un cambio que todavía no llegó a la nube. */
const DIRTY_KEY = "lazo.estanteria.dirty";
/** Última copia local reemplazada por la de la cuenta, por si hiciera falta recuperarla. */
const BACKUP_KEY = "lazo.estanteria.backup";
type Saved = { items: Item[]; wall: string; floor: string; gifts: number; garland: string; slots: Record<string, string> };
const DEF_STATE: Saved = { items: DEFAULT_ITEMS, wall: "crema", floor: "roble", gifts: 12, garland: "luces", slots: {} };
const sigOf = (l: Pick<Saved, "items" | "wall" | "floor" | "garland" | "slots">) => JSON.stringify([l.items.map((i) => [i.id, i.kind, i.x, i.y, i.s, i.c, i.layer]), l.wall, l.floor, l.garland, Object.entries(l.slots).sort(([a], [b]) => (a < b ? -1 : 1))]);
const getKey = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const setKey = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };
const num = (v: unknown, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
/** Limpia una decoración venga de donde venga (también la de un link público): solo valores conocidos y números acotados. */
function cleanItems(a: unknown): Item[] | null {
  if (!Array.isArray(a)) return null;
  return a.slice(0, 200).flatMap((r, n) => {
    const i = (r ?? {}) as Record<string, unknown>;
    if (typeof i.kind !== "string" || !CATALOG.some((d) => d.kind === i.kind)) return [];
    const c = typeof i.c === "string" && (i.c === "" || /^(#[0-9a-fA-F]{3,8}|[a-zA-Z]{3,20})$/.test(i.c)) ? i.c : "";
    return [{ id: typeof i.id === "string" && /^[\w.-]{1,40}$/.test(i.id) ? i.id : `x${n}`, kind: i.kind, x: num(i.x, -100, 500, 195), y: num(i.y, -100, 950, 640), s: num(i.s, 0.2, 4, 1), c, layer: i.layer === "back" ? "back" : "front" } as Item];
  });
}
function fromPartial(p: ShelfLayout | Record<string, unknown>, gifts = 12): Saved {
  const q = p as Record<string, unknown>;
  return {
    items: cleanItems(q.items) ?? DEF_STATE.items,
    wall: WALLS.some((w) => w.id === q.wall) ? (q.wall as string) : "crema",
    floor: FLOORS.some((f) => f.id === q.floor) ? (q.floor as string) : "roble",
    gifts: Math.max(0, Math.min(60, Number(gifts))),
    garland: GARLANDS.some((g) => g.id === q.garland) ? (q.garland as string) : "luces",
    slots: q.slots && typeof q.slots === "object" ? Object.fromEntries(Object.entries(q.slots as Record<string, unknown>).filter(([, v]) => v === NO_DECOR || DECOR_KINDS.some((d) => d.id === v))) as Record<string, string> : {},
  };
}
function load(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEF_STATE;
    const p = JSON.parse(raw) as Record<string, unknown>;
    return fromPartial(p, Number(p.gifts ?? 12));
  } catch { return DEF_STATE; }
}
const def = (k: string) => CATALOG.find((d) => d.kind === k)!;
const TABS = ["Muebles", "Objetos", "Stickers", "Pared", "Piso"] as const;
type Tab = (typeof TABS)[number];
const ic = (d: string) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

function swipeDown(onClose: () => void) {
  let y0 = 0, el: HTMLElement | null = null, dy = 0, on = false;
  return {
    onPointerDown: (ev: React.PointerEvent<HTMLElement>) => {
      if ((ev.target as HTMLElement).closest("button")) return;
      el = ev.currentTarget.closest("[data-swipe]"); if (!el) return;
      y0 = ev.clientY; dy = 0; on = true; el.style.transition = "none"; ev.currentTarget.setPointerCapture(ev.pointerId);
    },
    onPointerMove: (ev: React.PointerEvent<HTMLElement>) => {
      if (!on || !el) return;
      dy = Math.max(0, ev.clientY - y0); el.style.translate = `0 ${dy}px`;
    },
    onPointerUp: () => {
      if (!on || !el) return; on = false;
      const node = el; node.style.transition = "translate .2s ease";
      if (dy > 60) { node.style.translate = "0 110%"; setTimeout(onClose, 180); }
      else node.style.translate = "";
    },
    onPointerCancel: () => { if (el) { el.style.transition = "translate .2s ease"; el.style.translate = ""; } on = false; },
  };
}

/* Prototipo (solo con ?proto=1): regalos inventados para probar los pisos. */
function protoInfo(i: number): { kind: string; from: string | null } {
  return { kind: i % 3 === 2 ? "Wrapped 2026" : "Calendario de adviento", from: i % 4 === 3 ? null : "Juan" };
}

export default function Estanteria({ shared }: { shared?: SharedShelf } = {}) {
  const art = useThemeImage();
  const [init] = useState<Saved>(() => (shared ? fromPartial(shared.layout, shared.gifts) : load()));
  const [items, setItems] = useState<Item[]>(init.items);
  const [wall, setWall] = useState(init.wall);
  const [floor, setFloor] = useState(init.floor);
  const router = useRouter();
  const [proto, setProto] = useState(false);
  const [real, setReal] = useState<CollectionItem[]>([]);
  const [protoGifts, setGifts] = useState(init.gifts);
  // La estantería dibuja máximo 60 regalos (los más recientes); la colección completa se conserva.
  const shown = real.slice(-60);
  const gifts = shared ? Math.min(60, shared.gifts) : proto ? protoGifts : shown.length;
  const giftInfo = (i: number): { kind: string; from: string | null } => {
    if (proto) return protoInfo(i);
    const it = shown[i];
    return it ? { kind: KIND_LABEL[it.kind], from: it.from_name } : { kind: "Regalo", from: null };
  };
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (shared) return;
    if (new URLSearchParams(window.location.search).get("proto") === "1") { queueMicrotask(() => setProto(true)); return; }
    let alive = true;
    void listItems().then((l) => { if (alive) { setReal(l); setLoaded(true); } void markAllSeen(); });
    return () => { alive = false; };
  }, [shared]);
  const [garland, setGarland] = useState(init.garland);
  const [slots, setSlots] = useState<Record<string, string>>(init.slots);
  const [garlandSel, setGarlandSel] = useState(false);
  const [slotSel, setSlotSel] = useState<{ id: string; kind: string | null } | null>(null);
  const [mode, setMode] = useState<"ver" | "editar">("ver");
  const [turnHint, setTurnHint] = useState(true);
  const [stepOpen, setStepOpen] = useState(false);
  const [moveHint, setMoveHint] = useState(false);
  const [tab, setTab] = useState<Tab>("Muebles");
  const [sheet, setSheet] = useState(false);
  const [selOpen, setSelOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const closeSheet = () => { setClosing(true); setTimeout(() => { setSheet(false); setClosing(false); }, 280); };
  const [selId, setSelId] = useState<string | null>(null);
  const [bubble, setBubble] = useState<{ i: number; x: number; y: number } | null>(null);
  const [toast, setToast] = useState<number | null>(null);
  const [info, setInfo] = useState(false);
  const [giftSel, setGiftSel] = useState<{ i: number; ask: boolean } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(Math.max(0, ...init.items.map((i) => Number(/^n(\d+)$/.exec(i.id)?.[1] ?? 0))));

  useEffect(() => { if (shared) return; try { localStorage.setItem(KEY, JSON.stringify({ items, wall, floor, gifts, garland, slots })); } catch {} }, [items, wall, floor, gifts, garland, slots, shared]);

  // Cuenta: la decoración se guarda también en la cuenta (sirve en otro teléfono y para el link público).
  const [logged, setLogged] = useState<boolean | null>(null);
  const [myShelf, setMyShelf] = useState<MyShelf | null>(null);
  const [ready, setReady] = useState(false);
  // Lo último que se sabe guardado en la cuenta: solo se sube la decoración si es distinta.
  const synced = useRef<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (shared || proto) return;
    let alive = true;
    void (async () => {
      const uid = await userId();
      if (!alive) return;
      setLogged(!!uid);
      const owner = getKey(OWNER_KEY);
      const apply = (l: Saved) => {
        setItems(l.items); setWall(l.wall); setFloor(l.floor); setGarland(l.garland); setSlots(l.slots);
        seq.current = Math.max(seq.current, ...l.items.map((i) => Number(/^n(\d+)$/.exec(i.id)?.[1] ?? 0)));
      };
      if (!uid) {
        // Sin sesión: si la copia local es de una cuenta, no se muestra a otra persona en este dispositivo.
        if (owner) { setKey(DIRTY_KEY, null); apply(DEF_STATE); }
        return;
      }
      const { ok, shelf: my } = await getMyShelf();
      if (!alive) return;
      // Si no se pudo leer la cuenta no se guarda nada: se podría borrar el diseño bueno.
      if (!ok) return;
      setMyShelf(my);
      const local = load(), localSig = sigOf(local), defSig = sigOf(DEF_STATE);
      const cloud = my?.layout ? fromPartial(my.layout) : null;
      const cloudSig = cloud ? sigOf(cloud) : defSig;
      synced.current = cloudSig;
      const mine = !owner || owner === uid;
      // Manda la cuenta. La copia de este dispositivo solo gana si es de esta persona y tiene un cambio sin subir,
      // o si la cuenta no tiene más que el diseño inicial.
      const keepLocal = mine && (getKey(DIRTY_KEY) === uid || cloudSig === defSig);
      if (!keepLocal) {
        if (mine && localSig !== cloudSig && localSig !== defSig) setKey(BACKUP_KEY, getKey(KEY));
        setKey(DIRTY_KEY, null);
        apply(cloud ?? DEF_STATE);
      }
      setKey(OWNER_KEY, uid);
      setReady(true);
    })();
    return () => { alive = false; };
  }, [shared, proto, retry]);
  useEffect(() => {
    if (shared || proto || !ready) return;
    const sig = sigOf({ items, wall, floor, garland, slots });
    if (sig === synced.current) { setKey(DIRTY_KEY, null); return; }
    setKey(DIRTY_KEY, getKey(OWNER_KEY));
    if (!loaded) return;
    const id = setTimeout(() => {
      void ownerName().then((n) => saveMyShelf({ items, wall, floor, garland, slots }, shown.length, n)).then((m) => {
        if (!m) return;
        // Si hubo otro cambio mientras se guardaba, el efecto siguiente lo sube y limpia la marca.
        synced.current = sig;
        setMyShelf(m);
        if (sigOf(load()) === sig) setKey(DIRTY_KEY, null);
      });
    }, 1500);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, wall, floor, garland, slots, ready, loaded]);
  // La cantidad de regalos y el nombre se actualizan aparte, sin volver a escribir la decoración.
  useEffect(() => {
    if (shared || proto || !ready || !loaded || !myShelf) return;
    let alive = true;
    void ownerName().then((n) => { if (alive && (myShelf.gifts !== shown.length || myShelf.name !== n)) void saveShelfGifts(shown.length, n); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, loaded, shown.length]);
  /** Con sesión, no se edita ni se comparte hasta tener el diseño de la cuenta. */
  const canSave = () => {
    if (proto || logged === false || ready) return true;
    notifyCollection({ text: "Todavía no pude cargar tu diseño. Revisa tu conexión e inténtalo otra vez." });
    if (logged) setRetry((n) => n + 1);
    return false;
  };
  const setShared = async (on: boolean) => {
    if (!canSave()) return;
    setShareBusy(true);
    const sig = sigOf({ items, wall, floor, garland, slots });
    const m = await saveMyShelf({ items, wall, floor, garland, slots }, shown.length, await ownerName(), on);
    setShareBusy(false);
    if (m) { synced.current = sig; setMyShelf(m); } else notifyCollection({ text: "No pude cambiar el link. Inténtalo otra vez." });
  };
  const link = myShelf ? `${typeof location !== "undefined" ? location.origin : ""}/e/${myShelf.code}` : "";
  const copyLink = async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {} };
  const shareLink = async () => { try { if (navigator.share) await navigator.share({ title: "Mi estantería · Lazo", text: "Mira mi estantería en Lazo", url: link }); else await copyLink(); } catch {} };

  // Historial para deshacer / rehacer cambios de decoración (se reinicia al entrar a editar).
  type Snap = { items: Item[]; wall: string; floor: string; garland: string; slots: Record<string, string> };
  type Hist = { stack: Snap[]; idx: number };
  const [hist, setHist] = useState<Hist>({ stack: [], idx: 0 });
  const applying = useRef(false);
  const snapNow = (): Snap => ({ items, wall, floor, garland, slots });
  const same = (a: Snap, b: Snap) => a.items === b.items && a.wall === b.wall && a.floor === b.floor && a.garland === b.garland && JSON.stringify(a.slots) === JSON.stringify(b.slots);
  const pushH = (h: Hist, cur: Snap): Hist => (h.stack.length && same(h.stack[h.idx], cur) ? h : { stack: [...h.stack.slice(0, h.idx + 1), cur].slice(-60), idx: Math.min(h.idx + 1, 59) });
  useEffect(() => {
    if (mode !== "editar") return;
    if (applying.current) { applying.current = false; return; }
    const cur: Snap = { items, wall, floor, garland, slots };
    const id = setTimeout(() => setHist((h) => pushH(h, cur)), 250);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, wall, floor, garland, slots]);
  const applySnap = (sn: Snap) => {
    applying.current = true;
    setItems(sn.items); setWall(sn.wall); setFloor(sn.floor); setGarland(sn.garland); setSlots(sn.slots);
    setSelId(null); setSlotSel(null); setGarlandSel(false); setGiftSel(null);
  };
  const undo = () => { const h = pushH(hist, snapNow()); if (h.idx > 0) { applySnap(h.stack[h.idx - 1]); setHist({ ...h, idx: h.idx - 1 }); } };
  const redo = () => { if (hist.idx < hist.stack.length - 1) { applySnap(hist.stack[hist.idx + 1]); setHist({ ...hist, idx: hist.idx + 1 }); } };
  const canUndo = hist.idx > 0 || (hist.stack.length > 0 && !same(hist.stack[hist.idx], snapNow()));
  const canRedo = hist.idx < hist.stack.length - 1;

  const floors = floorsFor(gifts);
  const sel = items.find((i) => i.id === selId) ?? null;
  const decorating = mode === "editar";

  const changeGifts = (d: number) => {
    const n = Math.max(0, Math.min(60, gifts + d));
    if (n === gifts) return;
    setBubble(null);
    if (floorsFor(n) > floors) { setToast(n); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setToast(null), 3200); }
    setGifts(n);
  };

  const pt = useCallback((e: React.PointerEvent) => {
    const el = svgRef.current; if (!el) return { x: 0, y: 0 };
    const r = el.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 1190 - 400, y: ((e.clientY - r.top) / r.height) * 1844 - 500 };
  }, []);
  const down = (e: React.PointerEvent, it: Item) => {
    if (!decorating) return;
    e.stopPropagation(); if (it.id !== selId) setSelOpen(false); setSelId(it.id); setSlotSel(null); if (sheet && !closing) closeSheet();
    const p = pt(e); drag.current = { id: it.id, dx: it.x - p.x, dy: it.y - p.y };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const p = pt(e), x = Math.max(0, Math.min(390, p.x + d.dx)), y = Math.max(0, Math.min(844, p.y + d.dy));
    setItems((arr) => arr.map((i) => (i.id === d.id ? { ...i, x, y } : i)));
  };
  const up = () => { drag.current = null; };

  const add = (kind: string) => {
    seq.current += 1;
    const k = seq.current, d = def(kind), it: Item = { id: `n${k}`, kind, x: 195 + ((k * 37) % 120) - 60, y: 640 + ((k * 23) % 80) - 40, s: d.s0, c: d.color ?? "", layer: "front" };
    setItems((a) => [...a, it]); setSelId(it.id); setSelOpen(false); closeSheet();
  };
  const patch = (p: Partial<Item>) => selId && setItems((a) => a.map((i) => (i.id === selId ? { ...i, ...p } : i)));
  const remove = () => { setItems((a) => a.filter((i) => i.id !== selId)); setSelId(null); };
  const dup = () => { if (!sel) return; seq.current += 1; const c = { ...sel, id: `n${seq.current}`, x: Math.min(380, sel.x + 22), y: Math.min(830, sel.y + 16) }; setItems((a) => [...a, c]); setSelId(c.id); };
  const renderItem = (it: Item) => {
    const d = def(it.kind), [bx, by, bw, bh] = d.bbox;
    return (
      <g key={it.id} transform={`translate(${it.x} ${it.y}) scale(${it.s})`} className={s.item} data-lz-item=""
        style={{ pointerEvents: decorating ? "all" : "none" }}
        onPointerDown={(e) => down(e, it)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <g dangerouslySetInnerHTML={{ __html: d.svg(it.c) }} />
        <rect x={bx} y={by} width={bw} height={bh} fill="transparent" />
      </g>
    );
  };
  const ring = () => {
    if (!sel || !decorating) return null;
    const [bx, by, bw, bh] = def(sel.kind).bbox, x = sel.x + bx * sel.s - 4, y = sel.y + by * sel.s - 4, w = bw * sel.s + 8, h = bh * sel.s + 8;
    return (
      <g pointerEvents="none">
        <rect x={x} y={y} width={w} height={h} rx={14} fill="none" stroke="#fff1e3" strokeWidth={3} strokeDasharray="8 7" />
        {[[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r={7} fill="#fff1e3" stroke="#3a1224" strokeWidth={2.5} />)}
      </g>
    );
  };

  const back = items.filter((i) => i.layer === "back"), front = items.filter((i) => i.layer === "front");
  const grid = CATALOG.filter((d) => d.cat === (tab as Cat));

  return (
    <div className={s.page} data-bg="dark">
      <div className={`${s.stage} ${decorating ? s.stageEdit : ""}`} onPointerDownCapture={(ev) => { if (bubble && !(ev.target as HTMLElement).closest("[data-lz-tag]")) setBubble(null); }}>
        <div className={s.inner}>
          <svg ref={svgRef} className={`${s.svg} ${s.svgWide}`} viewBox="-400 -500 1190 1844" aria-hidden="true" onPointerDown={() => setSelId(null)} onPointerMove={move} onPointerUp={up}>
            <g dangerouslySetInnerHTML={{ __html: DEFS + roomBgWide(wall, floor, garland) }} />
            {back.map(renderItem)}
          </svg>
          {decorating && <div data-lz-garland="" className={s.garlandHit} onClick={() => { setGarlandSel(true); setSlotSel(null); setSelId(null); if (sheet && !closing) closeSheet(); }} />}
          <Shelf3D gifts={gifts} overrides={slots} editing={decorating} paused={!!bubble}
            onGift={(i, x, y) => { if (!shared) setBubble({ i, x, y }); }}
            onGiftEdit={proto ? undefined : (i) => { setGiftSel({ i, ask: false }); setSlotSel(null); setGarlandSel(false); setSelId(null); if (sheet && !closing) closeSheet(); }}
            onSlot={(id, kind) => { setSlotSel({ id, kind }); setGarlandSel(false); setSelId(null); if (sheet && !closing) closeSheet(); }}
            onEmpty={() => { setSelId(null); setSlotSel(null); setGiftSel(null); }} />
          <svg className={`${s.svg} ${s.svgWide} ${s.none}`} viewBox="-400 -500 1190 1844" aria-hidden="true" style={decorating ? { pointerEvents: "none" } : undefined}>
            {front.map(renderItem)}
          </svg>
          <svg className={`${s.svg} ${s.svgWide} ${s.none}`} viewBox="-400 -500 1190 1844" aria-hidden="true">{ring()}</svg>
          {!decorating && bubble && (
            <button data-lz-tag="" className={s.tagBtn} style={{ left: `clamp(8px, calc(${(bubble.x / 390) * 100}% - 96px), calc(100% - 232px))`, top: `${(bubble.y / 844) * 100}%` }} onClick={() => { const it = shown[bubble.i]; setBubble(null); if (!proto && it) router.push(itemHref(it)); }} aria-label={`${giftInfo(bubble.i).kind}${giftInfo(bubble.i).from ? ` de ${giftInfo(bubble.i).from}` : ""}, toca para abrir`}>
              <span className={s.tagShape}>
                <i className={s.tagHole} aria-hidden="true" />
                <span className={s.tagBody}>
                  <span className={s.tagKind}>{giftInfo(bubble.i).kind}</span>
                  <span className={s.tagLine}>
                    {giftInfo(bubble.i).from ? <><span className={s.tagDe}>De</span><span className={s.tagName}>{giftInfo(bubble.i).from}</span><span className={s.tagDe}>para ti</span></> : <span className={s.tagDe}>Un regalo para ti</span>}
                  </span>
                  <span className={s.tagOpen}>Toca para abrir</span>
                </span>
              </span>
            </button>
          )}
        </div>
        <div className={s.ui}>

          {shared && (
            <div className={s.head}>
              <div className={`${s.titlePill} ${s.titleOne}`}><h1 className={s.title}>{shared.name ? `Estantería de ${shared.name}` : "Una estantería de Lazo"}</h1><p className={s.sub}>{gifts} {gifts === 1 ? "regalo" : "regalos"}</p></div>
            </div>
          )}
          {shared && <Link href="/crear" className={s.sharedCta}>Crea tus propios regalos</Link>}
          {!decorating && !shared && (
            <div className={s.head}>
              <Link href="/" className={s.back} aria-label="Volver">{ic("M15 5l-7 7 7 7")}</Link>
              <div className={s.titlePill}><h1 className={s.title}>Mi estantería</h1><p className={s.sub}>{!proto && real.length > gifts ? `${gifts} de ${real.length}` : gifts} {gifts === 1 ? "regalo" : "regalos"} · {floors} {floors === 1 ? "piso" : "pisos"}</p></div>
              <button type="button" className={s.infoBtn} onClick={() => { setInfo(true); setBubble(null); }} aria-label="Información sobre tu estantería">i</button>
            </div>
          )}
          {decorating && (
            <div className={s.head}><h1 className={s.decTitle}>Editar</h1><button className={s.doneBtn} onClick={() => { setMode("ver"); setMoveHint(false); setGarlandSel(false); setGiftSel(null); setSlotSel(null); setSelId(null); setSheet(false); setClosing(false); }}>Listo</button></div>
          )}

          {shareOpen && (
            <div className={s.infoBack} onClick={() => setShareOpen(false)} role="presentation">
              <div className={s.infoCard} role="dialog" aria-modal="true" aria-label="Compartir tu estantería" onClick={(e) => e.stopPropagation()}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={art("gift_red")} alt="" width={96} height={96} draggable={false} className={s.infoGift} />
                <h2>Comparte tu estantería</h2>
                {logged === false ? (
                  <>
                    <p>Crea tu cuenta gratis para compartir tu estantería con un link.</p>
                    <Link href="/perfil" className={s.infoOkLink}>Crear mi cuenta</Link>
                  </>
                ) : !myShelf?.enabled ? (
                  <>
                    <p>Cualquiera con el link podrá ver tu estantería y tu nombre, sin crear cuenta. No podrá abrir tus regalos ni ver de quién son: solo cuántos tienes.</p>
                    <button type="button" className={s.infoOk} disabled={shareBusy || logged === null} onClick={() => void setShared(true)}>{shareBusy ? "Creando…" : "Crear link"}</button>
                  </>
                ) : (
                  <>
                    <p>Cualquiera con este link puede ver tu estantería. Se actualiza solo cuando la cambias.</p>
                    <div className={s.shareLink}>{link}</div>
                    <div className={s.shareRow}>
                      <button type="button" className={s.infoOk} onClick={() => void copyLink()}>{copied ? "Copiado" : "Copiar link"}</button>
                      <button type="button" className={`${s.infoOk} ${s.infoGhost}`} onClick={() => void shareLink()}>Compartir</button>
                    </div>
                    <button type="button" className={s.shareStop} disabled={shareBusy} onClick={() => void setShared(false)}>{shareBusy ? "Apagando…" : "Dejar de compartir"}</button>
                  </>
                )}
                <button type="button" className={s.shareClose} onClick={() => setShareOpen(false)}>Ahora no</button>
              </div>
            </div>
          )}

          {info && (
            <div className={s.infoBack} onClick={() => setInfo(false)} role="presentation">
              <div className={s.infoCard} role="dialog" aria-modal="true" aria-label="Sobre tu estantería" onClick={(e) => e.stopPropagation()}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={art("gift_red")} alt="" width={96} height={96} draggable={false} className={s.infoGift} />
                <h2>Tu estantería</h2>
                <p>Aquí viven los regalos que te dan en Lazo. Cada regalo que guardas se pone en un cajón. Toca uno para abrirlo, gira la estantería con el dedo y decórala a tu gusto con el lápiz.</p>
                <h3>Cómo se agregan</h3>
                <ul>
                  <li>Al final de cada regalo del día hay un botón &laquo;Añadir a mi colección&raquo;.</li>
                  <li>Un calendario completo se guarda solo cuando abres todos sus días. También puedes añadirlo antes, con el botón al final del calendario.</li>
                  <li>Un Wrapped se guarda solo cuando terminas de verlo.</li>
                </ul>
                <p className={s.infoNote}>Necesitas una cuenta gratis. Se muestran tus 60 regalos más recientes; los anteriores siguen guardados.</p>
                <button type="button" className={s.infoOk} onClick={() => setInfo(false)}>Entendido</button>
              </div>
            </div>
          )}

          {!decorating && turnHint && <div className={s.hintWrap}><div className={`${s.hint} ${s.hintFade}`}>{ic("M20 12a8 8 0 1 1-3-6.2M20 4v5h-5")}Gira la estantería con el dedo</div></div>}

          {!decorating && toast !== null && (
            <div className={s.toast}>
              <h3>¡Se abrió el piso {floorsFor(toast)}!</h3>
              <p>Cada 8 regalos nuevos se suma un piso.</p>
              <div className={s.track}><i style={{ width: `${((toast % 8) / 8) * 100}%` }} /></div>
              <small>{toast} regalos · faltan {8 - (toast % 8)} para el piso {floorsFor(toast) + 1}</small>
            </div>
          )}

          {!decorating && !shared && (
            <>
              {proto && <div className={`${s.stepper} ${stepOpen ? s.stepperOpen : ""}`}>
                <button className={s.stepBtn} onClick={() => setStepOpen((v) => !v)} aria-label={stepOpen ? "Minimizar prototipo" : "Prototipo: cantidad de regalos"} aria-expanded={stepOpen}>{stepOpen ? ic("M6 9l6 6 6-6") : <b>{gifts}</b>}</button>
                {stepOpen && (
                  <>
                    <button className={s.stepBtn} onClick={() => changeGifts(1)} disabled={gifts >= 60} aria-label="Sumar un regalo">+</button>
                    <b>{gifts}</b>
                    <button className={s.stepBtn} onClick={() => changeGifts(-1)} disabled={gifts <= 0} aria-label="Quitar un regalo">−</button>
                    <button className={s.stepBtn} onClick={() => changeGifts(8 - (gifts % 8))} aria-label="Sumar hasta el próximo piso" style={{ fontSize: 12 }}>+8</button>
                    <span>Prototipo</span>
                  </>
                )}
              </div>}
              <button className={`${s.corner} ${s.cornerL}`} aria-label="Editar" onClick={() => { if (!canSave()) return; setHist({ stack: [snapNow()], idx: 0 }); setMode("editar"); setTurnHint(false); setMoveHint(true); setBubble(null); setToast(null); }}>{ic("M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z")}</button>
              <button className={`${s.corner} ${s.cornerR}`} aria-label="Compartir" onClick={() => { setShareOpen(true); setBubble(null); }}>{ic("M21 11.5L13.5 4.5V8.6C7.4 9 4 12.8 3 19.5c2.6-3.6 5.8-5.2 10.5-5.2v4.4z")}</button>
            </>
          )}

          {decorating && !sheet && (
            <>
              {moveHint && <div className={s.hintWrap}><div className={`${s.hint} ${s.hintFade}`}>{ic("M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20")}Toca un objeto o un adorno para editarlo</div></div>}
              {sel && !selOpen && (
                <div className={s.selMini}>
                  <button className={s.selMiniMain} onClick={() => setSelOpen(true)} aria-label="Ver opciones">{def(sel.kind).label}{ic("M6 15l6-6 6 6")}</button>
                  <button className={s.selX} onClick={() => setSelId(null)} aria-label="Soltar selección">{ic("M6 6l12 12M18 6L6 18")}</button>
                </div>
              )}
              {sel && selOpen && (
                <div data-swipe="" className={s.selCard}>
                  <div className={s.selHead} {...swipeDown(() => setSelOpen(false))}><b>{def(sel.kind).label}</b><span className={s.selBtns}><button className={s.selX} onClick={() => setSelOpen(false)} aria-label="Minimizar">{ic("M6 9l6 6 6-6")}</button><button className={s.selX} onClick={() => setSelId(null)} aria-label="Soltar selección">{ic("M6 6l12 12M18 6L6 18")}</button></span></div>
                  <div className={s.tools}>
                    <button className={s.tool} onClick={() => patch({ s: Math.max(0.3, +(sel.s * 0.88).toFixed(3)) })}>− Chico</button>
                    <button className={s.tool} onClick={() => patch({ s: Math.min(3, +(sel.s * 1.14).toFixed(3)) })}>+ Grande</button>
                    <button className={s.tool} onClick={() => patch({ layer: sel.layer === "front" ? "back" : "front" })}>{sel.layer === "front" ? "Atrás" : "Adelante"}</button>
                    <button className={s.tool} onClick={dup}>Duplicar</button>
                    <button className={`${s.tool} ${s.toolDanger}`} onClick={remove}>Quitar</button>
                  </div>
                  {def(sel.kind).color && <div className={s.dots}>{COLORS.map((c) => <button key={c.c} className={`${s.dot} ${sel.c === c.c ? s.dotOn : ""}`} style={{ background: c.c }} aria-label={c.n} onClick={() => patch({ c: c.c })} />)}</div>}
                </div>
              )}
              {garlandSel && (
                <div data-swipe="" className={s.selCard}>
                  <div className={s.selHead} {...swipeDown(() => setGarlandSel(false))}><b>Guirnalda de arriba</b><span className={s.selBtns}><button className={s.selX} onClick={() => setGarlandSel(false)} aria-label="Cerrar">{ic("M6 6l12 12M18 6L6 18")}</button></span></div>
                  <div className={s.slotTools}>{GARLANDS.map((g) => <button key={g.id} className={`${s.tool} ${garland === g.id ? s.toolOn : ""}`} onClick={() => setGarland(g.id)}>{g.name}</button>)}</div>
                </div>
              )}
              {giftSel && shown[giftSel.i] && (() => {
                const it = shown[giftSel.i];
                const quitar = async () => {
                  setGiftSel(null);
                  if (!(await removeItem(it.id))) { notifyCollection({ text: "No pude quitarlo. Inténtalo otra vez." }); return; }
                  setReal((l) => l.filter((x) => x.id !== it.id));
                  notifyCollection({
                    text: "Quitado de tu estantería",
                    undo: () => { void saveItem({ kind: it.kind, ref: it.ref, position: it.position ?? undefined, title: it.title, from_name: it.from_name }).then(() => listItems().then(setReal)); },
                  });
                };
                return (
                  <div data-swipe="" className={s.selCard}>
                    <div className={s.selHead} {...swipeDown(() => setGiftSel(null))}><b>{KIND_LABEL[it.kind]}{it.from_name ? ` de ${it.from_name}` : ""}</b><span className={s.selBtns}><button className={s.selX} onClick={() => setGiftSel(null)} aria-label="Cerrar">{ic("M6 6l12 12M18 6L6 18")}</button></span></div>
                    {giftSel.ask ? (
                      <>
                        <p className={s.giftNote}>Solo se quita de tu estantería. El regalo original no se borra.</p>
                        <div className={s.slotTools}>
                          <button className={s.tool} onClick={() => setGiftSel({ i: giftSel.i, ask: false })}>Cancelar</button>
                          <button className={`${s.tool} ${s.toolDanger} ${s.toolOn}`} onClick={() => void quitar()}>Sí, quitar</button>
                        </div>
                      </>
                    ) : (
                      <div className={s.slotTools}>
                        <button className={`${s.tool} ${s.toolDanger}`} onClick={() => setGiftSel({ i: giftSel.i, ask: true })}>Quitar de mi estantería</button>
                      </div>
                    )}
                  </div>
                );
              })()}
              {slotSel && (
                <div data-swipe="" className={s.selCard}>
                  <div className={s.selHead} {...swipeDown(() => setSlotSel(null))}><b>En la estantería: {slotSel.kind ? DECOR_KINDS.find((d) => d.id === slotSel.kind)?.label : "hueco vacío"}</b><span className={s.selBtns}><button className={s.selX} onClick={() => setSlotSel(null)} aria-label="Cerrar">{ic("M6 6l12 12M18 6L6 18")}</button></span></div>
                  <div className={s.slotTools}>
                    {DECOR_KINDS.map((d) => <button key={d.id} className={`${s.tool} ${slotSel.kind === d.id ? s.toolOn : ""}`} onClick={() => { setSlots((o) => ({ ...o, [slotSel.id]: d.id })); setSlotSel({ id: slotSel.id, kind: d.id }); }}>{d.label}</button>)}
                    <button className={`${s.tool} ${s.toolDanger} ${slotSel.kind === null ? s.toolOn : ""}`} onClick={() => { setSlots((o) => ({ ...o, [slotSel.id]: NO_DECOR })); setSlotSel({ id: slotSel.id, kind: null }); }}>Vacío</button>
                  </div>
                </div>
              )}
              <button className={`${s.corner} ${s.cornerRedo} ${canRedo ? s.cornerOn : s.cornerOff}`} aria-label="Rehacer" disabled={!canRedo} onClick={redo}>{ic("M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3")}</button>
              <button className={`${s.corner} ${s.cornerUndo} ${canUndo ? s.cornerOn : s.cornerOff}`} aria-label="Deshacer" disabled={!canUndo} onClick={undo}>{ic("M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3")}</button>
              <button className={`${s.corner} ${s.cornerL}`} aria-label="Agregar objetos" onClick={() => { setTab("Muebles"); setSheet(true); setSelId(null); setSlotSel(null); setGarlandSel(false); }}>{ic("M12 5v14M5 12h14")}</button>
            </>
          )}

          {decorating && sheet && (
            <div data-swipe="" className={`${s.sheet} ${closing ? s.sheetOut : ""}`}>
              <div className={s.grabZone} {...swipeDown(() => setSheet(false))}><div className={s.grab} /></div>
              <div className={s.tabsRow}>
                <div className={s.tabs}>{TABS.map((t) => <button key={t} className={`${s.tab} ${t === tab ? s.tabOn : ""}`} onClick={() => setTab(t)}>{t}</button>)}</div>
                <button className={s.sheetX} onClick={closeSheet} aria-label="Cerrar">{ic("M6 6l12 12M18 6L6 18")}</button>
              </div>
              <div className={s.body}>
                {(tab === "Muebles" || tab === "Objetos" || tab === "Stickers") && (
                  <div className={s.grid}>
                    {grid.map((d) => (
                      <button key={d.kind} className={s.cell} aria-label={`Agregar ${d.label}`} onClick={() => add(d.kind)}>
                        <svg viewBox={d.bbox.join(" ")} aria-hidden="true"><g dangerouslySetInnerHTML={{ __html: DEFS + d.svg(d.color ?? "") }} /></svg>
                      </button>
                    ))}
                  </div>
                )}
                {tab === "Pared" && (
                  <>
                    <div className={`${s.grid} ${s.gridSw}`}>{WALLS.map((w) => <button key={w.id} className={s.sw} onClick={() => setWall(w.id)}><span className={`${s.swBox} ${wall === w.id ? s.on : ""}`} style={{ background: `linear-gradient(180deg,${w.a} 0 62%,${w.wain} 62%)` }} /><span className={s.swLab}>{w.name}</span></button>)}</div>
                    <div className={s.subLab}>Guirnalda</div>
                    <div className={s.chips}>{GARLANDS.map((g) => <button key={g.id} className={`${s.tool} ${garland === g.id ? s.toolOn : ""}`} onClick={() => setGarland(g.id)}>{g.name}</button>)}</div>
                  </>
                )}
                {tab === "Piso" && <div className={`${s.grid} ${s.gridSw}`}>{FLOORS.map((f) => <button key={f.id} className={s.sw} onClick={() => setFloor(f.id)}><span className={`${s.swBox} ${floor === f.id ? s.on : ""}`} style={{ background: `linear-gradient(180deg,${f.a},${f.b})` }} /><span className={s.swLab}>{f.name}</span></button>)}</div>}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
