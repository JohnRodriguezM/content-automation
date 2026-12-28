/**
 * Mensaje privado de Instagram al que comenta, con una palabra distinta en cada video (John, 28-dic: "va a cambiar para todos los videos").
 * El guion trae `dm`: {palabra, promesa, mensaje, boton}. Cuando el reel sale, publicar-meta.mjs llama a crearMensaje() y Zernio queda
 * pendiente de ESE reel: al que comente la palabra le llega el privado (uno por persona) y una respuesta pública corta.
 * - Solo funciona si publicar/mensajes.json tiene "activo": true (Instagram conectado en Zernio y prueba hecha).
 * - Si algo falla, el reel ya salió: se avisa en el log y no se detiene nada.
 * - TikTok no deja mandar privados al que comenta desde Colombia: allá no se crea nada.
 *
 *   MODO=crear GUION=<id> POST=<id del reel> node pipeline/mensajes.mjs     → para un video que ya salió
 *   MODO=lista node pipeline/mensajes.mjs                                  → las que hay (nombre, palabra, estado)
 */
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const API = "https://api.zernio.com/v2", KEY = () => process.env.ZERNIO_API_KEY || "";
const AJUSTES = () => { try { return JSON.parse(readFileSync("publicar/mensajes.json", "utf8")); } catch { return { activo: false }; } };
const sinTilde = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** La palabra como la escribe la gente: con y sin tilde, en singular y en plural. */
export const variantes = (p) => { const b = p.toLowerCase(), pl = /[aeiouáéíóú]$/.test(b) ? `${b}s` : b; return [...new Set([b, sinTilde(b), pl, sinTilde(pl)])]; };

async function api(metodo, ruta, cuerpo) {
  const r = await fetch(API + ruta, { method: metodo, headers: { Authorization: `Bearer ${KEY()}`, "Content-Type": "application/json", ...(metodo === "POST" ? { "Idempotency-Key": randomUUID() } : {}) }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = { raw: t.slice(0, 200) }; }
  if (!r.ok) throw new Error(`Zernio ${r.status}: ${JSON.stringify(j.error ?? j).slice(0, 300)}`);
  return j;
}
const PUBLICO = ["¡Listo! Te lo mandé al privado 📩", "Va para tu privado 📩 Si no lo ves, mira en solicitudes de mensajes.", "Enviado 📩 Revisa tus mensajes."];

/** El cuerpo que se le manda a Zernio (aparte, para poder probarlo sin red). */
export const cuerpo = ({ id, dm, post, perfil, cuenta }) => ({
  name: `${dm.palabra} · ${id}`.slice(0, 90),
  trigger: {
    type: "comment.keyword", profileId: perfil, accountId: cuenta, platformPostId: String(post),
    filter: { left: { var: "comment.text" }, op: "matches_text", right: { keywords: variantes(dm.palabra), mode: "word" } }, entry: ["reply", "dm"],
  },
  graph: {
    nodes: [
      { id: "reply", type: "comments.reply", config: { text: PUBLICO[[...id].reduce((n, x) => n + x.charCodeAt(0), 0) % PUBLICO.length], publicReplyPolicy: "after_dm", secondsAfterTrigger: 0 } },
      { id: "dm", type: "messages.send", config: { via: "trigger", text: dm.mensaje, ...(dm.boton ? { buttons: [{ type: "url", title: dm.boton.texto, url: dm.boton.url }] } : {}) } },
    ], edges: [],
  },
  limits: { repeat: { mode: "once" } },
});

export async function crearMensaje({ id, post, log = console.log }) {
  const f = `guiones/${id}.json`, dm = existsSync(f) ? JSON.parse(readFileSync(f, "utf8")).dm : null, a = AJUSTES();
  if (!dm || !post) return null;
  if (a.activo !== true) { log(`  Mensajes: apagados (publicar/mensajes.json); "${dm.palabra}" no se crea`); return null; }
  if (!KEY()) { log("  Mensajes: falta ZERNIO_API_KEY"); return null; }
  try {
    const cs = (await api("GET", `/accounts?platform=instagram&profileId=${a.perfil}`)).data ?? [];
    if (cs.length !== 1) throw new Error(`hay ${cs.length} cuentas de Instagram en Zernio (tiene que haber 1)`);
    const r = await api("POST", "/automations", cuerpo({ id, dm, post, perfil: a.perfil, cuenta: cs[0].id }));
    log(`  Mensajes ✔ el que comente "${dm.palabra}" recibe su privado (${r.data?.id ?? r.id ?? "creada"})`);
    return r.data?.id ?? r.id ?? true;
  } catch (e) { log(`  Mensajes ✘ ${e.message.split("\n")[0]}`); return null; }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const M = process.env.MODO || "lista";
  if (M === "crear") await crearMensaje({ id: process.env.GUION, post: process.env.POST });
  else for (const x of (await api("GET", "/automations?limit=50")).data ?? []) console.log(`${x.status ?? "?"}  ${x.name}`);
}
