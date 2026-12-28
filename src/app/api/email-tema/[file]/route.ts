import { getActiveTheme } from "@/lib/activeTheme";
import { DEFAULT_THEME } from "@/lib/themes";

// Imágenes de los correos de acceso (código, enlace, contraseña) con el estilo activo de la app.
// Esas plantillas viven en Supabase y son fijas, así que piden siempre la misma dirección y aquí se decide cuál imagen va.
const FILES = new Set(["bg-red.png", "top-red.jpg", "h-code.png", "body-code.png", "note-code.png", "h-magic.png", "body-magic.png", "btn-magic.png", "h-reset.png", "body-reset.png", "btn-reset.png", "note-link.png"]);

export async function GET(req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!FILES.has(file)) return new Response("No encontrada", { status: 404 });
  const theme = await getActiveTheme();
  const paths = [...(theme === DEFAULT_THEME ? [] : [`/email/${theme}/${file}`]), `/email/${file}`]; // si faltara la del estilo, va la navideña
  for (const path of paths) {
    const r = await fetch(new URL(path, req.url)).catch(() => null);
    if (r?.ok) return new Response(await r.arrayBuffer(), { headers: { "content-type": file.endsWith(".jpg") ? "image/jpeg" : "image/png", "cache-control": "public, max-age=300" } });
  }
  return new Response("No encontrada", { status: 404 });
}
