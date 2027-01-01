/**
 * Vitrina: spec.json + piezas de activos.py → voz, video (720×1280, menos de 3,6 MB) y carrusel de 6 láminas.
 *   npx tsx vitrina/hacer.ts <carpeta de trabajo> [clave clave …]   (cada clave es una subcarpeta con spec.json y activos/)
 *   SIN_VOZ=1 usa tiempos estimados · SOLO=laminas|video|cuadros · CUADROS=0,40,90 saca esos cuadros en vez del video
 * Lo que sale queda en <carpeta>/<clave>/sale/. El log no dice nombres de negocios: este repo es público.
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { openBrowser, renderMedia, renderStill, selectComposition } from "@remotion/renderer";

const RAIZ = path.resolve(__dirname, "..");
const DIR = path.resolve(process.argv[2]); const claves = process.argv.slice(3).length ? process.argv.slice(3) : readdirSync(DIR).filter((d) => existsSync(path.join(DIR, d, "spec.json")));
const RAPIDO = 1.12; const SOLO = process.env.SOLO ?? ""; const SIN_VOZ = process.env.SIN_VOZ === "1";
// Pulso de cada pista (segundos): cuánto dura el golpe, dónde cae el primero y desde cuál golpe conviene arrancar
const PISTAS: Record<string, { per: number; fase: number; gancho: number }> = { energia: { per: 60 / 124, fase: 0.012, gancho: 2.431 }, juego: { per: 0.5, fase: 0.023, gancho: 2.523 }, lujo: { per: 60 / 140, fase: 0.4075, gancho: 4.264 } };
const MIN: Record<string, number> = { gancho: 6, plano: 6, dato: 3, datoEspacio: 4, mirada: 3, cuenta: 3, precio: 5, mensaje: 5, cierre: 6 }; // en pulsos

type Al = { characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[] };
async function voz(dir: string, trozos: string[]): Promise<{ tramos: [number, number][]; mp3: string | null }> {
  const sep = " "; const texto = trozos.join(sep);
  if (SIN_VOZ) { let t = 0; return { mp3: null, tramos: trozos.map((x) => { const a = t; t += x.length / 15.5 + 0.15; return [a, t - 0.1]; }) }; }
  const modelo = process.env.ELEVENLABS_MODEL || "eleven_v4"; const h = createHash("sha256").update(modelo + "|" + RAPIDO + "|n16|" + texto).digest("hex").slice(0, 16); const mp3 = path.join(dir, "voz", `${h}.mp3`), js = path.join(dir, "voz", `${h}.json`);
  if (!existsSync(js)) {
    const key = process.env.ELEVENLABS_API_KEY_JOHN!, id = process.env.ELEVENLABS_VOICE_ID_JOHN!; const liviano = /flash|turbo|multilingual/.test(modelo);
    const pedir = () => fetch(`https://api.elevenlabs.io/v1/text-to-speech/${id}/with-timestamps`, { method: "POST", headers: { "xi-api-key": key, "Content-Type": "application/json" }, body: JSON.stringify({ text: texto, model_id: modelo, ...(liviano ? { language_code: "es" } : {}), voice_settings: { stability: 0.5, similarity_boost: 0.9, use_speaker_boost: true } }) });
    let r = await pedir(); for (let k = 0; k < 4 && (r.status === 429 || r.status >= 500); k++) { await new Promise((z) => setTimeout(z, 4000 * (k + 1))); r = await pedir(); }
    if (!r.ok) throw new Error(`voz ${r.status}: ${(await r.text()).slice(0, 160)}`);
    const d = (await r.json()) as { audio_base64: string; alignment: Al }; mkdirSync(path.dirname(mp3), { recursive: true }); writeFileSync(mp3 + ".o.mp3", Buffer.from(d.audio_base64, "base64"));
    // Un poco más rápida, sin cambiar el tono, como en el canal
    execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-y", "-i", mp3 + ".o.mp3", "-filter:a", `atempo=${RAPIDO},loudnorm=I=-16:TP=-1.5:LRA=7`, "-ar", "44100", "-b:a", "160k", mp3]); rmSync(mp3 + ".o.mp3"); const q = (x: number[]) => x.map((t) => t / RAPIDO);
    writeFileSync(js, JSON.stringify({ ...d.alignment, character_start_times_seconds: q(d.alignment.character_start_times_seconds), character_end_times_seconds: q(d.alignment.character_end_times_seconds) }));
  }
  const a = JSON.parse(readFileSync(js, "utf8")) as Al; const plano = a.characters.join(""); const tramos: [number, number][] = []; let desde = 0;
  for (const x of trozos) { const k = plano.indexOf(x, desde); if (k < 0) throw new Error("la voz no cuadra con el texto"); const fin = k + x.length - 1; tramos.push([a.character_start_times_seconds[k], a.character_end_times_seconds[fin]]); desde = fin + 1; }
  return { mp3, tramos: tramos.map(([i, f], k) => [Math.max(0, i - 0.04, k ? tramos[k - 1][1] : 0), Math.min(f + 0.1, tramos[k + 1]?.[0] ?? f + 0.25)]) };
}
/** Cada escena dura lo que pide su voz, redondeado al pulso de la música */
function armar(sp: any, tramos: [number, number][]) {
  const pista = sp.musica ?? (sp.piel === "motor" ? (sp.semilla % 2 ? "juego" : "energia") : "lujo"); const P = PISTAS[pista]; const U = P.per * 30; const P0 = 4; const antes = Math.max(2, Math.round(29 / U)); const B = P0 + antes * U; let n = -antes, k = 0;
  const esc = sp.guion.map((g: any, j: number) => {
    const v = g.voz ? tramos[k++] : undefined; const ini = j === 0 ? 0 : Math.round(B + n * U); let min = MIN[g.t] * (pista === "lujo" && ["dato", "mirada", "cuenta"].includes(g.t) ? 4 / 3 : 1); let pul = Math.max(Math.round(min), g.pulsos ?? 0);
    const espera = (g.vozEn ?? 2) + 3; const tope = () => Math.round(B + (n + pul) * U) - ini; if (v) while (tope() < (v[1] - v[0]) * 30 + espera + (g.t === "cierre" ? 14 : 0)) pul++;
    n += pul; const { voz: _v, ...resto } = g; return { ...resto, ini, dur: Math.round(B + n * U) - ini, voz: v, golpe: j === 0 ? Math.round(B) : undefined, portada: j === 0 ? P0 : undefined };
  });
  return { escenas: esc, pulso: U, musica: pista, musicaDesde: Math.max(0, P.gancho - B / 30) };
}
const TONOS = ["acento", "papel", "noche"], LADOS = ["izq", "der", "cen"];
function completar(sp: any) { // lo que se repite igual en todos no hay que escribirlo
  let d = 0, m = 0; sp.semilla ??= 0;
  for (const g of sp.guion) {
    if (g.t === "dato") { g.tono ??= TONOS[(d + sp.semilla) % 3]; g.lado ??= LADOS[d % 3]; g.dir ??= d % 2 ? -1 : 1; d++; }
    if (g.t === "datoEspacio") { g.tono ??= TONOS[(d + sp.semilla) % 3]; g.lado ??= d % 2 ? "der" : "izq"; g.dir ??= d % 2 ? -1 : 1; d++; }
    if (g.t === "mirada") { g.entra ??= sp.piel === "motor" ? (m % 2 ? "alto" : "lado") : m % 2 ? "lado" : "puerta"; g.dir ??= m % 2 ? -1 : 1; m++; }
  }
  return sp;
}
async function main() {
  const pub = mkdtempSync(path.join(os.tmpdir(), "vit-")); cpSync(path.join(RAIZ, "public/sonidos"), path.join(pub, "sonidos"), { recursive: true }); cpSync(path.join(RAIZ, "public/cine-grano.png"), path.join(pub, "cine-grano.png"));
  const serveUrl = await bundle({ entryPoint: path.join(RAIZ, "vitrina/Vitrina.tsx"), publicDir: pub }); const browserExecutable = process.env.REMOTION_BROWSER || null; const nav = await openBrowser("chrome", { browserExecutable });
  let bien = 0, n = 0;
  for (const c of claves) {
    n++; const t0 = Date.now(); const dir = path.join(DIR, c), sale = path.join(dir, "sale");
    try {
      const sp = completar(JSON.parse(readFileSync(path.join(dir, "spec.json"), "utf8"))); const act = JSON.parse(readFileSync(path.join(dir, "activos/activos.json"), "utf8")); mkdirSync(sale, { recursive: true });
      const { tramos, mp3 } = await voz(dir, sp.guion.filter((g: any) => g.voz).map((g: any) => g.voz)); const base = `v/${createHash("sha256").update(c).digest("hex").slice(0, 10)}`; const destino = path.join(serveUrl, "public", base); cpSync(path.join(dir, "activos"), destino, { recursive: true });
      const tiempos = armar(sp, tramos); const camara: Record<number, { n: number }> = {};
      const plan = tiempos.escenas.flatMap((e: any, k: number) => {
        const i = e.foto ?? 0, suj = act.fotos[i].sujeto; e.k = k; if (!(e.t === "mirada" || e.t === "datoEspacio" || (!suj && ["cuenta", "precio", "mensaje", "cierre"].includes(e.t)))) return [];
        const n = e.dur + (e.t === "mirada" ? 12 : 0); camara[k] = { n }; const alto = e.t === "datoEspacio" ? 1120 : e.t === "cuenta" ? 760 : e.t === "cierre" ? 620 : 1920;
        return [{ k, foto: i, n, ancho: 1080, alto, z0: e.t === "mirada" ? 1.16 : 1.05, z1: e.t === "mirada" ? 1.06 : 1.13, pan: e.dir ?? 1, foco: e.foco ?? sp.fotos[i].foco ?? 0.5, focoY: e.focoY ?? sp.fotos[i].focoY ?? 0.5 }]; });
      if (SOLO !== "laminas" && plan.length) { writeFileSync(path.join(dir, "plan.json"), JSON.stringify(plan)); execFileSync("python3", ["-I", path.join(RAIZ, "vitrina/camara.py"), destino, path.join(dir, "plan.json")], { stdio: ["ignore", "ignore", "pipe"] }); }
      cpSync(path.join(dir, sp.marca.avatar), path.join(destino, "avatar.jpg")); if (mp3) cpSync(mp3, path.join(destino, "voz.mp3"));
      const props = { piel: sp.piel, semilla: sp.semilla, marca: { ...sp.marca, avatar: "avatar.jpg" }, base, fotos: act.fotos.map((f: any, i: number) => ({ ...f, foco: sp.fotos[i].foco })), ...tiempos, camara, voz: mp3 ? `${base}/voz.mp3` : null, muestra: sp.muestra ?? true, laminas: sp.laminas ?? [] };
      writeFileSync(path.join(sale, "props.json"), JSON.stringify(props)); const op = { serveUrl, inputProps: props as any, puppeteerInstance: nav, browserExecutable };
      if (SOLO !== "video" && SOLO !== "cuadros" && props.laminas.length) { const comp = await selectComposition({ id: "Ficha", ...op }); for (let k = 0; k < 6; k++) await renderStill({ ...op, composition: comp, frame: k, output: path.join(sale, `ficha-${k + 1}.jpg`), imageFormat: "jpeg", jpegQuality: 84 }); }
      if (SOLO !== "laminas") {
        const comp = await selectComposition({ id: "Vitrina", ...op });
        if (SOLO === "cuadros") for (const q of (process.env.CUADROS ?? "0,30,60,90,120").split(",").map(Number)) { if (q < comp.durationInFrames) await renderStill({ ...op, composition: comp, frame: q, scale: 0.4, output: path.join(sale, `c-${String(q).padStart(4, "0")}.jpg`), imageFormat: "jpeg", jpegQuality: 80 }); }
        else {
          const cr = path.join(sale, "crudo.mp4"); await renderMedia({ ...op, composition: comp, codec: "h264", crf: 17, scale: 2 / 3, outputLocation: cr, audioBitrate: "192k", x264Preset: "veryfast", concurrency: os.cpus().length });
          const d = comp.durationInFrames / 30; const kb = Math.floor(Math.min(1750, (3.4 * 8192) / d - 112));
          const med = execFileSync("bash", ["-c", `ffmpeg -nostdin -hide_banner -i "${cr}" -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p'`], { encoding: "utf8" }); const j = JSON.parse(med || "{}");
          const af = j.input_i ? `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true` : "anull";
          execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-y", "-i", cr, "-af", af, "-ar", "44100", "-c:v", "libx264", "-preset", "slow", "-crf", "21", "-maxrate", `${kb}k`, "-bufsize", `${kb * 2}k`, "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", path.join(sale, "video.mp4")]);
          execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-y", "-i", path.join(sale, "video.mp4"), "-frames:v", "1", "-q:v", "4", path.join(sale, "portada.jpg")]); rmSync(cr);
          console.log(`${n} de ${claves.length}: ${d.toFixed(1)} s, ${Math.round(statSync(path.join(sale, "video.mp4")).size / 1024)} KB, hecho en ${Math.round((Date.now() - t0) / 1000)} s`);
        }
      }
      rmSync(destino, { recursive: true, force: true }); bien++;
    } catch (e) { console.log(`::warning::${n} de ${claves.length} falló: ${String((e as Error).message).slice(0, 300).replaceAll(c, "…")}`); }
  }
  await nav.close({ silent: true }); console.log(`Listos ${bien} de ${claves.length}`); if (!bien) process.exit(1);
}
main();
