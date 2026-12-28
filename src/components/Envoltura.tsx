"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { dayLabel, type Calendar } from "@/lib/api";
import EditSheet from "./EditSheet";
import SlideToAct from "./SlideToAct";
import styles from "./Envoltura.module.css";

// El lazo dorado es el mismo en todos los estilos; el papel toma el color del estilo.
const BOW = "/3d/clasico/star.png";
const pad = (n: number) => String(n).padStart(2, "0");

function Countdown({ target, serverNow, onZero }: { target: string; serverNow: string; onZero: () => void }) {
  const [left, setLeft] = useState<number | null>(null);
  const zero = useRef(onZero);
  useEffect(() => { zero.current = onZero; }, [onZero]);
  useEffect(() => {
    const offset = new Date(serverNow).getTime() - Date.now();
    let waited = 0;
    const tick = () => {
      const s = Math.max(0, Math.ceil((new Date(target).getTime() - Date.now() - offset) / 1000));
      setLeft(s);
      // Al llegar a cero se vuelve a preguntar al servidor, que es quien decide si ya se puede abrir.
      if (s === 0 && waited++ % 4 === 1) zero.current();
    };
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [target, serverNow]);
  const d = left === null ? 0 : Math.floor(left / 86400);
  const time = left === null ? "--:--:--" : `${pad(Math.floor((left % 86400) / 3600))}:${pad(Math.floor((left % 3600) / 60))}:${pad(left % 60)}`;
  return (
    <div className={styles.wait}>
      <span>Podrás abrirlo en</span>
      <b role="timer" aria-live="off">{d > 0 && `${d} ${d === 1 ? "día" : "días"} `}{time}</b>
    </div>
  );
}

/** El regalo único cerrado: toda la pantalla es la envoltura. Al deslizar se suelta el lazo y el papel se abre. */
export default function Envoltura({ code, cal, unlockAt, locked, opening, demo, onOpen, onZero, children }: {
  code: string; cal: Calendar; unlockAt: string; locked: boolean; opening: boolean; demo: boolean;
  onOpen: () => Promise<boolean | void>; onZero: () => void; children?: React.ReactNode;
}) {
  const root = useRef<HTMLElement>(null);
  const [editing, setEditing] = useState(false);
  const closeEdit = useCallback(() => setEditing(false), []);
  const name = cal.to_name?.trim() || "ti";
  const pencil = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" /></svg>;

  return (
    <main ref={root} className={`${styles.page} ${opening ? styles.opening : ""}`} data-bg="wrap">
      <div className={styles.light} aria-hidden="true" />
      <div className={`${styles.half} ${styles.left}`} aria-hidden="true"><i className={styles.across} /><i className={styles.down} /></div>
      <div className={`${styles.half} ${styles.right}`} aria-hidden="true"><i className={styles.across} /><i className={styles.down} /></div>

      <div className={styles.top}>
        <Link href="/" className={styles.logo} aria-label="Lazo, ir al inicio">Lazo</Link>
        {demo
          ? <Link href={`/c/${code}/editar`} className={styles.edit} aria-label="Volver a editar este regalo">{pencil}</Link>
          : <button type="button" className={styles.edit} onClick={() => setEditing(true)} aria-label="Editar este regalo">{pencil}</button>}
      </div>

      <div className={styles.stage}>
        <h1 className={styles.tag}>
          <span className={styles.small}>Para</span>
          <span className={styles.name} data-len={name.length > 20 ? "l" : name.length > 9 ? "m" : undefined}>{name}</span>
          <span className={styles.small}>de {cal.from_name}</span>
          {locked && <span className={styles.date}>Se abre el {dayLabel(unlockAt, cal.timezone)}</span>}
        </h1>
        <i className={styles.string} aria-hidden="true" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.bow} src={BOW} alt="" draggable={false} />
      </div>

      <div className={styles.bottom}>
        {locked ? <Countdown target={unlockAt} serverNow={cal.server_now} onZero={onZero} /> : (
          <div className={styles.slide}>
            <SlideToAct label="Desliza para soltar el lazo" onProgress={(p) => root.current?.style.setProperty("--p", String(p))} onComplete={onOpen} />
          </div>
        )}
      </div>
      {editing && <EditSheet code={code} onClose={closeEdit} />}
      {children}
    </main>
  );
}
