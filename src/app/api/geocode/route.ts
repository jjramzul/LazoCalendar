// Busca lugares por nombre para el regalo "Mapa de recuerdos".
// Usa Geoapify si hay GEOAPIFY_API_KEY (plan gratis: 3.000 consultas al día); si no, Photon (público, sin llave).
// La llave nunca llega al navegador. Límite por persona y tope diario para no gastar el cupo.

export type GeoHit = { label: string; lat: number; lng: number };

const PER_IP = 40; // búsquedas cada 10 minutos
const DAILY_MAX = Number(process.env.GEO_DAILY_MAX ?? 2500);
const ips = new Map<string, { n: number; t: number }>();
let day = { d: "", n: 0 };

function ok(results: GeoHit[]) {
  return Response.json({ results }, { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=86400" } });
}
function fail(error: "quota" | "rate" | "fail") {
  return Response.json({ results: [], error }, { headers: { "Cache-Control": "no-store" } });
}
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  if (q.length < 3) return ok([]);

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "?";
  const now = Date.now();
  const h = ips.get(ip);
  if (!h || now - h.t > 600_000) ips.set(ip, { n: 1, t: now });
  else if (++h.n > PER_IP) return fail("rate");
  if (ips.size > 5000) ips.clear();

  const today = new Date().toISOString().slice(0, 10);
  if (day.d !== today) day = { d: today, n: 0 };
  if (day.n >= DAILY_MAX) return fail("quota");
  day.n++;

  const key = process.env.GEOAPIFY_API_KEY;
  try {
    const hits: GeoHit[] = [];
    if (key) {
      const r = await fetch(
        `https://api.geoapify.com/v1/geocode/autocomplete?text=${encodeURIComponent(q)}&lang=es&limit=5&format=json&apiKey=${key}`,
        { signal: AbortSignal.timeout(5000), cache: "no-store" },
      );
      if (r.status === 429 || r.status === 402) return fail("quota");
      if (!r.ok) return fail("fail");
      const d = (await r.json()) as { results?: { formatted?: string; lat?: number; lon?: number }[] };
      for (const x of d.results ?? []) {
        const lat = num(x.lat), lng = num(x.lon);
        if (lat !== null && lng !== null && x.formatted) hits.push({ label: x.formatted.slice(0, 120), lat, lng });
      }
    } else {
      const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=5`, {
        signal: AbortSignal.timeout(5000), cache: "no-store", headers: { "User-Agent": "Lazo (tulazo.me)" },
      });
      if (!r.ok) return fail("fail");
      const d = (await r.json()) as { features?: { geometry?: { coordinates?: number[] }; properties?: Record<string, unknown> }[] };
      for (const f of d.features ?? []) {
        const lng = num(f.geometry?.coordinates?.[0]), lat = num(f.geometry?.coordinates?.[1]);
        const p = f.properties ?? {};
        const parts = [p.name, p.street, p.city ?? p.county, p.state, p.country].filter((x): x is string => typeof x === "string" && !!x);
        const label = [...new Set(parts)].join(", ");
        if (lat !== null && lng !== null && label) hits.push({ label: label.slice(0, 120), lat, lng });
      }
    }
    return ok(hits);
  } catch {
    return fail("fail");
  }
}
