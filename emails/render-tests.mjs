// Renderiza las 3 plantillas con datos de ejemplo. Uso: node emails/render-tests.mjs
import { reaction, receipt, reminder } from "./templates.mjs";
import fs from "node:fs";
const S = "https://tulazo.me";
const out = {
  reaccion: reaction(S, { icon: "heart", pos: 1, giftTitle: "Cuántas veces, amor, te amé…", label: "Me encantó", who: "Isa", verb: "reaccionó a", target: "este regalo", msg: "Gracias mi vida, me hizo llorar de felicidad", mediaUrl: "https://tulazo.me/ejemplo.jpg", isVideo: false, link: S + "/c/ejemplo/editar", calTitle: "Navidad con mi amor" }),
  comprobante: receipt(S, { num: "LZ-81ADD282", link: S + "/crear", support: "contacto@tulazo.me", lines: [{ l: "Calendario Lazo adicional", r: "US$6,99" }, { l: "Descuento (PRODTEST · 90%)", r: "−US$6,29" }, { l: "Total pagado", r: "US$0,70", strong: true }], notes: ["Fecha: 2 de diciembre de 2026, 11:06 a. m. (hora de Colombia)", "Cobrado en pesos: $2.500 COP (tasa 3.498,46 COP/USD)"] }),
  recordatorio: reminder(S, { calTitle: "Navidad con mi amor", who: "Isa", link: S + "/perfil?utm_source=email&utm_campaign=recordatorio_compartir" }),
};
fs.mkdirSync("emails/_preview", { recursive: true });
const order = [];
for (const [k, html] of Object.entries(out)) {
  fs.writeFileSync(`emails/_preview/${k}.html`, html);
  const files = [...new Set([...html.matchAll(/src="https:\/\/tulazo\.me\/email\/([a-z0-9-]+\.(?:png|jpg))"/g)].map((m) => m[1]))];
  let cid = html; files.forEach((f, i) => (cid = cid.split(`src="https://tulazo.me/email/${f}"`).join(`src="cid:att${i}"`)));
  fs.writeFileSync(`emails/_preview/${k}.cid.html`, cid);
  order.push({ k, files });
}
fs.writeFileSync("emails/_preview/attachments.json", JSON.stringify(order, null, 1));
console.log(JSON.stringify(order));
