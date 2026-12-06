/**
 * Comentarios de Instagram (@johnjrodriguez09) y de la Página de Facebook "John - Marcas de Colombia", con la API de Meta.
 * Lo usa la tarea programada "Responder comentarios · John" (TikTok y YouTube los maneja con Zernio directamente).
 *
 * Modos (variable MODO):
 *   leer       imprime los comentarios que todavía no tienen respuesta de la cuenta, uno por línea:
 *              COMENTARIO {"red":"ig"|"fb","id":…,"guion":<id del guion o "">,"video":<primera línea del texto>,"texto":…,"fecha":…}
 *              (sin nombres de usuario: el log de un repo público lo ve cualquiera)
 *   responder  publica las respuestas de RESPUESTAS (JSON: [{"red":"ig"|"fb","id":"<id del comentario>","texto":"…"}]).
 *              Antes de cada una vuelve a mirar que no tenga ya respuesta de la cuenta, para no contestar dos veces.
 *              En Facebook, además, la Página le da like al comentario.
 *   megusta    la Página le da like a los comentarios de Facebook que todavía no lo tienen, menos enlaces, spam o insultos.
 *              (Instagram no deja dar like a comentarios por la API: eso solo se puede en la app.)
 * Ritmo (6-dic): máximo 20 respuestas por corrida, una cada 20-30 s; likes cada 8-12 s, máximo 60.
 * Sin dependencias: Node 20 + (opcional) rclone para saber el guion de los videos del archivo.
 */
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";

const G = "https://graph.facebook.com/v24.0";
const PAGE_ID = "1410419578829120";
const IG_ID = "17841400545777008";
const IG_USUARIO = "johnjrodriguez09";
const TOKEN = process.env.META_TOKEN || "";
const MODO = process.env.MODO || "leer";
const MEDIOS = Number(process.env.MEDIOS || 60); // cuántas publicaciones recientes revisar en cada red
const MAX_RESPUESTAS = 20; // por corrida: más seguidas parecen un bot
const MAX_LIKES = 60;
const pausa = (min, max) => new Promise((ok) => setTimeout(ok, (min + Math.random() * (max - min)) * 1000));
const NO_LIKE = /https?:\/\/|www\.|\.com\b|direct|dirесt|te ayudamos|cancelar tu servicio|ladr[oó]n|ladrones|ratas?\b|porquer[ií]a|\bkk\b|cafres?|hp\b|hijueputa|malparid|gonorrea|estafa|mierda/i;

async function api(method, ruta, params = {}, token = TOKEN) {
  const url = new URL(ruta.startsWith("http") ? ruta : `${G}/${ruta}`);
  const body = new URLSearchParams({ ...params, access_token: token });
  let res;
  if (method === "GET") { for (const [k, v] of body) url.searchParams.set(k, v); res = await fetch(url); }
  else res = await fetch(url, { method, body });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error) throw new Error(`${method} ${ruta.split("?")[0]}: ${j.error?.message || res.status}`);
  return j;
}
async function todas(ruta, params, token, max = 500) {
  const out = [];
  let j = await api("GET", ruta, params, token);
  for (;;) {
    out.push(...(j.data || []));
    if (out.length >= max || !j.paging?.next) break;
    j = await api("GET", j.paging.next, {}, token);
  }
  return out;
}
let _pt = null;
async function tokenPagina() {
  if (!_pt) {
    _pt = (await api("GET", PAGE_ID, { fields: "access_token" })).access_token;
    if (process.env.GITHUB_ACTIONS && _pt) console.log(`::add-mask::${_pt}`);
  }
  return _pt;
}

/** id de publicación (IG o FB) → id del guion, con el estado del publicador y el archivo de ig-john. */
async function mapaGuiones() {
  const m = new Map();
  if (!existsSync("publicar/estado-john.json")) return m;
  const e = JSON.parse(await readFile("publicar/estado-john.json", "utf8"));
  let archivo = {};
  try {
    for (const n of execFileSync("rclone", ["lsf", "drive:ig-john/1-marcas-colombia/", "--files-only", "--include", "*.mp4"], { encoding: "utf8" }).split("\n"))
      if (/^\d{3}-/.test(n)) archivo[n.slice(0, 3)] = n.replace(/^\d{3}-/, "").replace(/-john-[a-z]+\.mp4$/, "");
  } catch {}
  for (const f of Object.values(e.franjas || {})) {
    const item = f.item || "";
    const id = item.startsWith("corto:") ? item.slice(6) : item.startsWith("archivo:") ? archivo[item.slice(8)] || "" : "";
    if (f.ig?.id) m.set(String(f.ig.id), id);
    if (f.fb?.id) m.set(String(f.fb.id), id);
  }
  return m;
}
const primera = (t = "") => t.split("\n")[0].slice(0, 120);

async function sinResponderIG(guiones) {
  const out = [];
  const medios = await todas(`${IG_ID}/media`, { fields: "id,caption,comments_count", limit: "50" }, TOKEN, MEDIOS);
  for (const md of medios) {
    if (!md.comments_count) continue;
    const cs = await todas(`${md.id}/comments`, { fields: "id,text,timestamp,username,replies{username}", limit: "50" });
    for (const c of cs) {
      if (c.username === IG_USUARIO) continue;
      if ((c.replies?.data || []).some((r) => r.username === IG_USUARIO)) continue;
      out.push({ red: "ig", id: c.id, guion: guiones.get(String(md.id)) || "", video: primera(md.caption), texto: c.text || "", fecha: c.timestamp });
    }
  }
  return out;
}

async function sinResponderFB(guiones) {
  const out = [];
  const pt = await tokenPagina();
  const videos = await todas(`${PAGE_ID}/videos`, { fields: "id,description", limit: "50" }, pt, MEDIOS);
  for (const v of videos) {
    const cs = await todas(`${v.id}/comments`, { fields: "id,message,created_time,from{id},comments{from{id}}", limit: "50", filter: "toplevel" }, pt);
    for (const c of cs) {
      if (c.from?.id === PAGE_ID) continue;
      if ((c.comments?.data || []).some((r) => r.from?.id === PAGE_ID)) continue;
      out.push({ red: "fb", id: c.id, guion: guiones.get(String(v.id)) || "", video: primera(v.description), texto: c.message || "", fecha: c.created_time });
    }
  }
  return out;
}

async function yaRespondido(red, id) {
  if (red === "ig") {
    const j = await api("GET", `${id}/replies`, { fields: "username", limit: "50" });
    return (j.data || []).some((r) => r.username === IG_USUARIO);
  }
  const j = await api("GET", `${id}/comments`, { fields: "from{id}", limit: "50" }, await tokenPagina());
  return (j.data || []).some((r) => r.from?.id === PAGE_ID);
}

async function main() {
  if (!TOKEN) throw new Error("Falta META_TOKEN");
  if (MODO === "leer") {
    const guiones = await mapaGuiones();
    for (const [red, f] of [["ig", sinResponderIG], ["fb", sinResponderFB]]) {
      try {
        const lista = await f(guiones);
        console.log(`== ${red}: ${lista.length} comentario(s) sin respuesta`);
        for (const c of lista.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))) console.log(`COMENTARIO ${JSON.stringify(c)}`);
      } catch (e) { console.log(`== ${red}: ✘ ${e.message}`); }
    }
    return;
  }
  if (MODO === "responder") {
    let lista = [];
    try { lista = JSON.parse(process.env.RESPUESTAS || "[]"); } catch { throw new Error("RESPUESTAS no es JSON válido"); }
    if (lista.length > MAX_RESPUESTAS) { console.log(`== llegaron ${lista.length}; se publican ${MAX_RESPUESTAS} y el resto queda para la próxima corrida`); lista = lista.slice(0, MAX_RESPUESTAS); }
    for (const r of lista) {
      const texto = String(r.texto || "").trim();
      if (!["ig", "fb"].includes(r.red) || !r.id || !texto) { console.log(`✘ respuesta inválida: ${JSON.stringify(r).slice(0, 120)}`); continue; }
      if (texto.length > 500 || /https?:\/\//i.test(texto)) { console.log(`✘ ${r.red} ${r.id}: texto muy largo o con enlace; no se publica`); continue; }
      try {
        if (await yaRespondido(r.red, r.id)) { console.log(`= ${r.red} ${r.id}: ya tenía respuesta`); continue; }
        const j = r.red === "ig"
          ? await api("POST", `${r.id}/replies`, { message: texto })
          : await api("POST", `${r.id}/comments`, { message: texto }, await tokenPagina());
        console.log(`✔ ${r.red} ${r.id} → ${j.id}`);
        if (r.red === "fb") await api("POST", `${r.id}/likes`, {}, await tokenPagina()).then(() => console.log(`♥ fb ${r.id}`)).catch((e) => console.log(`  (sin like: ${e.message})`));
      } catch (e) { console.log(`✘ ${r.red} ${r.id}: ${e.message}`); }
      await pausa(20, 30);
    }
    return;
  }
  if (MODO === "megusta") {
    const pt = await tokenPagina();
    let n = 0;
    const videos = await todas(`${PAGE_ID}/videos`, { fields: "id", limit: "50" }, pt, MEDIOS);
    for (const v of videos) {
      const cs = await todas(`${v.id}/comments`, { fields: "id,message,from{id},user_likes", limit: "50", filter: "toplevel" }, pt);
      for (const c of cs) {
        if (n >= MAX_LIKES) break;
        if (c.from?.id === PAGE_ID || c.user_likes || NO_LIKE.test(c.message || "")) continue;
        try { await api("POST", `${c.id}/likes`, {}, pt); n++; console.log(`♥ fb ${c.id}`); }
        catch (e) { console.log(`✘ like fb ${c.id}: ${e.message}`); }
        await pausa(8, 12);
      }
    }
    console.log(`== likes dados en Facebook: ${n}`);
    return;
  }
  throw new Error(`MODO desconocido: ${MODO}`);
}

main().catch((e) => { console.error(`✘ ${e.message}`); process.exitCode = 1; });
