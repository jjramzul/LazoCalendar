"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Map as MLMap } from "maplibre-gl";
import type { MapPlace } from "@/lib/api";
import { iconSvg, loadMapLibre, MAP_LOCALE, MAP_STYLE, reducedMotion } from "@/lib/map";
import { mediaUrl } from "@/lib/supabase";
import styles from "./MapGift.module.css";

/** Mapa interactivo del regalo "Mapa de recuerdos": pines, recorrido paso a paso y respaldo en lista. */
export default function MapGift({ places }: { places: MapPlace[] }) {
  const key = JSON.stringify(places);
  const list = useMemo<MapPlace[]>(() => JSON.parse(key), [key]);
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const pins = useRef<HTMLButtonElement[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const [fail, setFail] = useState(false);

  const select = useCallback((i: number | null) => {
    setActive(i);
    pins.current.forEach((el, k) => el?.classList.toggle(styles.on, k === i));
    const m = mapRef.current;
    const p = i === null ? null : list[i];
    if (!m || !p) return;
    const to = { center: [p.lng, p.lat] as [number, number], zoom: 13.5 };
    if (reducedMotion()) m.jumpTo(to);
    else m.flyTo({ ...to, speed: 0.9, curve: 1.5, essential: true });
  }, [list]);
  const selectRef = useRef(select);
  useEffect(() => { selectRef.current = select; }, [select]);

  const overview = useCallback(() => {
    setActive(null);
    pins.current.forEach((el) => el?.classList.remove(styles.on));
    const m = mapRef.current;
    if (!m || list.length === 0) return;
    if (list.length === 1) return void m.flyTo({ center: [list[0].lng, list[0].lat], zoom: 11 });
    let w = 180, s = 90, e = -180, n = -90;
    for (const p of list) { w = Math.min(w, p.lng); e = Math.max(e, p.lng); s = Math.min(s, p.lat); n = Math.max(n, p.lat); }
    m.fitBounds([[w, s], [e, n]], { padding: 60, maxZoom: 12, duration: reducedMotion() ? 0 : 1400 });
  }, [list]);

  useEffect(() => {
    if (list.length === 0) return;
    let dead = false;
    let map: MLMap | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    (async () => {
      try {
        const ml = await loadMapLibre();
        if (dead || !box.current) return;
        const m = new ml.Map({
          container: box.current, style: MAP_STYLE, center: [list[0].lng, list[0].lat], zoom: 3,
          attributionControl: { compact: true }, cooperativeGestures: true, locale: MAP_LOCALE,
        });
        map = m;
        mapRef.current = m;
        timer = setTimeout(() => { if (!dead && !map?.loaded()) setFail(true); }, 15000);
        pins.current = [];
        list.forEach((p, i) => {
          const wrap = document.createElement("div");
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = styles.pin;
          btn.setAttribute("aria-label", `${i + 1}. ${p.title || "Lugar"}`);
          btn.innerHTML = iconSvg(p.icon);
          btn.addEventListener("click", (ev) => { ev.stopPropagation(); selectRef.current(i); });
          wrap.appendChild(btn);
          pins.current[i] = btn;
          new ml.Marker({ element: wrap }).setLngLat([p.lng, p.lat]).addTo(m);
        });
        m.on("load", () => {
          if (dead) return;
          if (list.length > 1) {
            m.addSource("ruta", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: list.map((p) => [p.lng, p.lat]) } } });
            m.addLayer({ id: "ruta", type: "line", source: "ruta", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#E0483E", "line-width": 3, "line-dasharray": [0.1, 2.2] } });
          }
          if (list.length === 1) m.jumpTo({ center: [list[0].lng, list[0].lat], zoom: 11 });
          else {
            let w = 180, s = 90, e = -180, n = -90;
            for (const p of list) { w = Math.min(w, p.lng); e = Math.max(e, p.lng); s = Math.min(s, p.lat); n = Math.max(n, p.lat); }
            m.fitBounds([[w, s], [e, n]], { padding: 60, maxZoom: 12, duration: 0 });
          }
        });
      } catch {
        if (!dead) setFail(true);
      }
    })();
    return () => {
      dead = true;
      if (timer) clearTimeout(timer);
      map?.remove();
      mapRef.current = null;
      pins.current = [];
    };
  }, [list]);

  if (list.length === 0) return null;

  const p = active === null ? null : list[active];
  const card = (q: MapPlace, i: number) => (
    <>
      <div className={styles.step}>Lugar {i + 1} de {list.length}</div>
      {q.media && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className={styles.photo} src={mediaUrl(q.media)} alt={q.title} loading="lazy" />
      )}
      <h2 className={styles.title}>{q.title || "Un lugar especial"}</h2>
      {q.place && <div className={styles.where}>📍 {q.place}</div>}
      {q.text && <p className={styles.text}>{q.text}</p>}
    </>
  );

  if (fail)
    return (
      <div className={styles.wrap}>
        <p className={styles.hint}>No pude cargar el mapa, pero estos son los lugares:</p>
        <ol className={styles.fallback}>
          {list.map((q, i) => <li key={i} className={styles.card}>{card(q, i)}</li>)}
        </ol>
      </div>
    );

  return (
    <div className={styles.wrap}>
      <div ref={box} className={styles.map} role="region" aria-label="Mapa de recuerdos" />
      {p === null || active === null ? (
        <div className={styles.card}>
          <button type="button" className={styles.primary} onClick={() => select(0)}>Empezar recorrido</button>
          <p className={styles.hint}>O toca cualquier pin del mapa para ver su recuerdo.</p>
        </div>
      ) : (
        <div className={styles.card} aria-live="polite">
          {card(p, active)}
          <div className={styles.nav}>
            <button type="button" className={styles.ghost} onClick={() => (active === 0 ? overview() : select(active - 1))}>{active === 0 ? "Ver todo" : "Anterior"}</button>
            <button type="button" className={styles.primary} onClick={() => (active === list.length - 1 ? overview() : select(active + 1))}>{active === list.length - 1 ? "Terminar" : "Siguiente"}</button>
          </div>
        </div>
      )}
    </div>
  );
}
