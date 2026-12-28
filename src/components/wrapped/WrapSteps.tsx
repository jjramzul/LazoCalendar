"use client";

import { BackIcon, StepsProgress } from "../StepsBar";

const ITEMS = ["Tu chat", "Tu historia", "Vista previa"];

/** Los 3 pasos de arriba: Tu chat · Tu historia · Vista previa. Los que tienen destino se pueden tocar. */
export default function Steps({ at, goChat, goStory, goPreview, onExit }: { at: 0 | 1 | 2; goChat?: () => void; goStory?: () => void; goPreview?: () => void; onExit?: () => void }) {
  return (
    <StepsProgress flush items={ITEMS} at={at} label="Pasos para crear tu Wrapped" go={{ 0: goChat, 1: goStory, 2: goPreview }}
      back={onExit && <button type="button" aria-label="Salir" onClick={onExit}><BackIcon /></button>} />
  );
}
