"use client";

import { useEffect } from "react";
import { setMarketing } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { PENDING_KEY } from "./Auth";

// Si la persona marcó "novedades y promociones" al crear su cuenta, lo guardamos en su perfil en cuanto hay sesión
// (con correo + código o con Google, que recarga la página).
export default function ConsentSync() {
  useEffect(() => {
    let done = false;
    async function apply(hasSession: boolean) {
      if (done || !hasSession) return;
      let pending = false;
      try { pending = localStorage.getItem(PENDING_KEY) === "1"; } catch { /* sin almacenamiento */ }
      if (!pending) return;
      done = true;
      const ok = await setMarketing(true);
      try { if (ok) localStorage.removeItem(PENDING_KEY); } catch { /* sin almacenamiento */ }
      if (!ok) done = false;
    }
    void supabase.auth.getSession().then(({ data }) => void apply(!!data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => void apply(!!s));
    return () => data.subscription.unsubscribe();
  }, []);
  return null;
}
