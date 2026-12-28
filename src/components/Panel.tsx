"use client";

import StepsBar from "./StepsBar";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  adminChangePassword, adminGet, adminRename, adminSetNotify, adminSetTextSize, clearPw, dayLabel, demoReset, ERROR_TEXT, getSavedPw, KIND_LABEL, savePw, timeAgo,
  type Admin, type AdminGift,
} from "@/lib/api";
import { storageUrl } from "@/lib/supabase";
import { ShareBox } from "./ShareBox";
import LockedPopup from "./LockedPopup";
import Banner from "./Banner";
import TextSize from "./TextSize";
import ParaQuienMas from "./ParaQuienMas";
import CreatorOpinion, { type OpinionTrigger } from "./CreatorOpinion";
import styles from "./Panel.module.css";
import { useThemeImage } from "./Theme";

export const isFilled = (g: AdminGift) => {
  if (g.kind === "foto" || g.kind === "audio") return (g.content.media?.length ?? 0) > 0;
  if (g.kind === "spotify" || g.kind === "video") return !!g.content.url;
  return g.body.trim().length > 0;
};

const REACT_LABEL: Record<string, string> = { heart: "Me encantó", smile: "Me hizo reír", spark: "Qué lindo", drop: "Me emocionó", msg: "Te escribió", reply: "Respondió" };
const REACT_ICON: Record<string, string> = {
  heart: "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z",
  smile: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.5 14a4 4 0 0 0 7 0M9 9.5h.01M15 9.5h.01",
  spark: "M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z",
  drop: "M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z",
};

function PwField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const [show, setShow] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className={styles.pwField}>
      <input
        ref={ref}
        type="text"
        className={show ? undefined : styles.masked}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        autoComplete="off"
      />
      <button type="button" className={styles.eyeBtn} onPointerDown={(e) => e.preventDefault()} onClick={() => { setShow((x) => !x); ref.current?.focus(); }} aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />{show && <path d="M4 20L20 4" />}</svg>
      </button>
    </div>
  );
}

export default function Panel({ code }: { code: string }) {
  const art = useThemeImage();
  const router = useRouter();
  const [a, setA] = useState<Admin | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  // Al abrir, siempre arriba (si venías de una pantalla larga, no heredes su desplazamiento).
  useEffect(() => {
    if (state === "ok") { window.scrollTo(0, 0); requestAnimationFrame(() => window.scrollTo(0, 0)); }
  }, [state]);
  const [all, setAll] = useState(false);
  const [lockPop, setLockPop] = useState(false);
  const [shared, setShared] = useState(false);
  const [stepAt, setStepAt] = useState<1 | 2>(1);
  const [dupNote, setDupNote] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => { try { setDupNote(!!localStorage.getItem(`lazo:dupnote:${code}`)); } catch { /* nada */ } }, 0);
    return () => clearTimeout(t);
  }, [code]);
  const [pwOpen, setPwOpen] = useState(false);
  const [tsMsg, setTsMsg] = useState("");
  const [ntMsg, setNtMsg] = useState("");
  const [oldPw, setOldPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [newPw2, setNewPw2] = useState("");
  const [pwMsg, setPwMsg] = useState("");
  const [editTitle, setEditTitle] = useState(false);
  const [draft, setDraft] = useState("");
  const [titleMsg, setTitleMsg] = useState("");

  const load = useCallback(async () => {
    const pw = getSavedPw(code);
    const r = await adminGet(code, pw);
    if (r.error === "bad_password" || r.error === "not_found" || r.error === "locked") {
      clearPw(code);
      return router.replace(`/c/${code}`);
    }
    if (!r.data) return setState("error");
    setA(r.data);
    setState("ok");
  }, [code, router]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  if (state === "loading") return <main className={styles.page} aria-busy="true" data-bg="calendar" />;
  if (state === "error" || !a)
    return (
      <main className={styles.page} data-bg="calendar">
        <h1 className={styles.h1}>Algo falló</h1>
        <p className={styles.sub}>No pude cargar el panel. Revisa tu conexión.</p>
      </main>
    );

  const now = new Date(a.server_now).getTime();
  const link = typeof window !== "undefined" ? `${window.location.origin}/c/${a.gift_code}` : `/c/${a.gift_code}`;
  const ready = a.gifts.filter(isFilled).length;
  const missing = a.gifts.filter((g) => !isFilled(g)).map((g) => g.position);
  const pct = Math.round((ready / a.gift_count) * 100);
  const lastUnlocked = Math.max(0, ...a.gifts.filter((g) => new Date(g.unlock_at).getTime() <= now).map((g) => g.position));
  const tzName = a.timezone === "America/Bogota" ? "hora de Bogotá" : a.timezone;
  const first = a.gifts[0]?.unlock_at ?? a.server_now;
  const last = a.gifts[a.gifts.length - 1]?.unlock_at ?? a.server_now;
  const typeLabel = a.type === "adviento" ? "Adviento" : a.type === "cumpleanos" ? "Cumpleaños" : "Personalizado";
  const single = a.type === "unico";
  const openNow = new Date(first).getTime() <= now;
  const unpaid = a.paid === false;
  const nResp = a.gifts.reduce((n, g) => n + g.reactions.length + (g.quiz_results?.length ?? 0), 0);
  const rows = all ? a.gifts : a.gifts.slice(0, 5);
  const opinion: OpinionTrigger | null = shared ? "share" : a.activity.some((x) => x.type === "reaction") ? "reaction" : null;

  function goStep(n: 1 | 2) {
    setStepAt(n);
    if (n === 2) document.getElementById("compartir")?.scrollIntoView({ behavior: "smooth", block: "start" });
    else window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function changePw(e: React.FormEvent) {
    e.preventDefault();
    if (newPw !== newPw2) return setPwMsg("Las contraseñas nuevas no coinciden.");
    const err = await adminChangePassword(code, oldPw, newPw);
    if (err) return setPwMsg(ERROR_TEXT[err]);
    savePw(code, newPw);
    setPwMsg("¡Listo! Contraseña actualizada.");
    setOldPw("");
    setNewPw("");
    setNewPw2("");
  }

  async function saveTitle(e: React.FormEvent) {
    e.preventDefault();
    const t = draft.trim();
    if (!a) return;
    if (!t) return setTitleMsg("El título no puede estar vacío.");
    const err = await adminRename(code, getSavedPw(code), a, t);
    if (err) return setTitleMsg(ERROR_TEXT[err]);
    setA({ ...a, title: t });
    setEditTitle(false);
    setTitleMsg("");
  }

  async function saveTextSize(size: number) {
    if (!a) return;
    const prev = a.text_size ?? 0;
    setA({ ...a, text_size: size });
    setTsMsg("");
    const err = await adminSetTextSize(code, getSavedPw(code), a, size);
    if (err) {
      setA({ ...a, text_size: prev });
      return setTsMsg(ERROR_TEXT[err]);
    }
    setTsMsg("Guardado. Ya se ve así para quien lo reciba.");
  }

  async function saveNotify(on: boolean) {
    if (!a) return;
    const prev = a.notify_email ?? true;
    setA({ ...a, notify_email: on });
    setNtMsg("");
    const err = await adminSetNotify(code, getSavedPw(code), a, on);
    if (err) {
      setA({ ...a, notify_email: prev });
      return setNtMsg(ERROR_TEXT[err]);
    }
    setNtMsg(on ? "Listo, te avisaremos por correo." : "Listo, no te enviaremos más avisos.");
  }

  const chip = (g: AdminGift): [string, string] => {
    const unlocked = new Date(g.unlock_at).getTime() <= now;
    if (g.opened_at) return ["Abierto", styles.chipOpen];
    if (!isFilled(g)) return ["Falta llenar", styles.chipMiss];
    if (unlocked) return g.position === lastUnlocked ? ["Hoy", styles.chipHoy] : ["Disponible", styles.chipHoy];
    return ["Programado", styles.chipProg];
  };

  const share = unpaid ? (
      <section id="compartir" className={styles.share} style={{ scrollMarginTop: 16 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.shareImg} src={art("star")} alt="" />
        <div className={styles.eyebrow}>{a.to_name ? `Para ${a.to_name}` : "Para quien lo recibe"}</div>
        <div className={styles.small} style={{ fontSize: 15, lineHeight: 1.45, margin: "4px 0 14px" }}>
          Termina de armarlo con calma. Cuando esté listo, desbloquéalo con un pago único y te damos el link para compartirlo. Mientras tanto, solo tú lo ves.
        </div>
        <Link href={`/comprar?c=${a.gift_code}`} className={styles.copy} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, textDecoration: "none" }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 7.5-2" /></svg>
          Desbloquear para compartir
        </Link>
      </section>
      ) : (
        <ShareBox id="compartir" link={link} code={a.gift_code} eyebrow={a.to_name ? `Para ${a.to_name}` : "Para quien lo recibe"} title={a.title || (single ? "Tu regalo" : "Tu calendario")} text={single ? "Te preparé una sorpresa. Ábrela aquí:" : "Te preparé un calendario de regalos. Ábrelo aquí:"} onShared={() => setShared(true)} />
      );

  return (
    <main className={styles.page} data-bg="calendar">
      {unpaid && lockPop && <LockedPopup single={single} code={a.gift_code} onClose={() => setLockPop(false)} />}
      <div className={styles.top}>
        <Link href="/" className={styles.logo} aria-label="Lazo, ir al inicio">Lazo</Link>
        <span className={styles.pub}>
          {unpaid ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          )}
          {unpaid ? "Sin compartir" : "Publicado"}
        </span>
      </div>
      <StepsBar single={single} at={stepAt} back="/perfil" go={{ 1: () => goStep(1), 2: () => goStep(2) }} />
      <CreatorOpinion code={a.gift_code} password={a.is_owner ? null : getSavedPw(code)} trigger={opinion} />

      {editTitle ? (
        <form className={styles.pwForm} onSubmit={saveTitle} style={{ marginTop: 18 }}>
          <input
            className={styles.titleInput}
            value={draft}
            maxLength={60}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={single ? "Título del regalo" : "Título del calendario"}
            aria-label={single ? "Título del regalo" : "Título del calendario"}
            autoFocus
          />
          <div className={styles.titleBtns}>
            <button type="submit" className={styles.save} disabled={!draft.trim()}>Guardar título</button>
            <button type="button" className={styles.ghost} onClick={() => { setEditTitle(false); setTitleMsg(""); }}>Cancelar</button>
          </div>
          {titleMsg && <p role="status" className={styles.note}>{titleMsg}</p>}
        </form>
      ) : (
        <>
          <h1 className={styles.h1}>{a.title || (single ? "Tu regalo" : "Tu calendario")}</h1>
          <button type="button" className={styles.renameBtn} onClick={() => { setDraft(a.title); setEditTitle(true); }}>Editar título</button>
        </>
      )}
      <p className={styles.sub}>{single ? (openNow ? "Se puede abrir apenas reciba el link" : `Se abre el ${dayLabel(first, a.timezone)} · ${tzName}`) : `${typeLabel} · ${dayLabel(first, a.timezone)} al ${dayLabel(last, a.timezone)} · ${tzName}`}</p>

      <div className={styles.tiles}>
        <Link href={`/c/${code}/demo`} className={styles.tile} onClick={single ? () => demoReset(code) : undefined}>
          <span className={styles.tileIcon}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" /></svg></span>
          <b>Ver demo</b>
          <small>{single ? "Cómo quedó tu regalo, desde la envoltura." : "Cómo quedaron tus regalos. No se guarda nada."}</small>
        </Link>
        <Link href={`/c/${code}/respuestas`} className={styles.tile} onClick={(e) => { if (unpaid) { e.preventDefault(); setLockPop(true); } }}>
          <span className={styles.tileIcon}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /></svg>
            {nResp > 0 && <i className={styles.tileBadge}>{nResp > 99 ? "99+" : nResp}</i>}
          </span>
          <b>Ver respuestas</b>
          <small>Reacciones, fotos, mensajes y quizzes.</small>
        </Link>
      </div>

      {dupNote && missing.length > 0 && (
        <section className={styles.glassPlain} role="status">
          <p className={styles.progNote} style={{ margin: 0 }}><b>Copiamos la estructura y los títulos de tu otro calendario.</b> Faltan los textos: escríbelos tú para que este sea único.</p>
        </section>
      )}

      {!single && <section className={styles.glassPlain}>
        <div className={styles.progHead}>
          <span className={styles.progTitle}>{ready} de {a.gift_count} regalos listos</span>
          <span className={styles.pct}>{pct}%</span>
        </div>
        <div className={styles.bar}><div style={{ width: `${pct}%` }} /></div>
        <p className={styles.progNote}>
          {missing.length === 0 ? "Todo listo. ¡Que lo disfrute!" : `Faltan por llenar: día${missing.length > 1 ? "s" : ""} ${missing.length > 8 ? missing.slice(0, 8).join(", ") + "…" : missing.join(", ")}.`}
        </p>
      </section>}

      <div className={styles.listHead}>
        <h2 className={styles.h2} style={{ margin: 0 }}>{single ? "El regalo" : "Regalos"}</h2>
        {!single && <button type="button" className={styles.linkBtn} onClick={() => setAll((v) => !v)}>
          {all ? "Ver menos" : `Ver los ${a.gift_count}`}
        </button>}
      </div>
      <div className={styles.list}>
        {rows.map((g) => {
          const [label, cls] = chip(g);
          return (
            <Link key={g.position} href={`/c/${code}/editar/${g.position}`} className={styles.row}>
              {!single && <div className={styles.n}>{g.position}</div>}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className={styles.rowT}>{g.title || "Sin contenido"}</div>
                <div className={styles.rowS}>{isFilled(g) || g.title ? KIND_LABEL[g.kind] : "Elige un tipo de regalo"}</div>
              </div>
              <span className={`${styles.chip} ${cls}`}>{label}</span>
            </Link>
          );
        })}
      </div>

      {/* El regalo único es corto: compartir va justo después del regalo, sin bajar por los ajustes. */}
      {single && share}

      <section className={styles.glass}>
        <div className={styles.pwRow}>
          <div>
            <div className={styles.eyebrowLight}>Tu contraseña</div>
            <div className={styles.dots}>••••••••</div>
          </div>
          <button type="button" className={styles.ghost} onClick={() => setPwOpen((o) => !o)} aria-expanded={pwOpen}>
            {pwOpen ? "Cerrar" : "Cambiar"}
          </button>
        </div>
        <p className={styles.note}>{a.is_owner ? "Eres el dueño: si la olvidas, puedes cambiarla aquí sin la actual." : "Es solo tuya. Sin cuenta, es la única forma de editar. Guárdala."}</p>
        {pwOpen && (
          <form className={styles.pwForm} onSubmit={changePw}>
            {!a.is_owner && <PwField value={oldPw} onChange={setOldPw} placeholder="Contraseña actual" />}
            <PwField value={newPw} onChange={setNewPw} placeholder="Contraseña nueva (mín. 6)" />
            <PwField value={newPw2} onChange={setNewPw2} placeholder="Confirma la contraseña nueva" />
            <button type="submit" className={styles.save} disabled={(!a.is_owner && !oldPw) || newPw.length < 6 || !newPw2}>Guardar contraseña</button>
            {pwMsg && <p role="status" className={styles.note}>{pwMsg}</p>}
          </form>
        )}
      </section>

      <section className={styles.glass}>
        <div className={styles.eyebrowLight}>Tamaño de letra</div>
        <p className={styles.note}>Para quien lee de cerca. Agranda los mensajes y las preguntas de los regalos.</p>
        <TextSize value={a.text_size ?? 0} onChange={saveTextSize} />
        {tsMsg && <p role="status" className={styles.note}>{tsMsg}</p>}
      </section>

      {missing.length === 0 && a.gift_count > 0 && <><ParaQuienMas place="completo" /><Banner place="completo" /></>}

      <h2 className={styles.h2}>Actividad</h2>
      <div className={styles.acts}>
        {a.activity.length === 0 && <p className={styles.sub}>Aún no hay actividad. Aquí verás cuándo abre {single ? "tu" : "cada"} regalo y qué te escribe.</p>}
        {a.activity.slice(0, 6).map((x, i) => (
          <div key={i} className={styles.act}>
            <div className={styles.actIcon} style={{ background: x.type === "reaction" ? "var(--red)" : "rgb(var(--second-c))" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={x.type === "reaction" ? x.icon === "reply" ? "M5 21V4M5 4h11l-2 4 2 4H5" : x.icon === "msg" ? "M4 5h16v11H9l-5 4z" : REACT_ICON[x.icon] ?? REACT_ICON.heart : "M4 10h16v10H4zM3 7h18v3H3zM12 7v13"} />
              </svg>
            </div>
            <div style={{ minWidth: 0 }}>
              <div className={styles.actT}>
                {single
                  ? x.type === "open" ? "Abrió tu regalo" : x.icon === "reply" ? "Respondió a tu reto" : "Reaccionó a tu regalo"
                  : <>{x.type === "open" ? "Abrió" : x.icon === "reply" ? "Respondió al reto del" : "Reaccionó en"} {x.type === "reaction" && x.icon === "reply" ? "día" : "el día"} {x.position}</>} · {timeAgo(x.at, now)}
              </div>
              {x.type === "reaction" && (
                <div className={styles.actS}>
                  {x.icon === "reply" ? (
                    <>
                      {x.message ? <>“{x.message}” </> : null}
                      {x.media ? <a href={storageUrl(x.media)} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline" }}>{/\.(mp4|mov|webm)$/i.test(x.media) ? "Ver su video" : "Ver su foto"}</a> : null}
                    </>
                  ) : x.icon === "msg" ? <>Te escribió: “{x.message}”</> : <>“{REACT_LABEL[x.icon] ?? x.icon}”{x.message ? <> y escribió: “{x.message}”</> : null}</>}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <label className={styles.check}>
        <input type="checkbox" checked={a.notify_email ?? true} onChange={(e) => saveNotify(e.target.checked)} />
        <span className={styles.box} aria-hidden="true" />
        <span>
          <b>Recibir avisos por correo</b>
          <small>Te escribimos a tu correo de la cuenta cuando respondan o reaccionen a tus regalos.</small>
        </span>
      </label>
      {ntMsg && <p role="status" className={styles.note}>{ntMsg}</p>}

      {!single && share}

      <div className={styles.corners}>
        <Link href={`/c/${code}`} className={styles.corner} aria-label={single ? "Ver el regalo" : "Volver al calendario"}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </Link>
        <button type="button" className={styles.ghost} onClick={() => { clearPw(code); router.push(`/c/${code}`); }}>Salir del modo creador</button>
      </div>
    </main>
  );
}
