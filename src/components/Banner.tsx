"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getPromo, money, myCalendars, type MyInfo, type Promo } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { pickBannerFor, type BannerData } from "@/lib/banners";
import { setIntent } from "@/lib/intent";
import { promoEnd } from "@/lib/promo";
import { usePromoCountdown } from "@/lib/usePromoCountdown";
import styles from "./Banner.module.css";

const CAP_KEY = "lazo:banner-day";
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

function track(event: "banner_view" | "banner_click" | "banner_close", b: BannerData, place: string) {
  void supabase.rpc("track_upsell", { p_event: event, p_tpl: b.id, p_place: place }).then(() => {}, () => {});
}

/** Banner que ofrece otro calendario. Máximo uno al día por navegador; cerrarlo solo lo esconde por hoy. */
export default function Banner({ place }: { place: "perfil" | "completo" | "creado" }) {
  const router = useRouter();
  const [data, setData] = useState<{ b: BannerData; info: MyInfo; promo: Promo | null } | null>(null);
  const [hidden, setHidden] = useState(false);
  const viewed = useRef(false);
  const cd = usePromoCountdown(data?.promo);

  useEffect(() => {
    let alive = true;
    void Promise.all([myCalendars(), getPromo()]).then(([info, promo]) => {
      if (!alive || !info) return;
      const b = pickBannerFor(info.calendars);
      if (!b) return;
      try {
        const raw = localStorage.getItem(CAP_KEY);
        const cap = raw ? (JSON.parse(raw) as { day: string; key: string; closed?: boolean }) : null;
        if (cap && cap.day === today()) {
          if (cap.key !== b.key || cap.closed) return; // ya hubo otro banner hoy, o lo cerraron
        } else {
          localStorage.setItem(CAP_KEY, JSON.stringify({ day: today(), key: b.key }));
        }
      } catch { /* sin almacenamiento: se muestra */ }
      setData({ b, info, promo });
    });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (data && !viewed.current) { viewed.current = true; track("banner_view", data.b, place); }
  }, [data, place]);

  if (!data || hidden) return null;
  const { b, info, promo } = data;
  const active = !!promo?.active && (promo.percent ?? 0) > 0 && !!promo.final;
  const full = info.calendars.length >= info.max;

  function close() {
    setHidden(true);
    track("banner_close", b, place);
    try { localStorage.setItem(CAP_KEY, JSON.stringify({ day: today(), key: b.key, closed: true })); } catch { /* nada */ }
  }
  function go() {
    setIntent(b.intent);
    track("banner_click", b, place);
    router.push(full ? "/comprar" : "/crear");
  }

  return (
    <aside className={`${styles.card} ${styles[b.theme]}`} aria-label={b.title}>
      <button type="button" className={styles.x} onClick={close} aria-label="Cerrar">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
      <div className={styles.eyebrow}>{b.eyebrow}</div>
      <h3 className={styles.title}>{b.title}</h3>
      <p className={styles.sub}>{b.sub}</p>
      {promo?.price ? (
        <p className={styles.price}>
          {active ? <><s>{money(promo.price)}</s> <b>{money(promo.final!)}</b> <span>{promo.percent}% menos · hasta el {promoEnd(promo)}{cd ? ` · ${cd}` : ""}</span></> : <b>{money(promo.price)}</b>}
        </p>
      ) : null}
      <button type="button" className={styles.cta} onClick={go}>{b.cta}</button>
    </aside>
  );
}
