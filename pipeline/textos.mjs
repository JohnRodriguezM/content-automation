/**
 * Textos al día para publicar un guion de John: los arma captions.ts en el momento de publicar, con el guion y el calendario de hoy
 * (22-dic). Antes salían del .descripcion.txt que deja el render en Drive: para cambiar un texto había que volver a renderizar, y no
 * podían decir cuál es el próximo video. Si esto falla (sin red para bajar tsx, guion viejo sin archivo), el publicador usa el de Drive.
 *
 * Devuelve { tiktok, instagram, youtube, carrusel, titulo, tituloYouTube } o null. Solo Node 20 y npx: no necesita npm ci.
 */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

const TSX = "tsx@4.19.2"; // la de package.json
const hechos = new Map();
// Si el Mac no alcanzó y sale la versión de respaldo (sin escenas en 3D), el texto no puede decir que las hay. `archivo` = el mp4 que se publica
const NOTA_CINE = / ?Escenas recreadas en 3D; las fotos son reales\./g;
// `para` ("2026-12-28T12:00", hora de Bogotá): lo próximo se cuenta desde ahí y no desde ahora (el carrusel de un hit se programa horas antes)
export function textosAlDia(id, log = console.log, archivo = "", para = "") {
  if (!id || !existsSync(`guiones/${id}.json`)) return null;
  if (!hechos.has(id)) {
    let t = null;
    for (let i = 0; i < 2 && !t; i++) {
      try {
        const out = execFileSync("npx", ["--yes", TSX, "pipeline/captions.ts", "--json", `guiones/${id}.json`], { encoding: "utf8", timeout: 150e3, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, TEXTO_PARA: para } });
        const j = JSON.parse(out.slice(out.indexOf("{")));
        if (j.tiktok?.length > 60 && j.instagram?.length > 60) t = j;
      } catch (e) { if (i) log(`  (textos al día: ${String(e.message).split("\n")[0].slice(0, 160)}; van los de Drive)`); }
    }
    hechos.set(id, t);
  }
  const t = hechos.get(id);
  if (!t || !archivo || /-cine\.mp4$/.test(archivo)) return t;
  return Object.fromEntries(Object.entries(t).map(([k, v]) => [k, typeof v === "string" ? v.replace(NOTA_CINE, "") : v]));
}
