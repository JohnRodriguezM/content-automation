/**
 * Guion JSON → voz (ElevenLabs) → video (Remotion) → post en Zernio.
 *
 *   npx tsx pipeline/producir.ts guiones/<id>.json [opciones]
 *     --sin-voz            render con tiempos estimados, sin gastar créditos
 *     --sin-imagenes       no buscar/descargar imágenes
 *     --rehacer-imagenes   volver a buscar todas las imágenes
 *     --rehacer-voz        regenerar la voz aunque haya caché
 *     --narrador=sebas|john
 *     --estilo=tablero|documental|mixto|clasico|motion   (por defecto documental; ESTILO en el entorno también sirve)
 *     --solo-portada       solo imágenes + portada (sin voz ni video); SOLO_PORTADA=1 también sirve
 *     --publicar=borrador|programar|no   --hora=19:30
 *
 * Variables de entorno (en local: archivo .env; en GitHub: Secrets):
 *   NARRADOR (sebas | john) → usa ELEVENLABS_API_KEY_<NARRADOR> y ELEVENLABS_VOICE_ID_<NARRADOR>
 *   ELEVENLABS_MODEL (opcional)
 *   ZERNIO_API_KEY, ZERNIO_TIKTOK_ID, ZERNIO_INSTAGRAM_ID
 *   REMOTION_BROWSER (opcional: ruta a un Chrome/Chromium ya instalado)
 */
import { textosCliente } from "./seguimiento";
import { access, mkdir, readFile, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { rename } from "node:fs/promises";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import { COLA_TARJETA, guionSchema, type Guion, type Timing, type VideoProps } from "../src/schema";
import { COLA_IMPACTO, esImpacto, esIA2, musicaDe, musicaIA } from "../src/plantillas";
import { conAcentosCine } from "../src/impactoTiempos";
import { resolverImagenes } from "./imagenes";
import { captionInstagram, captionTikTok } from "./captions";
import { DIA_NUEVO, entrada, franjaSeguir } from "./agenda.mjs";
import { estimarTiming, sinEtiquetas, textoNarracion, timingDesdeAlineacion, timingSinVoz, type Alineacion } from "../src/timing";

const RAIZ = path.resolve(__dirname, "..");
try { process.loadEnvFile(path.join(RAIZ, ".env")); } catch { /* sin .env: se usan las variables del entorno */ }
const OUT = path.join(RAIZ, "out");
const PUBLIC = path.join(RAIZ, "public");

const args = process.argv.slice(2);
const flag = (n: string) => args.find((a) => a.startsWith(`--${n}`))?.split("=")[1] ?? (args.includes(`--${n}`) ? "true" : undefined);
const existe = (f: string) => access(f).then(() => true, () => false);
const env = (n: string) => {
  const v = process.env[n];
  if (!v) throw new Error(`Falta la variable de entorno ${n}`);
  return v;
};

const narradorDe = (g: Guion) => (flag("narrador") ?? g.narrador ?? process.env.NARRADOR ?? "sebas").toLowerCase();

/** Texto listo para pegar en TikTok/Instagram + fuentes y créditos para revisar. */
export function descripcion(g: Guion) {
  // Videos de clientes (workflow producir-cliente.yml): su caption y sus hashtags tal cual, sin nada del canal de John
  // con su enlace de WhatsApp y su código de seguimiento por video (pipeline/seguimiento.ts)
  if (process.env.VIDEO_CLIENTE === "1") return textosCliente(g);
  const creditos = [...new Set(g.escenas.flatMap((e) => e.imagenes.map((i) => i.credito).filter(Boolean)))];
  const tk = captionTikTok(g), ig = captionInstagram(g);
  return [
    `TEMA: ${g.tema}`,
    `PILAR: ${g.pilar} · NARRADOR: ${narradorDe(g)}`,
    "",
    "===== TIKTOK (pega desde aquí) =====",
    tk,
    `(${tk.length} caracteres de 4.000)`,
    "",
    "===== INSTAGRAM (pega desde aquí) =====",
    ig,
    `(${ig.length} caracteres de 2.200 · máximo 5 hashtags)`,
    "",
    "===== FUENTES (para revisar, no publicar) =====",
    ...g.fuentes.map((f) => `- ${f.afirmacion}\n  ${f.url}`),
    "",
    "===== CRÉDITOS DE IMÁGENES =====",
    ...creditos.map((c) => `- ${c}`),
    ...g.escenas.flatMap((e) => e.imagenes.map((i) => i.pagina).filter(Boolean)).map((u) => `  ${u}`),
    ...(g.logo?.pagina || g.logo?.url ? [`  Logo: ${g.logo.pagina ?? g.logo.url}`] : []),
  ].join("\n");
}

async function voz(g: Guion): Promise<{ timing: Timing; audio: string | null }> {
  if (flag("sin-voz")) return { timing: estimarTiming(g), audio: null };
  const narrador = narradorDe(g);
  const rel = `audio/${g.id}-${narrador}.mp3`;
  const cache = path.join(PUBLIC, `audio/${g.id}-${narrador}.json`);
  const texto = textoNarracion(g);
  if (!flag("rehacer-voz") && (await existe(cache))) {
    const c = JSON.parse(await readFile(cache, "utf8"));
    if (c.texto === texto && (c.modelo ?? "") === (process.env.ELEVENLABS_MODEL || g.modelo_voz || "eleven_v4")) { console.log("  voz en caché (usa --rehacer-voz para regenerar)"); return { timing: c.timing, audio: rel }; }
  }
  const N = narrador.toUpperCase();
  const voiceId = env(`ELEVENLABS_VOICE_ID_${N}`);
  const key = env(`ELEVENLABS_API_KEY_${N}`);
  const modelo = process.env.ELEVENLABS_MODEL || g.modelo_voz || "eleven_v4";
  const plano = sinEtiquetas(texto);
  console.log(`  narrador: ${narrador} · modelo: ${modelo}`);
  const api = "https://api.elevenlabs.io/v1";
  const json = { "xi-api-key": key, "Content-Type": "application/json" };
  // v3/v4 interpretan las etiquetas ([sighs], [laughs]...). Estabilidad 0.5 = "natural"; similitud alta para no alejarse de la voz clonada.
  const cuerpo = (model_id: string, text: string) =>
    JSON.stringify(model_id.startsWith("eleven_multilingual") || model_id.startsWith("eleven_turbo") || model_id.startsWith("eleven_flash")
      ? { text, model_id, language_code: "es" }
      : { text, model_id, voice_settings: { stability: 0.5, similarity_boost: 0.95, use_speaker_boost: true } });

  let audio: Buffer | null = null;
  let alineacion: Alineacion | null = null;

  // 1) Modelo expresivo con timestamps
  const r1 = await fetch(`${api}/text-to-speech/${voiceId}/with-timestamps`, { method: "POST", headers: json, body: cuerpo(modelo, texto) });
  if (r1.ok) {
    const d = (await r1.json()) as { audio_base64: string; alignment?: Alineacion };
    audio = Buffer.from(d.audio_base64, "base64");
    if (d.alignment?.characters?.length) { alineacion = d.alignment; console.log("  voz: modelo expresivo con timestamps"); }
  } else console.warn(`  ⚠ ${modelo} con timestamps: ${r1.status} ${(await r1.text()).slice(0, 200)}`);

  // 2) Modelo expresivo sin timestamps + alineación forzada sobre el texto sin etiquetas
  if (!audio) {
    const r2 = await fetch(`${api}/text-to-speech/${voiceId}?output_format=mp3_44100_128`, { method: "POST", headers: json, body: cuerpo(modelo, texto) });
    if (r2.ok) audio = Buffer.from(await r2.arrayBuffer());
    else console.warn(`  ⚠ ${modelo}: ${r2.status} ${(await r2.text()).slice(0, 200)}`);
  }
  if (audio && !alineacion) {
    const form = new FormData();
    form.append("file", new Blob([audio], { type: "audio/mpeg" }), "voz.mp3");
    form.append("text", plano);
    const r3 = await fetch(`${api}/forced-alignment`, { method: "POST", headers: { "xi-api-key": key }, body: form });
    if (r3.ok) {
      const d = (await r3.json()) as { characters: { text: string; start: number; end: number }[] };
      alineacion = {
        characters: d.characters.map((c) => c.text),
        character_start_times_seconds: d.characters.map((c) => c.start),
        character_end_times_seconds: d.characters.map((c) => c.end),
      };
      console.log("  voz: modelo expresivo + alineación forzada");
    } else { console.warn(`  ⚠ alineación forzada: ${r3.status} ${(await r3.text()).slice(0, 200)}`); audio = null; }
  }

  // 3) Respaldo: modelo multilingüe sin etiquetas
  if (!audio || !alineacion) {
    console.warn("  ⚠ usando respaldo eleven_multilingual_v2 sin etiquetas");
    const r4 = await fetch(`${api}/text-to-speech/${voiceId}/with-timestamps`, { method: "POST", headers: json, body: cuerpo("eleven_multilingual_v2", plano) });
    if (!r4.ok) throw new Error(`ElevenLabs ${r4.status}: ${await r4.text()}`);
    const d = (await r4.json()) as { audio_base64: string; alignment: Alineacion };
    audio = Buffer.from(d.audio_base64, "base64");
    alineacion = d.alignment;
  }

  await mkdir(path.join(PUBLIC, "audio"), { recursive: true });
  await writeFile(path.join(PUBLIC, rel), audio);
  const timing = timingDesdeAlineacion(g, alineacion);
  await writeFile(cache, JSON.stringify({ texto, timing, modelo }));
  return { timing, audio: rel };
}

/**
 * Acelera la voz sin cambiar el tono (ffmpeg atempo) y escala los tiempos de subtítulos y escenas.
 * VELOCIDAD_VOZ (por defecto 1.12). El audio original queda en caché; esto se rehace en cada render.
 */
function acelerar(audio: string | null, timing: Timing): { audio: string | null; timing: Timing } {
  const f = Number(process.env.VELOCIDAD_VOZ ?? "1.12");
  if (!audio || !(f > 0) || f === 1) return { audio, timing };
  const salida = audio.replace(/\.mp3$/, `-x${Math.round(f * 100)}.mp3`);
  try {
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", path.join(PUBLIC, audio), "-filter:a", `atempo=${f}`, "-b:a", "192k", path.join(PUBLIC, salida)]);
  } catch (e) {
    console.warn(`  ⚠ no se pudo acelerar la voz (${(e as Error).message.split("\n")[0]}); queda a velocidad normal`);
    return { audio, timing };
  }
  const s = (t: number) => t / f;
  console.log(`  voz acelerada x${f}`);
  return {
    audio: salida,
    timing: {
      duracion: s(timing.duracion),
      escenas: timing.escenas.map((e) => ({ inicio: s(e.inicio), fin: s(e.fin) })),
      palabras: timing.palabras.map((p) => ({ ...p, inicio: s(p.inicio), fin: s(p.fin) })),
    },
  };
}

async function render(props: VideoProps, salida: string, id: "Video" | "Motion" | "Mixto" | "Tablero" | "Documental" | "Editorial" | "Pro" | "Impacto" | "IA" | "Cine") {
  const serveUrl = await bundle({ entryPoint: path.join(RAIZ, "src/Root.tsx"), publicDir: PUBLIC });
  const browserExecutable = process.env.REMOTION_BROWSER || null;
  // WebGL por software (SwiftShader vía ANGLE) para las piezas 3D de src/Tres.tsx: funciona sin GPU en el runner
  // Sin gl forzado: Chrome usa SwiftShader solo para WebGL (piezas 3D). Con gl="swangle" TODO el video se componía
  // por software (los blur de fondo, etc.) y el render tardaba 3 veces más (24-nov: los jobs pasaban de 40 min).
  const chromiumOptions = {};
  const composition = await selectComposition({ serveUrl, id, inputProps: props, browserExecutable, chromiumOptions });
  await renderMedia({
    composition, serveUrl, codec: "h264", crf: id === "Tablero" || id === "Documental" ? 24 : id === "Impacto" || id === "IA" ? 21 : 20, outputLocation: salida, inputProps: props,
    browserExecutable, chromiumOptions, audioBitrate: "192k",
    onProgress: ({ progress }) => process.stdout.write(`\rRender ${Math.round(progress * 100)}%`),
  });
  process.stdout.write("\n");
}

/**
 * Volumen estándar de redes (-14 LUFS, picos a -1,5 dB) en dos pasadas de ffmpeg: la primera mide y la segunda
 * corrige en lineal, sin comprimir la voz. El video no se recodifica. Si algo falla, queda el archivo original.
 */
function normalizarVolumen(video: string) {
  try {
    const medir = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", video, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"], { encoding: "utf8" });
    const j = medir.stderr.slice(medir.stderr.lastIndexOf("{"), medir.stderr.lastIndexOf("}") + 1);
    const m = JSON.parse(j) as Record<string, string>;
    const tmp = video.replace(/\.mp4$/, ".norm.mp4");
    const filtro = `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", video, "-c:v", "copy", "-af", filtro, "-ar", "48000", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", tmp]);
    return rename(tmp, video).then(() => console.log(`  volumen: ${Number(m.input_i).toFixed(1)} → -14 LUFS`));
  } catch (e) {
    console.warn(`  ⚠ no se pudo normalizar el volumen: ${(e as Error).message.slice(0, 160)}`);
  }
}

/** Foto de John para la portada del Día (la deja pipeline/caras.mjs desde el Día 21); null = portada de siempre. */
async function caraDePortada(guion: Guion): Promise<VideoProps["caraPortada"]> {
  if ((guion.dia?.n ?? 0) < DIA_NUEVO) return null;
  try {
    const { id, portada: foto } = JSON.parse(await readFile(path.join(PUBLIC, "caras", "elegida.json"), "utf8"));
    if (id === guion.id && foto && foto.src && (await existe(path.join(PUBLIC, foto.src)))) return foto;
  } catch {}
  console.log("  ⚠ el Día sale sin John en la portada: no hay clip en public/caras");
  return null;
}

/** Portada JPG (cuadrícula del perfil): mismo guion, composición Portada, un cuadro. */
async function portada(guion: Guion, salida: string) {
  const serveUrl = await bundle({ entryPoint: path.join(RAIZ, "src/Root.tsx"), publicDir: PUBLIC });
  const browserExecutable = process.env.REMOTION_BROWSER || null;
  // Plantillas nuevas de John (22-dic): la portada es el cuadro 0 del propio video, sin cara (menos el Día, desde el 21), así el perfil, el primer cuadro y
  // la portada de TikTok dicen lo mismo
  if (esImpacto(guion) || esIA2(guion)) {
    const props: VideoProps = { guion, timing: { ...estimarTiming(guion), palabras: [] }, audio: null, musica: null, usuario: null, apertura: null, cierre: null, caraPortada: await caraDePortada(guion) };
    const comp = await selectComposition({ serveUrl, id: esIA2(guion) ? "IA" : "Impacto", inputProps: props, browserExecutable });
    await renderStill({ composition: comp, serveUrl, frame: 8, output: salida, inputProps: props, browserExecutable, imageFormat: "jpeg", jpegQuality: 92 });
    console.log(`✓ portada: ${salida}`);
    return;
  }
  // Plantilla editorial: la portada es un cuadro del propio video (la primera escena ya armada), no la del canal
  const editorial = guion.plantilla === "editorial";
  // Plantilla pro: la portada es el primer segundo del video (fondo real + la capa de la primera escena)
  if (guion.plantilla === "pro") {
    const timing = guion.pro?.sinVoz ? timingSinVoz(guion) : { ...estimarTiming(guion), palabras: [] };
    const props: VideoProps = { guion, timing, audio: null, musica: null, usuario: null };
    const comp = await selectComposition({ serveUrl, id: "Pro", inputProps: props, browserExecutable });
    await renderStill({ composition: comp, serveUrl, frame: Math.min(36, comp.durationInFrames - 1), output: salida, inputProps: props, browserExecutable, imageFormat: "jpeg", jpegQuality: 90 });
    console.log(`✓ portada: ${salida}`);
    return;
  }
  // Plantilla ia: la portada es un cuadro del propio video (la pieza 3D del gancho con su título), sin fotos
  if (guion.plantilla === "ia") {
    const props: VideoProps = { guion, timing: { ...estimarTiming(guion), palabras: [] }, audio: null, musica: null, usuario: null };
    const comp = await selectComposition({ serveUrl, id: "Documental", inputProps: props, browserExecutable });
    await renderStill({ composition: comp, serveUrl, frame: Math.min(40, comp.durationInFrames - 1), output: salida, inputProps: props, browserExecutable, imageFormat: "jpeg", jpegQuality: 90 });
    console.log(`✓ portada: ${salida}`);
    return;
  }
  const inputProps: VideoProps = editorial
    ? { guion, timing: { ...estimarTiming(guion), palabras: [] }, audio: null, musica: null, usuario: guion.marca?.contacto ?? "marca" }
    : { guion, timing: { duracion: 1, escenas: guion.escenas.map(() => ({ inicio: 0, fin: 1 })), palabras: [] }, audio: null, musica: null };
  const composition = await selectComposition({ serveUrl, id: editorial ? "Editorial" : "Portada", inputProps, browserExecutable });
  await renderStill({ composition, serveUrl, frame: editorial ? 40 : 0, output: salida, inputProps, browserExecutable, imageFormat: "jpeg", jpegQuality: 90 });
  console.log(`✓ portada: ${salida}`);
}

/** Próxima ocurrencia de HH:MM en Bogotá, como fecha local sin zona (Zernio aplica `timezone`). */
function proximaHora(hhmm: string) {
  const ahora = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Bogota" }));
  const [h, m] = hhmm.split(":").map(Number);
  const d = new Date(ahora);
  d.setHours(h, m, 0, 0);
  if (d <= ahora) d.setDate(d.getDate() + 1);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(h)}:${p(m)}:00`;
}

async function publicar(g: Guion, video: string, modo: "borrador" | "programar") {
  const api = "https://zernio.com/api/v1";
  const auth = { Authorization: `Bearer ${env("ZERNIO_API_KEY")}`, "Content-Type": "application/json" };
  const size = (await stat(video)).size;

  const pre = await fetch(`${api}/media/presign`, {
    method: "POST", headers: auth,
    body: JSON.stringify({ filename: `${g.id}.mp4`, contentType: "video/mp4", size }),
  });
  if (!pre.ok) throw new Error(`Zernio presign ${pre.status}: ${await pre.text()}`);
  const { uploadUrl, publicUrl } = (await pre.json()) as { uploadUrl: string; publicUrl: string };

  const put = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": "video/mp4" }, body: await readFile(video) });
  if (!put.ok) throw new Error(`Subida del video ${put.status}`);

  const body: Record<string, unknown> = {
    content: `${g.caption}\n\nFotos: Wikimedia Commons (créditos en el video).\n\n${g.hashtags.join(" ")}`,
    mediaItems: [{ type: "video", url: publicUrl }],
    platforms: [
      { platform: "tiktok", accountId: env("ZERNIO_TIKTOK_ID") },
      { platform: "instagram", accountId: env("ZERNIO_INSTAGRAM_ID") },
    ],
    tiktokSettings: {
      privacy_level: "PUBLIC_TO_EVERYONE",
      allow_comment: true, allow_duet: true, allow_stitch: true,
      content_preview_confirmed: true, express_consent_given: true,
    },
  };
  if (modo === "borrador") body.isDraft = true;
  else { body.scheduledFor = proximaHora(flag("hora") ?? "19:30"); body.timezone = "America/Bogota"; }

  const res = await fetch(`${api}/posts`, { method: "POST", headers: { ...auth, "Idempotency-Key": randomUUID() }, body: JSON.stringify(body) });
  const txt = await res.text();
  if (!res.ok) throw new Error(`Zernio posts ${res.status}: ${txt}`);
  const post = JSON.parse(txt).post;
  console.log(`Post ${modo === "borrador" ? "en borrador" : `programado para ${body.scheduledFor} (Bogotá)`}: ${post?._id}`);
  return post?._id as string | undefined;
}

async function main() {
  const archivo = args.find((a) => !a.startsWith("--"));
  if (!archivo) throw new Error("Uso: producir.ts guiones/<id>.json");
  const ruta = path.resolve(archivo);
  const guion = guionSchema.parse(JSON.parse(await readFile(ruta, "utf8")));
  await mkdir(OUT, { recursive: true });

  const estilo = (flag("estilo") ?? process.env.ESTILO ?? "documental") as "mixto" | "documental" | "clasico" | "motion" | "tablero";
  if (estilo !== "motion" && !flag("sin-imagenes")) {
    console.log(`→ ${guion.id}: imágenes`);
    const guardar = () => writeFile(ruta, JSON.stringify(guion, null, 2) + "\n");
    await resolverImagenes(guion, Boolean(flag("rehacer-imagenes")), guardar);
    await guardar();
    // Imágenes sin resultado: se quitan de su escena; si una escena queda vacía, toma la última imagen de la escena anterior (o la siguiente).
    const sinImagen: string[] = [];
    guion.escenas.forEach((e, i) => {
      const buenas = e.imagenes.filter((im) => im.archivo);
      e.imagenes.filter((im) => !im.archivo).forEach((im) => sinImagen.push(`${i + 1}: "${im.busqueda}"`));
      e.imagenes = buenas;
    });
    const editorialSinFoto = (e: Guion["escenas"][number]) => (guion.plantilla === "editorial" && Boolean(e.editorial)) || (guion.plantilla === "pro" && Boolean(e.pro?.clips?.length || e.pro?.capa)) || (guion.plantilla === "ia" && Boolean(e.ia)) || (guion.plantilla === "cine" && Boolean(e.cine)) || (esImpacto(guion) && Boolean(e.motion?.length));
    guion.escenas.forEach((e, i) => {
      if (e.imagenes.length || editorialSinFoto(e)) return;
      const vecina = [...guion.escenas.slice(0, i)].reverse().find((x) => x.imagenes.length) ?? guion.escenas.slice(i + 1).find((x) => x.imagenes.length);
      if (vecina) e.imagenes = [{ ...vecina.imagenes[vecina.imagenes.length - 1] }];
    });
    if (guion.escenas.some((e) => !e.imagenes.length && !editorialSinFoto(e))) throw new Error("Ninguna imagen se pudo resolver. Revisa las búsquedas del guion.");
    if (sinImagen.length) console.warn(`  ⚠ sin imagen (se reemplazaron): ${sinImagen.join(", ")}`);
  }

  await mkdir(OUT, { recursive: true });
  if (process.env.SIN_PORTADA !== "1") await portada(guion, path.join(OUT, `${guion.id}-${narradorDe(guion)}-portada.jpg`));
  // La descripción se escribe también en modo solo-portada: así se pueden rehacer los textos sin volver a renderizar.
  // El dueño (john/sebas) va siempre en el nombre: video, portada y descripción; con eso cada archivo cae en su carpeta de Drive.
  const sufijo = flag("sin-voz") ? `${narradorDe(guion)}-sin-voz` : narradorDe(guion);
  await writeFile(path.join(OUT, `${guion.id}-${sufijo}.descripcion.txt`), descripcion(guion) + "\n");
  if (flag("solo-portada") || process.env.SOLO_PORTADA === "1") return;

  console.log("→ voz");
  const sinVoz = guion.plantilla === "pro" && guion.pro?.sinVoz;
  const original = sinVoz ? { timing: timingSinVoz(guion), audio: null } : await voz(guion);
  const { timing, audio } = sinVoz ? original : acelerar(original.audio, original.timing);
  if (sinVoz) console.log("  sin voz: cada escena dura su pro.duracion");
  await writeFile(path.join(OUT, `${guion.id}.timing.json`), JSON.stringify(timing, null, 2));
  console.log(`  ${timing.duracion.toFixed(1)} s, ${timing.palabras.length} palabras`);
  const explicado = guion.plantilla === "ia" && guion.formato === "explicado";
  if (timing.duracion > (explicado ? 170 : 90)) console.warn(`  ⚠ más de ${explicado ? 170 : 90} s: recorta el guion`);

  console.log("→ render");
  const video = path.join(OUT, `${guion.id}-${sufijo}-${estilo}.mp4`);
  // El estilo documental trae su propia música de tensión y efectos (public/sonidos/, ver pipeline/sonidos.ts)
  const doc = estilo === "documental";
  const musicaDoc = doc && (await existe(path.join(PUBLIC, "sonidos", "musica-tension.mp3"))) ? "sonidos/musica-tension.mp3" : null;
  // Diseño nuevo de John (22-dic): cada video con su música (rivalidades con energía, las demás rotan)
  const impacto = doc && esImpacto(guion), ia2 = doc && esIA2(guion);
  const cine = guion.plantilla === "cine";
  const propia = cine ? `sonidos/musica-${guion.cine?.musica ?? "cine"}.mp3` : impacto ? musicaDe(guion) : ia2 ? musicaIA(guion) : null;
  const musica = (propia && (await existe(path.join(PUBLIC, propia))) ? propia : null) ?? musicaDoc ?? ((await existe(path.join(PUBLIC, "musica.mp3"))) ? "musica.mp3" : null);
  const efectos = doc && (await existe(path.join(PUBLIC, "sonidos", "whoosh.mp3")));
  if (doc) console.log(`  música: ${musica ?? "ninguna"} · efectos: ${efectos ? "sí" : "no"}`);
  // Tarjeta final de "sígueme" (solo estilo documental): foto en public/marca/<narrador>.jpg + su @
  const PERFILES: Record<string, string> = { john: "@johnjrodriguez_" };
  const fotoPerfil = `marca/${guion.narrador}.jpg`;
  // Video para un cliente (`marca`): su tarjeta final, no la del narrador
  const usuario = doc ? (guion.marca ? guion.marca.contacto ?? guion.marca.cierre ?? "marca" : PERFILES[guion.narrador ?? ""] ?? null) : null;
  const perfil = !guion.marca && usuario && (await existe(path.join(PUBLIC, fotoPerfil))) ? fotoPerfil : null;
  if (doc) console.log(`  tarjeta final: ${process.env.VIDEO_CLIENTE === "1" ? "la de la marca" : usuario ? usuario + (impacto || ia2 ? " en el cierre del video (sin sello aparte)" : guion.narrador === "john" ? " con el sello 3D (public/marca/sello-john.mp4)" : perfil ? " con foto" : " sin foto (botón Seguir animado)") : "no"}`);
  const total = timing.duracion + (impacto || ia2 ? COLA_IMPACTO : cine ? 0.55 : usuario ? COLA_TARJETA : 0.6); // mismo cálculo que src/Root.tsx
  if (!explicado && total > 90) console.log(`  ⚠ dura ${total.toFixed(1)} s con la tarjeta final: pasa de 1:30`);
  if (explicado && total > 176) console.log(`  ⚠ dura ${total.toFixed(1)} s con la tarjeta final: con la apertura puede pasar de 3:00 (deja de ser Reel/Short)`);
  const tandaLarga = !explicado && guion.narrador === "john" && guion.id >= "2026-11-30" && guion.escenas.length >= 12;
  if (tandaLarga && total < 61) console.log(`  ⚠ dura ${total.toFixed(1)} s: la tanda larga de John pasa de 1:00 (alarga el guion)`);
  if (!tandaLarga && !explicado && guion.narrador === "john" && guion.id >= "2026-12-02" && total > 55) console.log(`  ⚠ dura ${total.toFixed(1)} s: desde el 2-dic John publica de 35 a 50 s (recorta el guion)`);
  const comp = cine ? "Cine" as const : impacto ? "Impacto" as const : ia2 ? "IA" as const : guion.plantilla === "pro" ? "Pro" as const : guion.plantilla === "editorial" ? "Editorial" as const : ({ mixto: "Mixto", documental: "Documental", clasico: "Video", motion: "Motion", tablero: "Tablero" } as const)[estilo];
  // E3: clip real de John al inicio, si el guion lo pide y pipeline/caras.mjs (paso anterior del workflow) dejó uno listo.
  // Video del Día (E9, John 16-dic): siempre con cara, al inicio y al final (después de la tarjeta), si hay clips.
  let apertura: VideoProps["apertura"] = null;
  let cierreCara: VideoProps["cierre"] = null;
  // John (16-dic): todos sus videos desde el 16-dic llevan su cara (lo elige pipeline/caras.mjs)
  // Cara (John, 21-dic): en los videos de IA, el Día y los que la pidan; el calendario de marcas sin cara desde el 22-dic
  const conCara = guion.cara || guion.caraCierre || guion.dia || (guion.narrador === "john" && !guion.marca && (guion.plantilla === "ia" || (guion.id >= "2026-12-16" && guion.id < "2026-12-22")));
  if (conCara && doc) {
    try {
      const elegida = JSON.parse(await readFile(path.join(PUBLIC, "caras", "elegida.json"), "utf8"));
      if (elegida.id === guion.id && elegida.src && (await existe(path.join(PUBLIC, elegida.src)))) {
        const tras = elegida.tras === true; // el clip va después del gancho: el video empieza con la portada
        apertura = { src: elegida.src, duracion: elegida.duracion, texto: elegida.texto, ...(tras ? { tras } : {}) };
        await writeFile(path.join(OUT, `${guion.id}-${sufijo}.apertura.json`), JSON.stringify({ ms: tras ? 0 : Math.round(elegida.duracion * 1000), ...(tras ? { tras } : {}), ...(impacto || ia2 || cine ? { portadaMs: 400 } : {}), numero: elegida.numero, archivo: elegida.archivo }) + "\n");
        console.log(`  ${tras ? "clip de cara después de la marca" : "apertura con cara"}: #${elegida.numero} "${elegida.texto}" (${elegida.duracion.toFixed(1)} s)`);
      }
      const c = elegida.id === guion.id ? elegida.cierre : null;
      if (c?.src && (await existe(path.join(PUBLIC, c.src)))) {
        cierreCara = { src: c.src, duracion: c.duracion, texto: c.texto };
        console.log(`  cierre con cara: #${c.numero} "${c.texto}" (${c.duracion.toFixed(1)} s)`);
      }
    } catch {}
    const diaNuevo = (guion.dia?.n ?? 0) >= DIA_NUEVO; // abre con la marca y después sale la cara (John, 1-ene)
    const conCierre = total + (apertura?.duracion ?? 0) + (cierreCara?.duracion ?? 0);
    if (diaNuevo) console.log(`  ${conCierre > 35.5 ? "⚠ " : ""}el Día dura ${conCierre.toFixed(1)} s con sus dos clips de cara${conCierre > 35.5 ? ": pasa de 35 s (John, 1-ene), recorta el guion" : ""}`);
    if (!apertura && !guion.caraCierre) console.log(`  ⚠ ${guion.dia ? "video del Día" : "el guion pide cara"} pero no hay clip de apertura listo: sale sin apertura`);
  }
  const caraPortada = comp === "Impacto" ? await caraDePortada(guion) : null;
  // Diseño nuevo: el cuadro 0 ya es la portada (con cara o sin ella). El publicador usa este milisegundo en TikTok.
  if ((impacto || ia2 || cine) && !apertura) await writeFile(path.join(OUT, `${guion.id}-${sufijo}.apertura.json`), JSON.stringify({ ms: 0, portadaMs: cine ? Math.round((guion.cine?.portada ?? 0.4) * 1000) : 400 }) + "\n");
  const seguir = comp === "Impacto" && !guion.dia && franjaSeguir(entrada(guion.id)); // prueba E13: la razón para seguir, justo después de la respuesta
  if (comp === "Impacto") console.log(`  franja de seguir después de la respuesta: ${seguir ? "sí" : "no"}`);
  // Videos largos (formato "explicado", hasta 3:00): el render de un solo job no alcanza (3D por software, ~45 s de
  // render por segundo de video). Con RENDER_EXTERNO=1 se guardan las props y producir-largo.yml lo renderiza por tramos
  // en paralelo (pipeline/tramo.ts) y los une.
  if (process.env.RENDER_EXTERNO === "1") {
    // Punto medio (John, 23-dic): la versión con escenas de cine en el gancho y la respuesta la arma producir-cine.yml (CINE=1);
    // la de producir-video.yml sale sin ellas y queda de respaldo
    const props = { guion, timing, audio, musica, efectos, perfil, usuario, apertura, cierre: cierreCara, seguir, caraPortada, ...(process.env.CINE === "1" && (impacto || ia2) && conAcentosCine(guion) ? { cine: true } : {}) };
    await writeFile(path.join(OUT, `${guion.id}-${sufijo}.props.json`), JSON.stringify({ comp, video: path.basename(video), props }) + "\n");
    console.log(`  render externo: props en out/${guion.id}-${sufijo}.props.json (composición ${comp})`);
    return;
  }
  if (comp === "Pro") {
    const m = guion.pro?.musica ? `sonidos/musica-${guion.pro.musica}.mp3` : null;
    const musicaPro = m && (await existe(path.join(PUBLIC, m))) ? m : null;
    console.log(`  plantilla: pro (${guion.pro?.tema ?? "recorrido"}) · música: ${musicaPro ?? "ninguna"}`);
    await render({ guion, timing, audio, musica: musicaPro, efectos: false, perfil: null, usuario: null, apertura: null }, video, comp);
  } else if (comp === "Editorial") {
    // Sin la música de tensión del documental ni efectos; la cola del cierre (COLA_TARJETA) la da `usuario`
    console.log("  plantilla: editorial (fondo blanco, diseño de la marca)");
    await render({ guion, timing, audio, musica: null, efectos: false, perfil: null, usuario: guion.marca?.contacto ?? "marca", apertura: null }, video, comp);
  } else await render({ guion, timing, audio, musica, efectos, perfil, usuario, apertura, cierre: cierreCara, seguir, caraPortada }, video, comp);
  await normalizarVolumen(video);

  // Estrategia por red (11-dic): versión de YouTube con otro gancho (voz y título en pantalla) para su público, que es
  // sobre todo de fuera de Colombia. Mismo video desde la segunda escena; YouTube sube esta, las demás redes la normal.
  // Solo si ese video va a YouTube (desde el 28-dic: 12:30): la voz y el segundo render de los demás no los veía nadie.
  const vaAYouTube = await (async () => {
    try {
      const x = (JSON.parse(await readFile(path.join(RAIZ, "temas/historial.json"), "utf8")) as { id: string; franja?: string }[]).find((v) => v.id === guion.id);
      return !x?.franja || guion.narrador !== "john" || guion.id < "2026-12-20" || x.franja === "12:30";
    } catch { return true; }
  })();
  if ((comp === "Documental" || comp === "Impacto") && vaAYouTube && guion.youtube?.gancho && !guion.marca && !flag("sin-voz") && !flag("sin-youtube")) {
    console.log("→ versión de YouTube (otro gancho)");
    const gy: Guion = JSON.parse(JSON.stringify(guion));
    gy.id = `${guion.id}-yt`; // caché de voz aparte
    const iG = gy.escenas.findIndex((e) => e.bloque === "gancho");
    const iy = iG >= 0 ? iG : 0;
    const etiqueta = guion.escenas[iy].narracion.match(/^\s*(\[[a-z ]+\]\s*)/i)?.[1] ?? "";
    gy.escenas[iy].narracion = /^\s*\[/.test(guion.youtube.gancho) ? guion.youtube.gancho : etiqueta + guion.youtube.gancho;
    if (guion.youtube.pantalla) gy.escenas[iy].titulo = guion.youtube.pantalla;
    try {
      const oy = await voz(gy);
      const vy = acelerar(oy.audio, oy.timing);
      console.log(`  ${vy.timing.duracion.toFixed(1)} s (la normal: ${timing.duracion.toFixed(1)} s)`);
      const videoYt = path.join(OUT, `${guion.id}-${sufijo}-${estilo}-yt.mp4`);
      await render({ guion: { ...gy, id: guion.id }, timing: vy.timing, audio: vy.audio, musica, efectos, perfil, usuario, apertura, cierre: cierreCara, seguir, caraPortada }, videoYt, comp);
      await normalizarVolumen(videoYt);
      console.log(`✓ ${videoYt}`);
    } catch (err) {
      console.warn(`  ⚠ no salió la versión de YouTube (${(err as Error).message}): YouTube sube la normal`);
    }
  }

  const modo = (flag("publicar") ?? "no") as "borrador" | "programar" | "no";
  if (modo !== "no") {
    console.log(`→ Zernio (${modo})`);
    await publicar(guion, video, modo);
  }
  console.log(`✓ ${video}`);
}

// Solo corre al llamarlo directo (pipeline/lista.ts importa descripcion() sin renderizar nada).
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
