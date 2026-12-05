export type VideoEmbed = {
  provider: "youtube" | "drive" | "vimeo";
  /** Nombre para mostrar: "YouTube", "Google Drive", "Vimeo". */
  label: string;
  src: string;
  /** Ancho / alto del reproductor. */
  ratio: number;
};

function secs(v: string | null): number {
  if (!v) return 0;
  if (/^\d+$/.test(v)) return Math.min(parseInt(v, 10), 86400);
  const m = v.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
  if (!m) return 0;
  return (+(m[1] ?? 0)) * 3600 + (+(m[2] ?? 0)) * 60 + +(m[3] ?? 0);
}

/** Reconoce links de YouTube, Google Drive y Vimeo y devuelve la URL para incrustarlos. */
export function parseVideo(raw: string | null | undefined): VideoEmbed | null {
  if (!raw) return null;
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.replace(/^(www|m|music)\./, "");
  const parts = u.pathname.split("/").filter(Boolean);
  const ID = /^[A-Za-z0-9_-]{6,}$/;

  // YouTube
  if (host === "youtube.com" || host === "youtube-nocookie.com" || host === "youtu.be") {
    let id: string | undefined;
    let shorts = false;
    if (host === "youtu.be") id = parts[0];
    else if (parts[0] === "watch") id = u.searchParams.get("v") ?? undefined;
    else if (parts[0] === "shorts") { id = parts[1]; shorts = true; }
    else if (parts[0] === "embed" || parts[0] === "live" || parts[0] === "v") id = parts[1];
    if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) return null;
    const start = secs(u.searchParams.get("t") ?? u.searchParams.get("start"));
    const q = new URLSearchParams({ rel: "0", playsinline: "1", modestbranding: "1" });
    if (start > 0) q.set("start", String(start));
    return { provider: "youtube", label: "YouTube", src: `https://www.youtube.com/embed/${id}?${q}`, ratio: shorts ? 9 / 16 : 16 / 9 };
  }

  // Google Drive
  if (host === "drive.google.com") {
    let id: string | undefined;
    const i = parts.indexOf("d");
    if (parts[0] === "file" && i >= 0) id = parts[i + 1];
    else if (parts[0] === "open" || parts[0] === "uc") id = u.searchParams.get("id") ?? undefined;
    if (!id || !ID.test(id)) return null;
    return { provider: "drive", label: "Google Drive", src: `https://drive.google.com/file/d/${id}/preview`, ratio: 16 / 9 };
  }

  // Vimeo
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const idx = parts.findIndex((p) => /^\d{5,}$/.test(p));
    if (idx < 0) return null;
    const id = parts[idx];
    const hash = u.searchParams.get("h") ?? (/^[a-f0-9]{8,}$/i.test(parts[idx + 1] ?? "") ? parts[idx + 1] : null);
    const q = new URLSearchParams({ playsinline: "1", dnt: "1" });
    if (hash) q.set("h", hash);
    return { provider: "vimeo", label: "Vimeo", src: `https://player.vimeo.com/video/${id}?${q}`, ratio: 16 / 9 };
  }
  return null;
}
