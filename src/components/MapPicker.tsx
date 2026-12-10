"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import type { Map as MLMap, Marker } from "maplibre-gl";
import { loadMapLibre, MAP_LOCALE, MAP_STYLE } from "@/lib/map";
import styles from "./MapPicker.module.css";

/** Pantalla completa para elegir un punto tocando el mapa. */
export default function MapPicker({ start, onPick, onClose }: {
  start?: { lat: number; lng: number };
  onPick: (lat: number, lng: number) => void;
  onClose: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [pt, setPt] = useState<{ lat: number; lng: number } | null>(start ?? null);
  const [fail, setFail] = useState(false);

  useEffect(() => {
    let dead = false;
    let map: MLMap | null = null;
    (async () => {
      try {
        const ml = await loadMapLibre();
        if (dead || !box.current) return;
        const m = new ml.Map({
          container: box.current, style: MAP_STYLE, locale: MAP_LOCALE, attributionControl: { compact: true },
          center: start ? [start.lng, start.lat] : [-40, 15], zoom: start ? 13 : 2,
        });
        map = m;
        let mk: Marker | null = null;
        const put = (lng: number, lat: number) => {
          if (!mk) mk = new ml.Marker({ color: "#E0483E" }).setLngLat([lng, lat]).addTo(m);
          else mk.setLngLat([lng, lat]);
          setPt({ lat, lng });
        };
        if (start) put(start.lng, start.lat);
        m.on("click", (e) => put(e.lngLat.lng, e.lngLat.lat));
        m.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
      } catch {
        if (!dead) setFail(true);
      }
    })();
    return () => { dead = true; map?.remove(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Elegir lugar en el mapa">
      <div className={styles.top}>
        <button type="button" className={styles.close} onClick={onClose} aria-label="Cerrar">×</button>
        <span>Toca el mapa para poner el pin</span>
      </div>
      {fail ? <p className={styles.fail}>No pude cargar el mapa. Prueba buscando el lugar por nombre.</p> : <div ref={box} className={styles.map} />}
      <div className={styles.bottom}>
        <button type="button" className={styles.use} disabled={!pt} onClick={() => pt && onPick(pt.lat, pt.lng)}>
          {pt ? "Usar este punto" : "Toca un punto del mapa"}
        </button>
      </div>
    </div>
  );
}
