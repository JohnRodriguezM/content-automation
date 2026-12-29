/**
 * Métricas por video para las tareas programadas "Parte 2 de los hits · John" y "Revisión semanal · John".
 * TikTok y YouTube con Zernio; Instagram y Facebook con la API de Meta (lo que salió por el publicador, publicar/estado-john.json).
 *
 * Modos (variable MODO):
 *   hits    videos de TikTok, YouTube, Instagram y Facebook publicados hace menos de HORAS (36) horas. Una línea por video:
 *             VIDEO {...}  y, si pasa de UMBRAL (10.000) vistas, también  HIT {...}
 *           Cada línea trae el guion (id, o "" si no se reconoce), su franja y tipo, y `parte2`: el id del guion que ya es
 *           su continuación (historial con "parte_de" = ese guion), o "" si todavía no tiene.
 *   semana  todos los videos de los últimos DIAS (14) días en las 4 redes:  VIDEO {...}, y los seguidores de cada cuenta:
 *           CUENTA {...}. Las métricas que una red no da salen como null.
 * Desde el 22-dic las filas de TikTok traen lo que decide si un video pega: `seg2` y `seg3` (% de la gente que sigue en los segundos 2 y
 * 3), `nuevos` (% de quienes lo vieron que nunca habían visto la cuenta), `parati` (% que llegó por el feed Para ti), `co` (% de
 * Colombia) y `quitado` (TikTok o alguien lo quitó). Lo que Zernio da por publicado y nunca quedó público sale como  ALERTA {...}.
 *   textos  (22-dic) lo mismo que semana, pero cada fila de TikTok, YouTube e Instagram trae `texto` (la descripción completa que se
 *           publicó) y en TikTok `busqueda` (% que llegó por el buscador): para saber qué descripciones y hashtags rinden.
 * Nunca imprime claves ni nombres de usuario. Sin dependencias: Node 20.
 */
import { readFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { franjaSeguir } from "./agenda.mjs";
import { indiceGuiones } from "./contexto.mjs";

const API = "https://zernio.com/api/v1";
const KEY = process.env.ZERNIO_API_KEY || "";
const CUENTAS = { tiktok: "6b14a9272b679400eb148bc6", youtube: "6b14a9667892f7a2b48259aa" };
const G = "https://graph.facebook.com/v24.0";
const PAGE_ID = "1410419578829120";
const IG_ID = "17841400545777008";
const META = process.env.META_TOKEN || "";
const MODO = process.env.MODO || "hits";
const HORAS = Number(process.env.HORAS || 36);
const UMBRAL = Number(process.env.UMBRAL || 10000);
const DIAS = Number(process.env.DIAS || 14);

const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
const bogota = (iso) => (iso ? new Date(new Date(iso).getTime() - 5 * 3600e3).toISOString().slice(0, 16).replace("T", " ") : "");
const fechaUTC = (d) => d.toISOString().slice(0, 10);

async function z(ruta, intento = 0) {
  await espera(700); // Zernio limita las lecturas seguidas
  const res = await fetch(`${API}${ruta}`, { headers: { Authorization: `Bearer ${KEY}` } });
  const t = await res.text();
  let j = {};
  try { j = JSON.parse(t); } catch {}
  if (res.status === 429 && intento < 6) {
    await espera((Number((t.match(/after (\d+) second/) || [])[1] || 15) + 1) * 1000);
    return z(ruta, intento + 1);
  }
  if (res.status === 202 && intento < 3) { await espera(5000); return z(ruta, intento + 1); } // sincronizando
  if (!res.ok) throw new Error(`GET ${ruta.split("?")[0]}: ${res.status} ${j.error || j.message || t.slice(0, 150)}`);
  return j;
}

async function meta(ruta, params = {}, token = META) {
  const u = new URL(`${G}/${ruta}`);
  for (const [k, v] of Object.entries({ ...params, access_token: token })) u.searchParams.set(k, v);
  const j = await (await fetch(u)).json().catch(() => ({}));
  if (j.error) throw new Error(j.error.message);
  return j;
}

// ---------- guiones e historial ----------
const historial = existsSync("temas/historial.json") ? JSON.parse(await readFile("temas/historial.json", "utf8")) : [];
const entrada = new Map(historial.map((x) => [x.id, x]));
const continuacion = new Map(); // id del guion → id de su parte 2 (o 3…)
for (const x of historial) if (x.parte_de) continuacion.set(x.parte_de, x.id);

const guiones = new Map();
for (const f of await readdir("guiones")) {
  if (!f.endsWith(".json")) continue;
  try { guiones.set(f.replace(/\.json$/, ""), JSON.parse(await readFile(`guiones/${f}`, "utf8"))); } catch {}
}
const norm = (s) => String(s || "").replace(/\[\[|\]\]/g, "").replace(/\[[a-z ]+\]\s*/g, "").toLowerCase().replace(/\s+/g, " ").trim();
/** Texto del post → id del guion (para lo que John subió a mano, que no está en el estado del publicador). El mismo índice de los comentarios. */
const guionPorTexto = indiceGuiones();
// Lo que publicó el publicador de TikTok y YouTube: id del video en la red → id del guion.
const porVideo = new Map(), carruseles = new Map();
// Recién publicado, el estado todavía no tiene el enlace: ese se reconoce por la hora programada. Antes se adivinaba por el texto, y el 28-dic le
// puso el guion de Avianca a Olímpica contra Ara parte 2.
const sinEnlace = []; // { red, id, t, franja, carrusel }
if (existsSync("publicar/estado-tiktok.json")) {
  const e = JSON.parse(await readFile("publicar/estado-tiktok.json", "utf8"));
  // Los carruseles van en el estado como "carrusel:<id>": son del mismo guion que su video, pero se miden aparte (formato "carrusel")
  for (const [red, posts] of Object.entries(e.posts || {})) for (const [id, p] of Object.entries(posts)) {
    const v = videoId(p.url), g = id.replace(/^carrusel:/, "");
    if (!v && guiones.has(g) && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(p.cuando || "")) sinEnlace.push({ red, id: g, t: Date.parse(`${p.cuando}:00-05:00`), franja: p.franja, carrusel: g !== id });
    if (v && guiones.has(g)) porVideo.set(v, g);
    if (v && g !== id) carruseles.set(v, p.franja || "carrusel");
  }
}
function videoId(url = "") {
  return (String(url).match(/\/video\/(\d+)/) || String(url).match(/[?&]v=([\w-]{6,})/) || String(url).match(/shorts\/([\w-]{6,})/) || [])[1] || "";
}
function datosGuion(id) {
  const h = entrada.get(id) || {};
  const g = guiones.get(id) || {};
  return {
    guion: id,
    portada: norm(g.portada?.texto).slice(0, 80),
    franja: h.franja || "",
    categoria: h.categoria || "",
    tipo: h.tipo || "",
    cierre: h.cierre || "",
    ...(franjaSeguir(h) ? { seguir: true } : {}), // prueba E13: lleva la franja de seguir después de la respuesta
    parte_de: h.parte_de || "",
    parte2: continuacion.get(id) || "",
  };
}

// ---------- Zernio (TikTok y YouTube) ----------
async function postsZernio(red, desde) {
  // view=full trae la curva de retención y la audiencia de TikTok; si la API devuelve páginas más cortas, se sigue hasta que no haya más
  const vistos = new Map();
  const limite = red === "tiktok" ? 20 : 40;
  for (let page = 1; page <= 40; page++) {
    const j = await z(`/analytics?accountId=${CUENTAS[red]}&fromDate=${fechaUTC(desde)}&sortBy=date&order=desc&limit=${limite}&page=${page}&view=${red === "tiktok" ? "full" : "summary"}`);
    const posts = j.posts || [];
    if (page === 1) console.log(`SYNC ${JSON.stringify({ red, ultima: j.overview?.lastSync || null, total: j.overview?.totalPosts ?? null })}`);
    for (const p of posts) vistos.set(p._id, p);
    if (!posts.length || page >= (j.pagination?.pages || 1)) break;
  }
  const out = [...vistos.values()];
  for (const p of out) if (p.publishedAt && videoId(p.platformPostUrl || p.platforms?.[0]?.platformPostUrl || "")) salidos.push({ red, t: Date.parse(p.publishedAt) });
  return out.filter((p) => p.publishedAt && new Date(p.publishedAt) >= desde && (p.status || "published") === "published");
}
const pct = (x) => (x == null ? null : Math.round(x * 1000) / 10);
/** Lo que el publicador tiene como "published" pero sin enlace público: TikTok no lo dejó pasar (Baloto y Gato Negro, dic-2026). */
const salidos = []; // { red, t }: hora de cada post que sí es público (a veces el estado se queda sin enlace aunque el post exista)
async function alertas(desde) {
  if (!existsSync("publicar/estado-tiktok.json")) return;
  const e = JSON.parse(await readFile("publicar/estado-tiktok.json", "utf8"));
  for (const [red, posts] of Object.entries(e.posts || {})) for (const [id, p] of Object.entries(posts)) {
    if (p?.estado !== "published" || videoId(p.url) || !p.en || new Date(p.en) < desde || Date.now() - Date.parse(p.en) < 6 * 3600e3) continue;
    const t = Date.parse(/^\d{4}-/.test(p.cuando || "") ? `${p.cuando}:00-05:00` : p.en);
    if (salidos.some((x) => x.red === red && Math.abs(x.t - t) < 20 * 60e3)) continue;
    console.log(`ALERTA ${JSON.stringify({ red, guion: id, problema: "Zernio lo da por publicado y no tiene enlace público: revisar en la app", programado: p.cuando || "" })}`);
  }
}
function filaZernio(red, p, ahora) {
  const a = p.analytics || {};
  const url = p.platformPostUrl || p.platforms?.[0]?.platformPostUrl || "";
  const cerca = porVideo.has(videoId(url)) ? [] : sinEnlace.filter((x) => x.red === red && Math.abs(x.t - Date.parse(p.publishedAt)) < 8 * 60e3);
  const suyo = cerca.length === 1 ? cerca[0] : null;
  if (suyo?.carrusel && videoId(url)) carruseles.set(videoId(url), suyo.franja || "carrusel");
  const id = porVideo.get(videoId(url)) || suyo?.id || guionPorTexto(p.content);
  const vistas = a.views ?? null;
  return {
    red,
    post: p._id,
    url: red === "youtube" ? (videoId(url) ? `https://www.youtube.com/watch?v=${videoId(url)}` : url) : url.split("?")[0],
    ...(carruseles.has(videoId(url)) ? { formato: "carrusel", franja_publicacion: carruseles.get(videoId(url)) } : {}),
    publicado: bogota(p.publishedAt),
    horas: Math.round(((ahora - new Date(p.publishedAt)) / 3600e3) * 10) / 10,
    vistas,
    likes: a.likes ?? null,
    comentarios: a.comments ?? null,
    compartidos: a.shares ?? null,
    guardados: a.saves ?? null,
    seguidores: a.follows ?? null,
    seg_por_mil: vistas ? Math.round(((a.follows || 0) / vistas) * 10000) / 10 : null,
    completado: a.completionRate != null ? Math.round(a.completionRate * 1000) / 10 : null,
    promedio_s: a.igReelsAvgWatchTime ? Math.round(a.igReelsAvgWatchTime / 100) / 10 : null,
    duracion_s: a.videoDurationSeconds ? Math.round(a.videoDurationSeconds * 10) / 10 : null,
    ...(red === "tiktok" ? {
      seg2: pct(a.retentionCurve?.["2"]), seg3: pct(a.retentionCurve?.["3"]), nuevos: pct(a.audienceTypes?.newViewer), parati: pct(a.impressionSources?.forYou),
      co: pct(a.audienceCountries?.CO), perfil: a.profileViews ?? null,
      busqueda: pct(a.impressionSources?.search),
      ...(["unavailable", "not_found", "removed"].includes(p.platforms?.[0]?.syncStatus) || p.platforms?.[0]?.errorCode === "post_not_found" ? { quitado: true } : {}),
    } : {}),
    ...(id ? datosGuion(id) : { guion: "", texto: String(p.content || "").slice(0, 80) }),
    ...(MODO === "textos" ? { texto: String(p.content || ""), foto: p.mediaType ? /image|photo|carousel/i.test(p.mediaType) : null } : {}),
  };
}

// ---------- Meta (Instagram y Facebook) ----------
async function metricasMeta(ruta, nombres, token, extra = {}) {
  const out = {};
  try { // una sola llamada con todas las métricas; si alguna no aplica a ese medio, una por una
    const j = await meta(ruta, { metric: nombres.join(","), ...extra }, token);
    for (const d of j.data || []) out[d.name] = d.values?.[0]?.value ?? d.total_value?.value ?? null;
    if (nombres.every((m) => m in out)) return out;
  } catch {}
  for (const m of nombres) {
    if (m in out) continue;
    try {
      const j = await meta(ruta, { metric: m, ...extra }, token);
      out[m] = j.data?.[0]?.values?.[0]?.value ?? j.data?.[0]?.total_value?.value ?? null;
    } catch { out[m] = null; }
  }
  return out;
}
async function filasMeta(desde, ahora) {
  if (!META || !existsSync("publicar/estado-john.json")) return [];
  const e = JSON.parse(await readFile("publicar/estado-john.json", "utf8"));
  const pt = (await meta(PAGE_ID, { fields: "access_token" })).access_token;
  if (process.env.GITHUB_ACTIONS && pt) console.log(`::add-mask::${pt}`);
  let archivo = {};
  try {
    const { execFileSync } = await import("node:child_process");
    for (const n of execFileSync("rclone", ["lsf", "drive:ig-john/1-marcas-colombia/", "--files-only", "--include", "*.mp4"], { encoding: "utf8" }).split("\n"))
      if (/^\d{3}-/.test(n)) archivo[n.slice(0, 3)] = n.replace(/^\d{3}-/, "").replace(/-john-[a-z]+\.mp4$/, "");
  } catch {}
  const filas = [];
  for (const [franja, r] of Object.entries(e.franjas || {})) {
    const item = r.item || "";
    const id = item.startsWith("corto:") ? item.slice(6) : item.startsWith("archivo:") ? archivo[item.slice(8)] || "" : "";
    const base = id && guiones.has(id) ? datosGuion(id) : { guion: id };
    // Desde el 27-dic el archivo también saca videos que nunca salieron en Instagram ("corto:<id>" en la franja de las 21:30)
    const origen = item.startsWith("archivo:") || (item.startsWith("corto:") && franja.endsWith(" 21:30") && franja >= "2026-12-08") ? "archivo" : "corto";
    const fp = /^\d{4}-\d{2}-\d{2} \d\d:\d\d$/.test(franja) ? franja.slice(11) : "manual";
    if (r.ig?.ok && r.ig.en && new Date(r.ig.en) >= desde) {
      const m = await metricasMeta(`${r.ig.id}/insights`, ["views", "reach", "likes", "comments", "shares", "saved", "ig_reels_avg_watch_time"], META);
      filas.push({
        red: "ig", publicado: bogota(r.ig.en), franja_publicacion: fp, origen, horas: Math.round(((ahora - new Date(r.ig.en)) / 3600e3) * 10) / 10,
        vistas: m.views, alcance: m.reach, likes: m.likes, comentarios: m.comments, compartidos: m.shares, guardados: m.saved, seguidores: null,
        promedio_s: m.ig_reels_avg_watch_time != null ? Math.round(m.ig_reels_avg_watch_time / 100) / 10 : null, url: r.ig.permalink || "", ...base,
        ...(MODO === "textos" ? { texto: (await meta(r.ig.id, { fields: "caption" }).catch(() => ({}))).caption || "" } : {}),
      });
    }
    if (MODO !== "textos" && r.fb?.ok && r.fb.en && new Date(r.fb.en) >= desde) {
      const m = await metricasMeta(`${r.fb.id}/video_insights`, ["blue_reels_play_count", "post_impressions_unique", "post_video_avg_time_watched"], pt, { period: "lifetime" });
      filas.push({
        red: "fb", publicado: bogota(r.fb.en), franja_publicacion: fp, origen, horas: Math.round(((ahora - new Date(r.fb.en)) / 3600e3) * 10) / 10,
        vistas: m.blue_reels_play_count, alcance: m.post_impressions_unique, seguidores: null,
        promedio_s: m.post_video_avg_time_watched != null ? Math.round(m.post_video_avg_time_watched / 100) / 10 : null, url: r.fb.permalink || "", ...base,
      });
    }
  }
  return filas;
}

async function cuentas() {
  const out = [];
  try {
    const j = await z(`/accounts/follower-stats?accountIds=${Object.values(CUENTAS).join(",")}`);
    for (const a of j.accounts || []) out.push({ red: a.platform, seguidores: a.currentFollowers ?? null, videos: a.accountStats?.videoCount ?? null, likes_total: a.accountStats?.likesCount ?? null, al: a.lastUpdated || null });
  } catch (e) { out.push({ red: "tiktok/youtube", error: e.message }); }
  if (META) {
    try { const ig = await meta(IG_ID, { fields: "followers_count,media_count" }); out.push({ red: "ig", seguidores: ig.followers_count ?? null, videos: ig.media_count ?? null }); }
    catch (e) { out.push({ red: "ig", error: e.message }); }
    try {
      const pt = (await meta(PAGE_ID, { fields: "access_token" })).access_token;
      const fb = await meta(PAGE_ID, { fields: "followers_count" }, pt);
      out.push({ red: "fb", seguidores: fb.followers_count ?? null });
    } catch (e) { out.push({ red: "fb", error: e.message }); }
  }
  return out;
}

async function main() {
  if (!KEY) throw new Error("Falta ZERNIO_API_KEY");
  const ahora = new Date();
  if (MODO === "hits") {
    const desde = new Date(ahora.getTime() - HORAS * 3600e3);
    let n = 0;
    for (const red of Object.keys(CUENTAS)) {
      try {
        for (const p of await postsZernio(red, desde)) {
          const f = filaZernio(red, p, ahora);
          console.log(`VIDEO ${JSON.stringify(f)}`);
          if ((f.vistas || 0) >= UMBRAL) { console.log(`HIT ${JSON.stringify(f)}`); n++; }
        }
      } catch (e) { console.log(`== ${red}: ✘ ${e.message}`); }
    }
    // Instagram y Facebook (lo que salió por el publicador de Meta, cortos y archivo): un video del archivo puede pegar en IG
    // aunque en TikTok ya sea viejo (Carrefour contra Éxito: 31.700 vistas en IG en menos de un día, el 6-dic).
    try {
      for (const f of await filasMeta(desde, ahora)) {
        console.log(`VIDEO ${JSON.stringify(f)}`);
        if ((f.vistas || 0) >= UMBRAL) { console.log(`HIT ${JSON.stringify(f)}`); n++; }
      }
    } catch (e) { console.log(`== ig/fb: ✘ ${e.message}`); }
    console.log(`== hits (${UMBRAL}+ vistas en menos de ${HORAS} h): ${n}`);
    return;
  }
  if (MODO === "semana" || MODO === "textos") {
    const desde = new Date(ahora.getTime() - DIAS * 24 * 3600e3);
    for (const red of Object.keys(CUENTAS)) {
      try { for (const p of await postsZernio(red, desde)) console.log(`VIDEO ${JSON.stringify(filaZernio(red, p, ahora))}`); }
      catch (e) { console.log(`== ${red}: ✘ ${e.message}`); }
    }
    try { for (const f of await filasMeta(desde, ahora)) console.log(`VIDEO ${JSON.stringify(f)}`); }
    catch (e) { console.log(`== ig/fb: ✘ ${e.message}`); }
    await alertas(desde);
    for (const c of await cuentas()) console.log(`CUENTA ${JSON.stringify(c)}`);
    console.log(`== semana: últimos ${DIAS} días (hasta ${bogota(ahora.toISOString())} de Bogotá)`);
    return;
  }
  throw new Error(`MODO desconocido: ${MODO}`);
}

main().catch((e) => { console.error(`✘ ${e.message}`); process.exitCode = 1; });
