"use client";

import { useEffect, useState } from "react";
import type { Promo } from "./api";
import { promoCountdown } from "./promo";

/** Cuenta regresiva de la promo; se actualiza sola cada 30 s para que no quede congelada. */
export function usePromoCountdown(promo: Promo | null | undefined): string | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!promo?.active) return;
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, [promo]);
  return promoCountdown(promo, now);
}
