// Copia el worker de MapLibre a /public para que Turbopack/Vercel lo sirvan como archivo estático.
import { cpSync, mkdirSync, existsSync } from "node:fs";
const src = "node_modules/maplibre-gl/dist";
if (existsSync(src)) {
  mkdirSync("public/maplibre", { recursive: true });
  for (const f of ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"]) {
    if (existsSync(`${src}/${f}`)) cpSync(`${src}/${f}`, `public/maplibre/${f}`);
  }
}
