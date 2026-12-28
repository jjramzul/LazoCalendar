"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { supabase } from "@/lib/supabase";
import { DEFAULT_THEME, isTheme, THEMES, themeImage, type ThemeId } from "@/lib/themes";
import { refreshActiveTheme } from "@/lib/themeActions";
import { currentPreview, setActiveTheme, setPreview, subscribeTheme } from "@/lib/themeStore";
import admin from "./Admin.module.css";
import styles from "./AdminThemes.module.css";

const all = Object.values(THEMES);

export default function AdminThemes() {
  const [active, setActive] = useState<ThemeId | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const preview = useSyncExternalStore(subscribeTheme, currentPreview, () => null);

  useEffect(() => {
    let live = true;
    void supabase.rpc("active_theme").then(({ data, error }) => {
      if (!live) return;
      if (error) setErr("No pude leer el estilo activo. Recarga la página.");
      else setActive(isTheme(data) ? data : DEFAULT_THEME);
    });
    return () => { live = false; };
  }, []);

  async function activate(id: ThemeId) {
    if (busy || !window.confirm(`Todos verán la app con el estilo ${THEMES[id].label}. ¿Lo activas?`)) return;
    setBusy(true);
    setMsg("");
    setErr("");
    const { data, error } = await supabase.rpc("admin_set_theme", { p_theme: id });
    setBusy(false);
    if (error || !(data as { ok?: boolean } | null)?.ok) return setErr("No se pudo activar. Inténtalo otra vez.");
    await refreshActiveTheme().catch(() => {}); // si falla, el estilo llega igual al vencer la caché
    setActive(id);
    setPreview(null);
    setActiveTheme(id);
    setMsg(`${THEMES[id].label} está activo. Puede tardar cerca de un minuto en llegarles a todos.`);
  }

  return (
    <>
      <div className={admin.sec}><h2 className={admin.h2}>Estilo de la app</h2></div>
      {msg && <div className={admin.ok} role="status">{msg}</div>}
      {err && <div className={styles.err} role="alert">{err}</div>}
      <div className={styles.list}>
        {all.filter((t) => t.selectable).map((t) => (
          <section key={t.id} className={styles.card} data-theme={t.id} aria-label={t.label}>
            <div className={styles.art} aria-hidden="true">
              {(["cane", "tree", "ball"] as const).map((n) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={n} src={themeImage(t.id, n)} alt="" />
              ))}
            </div>
            <div className={styles.name}>{t.label}{active === t.id && <span className={styles.on}>Activo</span>}</div>
            <p className={styles.text}>{t.text}</p>
            <div className={styles.acts}>
              <button type="button" className={styles.ghost} onClick={() => setPreview(preview === t.id ? null : t.id)}>{preview === t.id ? "Quitar vista previa" : "Vista previa"}</button>
              {active !== t.id && <button type="button" className={styles.go} disabled={busy || active === null} onClick={() => void activate(t.id)}>Activar</button>}
            </div>
          </section>
        ))}
      </div>
      <div className={admin.sec}><h2 className={admin.h2}>Calendarios con look fijo</h2></div>
      <p className={styles.note}>No cambian con el estilo activo: los de adviento siempre son navideños y los de cumpleaños tienen su propio look. Los de «A tu manera» sí cambian.</p>
    </>
  );
}
