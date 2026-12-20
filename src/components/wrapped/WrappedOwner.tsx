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
import { copyText, shareLink } from "@/lib/wrapped/share";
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
  const [copied, setCopied] = useState(false);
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
  async function copy() {
    if (await copyText(link)) { setCopied(true); setTimeout(() => setCopied(false), 2000); } else window.prompt("Copia el enlace", link);
  }
  async function share() {
    const r = await shareLink(link);
    if (r === "copied") { setCopied(true); setTimeout(() => setCopied(false), 2000); }
  }

  return (
    <div style={{ background: "#120a08" }}>
      <div style={{ padding: "14px 18px 0", width: "min(100%,460px)", margin: "0 auto" }}>
        <Steps at={2} onExit={() => router.push(`/wrapped?editar=${id}`)} goChat={() => router.push(`/wrapped?editar=${id}&paso=chat`)} goStory={() => router.push(`/wrapped?editar=${id}`)} />
      </div>
      <Stories view={view} cardHref={paid ? cardUrl(view) : undefined} onShare={paid ? () => void share() : () => setGate(true)} />
      {paid ? (
        <div className={`${pay.box} ${pay.ok}`}>
          <h2 className={pay.h}>¡Listo!</h2>
          <p className={pay.price}>Este es el enlace privado para tu pareja. Se abre apenas lo compartes.</p>
          <div className={pay.link}>{link}</div>
          <div style={{ display: "flex", gap: 10 }}>
            <button type="button" className={pay.btn} onClick={copy} style={{ flex: 1 }}>{copied ? "¡Copiado!" : "Copiar enlace"}</button>
            <button type="button" className={pay.btn} onClick={share} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}><Icon n="share" size={18} /> Compartir</button>
          </div>
          <p className={pay.note}>{opens === 0 ? "Aún no lo han abierto." : `Lo han abierto ${opens} ${opens === 1 ? "vez" : "veces"}.`}</p>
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
