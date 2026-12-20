/** Copia texto; si no hay clipboard API (http en red local), usa el método clásico. */
export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* sigue */ }
  const t = document.createElement("textarea");
  t.value = text;
  t.setAttribute("readonly", "");
  t.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
  document.body.appendChild(t);
  t.focus();
  t.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand("copy"); } catch { /* nada */ }
  t.remove();
  return ok;
}

/** Abre el menú de compartir del celular; si no existe, copia el enlace. Devuelve "shared" | "copied" | "none". */
export async function shareLink(url: string, title = "Nuestro Wrapped 2026", text = "Hice esto para ti."): Promise<"shared" | "copied" | "none"> {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try { await navigator.share({ title, text, url }); return "shared"; } catch (e) {
      if ((e as Error)?.name === "AbortError") return "none";
    }
  }
  return (await copyText(url)) ? "copied" : "none";
}
