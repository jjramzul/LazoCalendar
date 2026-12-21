"use client";

import { useEffect, useState } from "react";
import type { WrappedView } from "@/lib/wrapped/view";
import Stories from "./Stories";
import Icon from "./Icon";
import d from "./PreviewDock.module.css";

const BASE = 360; // ancho con el que se dibuja la pantalla antes de reducirla
const SMALL = 116;
const BIG = 300;

/**
 * Miniatura flotante de la pantalla que se está editando. Se dibuja a tamaño real y se reduce,
 * así se ve igual que en el Wrapped. Tocarla la agranda; la "x" la cierra.
 */
export default function PreviewDock({ view, only, onClose }: { view: WrappedView; only: string; onClose: () => void }) {
  const [big, setBig] = useState(false);
  const [lift, setLift] = useState(0); // sube la miniatura sobre el teclado del celular

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const fit = () => setLift(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)));
    fit();
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    return () => { vv.removeEventListener("resize", fit); vv.removeEventListener("scroll", fit); };
  }, []);

  const w = big ? BIG : SMALL;
  return (
    <div className={`${d.dock} ${big ? d.big : ""}`} style={{ bottom: lift + 14 }} onPointerDown={(e) => e.preventDefault()} role="group" aria-label="Así se va a ver">
      <div className={d.frame} style={{ width: w, height: (w * 16) / 9 }} onClick={() => setBig((b) => !b)}>
        <div className={d.inner} style={{ width: BASE, transform: `scale(${w / BASE})` }}>
          <Stories view={view} only={only} />
        </div>
      </div>
      <button type="button" className={d.x} onClick={onClose} aria-label="Cerrar la vista"><Icon n="x" size={14} /></button>
    </div>
  );
}
