/**
 * Prueba local de la plantilla cine con la voz y los tiempos ya generados (sin gastar voz ni red).
 *   npx tsx scripts/cine-prueba.ts muestras/<id>.json cuadros 0,2.5,7 <carpeta>       → JPG de esos segundos
 *   npx tsx scripts/cine-prueba.ts muestras/<id>.json video <salida.mp4> [escala=0.4]  → video chiquito con sonido
 *   npx tsx scripts/cine-prueba.ts muestras/<id>.json audio <salida.wav>               → solo la mezcla de sonido (rápido)
 * CARA="3.3|texto de apertura|2.4|texto de cierre" prueba la pantalla partida con public/caras/prueba.mp4 (un clip cualquiera).
 * Usa out/muestras/<id>.timing.json, public/audio/<id>-john-x112.mp3, public/cine/*.mp4 y las fotos de public/img/<id>/<escena>-<n>.jpg.
 */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { openBrowser, renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import { guionSchema } from "../src/schema";
import { musicaDe, musicaIA } from "../src/plantillas";
const RAIZ = path.resolve(__dirname, "..");
const [archivo, modo, a, b] = process.argv.slice(2);
(async () => {
  const guion = guionSchema.parse(JSON.parse(readFileSync(archivo, "utf8")));
  guion.escenas.forEach((e, i) => e.imagenes.forEach((m, k) => { const f = `img/${guion.id}/${i + 1}-${k + 1}.jpg`; if (!m.archivo && existsSync(path.join(RAIZ, "public", f))) { m.archivo = f; m.credito ??= "Foto: autor · CC BY-SA 3.0 · Wikimedia Commons"; } }));
  const timing = JSON.parse(readFileSync(path.join(RAIZ, `out/muestras/${guion.id}.timing.json`), "utf8"));
  const inputProps = { guion, timing, audio: `audio/${guion.id}-john-x112.mp3`, musica: guion.plantilla === "cine" ? `sonidos/musica-${guion.cine?.musica ?? "cine"}.mp3` : guion.plantilla === "ia" ? musicaIA(guion) : musicaDe(guion), efectos: true, cine: true, perfil: null, usuario: guion.plantilla === "cine" ? null : "@johnjrodriguez_", apertura: null, cierre: null } as Record<string, unknown>;
  if (process.env.CARA) { const [da, ta, dc, tc] = process.env.CARA.split("|"); inputProps.apertura = { src: "caras/prueba.mp4", duracion: Number(da), texto: ta }; if (dc) inputProps.cierre = { src: "caras/prueba.mp4", duracion: Number(dc), texto: tc }; }
  const serveUrl = await bundle({ entryPoint: path.join(RAIZ, "src/Root.tsx"), publicDir: path.join(RAIZ, "public") });
  const browserExecutable = process.env.REMOTION_BROWSER || null, chromeMode = "headless-shell" as const;
  const puppeteerInstance = await openBrowser("chrome", { browserExecutable, chromeMode });
  const composition = await selectComposition({ serveUrl, id: guion.plantilla === "cine" ? "Cine" : guion.plantilla === "ia" ? "IA" : "Impacto", inputProps, puppeteerInstance, browserExecutable, chromeMode });
  console.log(`${composition.durationInFrames} cuadros a ${composition.fps} (${(composition.durationInFrames / composition.fps).toFixed(1)} s)`);
  if (modo === "cuadros") {
    mkdirSync(b, { recursive: true });
    for (const s of a.split(",").map(Number)) await renderStill({ composition, serveUrl, frame: Math.min(composition.durationInFrames - 1, Math.round(s * composition.fps)), output: path.join(b, `${s.toFixed(2).padStart(6, "0")}.jpg`), inputProps, imageFormat: "jpeg", jpegQuality: 88, scale: 0.5, puppeteerInstance, browserExecutable, chromeMode, onBrowserLog: (l) => { if (l.type === "error" || /cine:/.test(l.text)) console.log(l.text); } });
  } else if (modo === "audio") await renderMedia({ composition, serveUrl, codec: "wav", outputLocation: a, inputProps, puppeteerInstance, browserExecutable, chromeMode, concurrency: 1 });
  else await renderMedia({ composition, serveUrl, codec: "h264", crf: 24, scale: Number(b?.split("=")[1] ?? 0.4), outputLocation: a, inputProps, puppeteerInstance, browserExecutable, chromeMode, concurrency: 1, offthreadVideoCacheSizeInBytes: 300_000_000 });
  await puppeteerInstance.close({ silent: true });
})().catch((e) => { console.error(e); process.exit(1); });
