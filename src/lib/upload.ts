import { supabase } from "./supabase";

const MAX_BYTES = 5 * 1024 * 1024;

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
export async function uploadMedia(file: File): Promise<{ path?: string; error?: string }> {
  const isImage = file.type.startsWith("image/");
  const isAudio = file.type.startsWith("audio/");
  if (!isImage && !isAudio) return { error: "Formato no permitido." };

  const body: Blob = isImage ? await compressImage(file) : file;
  if (body.size > MAX_BYTES) return { error: "El archivo pesa más de 5 MB." };

  const ext = isImage ? "jpg" : (file.name.split(".").pop() || "m4a").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "m4a";
  const contentType = isImage ? "image/jpeg" : file.type;
  const path = `${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("gifts").upload(path, body, { contentType, upsert: false });
  if (error) return { error: "No se pudo subir. Inténtalo de nuevo." };
  return { path };
}
