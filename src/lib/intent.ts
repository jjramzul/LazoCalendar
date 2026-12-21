// "Intención" que viaja entre pantallas (por navegador): qué quiere hacer la persona cuando llega a crear su próximo calendario.
export type Occasion = { type: "cumpleanos" | "personalizado"; label: string; date?: string };
export type Intent = { tpl?: string; dup?: string; occ?: Occasion };

const KEY = "lazo:intent";
const MAX_AGE = 7 * 86400000;

export function setIntent(i: Intent): void {
  try { localStorage.setItem(KEY, JSON.stringify({ ...i, at: Date.now() })); } catch { /* sin almacenamiento: va sin intención */ }
}

export function getIntent(): Intent | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Intent & { at?: number };
    if (!v.at || Date.now() - v.at > MAX_AGE) { localStorage.removeItem(KEY); return null; }
    return { tpl: v.tpl, dup: v.dup, occ: v.occ };
  } catch {
    return null;
  }
}

export function clearIntent(): void {
  try { localStorage.removeItem(KEY); } catch { /* nada */ }
}

/** Ir a crear un calendario. Si ya estás en /crear (por ejemplo en la pantalla «¡Listo!»), la ruta no cambia
 *  y Next no vuelve a montar el formulario: por eso se avisa para que empiece uno nuevo y vacío. */
export function goCrear(router: { push: (href: string) => void }) {
  if (typeof window !== "undefined" && window.location.pathname === "/crear") {
    window.dispatchEvent(new Event("lazo:crear-nuevo"));
    return;
  }
  router.push("/crear");
}
