"use client";

import { useEffect, useRef, useState } from "react";
import { parseSong } from "@/lib/wrapped/media";

// Reproductor incrustado de Spotify o YouTube. Solo existe mientras la pantalla está activa:
// así empieza a sonar al llegar y se calla al irse. Los navegadores pueden bloquear el sonido
// automático; si pasa, la persona toca play en el mismo reproductor.
declare global {
  interface Window {
    onSpotifyIframeApiReady?: (api: SpotifyApi) => void;
    __spotifyApi?: SpotifyApi;
  }
}
type SpotifyController = { play: () => void; destroy?: () => void; addListener: (e: string, cb: () => void) => void };
type SpotifyApi = { createController: (el: HTMLElement, opts: Record<string, unknown>, cb: (c: SpotifyController) => void) => void };

let apiLoading = false;
function withSpotifyApi(cb: (api: SpotifyApi) => void) {
  if (window.__spotifyApi) return cb(window.__spotifyApi);
  window.onSpotifyIframeApiReady = (api) => { window.__spotifyApi = api; cb(api); };
  if (!apiLoading) {
    apiLoading = true;
    const sc = document.createElement("script");
    sc.src = "https://open.spotify.com/embed/iframe-api/v1";
    sc.async = true;
    document.body.appendChild(sc);
  }
}

export default function SongPlayer({ url, active }: { url: string; active: boolean }) {
  const song = parseSong(url);
  const box = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    if (!active || !song || song.kind !== "spotify" || !box.current) return;
    setFallback(false);
    let ctl: SpotifyController | null = null;
    let gone = false;
    const el = document.createElement("div");
    box.current.replaceChildren(el);
    const timer = setTimeout(() => { if (!ctl && !gone) setFallback(true); }, 4000); // sin la API, queda el reproductor normal
    withSpotifyApi((api) => {
      if (gone || !box.current) return;
      api.createController(el, { uri: `spotify:${song.type}:${song.id}`, width: "100%", height: 152 }, (c) => {
        ctl = c;
        c.addListener("ready", () => { try { c.play(); } catch { /* el navegador pidió un toque */ } });
      });
    });
    return () => { gone = true; clearTimeout(timer); try { ctl?.destroy?.(); } catch { /* ya no existe */ } box.current?.replaceChildren(); };
  }, [active, song?.id, song?.type, song?.kind]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!song || !active) return null;
  if (song.kind === "youtube") {
    return (
      <iframe
        title="Canción" style={{ width: "100%", maxWidth: 320, aspectRatio: "16/9", border: 0, borderRadius: 14 }}
        src={`https://www.youtube-nocookie.com/embed/${song.id}?autoplay=1&playsinline=1&rel=0`}
        allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen
      />
    );
  }
  return fallback
    ? <iframe title="Canción" style={{ width: "100%", maxWidth: 320, height: 152, border: 0, borderRadius: 14 }} src={`https://open.spotify.com/embed/${song.type}/${song.id}?utm_source=generator`} allow="autoplay; encrypted-media" />
    : <div ref={box} style={{ width: "100%", maxWidth: 320, minHeight: 152 }} />;
}
