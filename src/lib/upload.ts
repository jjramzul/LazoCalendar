import { supabase } from "./supabase";

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_AUDIO = 2 * 1024 * 1024; // ≈ 2 min de nota de voz
const MAX_AUDIO_SECONDS = 180;

const UPLOAD_ERR: Record<string, string> = {
  quota: "Llegaste al límite de archivos de este calendario (80 archivos o 60 MB).",
  rate: "Estás subiendo muy rápido. Espera un rato e inténtalo de nuevo.",
  file_too_big: "El archivo es muy pesado (fotos máx. 5 MB, notas de voz máx. 2 MB).",
  bad_type: "Formato no permitido.",
  bad_password: "Contraseña incorrecta.",
  locked: "Demasiados intentos. Espera 15 minutos.",
  not_found: "No encontré ese calendario.",
};

async function compressImage(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale);
    const h = Math.round(bmp.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")?.drawImage(bmp, 0, 0, w, h);
    const blob: Blob | null = await new Promise((res) => canvas.toBlob(res, "image/jpeg", 0.85));
    if (blob) return blob;
  } catch {}
  return file;
}

function audioSeconds(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const a = new Audio();
    const done = (v: number | null) => { URL.revokeObjectURL(url); resolve(v); };
    a.preload = "metadata";
    a.onloadedmetadata = () => done(Number.isFinite(a.duration) ? a.duration : null);
    a.onerror = () => done(null);
    setTimeout(() => done(null), 4000);
    a.src = url;
  });
}

/** Sube una foto (comprimida) o un audio al bucket "gifts" y devuelve la ruta. */
export async function uploadMedia(code: string, password: string, file: File): Promise<{ path?: string; error?: string }> {
  const isImage = file.type.startsWith("image/");
  const isAudio = file.type.startsWith("audio/");
  if (!isImage && !isAudio) return { error: "Formato no permitido." };

  const body: Blob = isImage ? await compressImage(file) : file;
  if (isAudio) {
    if (body.size > MAX_AUDIO) return { error: "La nota de voz pesa más de 2 MB (unos 2 minutos). Grábala más corta o comprímela." };
    const secs = await audioSeconds(file);
    if (secs !== null && secs > MAX_AUDIO_SECONDS) return { error: "La nota de voz dura más de 3 minutos. Usa una más corta." };
  } else if (body.size > MAX_BYTES) return { error: "El archivo pesa más de 5 MB." };

  const ext = isImage ? "jpg" : (file.name.split(".").pop() || "m4a").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "m4a";
  const contentType = isImage ? "image/jpeg" : (file.type.split(";")[0] || "audio/mp4");
  let path: string;
  try {
    const { data, error: rpcErr } = await supabase.rpc("request_upload", {
      p_code: code.toUpperCase().replace(/\s/g, ""),
      p_password: password,
      p_kind: isImage ? "image" : "audio",
      p_ext: ext,
      p_size: body.size,
    });
    if (rpcErr) return { error: "No pude conectarme. Inténtalo de nuevo." };
    if (data?.error) return { error: UPLOAD_ERR[data.error as string] ?? "No se pudo subir." };
    path = data.path as string;
  } catch {
    return { error: "No pude conectarme. Inténtalo de nuevo." };
  }
  const { error } = await supabase.storage.from("gifts").upload(path, body, { contentType, upsert: false });
  if (error) return { error: "No se pudo subir. Inténtalo de nuevo." };
  return { path };
}

const MAX_VIDEO = 25 * 1024 * 1024;
const VIDEO_EXT: Record<string, string> = { "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm" };
const REPLY_UPLOAD_ERR: Record<string, string> = {
  rate: "Has subido varios archivos seguidos. Espera un rato e inténtalo de nuevo.",
  file_too_big: "El archivo es muy pesado.",
  bad_type: "Formato no permitido. Usa una foto o un video (MP4, MOV o WebM).",
  too_many: "Ya enviaste varias respuestas a este reto.",
  not_open: "Abre el regalo primero.",
  not_allowed: "Este reto no recibe archivos.",
};

/** Sube la foto (comprimida) o el video (un solo archivo, máx. 25 MB) de una respuesta a un reto. Devuelve la ruta sin bucket. */
export async function uploadReply(code: string, position: number, file: File): Promise<{ path?: string; error?: string }> {
  const isImage = file.type.startsWith("image/");
  const ext0 = (file.name.split(".").pop() ?? "").toLowerCase();
  const vext = VIDEO_EXT[file.type] ?? (["mp4", "mov", "webm"].includes(ext0) ? ext0 : "");
  const isVideo = file.type.startsWith("video/") || (!isImage && !!vext);
  if (!isImage && !isVideo) return { error: "Elige una foto o un video." };
  if (isVideo && !vext) return { error: "Formato de video no permitido. Usa MP4, MOV o WebM." };

  const body: Blob = isImage ? await compressImage(file) : file;
  if (isImage && body.size > MAX_BYTES) return { error: "La foto pesa más de 5 MB." };
  if (isVideo && body.size > MAX_VIDEO) return { error: "El video pesa más de 25 MB. Grábalo más corto (unos 10 segundos) e inténtalo de nuevo." };

  const contentType = isImage ? "image/jpeg" : file.type && VIDEO_EXT[file.type] ? file.type : vext === "mov" ? "video/quicktime" : vext === "webm" ? "video/webm" : "video/mp4";
  let path: string;
  try {
    const { data, error: rpcErr } = await supabase.rpc("request_reply_upload", {
      p_code: code.toUpperCase().replace(/\s/g, ""),
      p_position: position,
      p_kind: isImage ? "image" : "video",
      p_ext: isImage ? "jpg" : vext,
      p_size: body.size,
    });
    if (rpcErr) return { error: "No pude conectarme. Inténtalo de nuevo." };
    if (data?.error) return { error: REPLY_UPLOAD_ERR[data.error as string] ?? "No se pudo subir." };
    path = data.path as string;
  } catch {
    return { error: "No pude conectarme. Inténtalo de nuevo." };
  }
  const { error } = await supabase.storage.from("replies").upload(path, body, { contentType, upsert: false });
  if (error) return { error: "No se pudo subir. Inténtalo de nuevo." };
  return { path };
}
