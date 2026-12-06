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
 *
 * Modos (variable MODO):
 *   programado  lo de arriba
 *   ensayo      sube el video del ITEM y crea los posts como BORRADOR en Zernio (no llegan a las redes) y los borra
 *   ahora       publica ya el ITEM (id del guion) y lo anota en el estado
 * REDES: "tiktok,youtube" (por defecto) | "tiktok" | "youtube".   Estado: publicar/estado-tiktok.json. Nunca imprime la clave.
 *
 * Uso: node pipeline/publicar-tiktok.mjs
 */
import { readFile, writeFile, mkdir, appendFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import path from "node:path";

const API = "https://zernio.com/api/v1";
const KEY = process.env.ZERNIO_API_KEY || "";
const CUENTAS = {
  tiktok: process.env.ZERNIO_TIKTOK_ID || "6b14a9272b679400eb148bc6", // @johnjrodriguez_ (conectada el 5-dic-2026)
  youtube: process.env.ZERNIO_YOUTUBE_ID || "6b14a9667892f7a2b48259aa", // canal johnrodriguez1433 (conectado el 5-dic-2026)
};
const SIGLA = { tiktok: "TT", youtube: "YT" };
const MODO = process.env.MODO || "programado";
const ITEM = (process.env.ITEM || "").trim().replace(/^corto:/, "");
const REDES = (process.env.REDES || "tiktok,youtube").split(",").map((s) => s.trim()).filter((r) => CUENTAS[r]);
const ESTADO = "publicar/estado-tiktok.json";
const HISTORIAL = "temas/historial.json";
const TMP = "tmp-zernio";
const INICIO = "2026-12-06"; // antes de esta fecha John subía TikTok a mano y no había YouTube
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
  let rutas = rclone("lsf", `drive:${fecha}/`, "--files-only", "--include", `${id}-john*`).split("\n").filter(Boolean).map((n) => `${fecha}/${n}`);
  if (!rutas.some((x) => x.endsWith(".mp4")))
    rutas = rclone("lsf", "drive:", "-R", "--files-only", "--filter", "- ig-john/**", "--filter", `+ ${id}-john*`, "--filter", "- **").split("\n").filter(Boolean);
  const mp4 = rutas.find((x) => x.endsWith(".mp4"));
  const txt = rutas.find((x) => x.endsWith(".descripcion.txt"));
  if (!mp4 || !txt) throw new Error(`no está en Drive (${id}-john*.mp4 y .descripcion.txt)`);
  const desc = await readFile(await bajar(txt), "utf8");
  const m = desc.match(/===== TIKTOK[^\n]*=====\n([\s\S]*?)\n\(\d[\d.]* caracteres de [^\n]*\)/);
  if (!m) throw new Error(`${txt} no tiene la sección TIKTOK`);
  const texto = m[1].trim();
  // Título de YouTube: la pregunta de la portada ("¿Quién es el dueño de X?"), que es lo que la gente busca.
  let titulo = "";
  try {
    const g = JSON.parse(await readFile(`guiones/${id}.json`, "utf8"));
    titulo = (g.portada?.texto || "").replace(/\[\[|\]\]/g, "").trim();
  } catch {}
  if (!titulo) titulo = texto.split("\n")[0].split(/(?<=[?.!])\s/)[0];
  return { id, video: await bajar(mp4), nombre: path.basename(mp4), texto, titulo: titulo.slice(0, 100) };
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
  const url = await subir(v);
  const body = { content: v.texto, mediaItems: [{ type: "video", url }], platforms: [{ platform: red, accountId: CUENTAS[red] }] };
  if (red === "tiktok") body.tiktokSettings = {
    privacy_level: "PUBLIC_TO_EVERYONE",
    allow_comment: true, allow_duet: true, allow_stitch: true,
    content_preview_confirmed: true, express_consent_given: true,
    video_cover_timestamp_ms: PORTADA_MS,
  };
  // Vertical y de menos de 3 min: YouTube lo clasifica como Short solo. La voz clonada de John no requiere la
  // etiqueta de contenido sintético (YouTube exime "clonar tu propia voz para voz en off").
  if (red === "youtube") body.platforms[0].platformSpecificData = { title: v.titulo, visibility: "public", madeForKids: false, containsSyntheticMedia: false, categoryId: "27" };
  if (cuando === "borrador") body.isDraft = true;
  else if (cuando === "ahora") body.publishNow = true;
  else { body.scheduledFor = `${cuando}:00`; body.timezone = "America/Bogota"; }
  // Misma llave en los reintentos del mismo video, red y hora: Zernio no lo duplica.
  const llave = cuando === "borrador" ? randomUUID() : `${red}-${v.id}-${cuando}`;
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
async function cortosDeHoy(e, ahora) {
  const hoy = fechaBogota(ahora);
  if (hoy < INICIO) return [];
  const h = JSON.parse(await readFile(HISTORIAL, "utf8"));
  return h
    .filter((x) => x.narrador === "john" && x.categoria === "marcas-colombia" && x.id.startsWith(hoy) && /^\d\d:\d\d$/.test(x.franja || "") && x.publicado !== true)
    .map((x) => ({ id: x.id, franja: x.franja, t: horaFranja(hoy, x.franja), cuando: `${hoy}T${x.franja}`, faltan: REDES.filter((r) => !hecho(e, r, x.id)) }))
    .filter((x) => x.faltan.length)
    .sort((a, b) => a.t - b.t);
}

// Las 5 franjas fijas del día. Si a una le faltan menos de VENTANA horas y no tiene corto en el historial, se avisa una vez
// ("⚠ sin video"), para que John sepa que ese día no salen 5. (12:30 puede ser la noticia, y su corto pasa a 14:30.)
const FRANJAS = ["07:30", "10:30", "12:30", "16:30", "19:30"];
async function avisarHuecos(e, ahora) {
  const hoy = fechaBogota(ahora);
  if (hoy < INICIO) return;
  const h = JSON.parse(await readFile(HISTORIAL, "utf8"));
  const deHoy = h.filter((x) => x.narrador === "john" && x.categoria === "marcas-colombia" && x.id.startsWith(hoy));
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

async function main() {
  if (!KEY) { log("Falta ZERNIO_API_KEY (secreto ZERNIO_API_KEY_JOHN): no se publica nada."); return; }
  const e = await leerEstado();

  if (MODO !== "programado") {
    if (!ITEM) throw new Error("Falta ITEM (id del guion)");
    const v = await preparar(ITEM);
    log(`${MODO.toUpperCase()} ${ITEM}: ${v.nombre}, texto de ${v.texto.length} caracteres, título de YouTube "${v.titulo}"`);
    for (const red of REDES) {
      if (MODO === "ensayo") {
        const post = await crear(v, "borrador", red);
        log(`  ${SIGLA[red]} ✔ borrador ${post?._id} creado en Zernio (no llega a la red)`);
        await z("DELETE", `/posts/${post._id}`).then(() => log("  borrador borrado")).catch((err) => log(`  (no se pudo borrar el borrador: ${err.message})`));
        continue;
      }
      if (hecho(e, red, ITEM)) { log(`  ${SIGLA[red]}: ${ITEM} ya está en el estado; no lo publico dos veces`); continue; }
      const post = await crear(v, "ahora", red);
      e.posts[red][ITEM] = { postId: post?._id, cuando: "ahora", estado: post?.status, url: entrada(post, red).platformPostUrl || "", en: new Date().toISOString() };
      log(`  ${SIGLA[red]} ${post?.status === "published" ? "✔" : "→"} ${ITEM} ${post?.status} ${e.posts[red][ITEM].url}`);
    }
    return MODO === "ahora" && guardarEstado(e);
  }

  const ahora = new Date();
  await revisar(e);
  await avisarHuecos(e, ahora);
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
