"use client";

import Icon from "./Icon";
import s from "./WrappedCreate.module.css";

/** Los 3 pasos de arriba: Tu chat · Tu historia · Vista previa. Los que tienen destino se pueden tocar. */
export default function Steps({ at, goChat, goStory, goPreview, onExit }: { at: 0 | 1 | 2; goChat?: () => void; goStory?: () => void; goPreview?: () => void; onExit?: () => void }) {
  const items = ["Tu chat", "Tu historia", "Vista previa"];
  return (
    <ol className={s.steps}>
      {onExit && <li className={s.back}><button type="button" aria-label="Salir" onClick={onExit}><Icon n="back" size={18} /></button></li>}
      {items.map((t, i) => {
        const go = i === 0 ? goChat : i === 1 ? goStory : goPreview;
        const link = !!go;
        return (
          <li key={t} data-on={i === at} data-done={i < at} data-link={link || undefined}
            role={link ? "button" : undefined} tabIndex={link ? 0 : undefined}
            onClick={go} onKeyDown={go ? (e) => { if (e.key === "Enter") go(); } : undefined}>
            <b>{i < at ? <Icon n="check" size={12} sw={3} /> : i + 1}</b><span>{t}</span>
          </li>
        );
      })}
    </ol>
  );
}
