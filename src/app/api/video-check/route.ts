import { parseVideo } from "@/lib/video";

// Pregunta a YouTube/Vimeo si un video se puede ver fuera de su sitio (oEmbed).
// Solo consulta el ID que sale de parseVideo (URL reconstruida), nunca la URL que manda el usuario.
// Si algo falla responde "unknown" y el editor no bloquea nada.

export type VideoCheck = "ok" | "private" | "noembed" | "unknown";

export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("url") ?? "";
  const v = parseVideo(raw.slice(0, 500));
  const out = (status: VideoCheck | "skip") =>
    Response.json({ status }, { headers: { "Cache-Control": "private, max-age=20" } });
  if (!v || (v.provider !== "youtube" && v.provider !== "vimeo")) return out("skip");

  let endpoint: string;
  if (v.provider === "youtube") {
    const id = new URL(v.src).pathname.split("/").pop() ?? "";
    endpoint = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`;
  } else {
    const p = new URL(v.src);
    const id = p.pathname.split("/").pop() ?? "";
    const h = p.searchParams.get("h");
    endpoint = `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(`https://vimeo.com/${id}${h ? `/${h}` : ""}`)}`;
  }

  try {
    const r = await fetch(endpoint, { signal: AbortSignal.timeout(5000), cache: "no-store" });
    if (r.ok) return out("ok");
    if (r.status === 401 || r.status === 403) return out("noembed"); // la inserción está desactivada
    if (r.status === 404) return out("private"); // privado, borrado o link mal copiado
    return out("unknown");
  } catch {
    return out("unknown");
  }
}
