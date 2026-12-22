"use client";

import { useCallback, useEffect, useState } from "react";
import { isSaved, saveWithNotice, userId, wasSkipped } from "@/lib/collection";
import { listMyWraps } from "@/lib/wrapped/api";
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

  // Al terminar de verlo, se guarda solo en la colección (con aviso y "Deshacer"). Quien lo creó no lo "recibe".
  const finished = useCallback(() => {
    if (!view) return;
    void (async () => {
      if (wasSkipped("wrapped", slug) || !(await userId())) return;
      const mine = await listMyWraps();
      if (mine?.data?.wraps.some((w) => w.slug === slug)) return;
      if (await isSaved("wrapped", slug)) return;
      const [a, b] = view.names;
      await saveWithNotice({ kind: "wrapped", ref: slug, title: `Wrapped de ${a} y ${b}`.slice(0, 120) }, true);
    })();
  }, [view, slug]);

  if (view === undefined) return <Loading />;
  if (!view) return <main className={pay.box} style={{ paddingTop: 80, textAlign: "center" }}><p>Este enlace no existe o todavía no está listo.</p></main>;
  return <Stories view={view} cardHref={cardUrl(view)} onFinished={finished} />;
}
