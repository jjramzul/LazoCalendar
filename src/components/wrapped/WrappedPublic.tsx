"use client";

import { useEffect, useState } from "react";
import { getWrapPublic } from "@/lib/wrapped/api";
import { cardUrl, type WrappedView } from "@/lib/wrapped/view";
import { withMedia } from "@/lib/wrapped/media";
import Stories from "./Stories";
import { Loading, warmView } from "./Warm";
import pay from "./WrappedPay.module.css";

export default function WrappedPublic({ slug }: { slug: string }) {
  const [view, setView] = useState<WrappedView | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    void getWrapPublic(slug).then(async (v) => { const full = v ? await withMedia(v, { slug }) : null; if (full) await warmView(full); if (alive) setView(full); });
    return () => { alive = false; };
  }, [slug]);

  if (view === undefined) return <Loading />;
  if (!view) return <main className={pay.box} style={{ paddingTop: 80, textAlign: "center" }}><p>Este enlace no existe o todavía no está listo.</p></main>;
  return <Stories view={view} cardHref={cardUrl(view)} />;
}
