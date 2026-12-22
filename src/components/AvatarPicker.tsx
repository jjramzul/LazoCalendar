"use client";

import { useRef, useState } from "react";
import { AVATAR_BGS, AVATAR_CATS } from "@/lib/avatars";
import Avatar from "./Avatar";
import styles from "./AvatarPicker.module.css";

export default function AvatarPicker({ initial, saving, error, onSave, onClose }: {
  initial: { id: string; bg: string };
  saving: boolean;
  error: string;
  onSave: (id: string, bg: string) => void;
  onClose: () => void;
}) {
  const [id, setId] = useState(initial.id);
  const [bg, setBg] = useState(initial.bg);
  const sheetRef = useRef<HTMLDivElement>(null);
  const drag = useRef({ y0: 0, dy: 0, on: false });
  const swipe = {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      const el = sheetRef.current; if (!el) return;
      drag.current = { y0: e.clientY, dy: 0, on: true }; el.style.transition = "none"; e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      const el = sheetRef.current; if (!el || !drag.current.on) return;
      drag.current.dy = Math.max(0, e.clientY - drag.current.y0); el.style.translate = `0 ${drag.current.dy}px`;
    },
    onPointerUp: () => {
      const el = sheetRef.current; if (!el || !drag.current.on) return;
      drag.current.on = false; el.style.transition = "translate .2s ease";
      if (drag.current.dy > 60) { el.style.translate = "0 110%"; setTimeout(onClose, 180); } else el.style.translate = "";
    },
    onPointerCancel: () => { const el = sheetRef.current; drag.current.on = false; if (el) { el.style.transition = "translate .2s ease"; el.style.translate = ""; } },
  };
  return (
    <div className={styles.overlay} onClick={onClose}>
      <div ref={sheetRef} className={styles.sheet} role="dialog" aria-label="Elige tu personaje" onClick={(e) => e.stopPropagation()}>
        <div className={styles.grabZone} {...swipe}><div className={styles.grab} /></div>
        <div className={styles.top}>
          <Avatar id={id} bg={bg} size={104} />
          <div className={styles.colors} role="radiogroup" aria-label="Color de fondo">
            {AVATAR_BGS.map((c) => (
              <button key={c.id} type="button" role="radio" aria-checked={bg === c.id} aria-label={c.label}
                className={`${styles.dot} ${bg === c.id ? styles.dotOn : ""}`}
                style={{ background: `linear-gradient(160deg,${c.a},${c.b})` }} onClick={() => setBg(c.id)} />
            ))}
          </div>
        </div>
        <div className={styles.list}>
          {AVATAR_CATS.map((cat) => (
            <section key={cat.id}>
              <h3 className={styles.cat}>{cat.label}</h3>
              <div className={styles.grid}>
                {cat.items.map((it) => (
                  <button key={it.id} type="button" aria-label={it.label} aria-pressed={id === it.id}
                    className={`${styles.cell} ${id === it.id ? styles.cellOn : ""}`} onClick={() => setId(it.id)}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/avatars/${it.id}.svg`} alt="" loading="lazy" draggable={false} />
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
        {error && <p role="alert" className={styles.err}>{error}</p>}
        <div className={styles.foot}>
          <button type="button" className={styles.cancel} onClick={onClose}>Cancelar</button>
          <button type="button" className={styles.save} disabled={saving} onClick={() => onSave(id, bg)}>{saving ? "Guardando…" : "Guardar"}</button>
        </div>
      </div>
    </div>
  );
}
