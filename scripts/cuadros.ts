/**
 * Hoja de cuadros de un guion sin gastar voz ni red: para revisar el diseño antes de lanzar el render de verdad.
 *   npx tsx scripts/cuadros.ts guiones/<id>.json <salida.jpg> [comp=Impacto] [cada=0.5] [desde=0] [hasta=fin] [cara=1] [seguir=1]
 * Con comp=Carrusel saca las láminas del carrusel en vez de los cuadros. Sin las fotos descargadas usa las de public/prueba/*.jpg como relleno. Necesita REMOTION_BROWSER (Chrome).
 */
import { mkdir, readFile, readdir, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { bundle } from "@remotion/bundler";
import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";
import { guionSchema } from "../src/schema";
import { estimarTiming } from "../src/timing";
import { laminasDe } from "../src/carrusel-laminas";

const RAIZ = path.resolve(__dirname, "..");
const [archivo, salida] = process.argv.slice(2);
const op = (n: string, d: string) => process.argv.find((a) => a.startsWith(`${n}=`))?.split("=")[1] ?? d;

(async () => {
  const guion = guionSchema.parse(JSON.parse(await readFile(archivo, "utf8")));
  const relleno = existsSync(path.join(RAIZ, "public/prueba")) ? (await readdir(path.join(RAIZ, "public/prueba"))).filter((f) => /\.jpg$/.test(f) && f !== "cara.jpg").sort() : [];
  let k = 0;
  const TAM: Record<string, [number, number]> = {};
  for (const e of guion.escenas) for (const i of e.imagenes) {
    if (i.archivo || !relleno.length) continue;
    const b = i.busqueda.toLowerCase();
    const f = relleno.find((x) => b.includes(x.replace(".jpg", ""))) ?? relleno[k++ % relleno.length];
    TAM[f] ??= execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=width,height", "-of", "csv=p=0", path.join(RAIZ, "public/prueba", f)]).toString().trim().split(",").map(Number) as [number, number];
    i.archivo = `prueba/${f}`; [i.ancho, i.alto] = TAM[f]; i.credito = "Foto: prueba · CC BY-SA 4.0 · Wikimedia Commons";
  }
  const timing = estimarTiming(guion, Number(op("wps", "3.1")));
  const comp = op("comp", "Impacto");
  const cara = op("cara", "0") !== "0" && existsSync(path.join(RAIZ, "public/prueba/cara.mp4"));
  const props = { guion, timing, audio: null, musica: null, efectos: false, perfil: null, usuario: "@johnjrodriguez_", seguir: op("seguir", "0") !== "0",
    apertura: cara ? { src: "prueba/cara.mp4", duracion: 2.6, texto: "Estoy seguro que esto muy pocos colombianos lo saben." } : null,
    cierre: cara && guion.dia ? { src: "prueba/cara.mp4", duracion: 2.4, texto: "Si conoces a alguien ahí, etiquétalo." } : null };
  const serveUrl = await bundle({ entryPoint: path.join(RAIZ, "src/Root.tsx"), publicDir: path.join(RAIZ, "public") });
  const browserExecutable = process.env.REMOTION_BROWSER || null;
  const chromeMode = (process.env.REMOTION_CHROME_MODE || "headless-shell") as "headless-shell" | "chrome-for-testing";
  const puppeteerInstance = await openBrowser("chrome", { browserExecutable, chromeMode });
  const dir = path.join(RAIZ, "out/cuadros");
  await rm(dir, { recursive: true, force: true }); await mkdir(dir, { recursive: true });
  const hoja = (n: number, col: number) => execFileSync("ffmpeg", ["-v", "error", "-y", "-framerate", "1", "-i", path.join(dir, "%03d.jpg"), "-vf", `tile=${col}x${Math.ceil(n / col)}:padding=6:color=white`, "-frames:v", "1", "-q:v", "3", salida]);
  if (comp === "Carrusel") {
    const n = laminasDe(guion);
    for (let lamina = 1; lamina <= n; lamina++) {
      const inputProps = { guion, lamina, usuario: "@johnjrodriguez_" };
      const k = await selectComposition({ serveUrl, id: comp, inputProps, puppeteerInstance, browserExecutable, chromeMode });
      await renderStill({ composition: k, serveUrl, frame: 0, output: path.join(dir, `${String(lamina - 1).padStart(3, "0")}.jpg`), inputProps, imageFormat: "jpeg", jpegQuality: 85, scale: Number(op("escala", "0.45")), puppeteerInstance, browserExecutable, chromeMode });
    }
    await puppeteerInstance.close({ silent: true });
    hoja(n, Number(op("col", "4")));
    console.log(`${guion.id}: ${n} láminas → ${salida}`);
    return;
  }
  const c = await selectComposition({ serveUrl, id: comp, inputProps: props, puppeteerInstance, browserExecutable, chromeMode });
  const total = c.durationInFrames;
  const cada = Math.max(1, Math.round(Number(op("cada", "0.5")) * c.fps));
  const a = Math.round(Number(op("desde", "0")) * c.fps), b = Math.min(total - 1, op("hasta", "") ? Math.round(Number(op("hasta", "")) * c.fps) : total - 1);
  const t0 = Date.now();
  let n = 0;
  for (let f = a; f <= b; f += cada) {
    await renderStill({ composition: c, serveUrl, frame: f, output: path.join(dir, `${String(n++).padStart(3, "0")}.jpg`), inputProps: props, imageFormat: "jpeg", jpegQuality: 80, scale: Number(op("escala", "0.33")), puppeteerInstance, browserExecutable, chromeMode });
  }
  await puppeteerInstance.close({ silent: true });
  hoja(n, Number(op("col", "8")));
  console.log(`${guion.id}: ${(total / c.fps).toFixed(1)} s, ${n} cuadros en ${((Date.now() - t0) / 1000).toFixed(0)} s → ${salida}`);
})().catch((e) => { console.error(e); process.exit(1); });
