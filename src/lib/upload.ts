import { supabase } from "./supabase";

const MAX_BYTES = 5 * 1024 * 1024;

const UPLOAD_ERR: Record<string, string> = {
  quota: "Llegaste al límite de archivos de este calendario (80 archivos o 60 MB).",
  rate: "Estás subiendo muy rápido. Espera un rato e inténtalo de nuevo.",
  file_too_big: "El archivo pesa más de 5 MB.",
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

/** Sube una foto (comprimida) o un audio al bucket "gifts" y devuelve la ruta. */
export async function uploadMedia(code: string, password: string, file: File): Promise<{ path?: string; error?: string }> {
  const isImage = file.type.startsWith("image/");
  const isAudio = file.type.startsWith("audio/");
  if (!isImage && !isAudio) return { error: "Formato no permitido." };

  const body: Blob = isImage ? await compressImage(file) : file;
  if (body.size > MAX_BYTES) return { error: "El archivo pesa más de 5 MB." };

  const ext = isImage ? "jpg" : (file.name.split(".").pop() || "m4a").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "m4a";
  const contentType = isImage ? "image/jpeg" : file.type;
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
