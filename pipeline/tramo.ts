/**
 * Render por tramos de los videos largos (formato "explicado", hasta 3:00): lo usa producir-largo.yml.
 * La plantilla ia es 3D por software (~45 s de render por segundo de video), así que un video de 2:50 no cabe en un job:
 * producir.ts con RENDER_EXTERNO=1 deja las props (voz, tiempos, cara, música) y cada job de la matriz hace un tramo.
 * Cada tramo sale como en Remotion Lambda: video en MPEG-TS y su audio AAC aparte, con el relleno para pegarlo sin cortes
 * (forSeamlessAacConcatenation); combineChunks los une sin recodificar el video.
 *
 *   npx tsx pipeline/tramo.ts video  out/<id>-john.props.json <i> <n>  → out/tramos/<ii>.ts + <ii>.aac
 *   npx tsx pipeline/tramo.ts unir   out/<id>-john.props.json <n>      → out/<video>.mp4 (-14 LUFS, faststart)
 */
import { mkdir, readFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { bundle } from "@remotion/bundler";
import { combineChunks, renderMedia, renderStill, selectComposition } from "@remotion/renderer";

const RAIZ = path.resolve(__dirname, "..");
const OUT = path.join(RAIZ, "out");
const TRAMOS = path.join(OUT, "tramos");
const PUBLIC = path.join(RAIZ, "public");

type Props = { comp: string; video: string; props: Record<string, unknown> };

async function composicion(p: Props) {
  const serveUrl = await bundle({ entryPoint: path.join(RAIZ, "src/Root.tsx"), publicDir: PUBLIC });
  const browserExecutable = process.env.REMOTION_BROWSER || null;
  const chromiumOptions = {};
  const composition = await selectComposition({ serveUrl, id: p.comp, inputProps: p.props, browserExecutable, chromiumOptions });
  return { serveUrl, browserExecutable, chromiumOptions, composition };
}

/** Todos los tramos tienen el mismo largo (combineChunks lo necesita para pegar el audio), salvo el último. */
export const cuadrosPorTramo = (total: number, n: number) => Math.ceil(total / n);
const nombre = (i: number) => String(i).padStart(2, "0");

async function video(p: Props, i: number, n: number) {
  const { serveUrl, browserExecutable, chromiumOptions, composition } = await composicion(p);
  const total = composition.durationInFrames;
  const F = cuadrosPorTramo(total, n);
  const a = i * F;
  const b = Math.min(total, (i + 1) * F) - 1;
  await mkdir(TRAMOS, { recursive: true });
  if (a > b) { console.log(`tramo ${i + 1}/${n}: vacío (${total} cuadros)`); return; }
  console.log(`tramo ${i + 1}/${n}: cuadros ${a}-${b} de ${total} (${((b - a + 1) / composition.fps).toFixed(1)} s)`);
  const inicio = Date.now();
  await renderMedia({
    composition, serveUrl, codec: "h264-ts", crf: p.comp === "Documental" || p.comp === "Tablero" ? 24 : p.comp === "IA" ? 21 : p.comp === "Cine" ? 17 : 20,
    frameRange: [a, b], outputLocation: path.join(TRAMOS, `${nombre(i)}.ts`),
    separateAudioTo: path.join(TRAMOS, `${nombre(i)}.aac`), forSeamlessAacConcatenation: true, compositionStart: 0,
    audioCodec: "aac", audioBitrate: "192k",
    inputProps: p.props, browserExecutable, chromiumOptions,
    onProgress: ({ progress }) => process.stdout.write(`\rRender ${Math.round(progress * 100)}%`),
  });
  process.stdout.write("\n");
  console.log(`✓ tramo ${nombre(i)} en ${((Date.now() - inicio) / 60000).toFixed(1)} min`);
}

/** Cuadros sueltos en JPG para revisar (muestras de cine): segundos separados por coma → out/cuadros/<segundo>.jpg */
async function cuadros(p: Props, segundos: string) {
  const { serveUrl, browserExecutable, chromiumOptions, composition } = await composicion(p);
  for (const s of segundos.split(",").map(Number)) {
    await renderStill({ composition, serveUrl, frame: Math.min(composition.durationInFrames - 1, Math.round(s * composition.fps)), output: path.join(OUT, "cuadros", `${s.toFixed(2).padStart(6, "0")}.jpg`), inputProps: p.props, imageFormat: "jpeg", jpegQuality: 92, browserExecutable, chromiumOptions });
  }
}

async function unir(p: Props, n: number) {
  const { composition } = await composicion(p);
  const total = composition.durationInFrames;
  const F = cuadrosPorTramo(total, n);
  const tramos = Array.from({ length: n }, (_, i) => i).filter((i) => i * F < total);
  const faltan = tramos.filter((i) => !existsSync(path.join(TRAMOS, `${nombre(i)}.ts`)) || !existsSync(path.join(TRAMOS, `${nombre(i)}.aac`)));
  if (faltan.length) throw new Error(`faltan tramos: ${faltan.map(nombre).join(", ")}`);
  const video = path.join(OUT, p.video);
  const crudo = video.replace(/\.mp4$/, ".crudo.mp4");
  await combineChunks({
    outputLocation: crudo, codec: "h264", fps: composition.fps, framesPerChunk: F, preferLossless: false,
    compositionDurationInFrames: total, audioCodec: "aac", audioBitrate: "192k",
    videoFiles: tramos.map((i) => path.join(TRAMOS, `${nombre(i)}.ts`)),
    audioFiles: tramos.map((i) => path.join(TRAMOS, `${nombre(i)}.aac`)),
  });
  // Volumen estándar de redes (-14 LUFS, picos a -1,5 dB), igual que producir.ts
  const medir = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", crudo, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"], { encoding: "utf8" });
  const m = JSON.parse(medir.stderr.slice(medir.stderr.lastIndexOf("{"), medir.stderr.lastIndexOf("}") + 1)) as Record<string, string>;
  const filtro = `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", crudo, "-c:v", "copy", "-af", filtro, "-ar", "48000", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", video]);
  await rm(crudo, { force: true });
  const probe = (args: string[]) => Number(execFileSync("ffprobe", ["-v", "error", ...args, "-of", "csv=p=0", video]).toString().trim());
  const dur = probe(["-show_entries", "format=duration"]);
  const sv = probe(["-select_streams", "v", "-show_entries", "stream=duration"]);
  const sa = probe(["-select_streams", "a", "-show_entries", "stream=duration"]);
  console.log(`✓ ${path.relative(RAIZ, video)}: ${dur.toFixed(1)} s (video ${sv.toFixed(2)} s, audio ${sa.toFixed(2)} s, ${total} cuadros en ${tramos.length} tramos) · volumen ${Number(m.input_i).toFixed(1)} → -14 LUFS`);
  if (Math.abs(sv - sa) > 0.5) console.log(`::warning::video y audio difieren en ${(sv - sa).toFixed(2)} s`);
  if (dur > 180) console.log("::warning::pasa de 3:00: Instagram y YouTube no lo toman como Reel/Short");
}

async function main() {
  const [paso, archivo, a, b] = process.argv.slice(2);
  if (!paso || !archivo) throw new Error("Uso: tramo.ts video|unir out/<id>-<narrador>.props.json [i n | n]");
  const p: Props = JSON.parse(await readFile(path.resolve(archivo), "utf8"));
  if (paso === "video") await video(p, Number(a), Number(b));
  else if (paso === "unir") await unir(p, Number(a));
  else if (paso === "cuadros") await cuadros(p, a);
  else throw new Error(`paso desconocido: ${paso}`);
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
