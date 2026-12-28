"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { myCalendars, setMarketing } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { PENDING_KEY } from "./Auth";
import { useThemeImage } from "./Theme";

const FRESH_MS = 24 * 60 * 60 * 1000; // solo cuentas creadas en las últimas 24 h
const key = (uid: string) => `lazo:welcome:${uid}`;
// Páginas donde no estorba: el enlace privado de un Wrapped, la recuperación de clave y el panel de administración.
const quiet = (p: string) => p.startsWith("/wrapped/v/") || p.startsWith("/recuperar") || p.startsWith("/admin");

type Who = { uid: string; name: string; askPromos: boolean; free: boolean };

/**
 * Bienvenida emotiva que sale una sola vez, justo después de crear la cuenta, en la página adonde lleve el registro.
 * Ofrece «novedades y promociones» (casilla sin marcar) a quien aún no las tiene activadas, entre con Google o con correo.
 * Si ya las activó, por ejemplo marcando la casilla del formulario, ese bloque no aparece.
 */
export default function WelcomePopup() {
  const img = useThemeImage();
  const path = usePathname();
  const [who, setWho] = useState<Who | null>(null);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const hide = quiet(path);

  useEffect(() => {
    if (hide) return;
    let alive = true;
    async function check() {
      const { data } = await supabase.auth.getSession();
      const u = data.session?.user;
      if (!alive || !u) return;
      if (Date.now() - new Date(u.created_at).getTime() > FRESH_MS) return;
      try { if (localStorage.getItem(key(u.id))) return; } catch { /* sin almacenamiento */ }
      const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
      const full = String(meta.full_name ?? meta.name ?? "").trim();
      let already = false; // marcó la casilla en el formulario y aún se está guardando
      try { already = localStorage.getItem(PENDING_KEY) === "1"; } catch { /* sin almacenamiento */ }
      const info = await myCalendars();
      if (!alive) return;
      // La casilla sale siempre que las novedades no estén activadas, entre con Google o con correo.
      setWho({ uid: u.id, name: full.split(/\s+/)[0] ?? "", askPromos: !already && !info?.marketing, free: !!info?.free_available });
    }
    void check();
    const { data } = supabase.auth.onAuthStateChange((_e, s) => { if (s) void check(); });
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, [hide]);

  if (!who || hide) return null;

  async function close() {
    if (!who || busy) return;
    setBusy(true);
    if (who.askPromos && checked) await setMarketing(true);
    try { localStorage.setItem(key(who.uid), "1"); } catch { /* sin almacenamiento */ }
    setWho(null);
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Bienvenida a Lazo" style={{ position: "fixed", inset: 0, zIndex: 120, background: "rgba(var(--c-0a0504),.78)", display: "grid", placeItems: "center", padding: 20 }}>
      <div style={{ width: "min(100%,380px)", borderRadius: 26, padding: "26px 22px 22px", marginTop: 40, background: "linear-gradient(160deg,rgb(var(--wine-c)),rgb(var(--c-2a0f1a)))", border: "1px solid rgba(var(--gold-c),.4)", textAlign: "center", color: "rgb(var(--cream-c))", boxShadow: "0 24px 60px rgba(0,0,0,.5)" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={img("star")} alt="" width={84} height={84} draggable={false} style={{ display: "block", margin: "-56px auto 8px", width: 84, height: "auto", filter: "drop-shadow(0 12px 18px rgba(0,0,0,.45))" }} />
        <h2 style={{ fontFamily: "var(--display)", fontSize: 30, lineHeight: 1, margin: "0 0 20px" }}>{who.name ? `Bienvenido, ${who.name}` : "Bienvenido a Lazo"}</h2>
        <p style={{ margin: "0 0 18px", fontSize: 15, lineHeight: 1.45, opacity: .92 }}>Hay regalos que se guardan en un cajón y otros que se guardan en el corazón. Hagamos de los segundos.</p>
        {who.free && <p style={{ margin: "0 0 18px", fontSize: 15, lineHeight: 1.45 }}><b style={{ display: "block", color: "rgb(var(--gold-c))" }}>Tu primer regalo es gratis</b> Elige uno: un calendario, un Wrapped o una sola sorpresa.</p>}
        {who.askPromos && (
          <label style={{ display: "flex", gap: 10, alignItems: "flex-start", textAlign: "left", margin: "0 0 18px", padding: "12px 14px", borderRadius: 16, background: "rgba(255,255,255,.07)", cursor: "pointer", font: "500 14px/1.4 var(--body)" }}>
            <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} style={{ marginTop: 3, width: 18, height: 18, accentColor: "rgb(var(--gold-c))", flex: "none" }} />
            <span>Quiero enterarme de novedades y promociones de Lazo. <small style={{ display: "block", opacity: .7, marginTop: 2 }}>Puedes retirarlo cuando quieras desde tu perfil.</small></span>
          </label>
        )}
        <button type="button" onClick={() => void close()} disabled={busy} style={{ display: "block", width: "100%", padding: 14, border: 0, borderRadius: 999, background: "linear-gradient(180deg,rgb(var(--gold-c)),rgb(var(--c-f0b24a)))", color: "rgb(var(--wine-c))", font: "800 16px var(--body)", cursor: "pointer" }}>Empezar</button>
      </div>
    </div>
  );
}
