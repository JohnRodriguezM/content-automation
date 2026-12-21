/** Borra una publicación de IG (IG=<media id>) o de la Página de FB (FB=<video id>) de John. Nunca imprime tokens. */
import { D } from "./duenos.mjs";

const G = "https://graph.facebook.com/v24.0";
const { META_TOKEN: TOKEN = "", IG = "", FB = "" } = process.env;

async function api(method, ruta, token) {
  const res = await fetch(`${G}/${ruta}${ruta.includes("?") ? "&" : "?"}access_token=${encodeURIComponent(token)}`, { method });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error) throw new Error(`${j.error?.message || res.status} (código ${j.error?.code ?? "?"})`);
  return j;
}

let fallo = false;
async function borrar(red, id, token) {
  try { await api("DELETE", id, await token()); console.log(`${red} ✔ borrado ${id}`); }
  catch (e) { fallo = true; console.log(`${red} ✘ ${id}: ${e.message}`); }
}
if (!TOKEN) throw new Error("Falta META_TOKEN");
// VER=<media id de IG>: solo consulta si la publicación sigue arriba (no borra nada).
if (process.env.VER) {
  try { const r = await api("GET", `${process.env.VER}?fields=permalink`, TOKEN); console.log(`VER existe ${r.permalink || r.id}`); }
  catch (e) { console.log(`VER no existe: ${e.message}`); }
}
if (IG) await borrar("IG", IG, async () => TOKEN);
if (FB) await borrar("FB", FB, async () => {
  const t = (await api("GET", `${D.meta.pagina}?fields=access_token`, TOKEN)).access_token;
  console.log(`::add-mask::${t}`);
  return t;
});
if (fallo) process.exitCode = 1;
