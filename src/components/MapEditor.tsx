"use client";

import { useRef, useState } from "react";
import { getSavedPw, MAP_MAX_PLACES, type MapIcon, type MapPlace } from "@/lib/api";
import { MAP_ICON_IDS, MAP_ICONS } from "@/lib/map";
import { mediaUrl } from "@/lib/supabase";
import { uploadMedia } from "@/lib/upload";
import type { GeoHit } from "@/app/api/geocode/route";
import MapPicker from "./MapPicker";
import ed from "./Editor.module.css";
import styles from "./MapEditor.module.css";

type Picking = { mode: "new" } | { mode: "move"; i: number } | null;

/** Editor del regalo "Mapa de recuerdos": busca lugares, pon pines, escribe el recuerdo y sube una foto por lugar. */
export default function MapEditor({ code, places, setPlaces, setBusy, onMsg }: {
  code: string;
  places: MapPlace[];
  setPlaces: React.Dispatch<React.SetStateAction<MapPlace[]>>;
  setBusy: (b: boolean) => void;
  onMsg: (text: string) => void;
}) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<GeoHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [note, setNote] = useState("");
  const [picking, setPicking] = useState<Picking>(null);
  const [upIdx, setUpIdx] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const reqId = useRef(0);
  const file = useRef<HTMLInputElement>(null);
  const fileFor = useRef(0);

  const full = places.length >= MAP_MAX_PLACES;
  const patch = (i: number, p: Partial<MapPlace>) => setPlaces((l) => l.map((x, k) => (k === i ? { ...x, ...p } : x)));

  function onQuery(v: string) {
    setQ(v);
    setNote("");
    clearTimeout(timer.current);
    const t = v.trim();
    if (t.length < 3) {
      reqId.current++;
      setHits([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    timer.current = setTimeout(async () => {
      const id = ++reqId.current;
      try {
        const r = await fetch(`/api/geocode?q=${encodeURIComponent(t)}`);
        const d = (await r.json()) as { results?: GeoHit[]; error?: string };
        if (id !== reqId.current) return;
        setHits(d.results ?? []);
        if (d.error) setNote("La búsqueda no está disponible ahora. Usa “Elegir en el mapa”.");
        else if (!d.results?.length) setNote("No encontré ese lugar. Prueba con otro nombre o usa “Elegir en el mapa”.");
      } catch {
        if (id === reqId.current) setNote("No pude buscar. Revisa tu conexión o usa “Elegir en el mapa”.");
      }
      if (id === reqId.current) setSearching(false);
    }, 500);
  }

  function add(lat: number, lng: number, place?: string) {
    if (full) return;
    setPlaces((l) => [...l, { title: "", text: "", lat, lng, icon: "heart", ...(place ? { place: place.slice(0, 80) } : {}) }]);
    setQ("");
    setHits([]);
    setNote("");
  }

  async function onFile(files: FileList | null) {
    const f = files?.[0];
    const i = fileFor.current;
    if (file.current) file.current.value = "";
    if (!f) return;
    setUpIdx(i);
    setBusy(true);
    const r = await uploadMedia(code, getSavedPw(code), f);
    setBusy(false);
    setUpIdx(null);
    if (r.error) return onMsg(r.error);
    if (r.path) patch(i, { media: r.path });
  }

  return (
    <div className={ed.block}>
      <div className={ed.label} style={{ marginTop: 0 }}>Lugares del mapa</div>
      <p className={ed.hint}>Agrega hasta {MAP_MAX_PLACES} lugares. Se recorren en el orden de esta lista.</p>

      {places.map((p, i) => (
        <div key={i} className={ed.qcard}>
          <div className={ed.qhead}>
            <span>{i + 1}. {p.place || "Lugar"}</span>
            <span className={styles.row}>
              <button type="button" className={ed.mini} disabled={i === 0} onClick={() => setPlaces((l) => { const c = [...l]; [c[i - 1], c[i]] = [c[i], c[i - 1]]; return c; })} aria-label="Subir">↑</button>
              <button type="button" className={ed.mini} disabled={i === places.length - 1} onClick={() => setPlaces((l) => { const c = [...l]; [c[i + 1], c[i]] = [c[i], c[i + 1]]; return c; })} aria-label="Bajar">↓</button>
              <button type="button" className={ed.mini} onClick={() => setPlaces((l) => l.filter((_, k) => k !== i))} aria-label={`Quitar lugar ${i + 1}`}>Quitar</button>
            </span>
          </div>
          <input className={`${ed.input} ${styles.fld}`} value={p.title} maxLength={60} onChange={(e) => patch(i, { title: e.target.value })} placeholder="Ej: Nuestro primer beso" aria-label={`Título del lugar ${i + 1}`} />
          <textarea className={`${ed.textarea} ${styles.fld} ${styles.memo}`} value={p.text} maxLength={400} onChange={(e) => patch(i, { text: e.target.value })} placeholder="Cuenta el recuerdo (opcional)" aria-label={`Recuerdo del lugar ${i + 1}`} />
          <div className={styles.icons} role="radiogroup" aria-label="Ícono del pin">
            {MAP_ICON_IDS.map((id: MapIcon) => (
              <button key={id} type="button" role="radio" aria-checked={p.icon === id} aria-label={MAP_ICONS[id].label} className={`${styles.ico} ${p.icon === id ? styles.icoOn : ""}`} onClick={() => patch(i, { icon: id })}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={MAP_ICONS[id].d} /></svg>
              </button>
            ))}
          </div>
          <div className={styles.row} style={{ marginTop: 10 }}>
            {p.media ? (
              <div className={ed.thumb}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={mediaUrl(p.media)} alt="" />
                <button type="button" aria-label="Quitar foto" onClick={() => patch(i, { media: undefined })}>×</button>
              </div>
            ) : (
              <button type="button" className={ed.mini} disabled={upIdx !== null} onClick={() => { fileFor.current = i; file.current?.click(); }}>
                {upIdx === i ? "Subiendo…" : "+ Foto"}
              </button>
            )}
            <button type="button" className={ed.mini} onClick={() => setPicking({ mode: "move", i })}>Mover pin</button>
          </div>
        </div>
      ))}
      <input ref={file} type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={(e) => void onFile(e.target.files)} />

      {!full && (
        <div className={styles.search}>
          <label htmlFor="buscar-lugar" className={styles.searchLabel}>Agregar un lugar</label>
          <div className={styles.field}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
            <input id="buscar-lugar" type="search" className={styles.searchInput} value={q} onChange={(e) => onQuery(e.target.value)} placeholder="Busca un lugar o una ciudad" autoComplete="off" enterKeyHint="search" />
            {q && <button type="button" className={styles.clear} aria-label="Borrar búsqueda" onClick={() => onQuery("")}>×</button>}
          </div>
          {searching && <p className={styles.status}>Buscando…</p>}
          {hits.length > 0 && (
            <ul className={styles.hits}>
              {hits.map((h, k) => (
                <li key={k}>
                  <button type="button" onClick={() => add(h.lat, h.lng, h.label.split(",").slice(0, 2).join(",").trim())}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" /></svg>
                    <span>{h.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {note && <p className={styles.status}>{note}</p>}
          <div className={styles.or}>o</div>
          <button type="button" className={ed.add} style={{ marginTop: 0 }} onClick={() => setPicking({ mode: "new" })}>Elegir en el mapa</button>
          <p className={styles.tip}>Consejo: escribe el nombre y la ciudad, por ejemplo “Le Mont Envigado”.</p>
        </div>
      )}

      {picking && (
        <MapPicker
          start={picking.mode === "move" ? { lat: places[picking.i].lat, lng: places[picking.i].lng } : undefined}
          onClose={() => setPicking(null)}
          onPick={(lat, lng) => {
            if (picking.mode === "new") add(lat, lng);
            else patch(picking.i, { lat, lng });
            setPicking(null);
          }}
        />
      )}
    </div>
  );
}
