"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getPromo, money, type Promo } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { goCrear, setIntent } from "@/lib/intent";
import { promoEnd } from "@/lib/promo";
import { usePromoCountdown } from "@/lib/usePromoCountdown";
import { fillName, getTemplate, TEMPLATES, type TplId } from "@/lib/templates";
import styles from "./ParaQuienMas.module.css";
import { useTheme } from "./Theme";


function track(event: "view" | "chip" | "preview_cta", tpl?: string, place?: string) {
  void supabase.rpc("track_upsell", { p_event: event, p_tpl: tpl ?? null, p_place: place ?? null }).then(() => {}, () => {});
}

/** Tarjeta "¿Para quién más?": fichas por persona con vista previa y salto a comprar. place = dónde se muestra. */
export default function ParaQuienMas({ place }: { place: "creado" | "completo" | "perfil" }) {
  const theme = useTheme();
  const router = useRouter();
  const [promo, setPromo] = useState<Promo | null | undefined>(undefined);
  const [sel, setSel] = useState<TplId | null>(null);
  const seen = useRef(false);

  useEffect(() => {
    let alive = true;
    void getPromo().then((p) => alive && setPromo(p));
    if (!seen.current) {
      seen.current = true;
      track("view", undefined, place);
    }
    return () => { alive = false; };
  }, [place]);

  const tpl = getTemplate(sel);
  const active = !!promo?.active && (promo.percent ?? 0) > 0 && !!promo.final;
  const price = promo?.price;
  const cd = usePromoCountdown(promo);

  function pick(id: TplId) {
    const next = sel === id ? null : id;
    setSel(next);
    if (next) track("chip", next, place);
  }

  function go() {
    if (!tpl) return;
    setIntent({ tpl: tpl.id });
    track("preview_cta", tpl.id, place);
    goCrear(router);
  }

  return (
    <section className={styles.card} aria-labelledby="pqm-title">
      {active && (
        <div className={styles.eyebrow}>
          {theme.offer} · {promo?.percent}% de descuento{cd ? ` · ${cd}` : ""}
        </div>
      )}
      <h2 id="pqm-title" className={styles.title}>¿Para quién más?</h2>
      <p className={styles.sub}>
        Crea un segundo calendario para otra persona especial. Ya viene con 24 regalos sugeridos que puedes editar.
      </p>
      {price ? (
        <div className={styles.price}>
          {active ? <><s>{money(price)}</s><b>{money(promo!.final!)}</b></> : <b>{money(price)}</b>}
          <span>{active && promo ? `hasta el ${promoEnd(promo)}` : "un solo pago, sin suscripción"}</span>
        </div>
      ) : null}

      <div className={styles.chips} role="group" aria-label="¿Para quién?">
        {TEMPLATES.map((t) => (
          <button key={t.id} type="button" className={`${styles.chip} ${sel === t.id ? styles.on : ""}`} aria-pressed={sel === t.id} onClick={() => pick(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {tpl && (
        <div className={styles.preview}>
          <div className={styles.pvTitle}>Así empieza el calendario para {tpl.who}</div>
          {tpl.gifts.slice(0, 3).map(([t, b], i) => (
            <div key={i} className={styles.gift}>
              <span className={styles.day}>{i + 1}</span>
              <div>
                <b>{fillName(t, "", tpl.who)}</b>
                <p>{fillName(b, "", tpl.who)}</p>
              </div>
            </div>
          ))}
          <p className={styles.more}>+ 21 regalos más. Todos se pueden cambiar.</p>
          <button type="button" className={styles.cta} onClick={go}>
            {active ? `Quiero este calendario · ${money(promo!.final!)}` : "Quiero este calendario"}
          </button>
        </div>
      )}
    </section>
  );
}
