"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { AuthScreen } from "@/components/Auth";
import { getWrapEdit, getWrapPreview } from "@/lib/wrapped/api";
import { cardUrl, type WrappedView } from "@/lib/wrapped/view";
import { withMedia } from "@/lib/wrapped/media";
import Stories from "./Stories";
import { shareLink } from "@/lib/wrapped/share";
import { ShareBox } from "../ShareBox";
import Icon from "./Icon";
import Steps from "./WrapSteps";
import PayGate, { prefetchGate } from "./PayGate";
import { Loading, warmView } from "./Warm";
import pay from "./WrappedPay.module.css";

export default function WrappedOwner({ id }: { id: string }) {
  const router = useRouter();
  const resume = useSearchParams().get("pago");
  const [view, setView] = useState<WrappedView | null>(null);
  const [paid, setPaid] = useState(false);
  const [slug, setSlug] = useState<string | null>(null);
  const [opens, setOpens] = useState(0);
  const [state, setState] = useState<"load" | "auth" | "missing" | "ok">("load");
  const [gate, setGate] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return setState("auth");
    const p = await getWrapPreview(id);
    if (!p.view) return setState("missing");
    const v = await withMedia(p.view, { wrapId: id });
    await warmView(v);
    setView(v);
    setPaid(p.status === "pagado");
    // Regreso del banco (PSE): el pago se confirma en la pantalla de pago.
    if (p.status !== "pagado" && resume) { router.replace(`/wrapped/${id}/pagar?pago=${encodeURIComponent(resume)}`); return; }
    if (p.status === "pagado") {
      const e = await getWrapEdit(id);
      if (e.data) { setSlug(e.data.slug); setOpens(e.data.opens); }
    }
    if (p.status !== "pagado") void prefetchGate(id);
    setState("ok");
  }, [id, resume, router]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    // Al entrar desde la pantalla de login, vuelve a cargar con la sesión nueva.
    const { data } = supabase.auth.onAuthStateChange((_e, sess) => { if (sess) void load(); });
    return () => { clearTimeout(t); data.subscription.unsubscribe(); };
  }, [load]);

  useEffect(() => {
    if (state === "ok") { window.scrollTo(0, 0); requestAnimationFrame(() => window.scrollTo(0, 0)); }
  }, [state]);

  if (state === "load") return <Loading />;
  if (state === "auth") return <AuthScreen redirect={`/wrapped/${id}`} />;
  if (state === "missing" || !view) return <main className={pay.box} style={{ paddingTop: 80 }}><p>No encontré ese Wrapped.</p><Link href="/" className={pay.ghost}>Ir al inicio</Link></main>;

  const link = slug ? `${window.location.origin}/wrapped/v/${slug}` : "";
  async function share() {
    await shareLink(link);
  }

  return (
    <div style={{ background: "#120a08" }}>
      <div style={{ padding: "14px 18px 0", width: "min(100%,460px)", margin: "0 auto" }}>
        <Steps at={2} onExit={() => router.push(`/wrapped?editar=${id}`)} goChat={() => router.push(`/wrapped?editar=${id}&paso=chat`)} goStory={() => router.push(`/wrapped?editar=${id}`)} />
      </div>
      <Stories view={view} cardHref={paid ? cardUrl(view) : undefined} onShare={paid ? () => void share() : () => setGate(true)} />
      {paid ? (
        <div style={{ padding: "6px 18px 30px", width: "min(100%,460px)", margin: "0 auto" }}>
          <ShareBox link={link} code={slug && slug.length <= 12 ? slug : undefined} eyebrow="Enlace privado para esa persona" title="Nuestro Wrapped 2026" text="Hice esto para ti."
            note={opens === 0 ? "Aún no lo han abierto." : `Lo han abierto ${opens} ${opens === 1 ? "vez" : "veces"}.`} />
        </div>
      ) : (
        <div className={`${pay.box} ${pay.ok}`}>
          <p className={pay.price}>Así se verá. Compártelo con esa persona cuando estés listo.</p>
          <button type="button" className={pay.btn} onClick={() => setGate(true)} style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
            <Icon n="share" size={18} /> Compartir
          </button>
        </div>
      )}
      {gate && <PayGate id={id} onClose={() => setGate(false)} />}
    </div>
  );
}
