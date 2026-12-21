import { supabase } from "@/lib/supabase";
import type { WrappedView } from "./view";

export type Song = { kind: "spotify" | "youtube"; id: string; type: string; url: string };

/** Reconoce un enlace de Spotify (canción, álbum, lista, episodio) o de YouTube. Nada de archivos MP3. */
export function parseSong(raw: string): Song | null {
  const t = raw.trim();
  if (!t) return null;
  const uri = /^spotify:(track|album|playlist|episode):([A-Za-z0-9]{10,30})$/.exec(t);
  if (uri) return { kind: "spotify", type: uri[1], id: uri[2], url: `https://open.spotify.com/${uri[1]}/${uri[2]}` };
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`); } catch { return null; }
  const host = u.hostname.replace(/^www\.|^m\./, "");
  if (host === "open.spotify.com") {
    const m = /\/(track|album|playlist|episode)\/([A-Za-z0-9]{10,30})/.exec(u.pathname);
    return m ? { kind: "spotify", type: m[1], id: m[2], url: `https://open.spotify.com/${m[1]}/${m[2]}` } : null;
  }
  let id = "";
  if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
  else if (host === "youtube.com" || host === "music.youtube.com") {
    id = u.searchParams.get("v") ?? (/^\/(shorts|embed|live)\/([\w-]{11})/.exec(u.pathname)?.[2] ?? "");
  }
  return /^[\w-]{11}$/.test(id) ? { kind: "youtube", type: "video", id, url: `https://www.youtube.com/watch?v=${id}` } : null;
}

/** Foto reducida a 1600 px y en JPEG: pesa poco y se le quitan los datos de ubicación de la cámara. */
export async function resizeImage(file: File, max = 1600): Promise<Blob> {
  let src: ImageBitmap | HTMLImageElement;
  try {
    src = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    // Respaldo: algunos navegadores solo abren ciertos formatos a través de <img>.
    const url = URL.createObjectURL(file);
    try {
      src = await new Promise<HTMLImageElement>((res, rej) => {
        const im = new Image();
        im.onload = () => res(im);
        im.onerror = () => rej(new Error("decode"));
        im.src = url;
      });
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }
  }
  const w = "naturalWidth" in src ? src.naturalWidth : src.width;
  const h = "naturalHeight" in src ? src.naturalHeight : src.height;
  const k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  c.getContext("2d")?.drawImage(src, 0, 0, c.width, c.height);
  if ("close" in src) src.close();
  return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("resize"))), "image/jpeg", 0.85));
}

/** Nombre al azar para el archivo. No usa randomUUID: ese solo existe con https (en http://192.168… del celular no está). */
function randomId(): string {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

const MAX_BYTES = 25 * 1024 * 1024;
const EXT: Record<string, string> = {
  "image/jpeg": "jpg", "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/webm": "webm", "audio/ogg": "ogg", "audio/wav": "wav",
  "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov",
};

/** Sube un archivo a la carpeta de este Wrapped. Devuelve la ruta que se guarda en el Wrapped. */
export async function uploadMedia(wrapId: string, blob: Blob, mime?: string): Promise<{ path?: string; error?: string }> {
  const type = (mime ?? blob.type).split(";")[0].trim();
  const ext = EXT[type];
  if (!ext) return { error: "Ese formato no se puede usar." };
  if (blob.size > MAX_BYTES) return { error: "El archivo pesa más de 25 MB." };
  const path = `${wrapId}/${randomId()}.${ext}`;
  const { error } = await supabase.storage.from("wraps").upload(path, blob, { contentType: type, upsert: false });
  return error ? { error: "No pude subir el archivo. Inténtalo otra vez." } : { path };
}

/** Pide los enlaces temporales de las fotos y medios y los pone en la vista. */
export async function withMedia(view: WrappedView, who: { wrapId: string } | { slug: string }): Promise<WrappedView> {
  const hasAny = view.photoPath || view.moments.some((m) => m.path) || view.blocks?.some((b) => (b.type === "photo" || b.type === "audio") && b.path) || view.letter?.media?.path || view.music?.path;
  if (!hasAny) return view;
  try {
    const { data } = await supabase.functions.invoke("wrapped-media", { body: "wrapId" in who ? { wrap_id: who.wrapId } : { slug: who.slug } });
    const urls: Record<string, string> = data?.urls ?? {};
    return {
      ...view,
      photoUrl: view.photoPath ? urls[view.photoPath] : view.photoUrl,
      moments: view.moments.map((m) => (m.path ? { ...m, src: urls[m.path] } : m)),
      blocks: view.blocks?.map((b) => ((b.type === "photo" || b.type === "audio") && b.path ? { ...b, src: urls[b.path] } : b)),
      music: view.music?.path ? { ...view.music, src: urls[view.music.path] } : view.music,
      letter: view.letter?.media?.path ? { ...view.letter, media: { ...view.letter.media, src: urls[view.letter.media.path] } } : view.letter,
    };
  } catch {
    return view;
  }
}
