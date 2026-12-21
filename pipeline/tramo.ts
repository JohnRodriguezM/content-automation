/**
 * Render por tramos de los videos largos (formato "explicado", hasta 3:00): lo usa producir-largo.yml.
 * La plantilla ia es 3D por software (~45 s de render por segundo de video), así que un video de 2:50 no cabe en un job:
 * producir.ts con RENDER_EXTERNO=1 deja las props (voz, tiempos, cara, música) y cada job de la matriz hace un tramo.
 *
 *   npx tsx pipeline/tramo.ts video  out/<id>-john.props.json <i> <n>  → out/tramos/<i>.mp4 (sin audio)
 *   npx tsx pipeline/tramo.ts audio  out/<id>-john.props.json          → out/tramos/audio.wav (todo el audio)
 *   npx tsx pipeline/tramo.ts unir   out/<id>-john.props.json <n>      → out/<video>.mp4 (tramos + audio, -14 LUFS)
 */
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";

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

/** Cuadros [a, b] del tramo i de n (repartidos parejo, sin huecos ni cuadros repetidos). */
export function rango(total: number, i: number, n: number): [number, number] {
  return [Math.floor((total * i) / n), Math.floor((total * (i + 1)) / n) - 1];
}

async function video(p: Props, i: number, n: number) {
  const { serveUrl, browserExecutable, chromiumOptions, composition } = await composicion(p);
  const [a, b] = rango(composition.durationInFrames, i, n);
  console.log(`tramo ${i + 1}/${n}: cuadros ${a}-${b} de ${composition.durationInFrames} (${((b - a + 1) / composition.fps).toFixed(1)} s)`);
  await mkdir(TRAMOS, { recursive: true });
  const salida = path.join(TRAMOS, `${String(i).padStart(2, "0")}.mp4`);
  const inicio = Date.now();
  await renderMedia({
    composition, serveUrl, codec: "h264", crf: p.comp === "Documental" || p.comp === "Tablero" ? 24 : 20,
    frameRange: [a, b], muted: true, outputLocation: salida, inputProps: p.props, browserExecutable, chromiumOptions,
    onProgress: ({ progress }) => process.stdout.write(`\rRender ${Math.round(progress * 100)}%`),
  });
  process.stdout.write("\n");
  console.log(`✓ ${path.relative(RAIZ, salida)} en ${((Date.now() - inicio) / 60000).toFixed(1)} min`);
}

async function audio(p: Props) {
  const { serveUrl, browserExecutable, chromiumOptions, composition } = await composicion(p);
  await mkdir(TRAMOS, { recursive: true });
  const salida = path.join(TRAMOS, "audio.wav");
  await renderMedia({ composition, serveUrl, codec: "wav", outputLocation: salida, inputProps: p.props, browserExecutable, chromiumOptions });
  console.log(`✓ ${path.relative(RAIZ, salida)} (${(composition.durationInFrames / composition.fps).toFixed(1)} s)`);
}

async function unir(p: Props, n: number) {
  const lista = Array.from({ length: n }, (_, i) => path.join(TRAMOS, `${String(i).padStart(2, "0")}.mp4`));
  await writeFile(path.join(TRAMOS, "lista.txt"), lista.map((f) => `file '${f}'`).join("\n") + "\n");
  const video = path.join(OUT, p.video);
  const crudo = video.replace(/\.mp4$/, ".crudo.mp4");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", path.join(TRAMOS, "lista.txt"),
    "-i", path.join(TRAMOS, "audio.wav"), "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", crudo]);
  // Volumen estándar de redes (-14 LUFS), igual que producir.ts
  const medir = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", crudo, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"], { encoding: "utf8" });
  const m = JSON.parse(medir.stderr.slice(medir.stderr.lastIndexOf("{"), medir.stderr.lastIndexOf("}") + 1)) as Record<string, string>;
  const filtro = `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", crudo, "-c:v", "copy", "-af", filtro, "-ar", "48000", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", video]);
  const dur = (f: string) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString().trim());
  const sv = Number(execFileSync("ffprobe", ["-v", "error", "-select_streams", "v", "-show_entries", "stream=duration", "-of", "csv=p=0", video]).toString().trim());
  const sa = Number(execFileSync("ffprobe", ["-v", "error", "-select_streams", "a", "-show_entries", "stream=duration", "-of", "csv=p=0", video]).toString().trim());
  console.log(`✓ ${path.relative(RAIZ, video)}: ${dur(video).toFixed(1)} s (video ${sv.toFixed(2)} s, audio ${sa.toFixed(2)} s) · volumen ${Number(m.input_i).toFixed(1)} → -14 LUFS`);
  if (Math.abs(sv - sa) > 0.5) console.log(`::warning::video y audio difieren en ${(sv - sa).toFixed(2)} s`);
  if (dur(video) > 180) console.log("::warning::pasa de 3:00: Instagram y YouTube no lo toman como Reel/Short");
  await rm(crudo, { force: true });
}

async function main() {
  const [paso, archivo, a, b] = process.argv.slice(2);
  if (!paso || !archivo) throw new Error("Uso: tramo.ts video|audio|unir out/<id>-<narrador>.props.json [i n | n]");
  const p: Props = JSON.parse(await readFile(path.resolve(archivo), "utf8"));
  if (paso === "video") await video(p, Number(a), Number(b));
  else if (paso === "audio") await audio(p);
  else if (paso === "unir") await unir(p, Number(a));
  else throw new Error(`paso desconocido: ${paso}`);
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
