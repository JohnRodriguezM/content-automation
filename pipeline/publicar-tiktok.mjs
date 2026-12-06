/**
 * Publica los cortos de John en TikTok (@johnjrodriguez_) con Zernio, desde Google Drive. Sin dependencias: Node 20 + rclone.
 *
 * Calendario: el de temas/historial.json (franjas 07:30, 10:30, 12:30, 14:30, 16:30 y 19:30 de Bogotá, desde el 6-dic).
 * Cada corrida (cada hora) programa en Zernio, a su hora exacta, los cortos de hoy cuya franja cae en las próximas
 * VENTANA horas y que ya están en Drive; así un render corregido a última hora todavía alcanza a entrar. Zernio los
 * publica a la hora. Si una franja ya pasó (la corrida llegó tarde), sale una sola por corrida para no amontonarlas, y
 * si pasó hace más de TARDE horas se omite y se avisa. También revisa el estado de lo programado.
 *
 * Modos (variable MODO):
 *   programado  lo de arriba
 *   ensayo      sube el video del ITEM y crea el post como BORRADOR en Zernio (no llega a TikTok) y lo borra
 *   ahora       publica ya el ITEM (id del guion) y lo anota en el estado
 * Estado: publicar/estado-tiktok.json. Nunca imprime la clave.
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
const CUENTA = process.env.ZERNIO_TIKTOK_ID || "6b14a9272b679400eb148bc6"; // @johnjrodriguez_ (conectada el 5-dic-2026)
const MODO = process.env.MODO || "programado";
const ITEM = (process.env.ITEM || "").trim().replace(/^corto:/, "");
const ESTADO = "publicar/estado-tiktok.json";
const HISTORIAL = "temas/historial.json";
const TMP = "tmp-tiktok";
const INICIO = "2026-12-06"; // antes de esta fecha John subía TikTok a mano
const VENTANA = 2.5; // horas hacia adelante que se programan en cada corrida
const TARDE = 3; // horas de atraso después de las cuales una franja ya no se publica sola
const PORTADA_MS = 1200; // cuadro del video que TikTok usa de portada (el título ya está sobre la foto)

const log = (...a) => console.log(...a);
const resumen = async (t) => process.env.GITHUB_STEP_SUMMARY && appendFile(process.env.GITHUB_STEP_SUMMARY, t + "\n");
const fechaBogota = (d = new Date()) => new Date(d.getTime() - 5 * 3600e3).toISOString().slice(0, 10);
const horaFranja = (fecha, hora) => new Date(`${fecha}T${hora}:00-05:00`);

// ---------- estado ----------
async function leerEstado() {
  return existsSync(ESTADO) ? JSON.parse(await readFile(ESTADO, "utf8")) : { posts: {} };
}
async function guardarEstado(e) {
  await mkdir(path.dirname(ESTADO), { recursive: true });
  await writeFile(ESTADO, JSON.stringify(e, null, 2) + "\n");
}

// ---------- Drive ----------
const rclone = (...args) => execFileSync("rclone", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
async function bajar(ruta) {
  await mkdir(TMP, { recursive: true });
  const dst = path.join(TMP, path.basename(ruta));
  rclone("copyto", `drive:${ruta}`, dst);
  return dst;
}

/** Video y texto de TikTok de un corto (carpeta de su fecha; si se movió, en todo Drive menos ig-john). */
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
  return { id, video: await bajar(mp4), nombre: path.basename(mp4), texto: m[1].trim() };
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
  const buf = await readFile(v.video);
  const pre = await z("POST", "/media/presign", { filename: v.nombre, contentType: "video/mp4", size: buf.length });
  const put = await fetch(pre.uploadUrl, { method: "PUT", headers: { "Content-Type": "video/mp4" }, body: buf });
  if (!put.ok) throw new Error(`subida del video: ${put.status}`);
  return pre.publicUrl;
}

/** Crea el post. cuando = "AAAA-MM-DDTHH:MM" (Bogotá) | "ahora" | "borrador". */
async function crear(v, cuando) {
  const url = await subir(v);
  const body = {
    content: v.texto,
    mediaItems: [{ type: "video", url }],
    platforms: [{ platform: "tiktok", accountId: CUENTA }],
    tiktokSettings: {
      privacy_level: "PUBLIC_TO_EVERYONE",
      allow_comment: true, allow_duet: true, allow_stitch: true,
      content_preview_confirmed: true, express_consent_given: true,
      video_cover_timestamp_ms: PORTADA_MS,
    },
  };
  if (cuando === "borrador") body.isDraft = true;
  else if (cuando === "ahora") body.publishNow = true;
  else { body.scheduledFor = `${cuando}:00`; body.timezone = "America/Bogota"; }
  // Misma llave en los reintentos del mismo video y hora: Zernio no lo duplica.
  const llave = cuando === "borrador" ? randomUUID() : `tiktok-${v.id}-${cuando}`;
  const r = await z("POST", "/posts", body, { "Idempotency-Key": llave });
  return r.post;
}

const urlDe = (post) => post?.platforms?.find((p) => p.platform === "tiktok")?.platformPostUrl || "";
const errorDe = (post) => post?.platforms?.find((p) => p.platform === "tiktok")?.errorMessage || post?.platforms?.[0]?.error || "";

// ---------- main ----------
async function cortosDeHoy(e, ahora) {
  const hoy = fechaBogota(ahora);
  if (hoy < INICIO) return [];
  const h = JSON.parse(await readFile(HISTORIAL, "utf8"));
  return h
    .filter((x) => x.narrador === "john" && x.categoria === "marcas-colombia" && x.id.startsWith(hoy) && /^\d\d:\d\d$/.test(x.franja || "") && x.publicado !== true)
    .map((x) => ({ id: x.id, franja: x.franja, t: horaFranja(hoy, x.franja), cuando: `${hoy}T${x.franja}` }))
    .filter((x) => !e.posts[x.id])
    .sort((a, b) => a.t - b.t);
}

async function revisar(e) {
  for (const [id, r] of Object.entries(e.posts)) {
    if (!r.postId || ["published", "failed", "omitido"].includes(r.estado)) continue;
    try {
      const { post } = await z("GET", `/posts/${r.postId}`);
      if (!post) continue;
      r.estado = post.status;
      if (post.status === "published") { r.url = urlDe(post); log(`  TT ✔ ${id} publicado ${r.url}`); await resumen(`- TT ✔ ${id} ${r.url}`); }
      if (post.status === "failed" || post.status === "partial" || post.status === "cancelled") {
        r.error = errorDe(post) || post.status;
        log(`  TT ✘ ${id}: ${r.error}`);
        await resumen(`- TT ✘ ${id}: ${r.error}`);
      }
    } catch (err) { log(`  (no se pudo revisar ${id}: ${err.message})`); }
  }
}

async function main() {
  if (!KEY) { log("Falta ZERNIO_API_KEY (secreto ZERNIO_API_KEY_JOHN): no se publica nada."); return; }
  const e = await leerEstado();

  if (MODO !== "programado") {
    if (!ITEM) throw new Error("Falta ITEM (id del guion)");
    const v = await preparar(ITEM);
    log(`${MODO.toUpperCase()} ${ITEM}: ${v.nombre}, texto de ${v.texto.length} caracteres`);
    if (MODO === "ensayo") {
      const post = await crear(v, "borrador");
      log(`  TT ✔ borrador ${post?._id} creado en Zernio (no llega a TikTok)`);
      await z("DELETE", `/posts/${post._id}`).then(() => log("  borrador borrado")).catch((err) => log(`  (no se pudo borrar el borrador: ${err.message})`));
      return;
    }
    if (e.posts[ITEM]?.postId) throw new Error(`${ITEM} ya está en el estado; no lo publico dos veces`);
    const post = await crear(v, "ahora");
    e.posts[ITEM] = { postId: post?._id, cuando: "ahora", estado: post?.status, url: urlDe(post), en: new Date().toISOString() };
    log(`  TT ${post?.status === "published" ? "✔" : "→"} ${ITEM} ${post?.status} ${urlDe(post)}`);
    return guardarEstado(e);
  }

  const ahora = new Date();
  await revisar(e);
  const pend = await cortosDeHoy(e, ahora);
  log(pend.length ? `Pendientes de hoy: ${pend.map((p) => `${p.franja} ${p.id}`).join(", ")}` : "Nada pendiente hoy.");
  let atrasadas = 0;
  for (const p of pend) {
    const horas = (p.t - ahora) / 3600e3;
    if (horas > VENTANA) continue; // todavía falta: lo programa una corrida más cercana
    if (horas < -TARDE) {
      e.posts[p.id] = { estado: "omitido", motivo: `la franja ${p.franja} pasó hace más de ${TARDE} h`, en: ahora.toISOString() };
      log(`  TT ✘ omitido ${p.id}: la franja ${p.franja} pasó hace más de ${TARDE} h (súbelo a mano si quieres)`);
      await resumen(`- TT ✘ omitido ${p.id} (${p.franja})`);
      continue;
    }
    if (horas < 0 && atrasadas++ > 0) continue; // una atrasada por corrida, para no amontonarlas
    log(`${p.franja} → ${p.id}`);
    try {
      const v = await preparar(p.id);
      const cuando = horas < 0 ? "ahora" : p.cuando;
      const post = await crear(v, cuando);
      e.posts[p.id] = { postId: post?._id, franja: p.franja, cuando, estado: post?.status, url: urlDe(post), en: ahora.toISOString() };
      log(`  TT ✔ ${cuando === "ahora" ? "publicado ya (llegó tarde)" : `programado para las ${p.franja}`}: ${p.id} (${post?.status})`);
      await resumen(`- TT ✔ ${p.franja} ${p.id} (${post?.status})`);
    } catch (err) {
      const r = (e.posts[p.id + ":intentos"] ||= { n: 0 });
      r.n++;
      log(`  TT ✘ ${p.id} intento ${r.n}: ${err.message}`);
      await resumen(`- TT ✘ ${p.id}: ${err.message}`);
    }
  }
  await guardarEstado(e);
}

main()
  .catch((err) => { console.error(`✘ ${err.message}`); process.exitCode = 1; })
  .finally(() => existsSync(TMP) && rm(TMP, { recursive: true, force: true }));
