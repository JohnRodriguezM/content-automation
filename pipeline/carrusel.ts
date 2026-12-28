/**
 * Carrusel de Instagram (1080×1350) a partir de un guion: resuelve sus imágenes igual que el video y renderiza
 * cada lámina con la composición "Carrusel" (src/Carrusel.tsx). Salida: out/<id>-<narrador>-carrusel-NN.jpg
 *
 *   npx tsx pipeline/carrusel.ts guiones/<id>.json [guiones/<otro>.json ...]
 */
import { readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { guionSchema } from "../src/schema";
import { laminasDe, USUARIOS } from "../src/carrusel-laminas";
import { resolverImagenes } from "./imagenes";
import { siguiente } from "./agenda.mjs";

const RAIZ = path.resolve(__dirname, "..");
try { process.loadEnvFile(path.join(RAIZ, ".env")); } catch { /* en Actions vienen del entorno */ }
const OUT = path.join(RAIZ, "out");
/** Diseño de las láminas internas (DISENO): "color", "sobrio" (fondo oscuro, las de antes) o vacío = el que le toca por fecha (color desde el 22-dic). */
const DISENO = (["color", "sobrio"] as const).find((d) => d === process.env.DISENO);
/** Cuándo va a salir (PARA="2026-12-28T12:00", hora de Bogotá): la última lámina anuncia el video que sigue desde ahí. */
const PARA = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(process.env.PARA ?? "") ? new Date(`${process.env.PARA}:00-05:00`) : new Date();

async function main() {
  const rutas = process.argv.slice(2);
  if (!rutas.length) throw new Error("uso: npx tsx pipeline/carrusel.ts guiones/<id>.json ...");
  await mkdir(OUT, { recursive: true });
  // Primero las imágenes (se descargan a public/), DESPUÉS el bundle: el bundle copia public/ en ese momento y
  // lo que llegue luego no existe para el render (salían láminas sin foto).
  const guiones = [];
  for (const r of rutas) {
    const guion = guionSchema.parse(JSON.parse(await readFile(r, "utf8")));
    await resolverImagenes(guion);
    // Sin foto en la portada no hay carrusel que valga: mejor que falle y se vea, a que salga una portada negra.
    const [e, i] = (guion.portada?.foto ?? "1.1").split(".").map((n) => Number(n) - 1);
    const portada = guion.escenas[e]?.imagenes[i] ?? guion.escenas[0].imagenes[0];
    if (!portada?.archivo) throw new Error(`${guion.id}: la portada quedó sin foto ("${portada?.busqueda ?? "?"}")`);
    guiones.push(guion);
  }
  const serveUrl = await bundle({ entryPoint: path.join(RAIZ, "src/Root.tsx"), publicDir: path.join(RAIZ, "public") });
  const browserExecutable = process.env.REMOTION_BROWSER || null;
  for (const guion of guiones) {
    const narrador = (guion.narrador ?? "sebas").toLowerCase();
    const usuario = USUARIOS[narrador] ?? null;
    const total = laminasDe(guion);
    // Última lámina de John: el próximo video de TikTok, según el calendario ("el Día 8 del reto", "D1 contra Oxxo")
    const sigue = narrador === "john" ? siguiente(guion.id, "tiktok", PARA, { carrusel: true }) : null;
    const proximo = sigue?.dia ? `${sigue.titulo.replace(/^el | del reto$/g, "")} hasta que una marca me dé una entrevista` : sigue?.titulo;
    for (let lamina = 1; lamina <= total; lamina++) {
      const inputProps = { guion, lamina, usuario, proximo, diseno: DISENO };
      const composition = await selectComposition({ serveUrl, id: "Carrusel", inputProps, browserExecutable });
      const output = path.join(OUT, `${guion.id}-${narrador}-carrusel-${String(lamina).padStart(2, "0")}.jpg`);
      await renderStill({ composition, serveUrl, frame: 0, output, inputProps, browserExecutable, imageFormat: "jpeg", jpegQuality: 92 });
    }
    console.log(`✓ ${guion.id}: ${total} láminas (${DISENO ?? "diseño por fecha"})`);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
