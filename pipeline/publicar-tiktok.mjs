/**
 * Publica los cortos de John en TikTok (@johnjrodriguez_) y en YouTube Shorts con Zernio, desde Google Drive.
 * Sin dependencias: Node 20 + rclone.
 *
 * Calendario: el de temas/historial.json (franjas 07:30, 10:30, 12:30, 14:30, 16:30 y 19:30 de Bogotá, desde el 6-dic).
 * Cada corrida (cada hora) programa en Zernio, a su hora exacta, los cortos de hoy cuya franja cae en las próximas
 * VENTANA horas y que ya están en Drive; así un render corregido a última hora todavía alcanza a entrar. Zernio los
 * publica a la hora. Si una franja ya pasó (la corrida llegó tarde), sale una sola por corrida para no amontonarlas, y
 * si pasó hace más de TARDE horas se omite y se avisa. También revisa el estado de lo programado.
 * Un post por red (si YouTube falla, TikTok no se entera); el video se sube una vez a Zernio y sirve para las dos.
 * Archivo de YouTube (desde el 6-dic, pedido de John): además, 1 video al día a las 21:30 solo en YouTube con lo que ya
 * salió en TikTok antes de que existiera el canal, mientras dure (orden y exclusiones en listaArchivoYT).
 *
 * Modos (variable MODO):
 *   programado  lo de arriba
 *   ensayo      sube el video del ITEM y crea los posts como BORRADOR en Zernio (no llegan a las redes) y los borra
 *   ahora       publica ya el ITEM (id del guion) y lo anota en el estado
 *   carrusel    publica ya en TikTok el carrusel de fotos de los ITEM ("<id>,<id>"; láminas <id>-john-carrusel-NN.jpg)
 * Carruseles programados (desde el 11-dic): CARRUSELES, el del corto de esa franja, como carrusel de fotos de TikTok
 * (YouTube no tiene publicaciones de imágenes por API: ahí no van). Estado: posts.tiktok["carrusel:<id>"].
 * REDES: "tiktok,youtube" (por defecto) | "tiktok" | "youtube".   Estado: publicar/estado-tiktok.json. Nunca imprime la clave.
 *
 * DUENO: "john" (por defecto) | "sebas". Cuentas, carpeta de Drive, estado y franjas de cada uno en duenos/<dueño>/config.json.
 *   Sebas: solo sus cortos de las franjas (sin archivo de YouTube ni carruseles), estado en publicar/sebas/zernio.json;
 *   si sus cuentas no están fijas, se buscan en su cuenta de Zernio (una de TikTok y una de YouTube).
 *
 * Uso: node pipeline/publicar-tiktok.mjs
 */
import { readFile, writeFile, mkdir, appendFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { D, DUENO, esDelDueno, esDelDia, etiquetaIA, vaEn, carpetasDe } from "./duenos.mjs";
import { textosAlDia } from "./textos.mjs";
import { opcionesCarrusel } from "./carruseles.mjs";
import { conFirma, firmar } from "./firma.mjs";

const API = "https://zernio.com/api/v1";
const KEY = process.env.ZERNIO_API_KEY || "";
const CUENTAS = { tiktok: D.zernio.tiktok, youtube: D.zernio.youtube }; // las de John: conectadas el 5-dic-2026
const SIGLA = { tiktok: "TT", youtube: "YT" };
const MODO = process.env.MODO || "programado";
const ITEM = (process.env.ITEM || "").trim().replace(/^corto:/, "");
let REDES = (process.env.REDES || "tiktok,youtube").split(",").map((s) => s.trim()).filter((r) => r in CUENTAS);
const ESTADO = D.zernio.estado;
const HISTORIAL = "temas/historial.json";
const TMP = "tmp-zernio";
const INICIO = D.zernio.inicio; // John: antes del 6-dic subía TikTok a mano y no había YouTube
const VENTANA = 2.5; // horas hacia adelante que se programan en cada corrida
const TARDE = 3; // horas de atraso después de las cuales una franja ya no se publica sola
const PORTADA_MS = 1200; // cuadro del video que TikTok usa de portada (el título ya está sobre la foto)

const log = (...a) => console.log(...a);
const resumen = async (t) => process.env.GITHUB_STEP_SUMMARY && appendFile(process.env.GITHUB_STEP_SUMMARY, t + "\n");
const fechaBogota = (d = new Date()) => new Date(d.getTime() - 5 * 3600e3).toISOString().slice(0, 10);
const horaFranja = (fecha, hora) => new Date(`${fecha}T${hora}:00-05:00`);

// ---------- estado: { posts: { tiktok: { <id>: {...} }, youtube: { <id>: {...} } } } ----------
async function leerEstado() {
  const e = existsSync(ESTADO) ? JSON.parse(await readFile(ESTADO, "utf8")) : { posts: {} };
  for (const r of Object.keys(CUENTAS)) e.posts[r] ||= {};
  return e;
}
async function guardarEstado(e) {
  await mkdir(path.dirname(ESTADO), { recursive: true });
  await writeFile(ESTADO, JSON.stringify(e, null, 2) + "\n");
}
const hecho = (e, red, id) => !!e.posts[red][id]?.postId || e.posts[red][id]?.estado === "omitido";

// ---------- Drive ----------
const rclone = (...args) => execFileSync("rclone", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
async function bajar(ruta) {
  await mkdir(TMP, { recursive: true });
  const dst = path.join(TMP, path.basename(ruta));
  rclone("copyto", `drive:${ruta}`, dst);
  return dst;
}

/** Video, texto de TikTok y título para YouTube de un corto (carpeta de su fecha; si se movió, en todo Drive menos ig-john). */
async function preparar(id) {
  const fecha = id.slice(0, 10);
  let rutas = [];
  for (const carpeta of carpetasDe(fecha)) {
    try { rutas = rclone("lsf", `drive:${carpeta}/`, "--files-only", "--include", `${id}-${D.narrador}*`).split("\n").filter(Boolean).map((n) => `${carpeta}/${n}`); } catch { rutas = []; }
    if (rutas.some((x) => x.endsWith(".mp4"))) break;
  }
  if (!rutas.some((x) => x.endsWith(".mp4")))
    rutas = rclone("lsf", "drive:", "-R", "--files-only", "--filter", "- ig-john/**", "--filter", `+ ${id}-${D.narrador}*`, "--filter", "- **").split("\n").filter(Boolean);
  // La versión de YouTube (-yt.mp4, estrategia por red) solo la sube YouTube; las demás redes, la normal.
  // Copias de revisión (.liviana.mp4 de hoja-video.yml, .crudo.mp4) nunca se publican: solo el render final.
  // Si hay versión de cine y la de antes (respaldo), sale la de cine.
  const finales = rutas.filter((x) => x.endsWith(".mp4") && !x.endsWith("-yt.mp4") && !/\.(liviana|crudo)\.mp4$/.test(x)), mp4 = finales.find((x) => x.endsWith("-cine.mp4")) ?? finales[0];
  const mp4Yt = rutas.find((x) => x.endsWith("-yt.mp4") && (!mp4?.endsWith("-cine.mp4") || x.endsWith("-cine-yt.mp4"))); // con versión de cine, la de YouTube vieja no cuenta
  const txt = rutas.find((x) => x.endsWith(".descripcion.txt"));
  // Los de John se arman al publicar (textos.mjs: dicen cuál es el próximo video); el de Drive queda de respaldo.
  const fresco = D.narrador === "john" ? textosAlDia(id, log, mp4 ?? "") : null;
  if (!mp4 || (!txt && !fresco)) throw new Error(`no está en Drive (${id}-${D.narrador}*.mp4 y .descripcion.txt)`);
  let texto = fresco?.tiktok;
  if (!texto) {
    const desc = await readFile(await bajar(txt), "utf8");
    const m = desc.match(/===== TIKTOK[^\n]*=====\n([\s\S]*?)\n\(\d[\d.]* caracteres de [^\n]*\)/);
    if (!m) throw new Error(`${txt} no tiene la sección TIKTOK`);
    texto = m[1].trim();
  }
  // Título de YouTube: la pregunta de la portada ("¿Quién es el dueño de X?"), que es lo que la gente busca.
  let titulo = "";
  try {
    const g = JSON.parse(await readFile(`guiones/${id}.json`, "utf8"));
    // Estrategia por red (11-dic): el guion puede traer su propio título de YouTube (allá el público es sobre todo de fuera de Colombia).
    titulo = (g.youtube?.titulo || g.portada?.texto || "").replace(/\[\[|\]\]/g, "").replace(/(?<=[\p{L}\d])\s*\n\s*(?=¿)/gu, ": ").replace(/\s+/g, " ").trim();
  } catch {}
  if (!titulo) titulo = texto.split("\n")[0].split(/(?<=[?.!])\s/)[0];
  // Con apertura de cara (E3) el video arranca con John: la portada de TikTok se corre esos milisegundos.
  let portadaMs = PORTADA_MS;
  const ap = rutas.find((x) => x.endsWith(".apertura.json"));
  // Desde el 22-dic (plantillas Impacto e IA v2) el cuadro 0 ya es la portada, con cara o sin ella: producir.ts deja su portadaMs.
  if (ap) try {
    const a = JSON.parse(await readFile(await bajar(ap), "utf8"));
    portadaMs = Number.isFinite(a.portadaMs) ? a.portadaMs : portadaMs + (Number(a.ms) || 0);
  } catch {}
  const yt = mp4Yt ? { video: await bajar(mp4Yt), nombre: path.basename(mp4Yt) } : null;
  return { id, video: await bajar(mp4), nombre: path.basename(mp4), texto, textoYouTube: fresco?.youtube || texto, titulo: titulo.slice(0, 100), portadaMs, yt };
}

// ---------- Zernio ----------
async function z(method, ruta, body, extra = {}) {
  const res = await fetch(`${API}${ruta}`, {
    method,
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", ...extra },
    body: body ? JSON.stringify(body) : undefined,
  });
  const t = await res.text();
  let j = {};
  try { j = JSON.parse(t); } catch {}
  if (!res.ok) throw new Error(`${method} ${ruta}: ${res.status} ${j.error || j.message || t.slice(0, 200)}`);
  return { status: res.status, ...j };
}

async function subir(v) {
  if (v.url) return v.url;
  const buf = await readFile(v.video);
  const pre = await z("POST", "/media/presign", { filename: v.nombre, contentType: "video/mp4", size: buf.length });
  const put = await fetch(pre.uploadUrl, { method: "PUT", headers: { "Content-Type": "video/mp4" }, body: buf });
  if (!put.ok) throw new Error(`subida del video: ${put.status}`);
  return (v.url = pre.publicUrl);
}

/** Crea el post en una red. cuando = "AAAA-MM-DDTHH:MM" (Bogotá) | "ahora" | "borrador". */
async function crear(v, cuando, red) {
  // Con firma "by Vuupy" (pipeline/firma.mjs) sube una copia aparte: el archivo de Drive queda limpio
  const base = red === "youtube" && v.yt ? v.yt : v;
  const url = await subir(conFirma(red) ? (base.firmado ||= { video: firmar(base.video, red, log), nombre: base.nombre }) : base);
  if (red === "youtube" && v.yt) log(`  YT usa la versión de YouTube: ${v.yt.nombre}`);
  const body = { content: red === "youtube" ? v.textoYouTube || v.texto : v.texto, mediaItems: [{ type: "video", url }], platforms: [{ platform: red, accountId: CUENTAS[red] }] };
  if (red === "tiktok") body.tiktokSettings = {
    privacy_level: "PUBLIC_TO_EVERYONE",
    allow_comment: true, allow_duet: true, allow_stitch: true,
    content_preview_confirmed: true, express_consent_given: true,
    video_cover_timestamp_ms: v.portadaMs ?? PORTADA_MS,
    ...(etiquetaIA("tiktok") ? { video_made_with_ai: true } : {}),
  };
  // Vertical y de menos de 3 min: YouTube lo clasifica como Short solo. La voz clonada de John no requiere la
  // etiqueta de contenido sintético (YouTube exime "clonar tu propia voz para voz en off").
  if (red === "youtube") body.platforms[0].platformSpecificData = { title: v.titulo, visibility: "public", madeForKids: false, containsSyntheticMedia: false, categoryId: "27" };
  if (cuando === "borrador") body.isDraft = true;
  else if (cuando === "ahora") body.publishNow = true;
  else { body.scheduledFor = `${cuando}:00`; body.timezone = "America/Bogota"; }
  // Misma llave en los reintentos del mismo video, red y hora: Zernio no lo duplica.
  const llave = cuando === "borrador" ? randomUUID() : `${red}-${v.id}-${cuando}${process.env.VERSION ? "-" + process.env.VERSION : ""}`;
  const r = await z("POST", "/posts", body, { "Idempotency-Key": llave });
  return r.post;
}

const entrada = (post, red) => post?.platforms?.find((p) => p.platform === red) || post?.platforms?.[0] || {};

async function revisar(e) {
  for (const red of REDES) for (const [id, r] of Object.entries(e.posts[red])) {
    if (!r.postId || ["published", "failed", "partial", "cancelled", "omitido"].includes(r.estado)) continue;
    try {
      const { post } = await z("GET", `/posts/${r.postId}`);
      if (!post) continue;
      r.estado = post.status;
      if (post.status === "published") {
        r.url = entrada(post, red).platformPostUrl || "";
        log(`  ${SIGLA[red]} ✔ ${id} publicado ${r.url}`);
        await resumen(`- ${SIGLA[red]} ✔ ${id} ${r.url}`);
      }
      if (["failed", "partial", "cancelled"].includes(post.status)) {
        r.error = entrada(post, red).errorMessage || post.status;
        log(`  ${SIGLA[red]} ✘ ${id}: ${r.error}`);
        await resumen(`- ${SIGLA[red]} ✘ ${id}: ${r.error}`);
      }
    } catch (err) { log(`  (no se pudo revisar ${SIGLA[red]} ${id}: ${err.message})`); }
  }
}

/** Cortos de hoy (de las franjas) que les falta alguna red. */
// Menos volumen (John, 19-dic): desde el 20-dic John publica 6 videos de calendario en TikTok (más las partes 2 de los
// hits, 14:30 y 21:45); en YouTube, ver abajo, sin archivo. Los carruseles de TikTok siguen (son lo más visto del día
// y reusan el guion de su video: no cuestan producción). guardar.mjs ya no acepta guiones de John en las otras franjas.
const LIMITE = DUENO === "john" ? { desde: "2026-12-20", tiktok: ["07:30", "10:30", "12:30", "14:30", "16:30", "19:30", "21:00", "21:45"], youtube: ["12:30"] } : null;
// YouTube va enfocado en IA (John, 28-dic): los 2 de IA (16:30 y 21:00) y 1 de marcas, 3 al día. Allá el 82 % del público no es de Colombia y los cuatro
// de ChatGPT (26 y 27-dic) pasaron de 1.000 vistas. De las dos franjas de marcas se quedó la de las 12:30: del 22 al 27-dic, mediana 503 contra 226 de la 19:30.
// `tipo: "especial"` en el historial (31-dic, video de fin de año): uno que John pide por fuera del calendario; sale a la hora que diga su franja en todas las redes.
const permitido = (red, x, hoy) => !LIMITE || x.tipo === "especial" || hoy < LIMITE.desde || LIMITE[red]?.includes(x.franja) || (red === "youtube" && x.categoria === "ia");
async function cortosDeHoy(e, ahora) {
  const hoy = fechaBogota(ahora);
  if (hoy < INICIO) return [];
  const h = JSON.parse(await readFile(HISTORIAL, "utf8"));
  return h
    .filter((x) => esDelDueno(x) && esDelDia(x, hoy) && /^\d\d:\d\d$/.test(x.franja || "") && x.publicado !== true)
    .map((x) => ({ id: x.id, franja: x.franja, t: horaFranja(hoy, x.franja), cuando: `${hoy}T${x.franja}`, faltan: REDES.filter((r) => vaEn(x, r) && !hecho(e, r, x.id) && permitido(r, x, hoy)) }))
    .filter((x) => x.faltan.length)
    .sort((a, b) => a.t - b.t);
}

// Las franjas fijas del día (John: las 6 de calendario desde el 20-dic). Si a una le faltan menos de VENTANA horas y no
// tiene corto en el historial, se avisa una vez ("⚠ sin video").
const FRANJAS = D.franjas || ["07:30", "10:30", "12:30", "16:30", "19:30", "21:00"];
async function avisarHuecos(e, ahora) {
  const hoy = fechaBogota(ahora);
  if (hoy < INICIO) return;
  const h = JSON.parse(await readFile(HISTORIAL, "utf8"));
  const deHoy = h.filter((x) => esDelDueno(x) && esDelDia(x, hoy));
  e.avisos ||= {};
  for (const f of FRANJAS) {
    const horas = (horaFranja(hoy, f) - ahora) / 3600e3;
    if (horas > VENTANA || horas < -TARDE || e.avisos[`${hoy} ${f}`]) continue;
    if (deHoy.some((x) => x.franja === f)) continue;
    e.avisos[`${hoy} ${f}`] = ahora.toISOString();
    log(`  ⚠ sin video para la franja ${f} de hoy: no hay guion en el calendario`);
    await resumen(`- ⚠ sin video para la franja ${f}`);
  }
}

// ---------- carruseles de fotos (solo TikTok) ----------
const CARRUSELES = DUENO !== "john" ? (D.carruseles?.tiktok || []) : [
  // Desde el 28-dic (vía libre de John, 27-dic; prueba T1 de estrategia.md) los dos salen de temas/carruseles-12.json: hits de "¿de quién es?" que
  // nunca tuvieron carrusel (existen desde el 10-dic), con dos diseños repartidos por día. Por qué: a las 12:00, los del 11 al 18-dic pasaron de
  // 3.400 vistas 7 de 8 veces y los del 22 al 27-dic, 1 de 6; los de duelos (20:45), mediana de ~770. Un día sin entrada = el primero de
  // "reserva" que no haya salido (pipeline/carruseles.mjs) y, si se acaba, el del corto.
  { hora: "12:00", corto: "07:30", desde: "2026-12-11", lista: "temas/carruseles-12.json", parte: "dias" },
  { hora: "20:45", corto: "19:30", desde: "2026-12-11", lista: "temas/carruseles-12.json", parte: "noche" },
];

/** Láminas y texto de TikTok del carrusel de un guion. */
async function prepararCarrusel(id, para = "") {
  const fecha = id.slice(0, 10);
  let rutas = [];
  for (const carpeta of carpetasDe(fecha)) {
    try { rutas = rclone("lsf", `drive:${carpeta}/`, "--files-only", "--include", `${id}-${D.narrador}*`).split("\n").filter(Boolean).map((n) => `${carpeta}/${n}`); } catch { rutas = []; }
    if (rutas.some((x) => /-carrusel-\d+\.jpg$/.test(x))) break;
  }
  if (!rutas.some((x) => /-carrusel-\d+\.jpg$/.test(x)))
    rutas = rclone("lsf", "drive:", "-R", "--files-only", "--filter", "- ig-john/**", "--filter", `+ ${id}-${D.narrador}*`, "--filter", "- **").split("\n").filter(Boolean);
  const laminas = rutas.filter((x) => /-carrusel-\d+\.jpg$/.test(x)).sort();
  const txt = rutas.find((x) => x.endsWith(".descripcion.txt") && !x.includes("sin-voz")) ?? rutas.find((x) => x.endsWith(".descripcion.txt"));
  const fresco = D.narrador === "john" ? textosAlDia(id, log, "", para) : null; // el del carrusel no es una copia del texto del video
  if (laminas.length < 2 || (!txt && !fresco)) throw new Error(`no está el carrusel en Drive (${id}-${D.narrador}-carrusel-*.jpg: ${laminas.length}, texto: ${txt ? "sí" : "no"})`);
  let texto = fresco?.carrusel;
  if (!texto) {
    const desc = await readFile(await bajar(txt), "utf8");
    const m = desc.match(/===== TIKTOK[^\n]*=====\n([\s\S]*?)\n\(\d[\d.]* caracteres de [^\n]*\)/);
    if (!m) throw new Error(`${txt} no tiene la sección TIKTOK`);
    texto = m[1].trim().replace(/créditos en el video/gi, "créditos en cada foto");
  }
  // Título de la foto (90 caracteres, sin hashtags): la pregunta de la portada, como en YouTube.
  let titulo = "";
  try { titulo = (JSON.parse(await readFile(`guiones/${id}.json`, "utf8")).portada?.texto || "").replace(/\[\[|\]\]/g, "").trim(); } catch {}
  if (!titulo) titulo = texto.split("\n")[0];
  const archivos = [];
  for (const l of laminas.slice(0, 35)) archivos.push(await bajar(l));
  return { id, clave: `carrusel:${id}`, laminas: archivos, texto, titulo: titulo.replace(/#\S+/g, "").slice(0, 90).trim() };
}

// 20-dic: TikTok rechaza los carruseles de fotos sin una canción de la Commercial Music Library ("rejecting photo posts
// that omit a Commercial Music track"; auto_add_music ya no basta). Se le pone una canción en tendencia en Colombia
// (clip.id, como recomienda Zernio). Si no se puede leer la lista, el carrusel sale como antes.
// 22-dic: la lista de tendencias trae efectos de sonido de 1 a 3 segundos ("Error (message, notification…)", "Alert sound…")
// y a un carrusel le podía tocar uno: solo canciones de 30 s o más y sin nombre de efecto.
const EFECTO = /sound effect|\bsfx\b|\berror\b|notification|alert|alarm|beep|\bclick\b|applause|laugh|\bding\b|buzzer|countdown|whoosh|jump ?scare/i;
const duracionPista = (t) => { const d = Number(t.durationSec ?? t.duration_sec ?? t.duration ?? t.clip?.durationSec ?? t.clip?.duration); return Number.isFinite(d) ? (d > 1000 ? d / 1000 : d) : null; };
let _musica;
async function musicaCarrusel(semilla) {
  if (_musica === undefined) {
    try {
      const r = await z("GET", `/accounts/${CUENTAS.tiktok}/tiktok/commercial-music?countryCode=CO`);
      const pistas = (r.tracks || []).filter((t) => !EFECTO.test(`${t.title ?? t.name ?? ""} ${t.album ?? ""}`));
      const largas = pistas.filter((t) => (duracionPista(t) ?? 0) >= 30);
      _musica = (largas.length ? largas : pistas).map((t) => t.clip?.id || t.id).filter(Boolean).slice(0, 20);
      log(`  música comercial: ${_musica.length} canciones de ${(r.tracks || []).length} pistas en tendencia`);
    } catch (err) { log(`  música comercial: ${err.message}`); _musica = []; }
  }
  if (!_musica.length) return null;
  let n = 0; for (const ch of semilla) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  return _musica[n % _musica.length];
}
async function crearCarrusel(v, cuando) {
  const mediaItems = [];
  for (const l of v.laminas) {
    const buf = await readFile(l);
    const pre = await z("POST", "/media/presign", { filename: path.basename(l), contentType: "image/jpeg", size: buf.length });
    const put = await fetch(pre.uploadUrl, { method: "PUT", headers: { "Content-Type": "image/jpeg" }, body: buf });
    if (!put.ok) throw new Error(`subida de ${path.basename(l)}: ${put.status}`);
    mediaItems.push({ type: "image", url: pre.publicUrl });
  }
  const body = {
    content: v.titulo, mediaItems, platforms: [{ platform: "tiktok", accountId: CUENTAS.tiktok }],
    tiktokSettings: {
      privacy_level: "PUBLIC_TO_EVERYONE", allow_comment: true, media_type: "photo", photo_cover_index: 0,
      description: v.texto, auto_add_music: true, content_preview_confirmed: true, express_consent_given: true,
    },
  };
  const cancion = v.cancion || await musicaCarrusel(v.id);
  if (cancion) body.tiktokSettings.musicSoundInfo = { musicSoundId: cancion };
  if (cuando === "ahora") body.publishNow = true;
  else { body.scheduledFor = `${cuando}:00`; body.timezone = "America/Bogota"; }
  const r = await z("POST", "/posts", body, { "Idempotency-Key": `tiktok-carrusel-${v.id}-${cuando}` });
  return r.post;
}

/** Programa en TikTok los carruseles de hoy cuya hora cae en la ventana (el del corto de John de esa franja). */
async function carruselesTikTok(e, ahora) {
  if (!REDES.includes("tiktok")) return;
  const hoy = fechaBogota(ahora);
  const h = JSON.parse(await readFile(HISTORIAL, "utf8"));
  for (const c of CARRUSELES) {
    if (hoy < c.desde) continue;
    const horas = (horaFranja(hoy, c.hora) - ahora) / 3600e3;
    // Ventana de 4 h, como el archivo de YouTube: la corrida de las 17:47 ya deja programado el de las 20:45.
    if (horas > VENTANA_ARCHIVO || horas < -TARDE) continue;
    // Uno por franja y por día: si el de hoy ya salió (o quedó programado), no se le suma otro
    if (Object.entries(e.posts.tiktok).some(([k, p]) => k.startsWith("carrusel:") && p?.franja === `carrusel ${c.hora}` && hecho(e, "tiktok", k) && (String(p.cuando).startsWith(hoy) || (p.en && fechaBogota(new Date(p.en)) === hoy)))) continue;
    let lista = null;
    if (c.lista) try { lista = JSON.parse(await readFile(c.lista, "utf8")); } catch { /* sin lista: el del corto */ }
    const salio = (id) => hecho(e, "tiktok", `carrusel:${id}`);
    const candidatos = opcionesCarrusel(lista, c.parte, hoy, salio).map((id) => ({ id, deLista: true }));
    const corto = h.find((x) => x.narrador === D.narrador && esDelDia(x, hoy) && x.franja === c.corto && x.publicado !== true);
    if (corto && !salio(corto.id) && !candidatos.some((x) => x.id === corto.id)) candidatos.push({ id: corto.id }); // el último recurso
    const cuando = horas < 0 ? "ahora" : `${hoy}T${c.hora}`;
    for (const { id, deLista } of candidatos) {
      log(`${c.hora} carrusel TT → ${id}`);
      let v;
      try { v = await prepararCarrusel(id, deLista ? `${hoy}T${c.hora}` : ""); } catch (err) {
        log(`  TT ✘ carrusel ${id}: ${err.message}`);
        await resumen(`- TT ✘ carrusel ${id}: ${err.message}`);
        if (/^no está el carrusel en Drive/.test(err.message)) continue; // sin láminas: el que sigue
        break; // otra falla (Drive caído, texto): se intenta en la próxima corrida
      }
      try {
        const post = await crearCarrusel(v, cuando);
        e.posts.tiktok[`carrusel:${id}`] = { postId: post?._id, franja: `carrusel ${c.hora}`, cuando, estado: post?.status, url: entrada(post, "tiktok").platformPostUrl || "", en: ahora.toISOString() };
        log(`  TT ✔ carrusel ${cuando === "ahora" ? "publicado ya" : `programado para las ${c.hora}`}: ${id} (${v.laminas.length} fotos, ${post?.status})`);
        await resumen(`- TT ✔ carrusel ${c.hora} ${id} (${post?.status})`);
      } catch (err) {
        log(`  TT ✘ carrusel ${id}: ${err.message}`);
        await resumen(`- TT ✘ carrusel ${id}: ${err.message}`);
      }
      break; // uno por franja: si la publicación falló, no se prueba con otro (podría haber quedado creada)
    }
  }
}

// ---------- archivo de YouTube ----------
const ARCHIVO = "ig-john/1-marcas-colombia"; // los documentales que ya salieron en TikTok (los mismos del archivo de IG)
const FRANJA_ARCHIVO = "21:30";
const VENTANA_ARCHIVO = 4; // horas: la última corrida del día (17:47) ya lo deja programado
// Los que pasaron de 17.000 vistas en TikTok (5-dic), primero; igual que en Instagram.
const PRIORIDAD = ["carrefour-contra-exito", "bancolombia-sura", "oxxo-femsa", "avianca-abra", "falabella-compra-corona",
  "coca-cola-femsa", "cencosud-makro", "claro-carlos-slim", "primax-uno-corp"];
// No van: resultados de una empresa que la gente no usa (Tecnoglass), una norma que puede haber cambiado (IVA de Shein y
// Temu), el Presto viejo (sale la versión nueva) y las noticias (Buffett, Vivienda Milagro).
const EXCLUIR = ["tecnoglass-aranceles", "shein-temu-iva", "presto-rescate"];

/** [{ id, ig?: "NNN-...mp4" }] en orden: PRIORIDAD, cortos de TikTok que no están en ig-john, el resto, formatos viejos al final. */
async function listaArchivoYT() {
  const nombres = rclone("lsf", `drive:${ARCHIVO}/`, "--files-only", "--include", "*.mp4").split("\n")
    .filter((n) => /^\d{3}-/.test(n) && !EXCLUIR.some((x) => n.includes(x)));
  const idDe = (n) => n.replace(/^\d{3}-/, "").replace(/-john-[a-z]+\.mp4$/, "");
  const viejo = (n) => (/-john-(mixto|tablero)\.mp4$/.test(n) ? 1 : 0);
  const p = (n) => { const i = PRIORIDAD.findIndex((x) => n.includes(x)); return i < 0 ? PRIORIDAD.length : i; };
  nombres.sort((a, b) => p(a) - p(b) || viejo(a) - viejo(b) || a.localeCompare(b));
  const enIg = new Set(nombres.map(idDe));
  const h = JSON.parse(await readFile(HISTORIAL, "utf8"));
  const extra = h.filter((x) => x.narrador === "john" && x.categoria === "marcas-colombia" && x.tipo !== "noticia"
    && x.id >= "2026-12-02" && (x.id < INICIO || x.publicado === true) && !enIg.has(x.id) && !EXCLUIR.some((s) => x.id.includes(s)))
    .map((x) => ({ id: x.id }));
  const top = nombres.filter((n) => p(n) < PRIORIDAD.length), resto = nombres.filter((n) => p(n) >= PRIORIDAD.length);
  return [...top.map((n) => ({ id: idDe(n), ig: n })), ...extra, ...resto.map((n) => ({ id: idDe(n), ig: n }))];
}

/** Video, texto (el de Instagram) y título de un documental del archivo de ig-john. */
async function prepararIg(it) {
  const nnn = it.ig.slice(0, 3);
  const nombres = rclone("lsf", `drive:${ARCHIVO}/`, "--files-only", "--include", `${nnn}-*`).split("\n").filter(Boolean);
  const txt = nombres.find((x) => x.endsWith(".instagram.txt"));
  if (!txt) throw new Error(`falta el texto ${nnn}-*.instagram.txt en ${ARCHIVO}`);
  const texto = (await readFile(await bajar(`${ARCHIVO}/${txt}`), "utf8")).trim();
  let titulo = "";
  try { const g = JSON.parse(await readFile(`guiones/${it.id}.json`, "utf8")); titulo = (g.youtube?.titulo || g.portada?.texto || "").replace(/\[\[|\]\]/g, "").replace(/\s+/g, " ").trim(); } catch {}
  // Las portadas viejas a veces son una etiqueta sin la marca ("Cero créditos"): entonces va la primera frase del texto.
  if (!/[¿?]| contra /.test(titulo)) titulo = texto.split("\n")[0].split(/(?<=[?.!])\s/)[0];
  return { id: it.id, video: await bajar(`${ARCHIVO}/${it.ig}`), nombre: it.ig, texto, titulo: titulo.slice(0, 100) };
}

/** Programa en YouTube el siguiente del archivo para las 21:30 de hoy (uno por día). */
async function archivoYouTube(e, ahora) {
  if (!REDES.includes("youtube") || DUENO !== "john") return; // el archivo de YouTube es de John
  const hoy = fechaBogota(ahora);
  if (hoy < INICIO || (LIMITE && hoy >= LIMITE.desde)) return;
  const cuando = `${hoy}T${FRANJA_ARCHIVO}`;
  if (Object.values(e.posts.youtube).some((r) => r.cuando === cuando || r.franja === `archivo ${hoy}`)) return;
  const horas = (horaFranja(hoy, FRANJA_ARCHIVO) - ahora) / 3600e3;
  if (horas > VENTANA_ARCHIVO || horas < -TARDE) return;
  const lista = (await listaArchivoYT()).filter((it) => !hecho(e, "youtube", it.id));
  if (!lista.length) { log("Archivo de YouTube: no quedan videos."); return; }
  for (const it of lista.slice(0, 3)) {
    log(`${FRANJA_ARCHIVO} archivo YT → ${it.id} (quedan ${lista.length})`);
    try {
      const v = it.ig ? await prepararIg(it) : await preparar(it.id);
      const c = horas < 0 ? "ahora" : cuando;
      const post = await crear(v, c, "youtube");
      e.posts.youtube[it.id] = { postId: post?._id, franja: `archivo ${hoy}`, cuando: c, estado: post?.status, url: entrada(post, "youtube").platformPostUrl || "", en: ahora.toISOString() };
      log(`  YT ✔ ${c === "ahora" ? "publicado ya (llegó tarde)" : `programado para las ${FRANJA_ARCHIVO}`}: ${it.id} "${v.titulo}" (${post?.status})`);
      await resumen(`- YT ✔ archivo ${FRANJA_ARCHIVO} ${it.id} (${post?.status})`);
      return;
    } catch (err) {
      log(`  YT ✘ archivo ${it.id}: ${err.message}`);
      await resumen(`- YT ✘ archivo ${it.id}: ${err.message}`);
      // Si el video o su texto no están en Drive, se salta para siempre y se prueba el siguiente; si falló Zernio, se
      // reintenta en la próxima corrida.
      if (!/no está en Drive|falta /.test(err.message)) return;
      e.posts.youtube[it.id] = { estado: "omitido", motivo: err.message, en: ahora.toISOString() };
    }
  }
}

/**
 * Si el dueño no tiene fijas sus cuentas (Sebas), se buscan en su cuenta de Zernio: tiene que haber una sola de cada red.
 * Una red sin cuenta conectada se quita de REDES (se avisa). Los IDs no son secretos: se imprimen para fijarlos después.
 */
async function resolverCuentas() {
  const faltan = REDES.filter((r) => !CUENTAS[r]);
  if (!faltan.length) return;
  const j = await z("GET", "/accounts");
  const lista = j.accounts || j.data || Object.values(j).filter((x) => x && x.platform);
  for (const red of faltan) {
    const c = lista.filter((a) => a.platform === red && a.isActive !== false);
    if (c.length === 1) {
      CUENTAS[red] = c[0]._id || c[0].id;
      log(`Cuenta de ${red} de ${D.nombre} en Zernio: ${c[0].username || c[0].displayName || ""} (${CUENTAS[red]})`);
    } else {
      log(`  ⚠ ${D.nombre} tiene ${c.length} cuentas de ${red} en Zernio (${c.map((a) => a.username).join(", ") || "ninguna"}): ${red} no se publica (fija ZERNIO_${red.toUpperCase()}_ID)`);
      await resumen(`- ⚠ sin cuenta de ${red} en Zernio (${c.length} encontradas)`);
    }
  }
  REDES = REDES.filter((r) => CUENTAS[r]);
}

async function main() {
  if (!KEY) { log(`Falta ZERNIO_API_KEY (secreto ${D.zernio.secreto}): no se publica nada.`); return; }
  await resolverCuentas();
  if (!REDES.length) { log("Ninguna red con cuenta: no se publica nada."); return; }
  const e = await leerEstado();

  // 28-dic: un post de fotos por fuera del calendario, cuando John lo pide (post-suelto.yml): SUELTO = carpeta con post.json y las fotos
  if (MODO === "suelto") {
    const dir = process.env.SUELTO, p = JSON.parse(await readFile(path.join(dir, "post.json"), "utf8")).tiktok, clave = `suelto:${ITEM}`;
    if (hecho(e, "tiktok", clave)) { log(`  TT: ${clave} ya está en el estado; no lo publico dos veces`); return; }
    const post = await crearCarrusel({ id: ITEM, laminas: p.fotos.map((f) => path.join(dir, path.basename(f))), titulo: p.titulo, texto: p.texto, cancion: p.cancion }, "ahora");
    e.posts.tiktok[clave] = { postId: post?._id, franja: "suelto", cuando: "ahora", estado: post?.status, url: entrada(post, "tiktok").platformPostUrl || "", en: new Date().toISOString() };
    log(`  TT ${post?.status === "published" ? "✔" : "→"} ${clave} ${post?.status} ${e.posts.tiktok[clave].url}`);
    await guardarEstado(e);
    if (post?.status === "failed") throw new Error(`TikTok: ${JSON.stringify(entrada(post, "tiktok")).slice(0, 300)}`);
    return;
  }

  if (MODO === "carrusel") {
    for (const id of ITEM.split(",").map((x) => x.trim().replace(/^carrusel:/, "")).filter(Boolean)) {
      if (hecho(e, "tiktok", `carrusel:${id}`)) { log(`  TT: carrusel:${id} ya está en el estado; no lo publico dos veces`); continue; }
      const v = await prepararCarrusel(id);
      log(`CARRUSEL TT ${id}: ${v.laminas.length} fotos, título "${v.titulo}", texto de ${v.texto.length} caracteres`);
      const post = await crearCarrusel(v, "ahora");
      e.posts.tiktok[v.clave] = { postId: post?._id, franja: "carrusel manual", cuando: "ahora", estado: post?.status, url: entrada(post, "tiktok").platformPostUrl || "", en: new Date().toISOString() };
      log(`  TT ${post?.status === "published" ? "✔" : "→"} carrusel ${id} ${post?.status} ${e.posts.tiktok[v.clave].url}`);
      await guardarEstado(e);
    }
    return;
  }

  if (MODO !== "programado") {
    if (!ITEM) throw new Error("Falta ITEM (id del guion)");
    // "archivo:<id>" toma el video y el texto de ig-john (como el archivo de YouTube de las 21:30).
    const deArchivo = ITEM.startsWith("archivo:") ? (await listaArchivoYT()).find((it) => it.id === ITEM.slice(8)) : null;
    if (ITEM.startsWith("archivo:") && !deArchivo) throw new Error(`${ITEM} no está en el archivo de YouTube`);
    const v = deArchivo ? (deArchivo.ig ? await prepararIg(deArchivo) : await preparar(deArchivo.id)) : await preparar(ITEM);
    const clave = deArchivo?.id || ITEM;
    log(`${MODO.toUpperCase()} ${ITEM}: ${v.nombre}, texto de ${v.texto.length} caracteres, título de YouTube "${v.titulo}"`);
    for (const red of REDES) {
      if (MODO === "ensayo") {
        const post = await crear(v, "borrador", red);
        log(`  ${SIGLA[red]} ✔ borrador ${post?._id} creado en Zernio (no llega a la red)`);
        await z("DELETE", `/posts/${post._id}`).then(() => log("  borrador borrado")).catch((err) => log(`  (no se pudo borrar el borrador: ${err.message})`));
        continue;
      }
      if (hecho(e, red, clave)) { log(`  ${SIGLA[red]}: ${clave} ya está en el estado; no lo publico dos veces`); continue; }
      const post = await crear(v, "ahora", red);
      e.posts[red][clave] = { postId: post?._id, cuando: "ahora", estado: post?.status, url: entrada(post, red).platformPostUrl || "", en: new Date().toISOString() };
      log(`  ${SIGLA[red]} ${post?.status === "published" ? "✔" : "→"} ${clave} ${post?.status} ${e.posts[red][clave].url}`);
    }
    return MODO === "ahora" && guardarEstado(e);
  }

  const ahora = new Date();
  await revisar(e);
  await avisarHuecos(e, ahora);
  await archivoYouTube(e, ahora);
  await carruselesTikTok(e, ahora);
  const pend = await cortosDeHoy(e, ahora);
  log(pend.length ? `Pendientes de hoy: ${pend.map((p) => `${p.franja} ${p.id} (${p.faltan.join("+")})`).join(", ")}` : "Nada pendiente hoy.");
  let atrasadas = 0;
  for (const p of pend) {
    const horas = (p.t - ahora) / 3600e3;
    if (horas > VENTANA) continue; // todavía falta: lo programa una corrida más cercana
    if (horas < -TARDE) {
      for (const red of p.faltan) {
        e.posts[red][p.id] = { estado: "omitido", motivo: `la franja ${p.franja} pasó hace más de ${TARDE} h`, en: ahora.toISOString() };
        log(`  ${SIGLA[red]} ✘ omitido ${p.id}: la franja ${p.franja} pasó hace más de ${TARDE} h (súbelo a mano si quieres)`);
        await resumen(`- ${SIGLA[red]} ✘ omitido ${p.id} (${p.franja})`);
      }
      continue;
    }
    if (horas < 0 && atrasadas++ > 0) continue; // una atrasada por corrida, para no amontonarlas
    log(`${p.franja} → ${p.id}`);
    let v;
    try { v = await preparar(p.id); }
    catch (err) { log(`  ✘ ${p.id}: ${err.message}`); await resumen(`- ✘ ${p.id}: ${err.message}`); continue; }
    const cuando = horas < 0 ? "ahora" : p.cuando;
    for (const red of p.faltan) {
      try {
        const post = await crear(v, cuando, red);
        e.posts[red][p.id] = { postId: post?._id, franja: p.franja, cuando, estado: post?.status, url: entrada(post, red).platformPostUrl || "", en: ahora.toISOString() };
        log(`  ${SIGLA[red]} ✔ ${cuando === "ahora" ? "publicado ya (llegó tarde)" : `programado para las ${p.franja}`}: ${p.id} (${post?.status})`);
        await resumen(`- ${SIGLA[red]} ✔ ${p.franja} ${p.id} (${post?.status})`);
      } catch (err) {
        log(`  ${SIGLA[red]} ✘ ${p.id}: ${err.message}`);
        await resumen(`- ${SIGLA[red]} ✘ ${p.id}: ${err.message}`);
      }
    }
  }
  await guardarEstado(e);
}

main()
  .catch((err) => { console.error(`✘ ${err.message}`); process.exitCode = 1; })
  .finally(() => existsSync(TMP) && rm(TMP, { recursive: true, force: true }));
