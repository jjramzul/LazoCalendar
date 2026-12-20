import { ImageResponse } from "next/og";

// Tarjeta 1080x1920 del Wrapped para compartir en historias. Solo dibuja los datos que recibe
// (nombres y 3 cifras, nada íntimo); no lee la base de datos.
const cut = (s: unknown, n: number) => String(s ?? "").slice(0, n);

export async function GET(req: Request) {
  const u = new URL(req.url);
  let d: Record<string, unknown> = {};
  try { d = JSON.parse(u.searchParams.get("j") ?? "{}"); } catch {}
  const a = cut(d.a, 24), b = cut(d.b, 24);

  // Foto de portada (opcional): solo se acepta un enlace firmado de nuestro Storage, y se descarga aquí mismo.
  let photo = "";
  try {
    const pu = new URL(String(d.p ?? ""));
    const host = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://idwglmhxqlswjfisarbc.supabase.co").host;
    if (pu.protocol === "https:" && pu.host === host && pu.pathname.startsWith("/storage/v1/object/sign/wraps/")) {
      const r = await fetch(pu);
      const type = r.headers.get("content-type") ?? "";
      const buf = await r.arrayBuffer();
      if (r.ok && /^image\/(jpeg|png|webp)$/.test(type) && buf.byteLength < 6_000_000) photo = `data:${type};base64,${Buffer.from(buf).toString("base64")}`;
    }
  } catch {}

  const [f4, f7] = await Promise.all(
    ["baloo-400", "baloo-700"].map((n) => fetch(new URL(`/email/fonts/${n}.woff`, u.origin)).then((r) => r.arrayBuffer())),
  );
  const stats: [string, string][] = Array.isArray(d.s)
    ? (d.s as unknown[]).slice(0, 3).map((x) => (Array.isArray(x) ? [cut(x[0], 12), cut(x[1], 40)] : ["", ""]) as [string, string]).filter((x) => x[0])
    : [];
  const stat = (big: string, label: string) => (
    <div style={{ display: "flex", width: "100%", alignItems: "baseline", justifyContent: "space-between", borderTop: "2px solid rgba(255,217,138,.35)", paddingTop: 24 }}>
      <div style={{ display: "flex", fontSize: 96, fontWeight: 700, color: "#ffd98a", lineHeight: 1 }}>{big}</div>
      <div style={{ display: "flex", fontSize: 38, textAlign: "right", maxWidth: 380 }}>{label}</div>
    </div>
  );

  return new ImageResponse(
    (
      <div style={{ display: "flex", width: 1080, height: 1920, background: "#120a08", padding: 60, fontFamily: "Baloo", color: "#fff1e3" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: photo ? 28 : 44, width: "100%", height: "100%", borderRadius: 72, border: "3px solid rgba(255,217,138,.4)", padding: photo ? "70px 80px 110px" : "90px 80px 120px", background: "radial-gradient(circle at 50% 0%, #f08a5d 0%, #a8321f 42%, #3a0f0d 100%)", position: "relative" }}>
          <div style={{ display: "flex", fontSize: 34, letterSpacing: 8, fontWeight: 700, color: "#ffd98a", textTransform: "uppercase" }}>Wrapped</div>
          {photo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} width={300} height={300} alt="" style={{ width: 300, height: 300, borderRadius: 150, objectFit: "cover", border: "6px solid #ffd98a" }} />
          )}
          <div style={{ display: "flex", fontSize: photo ? 240 : 360, fontWeight: 700, lineHeight: 0.9, color: "#ffd98a", letterSpacing: -6 }}>2026</div>
          <div style={{ display: "flex", fontSize: 84, fontWeight: 700, textAlign: "center" }}>{`${a} & ${b}`}</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 40, width: "100%", marginTop: 40 }}>
            {stats.map(([v, l]) => <div key={l + v} style={{ display: "flex", width: "100%" }}>{stat(v, l)}</div>)}
          </div>
          <div style={{ display: "flex", position: "absolute", bottom: 48, fontSize: 30, letterSpacing: 10, opacity: 0.6 }}>TULAZO.ME</div>
        </div>
      </div>
    ),
    {
      width: 1080, height: 1920,
      fonts: [
        { name: "Baloo", data: f4, weight: 400, style: "normal" },
        { name: "Baloo", data: f7, weight: 700, style: "normal" },
      ],
    },
  );
}
