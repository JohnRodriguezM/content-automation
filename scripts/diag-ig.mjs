// Diagnóstico temporal: ¿por qué Instagram no procesa el video? Prueba variantes sin publicar nada.
import { readFile } from "node:fs/promises";
const V = "v24.0", G = `https://graph.facebook.com/${V}`, PAGE = "1410419578829120", IG = "17841400545777008", T = process.env.META_TOKEN;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function api(m, ruta, p = {}, tok = T) {
  const url = new URL(`${G}/${ruta}`); const body = new URLSearchParams({ ...p, access_token: tok });
  const res = m === "GET" ? (body.forEach((v, k) => url.searchParams.set(k, v)), await fetch(url)) : await fetch(url, { method: m, body });
  const j = await res.json(); if (j.error) throw new Error(`${ruta.split("/").pop()}: ${j.error.message}`); return j;
}
const pt = (await api("GET", PAGE, { fields: "access_token" })).access_token; console.log(`::add-mask::${pt}`);
async function contenedor(nombre, params) {
  try {
    const c = await api("POST", `${IG}/media`, { media_type: "REELS", ...params });
    for (let i = 0; i < 30; i++) { await sleep(8000); const s = await api("GET", c.id, { fields: "status_code,status" }); if (s.status_code !== "IN_PROGRESS") return console.log(`${nombre}: ${s.status_code} ${s.status}`); }
    console.log(`${nombre}: sigue procesando`);
  } catch (e) { console.log(`${nombre}: ✘ ${e.message}`); }
}
// 1) muestra pública conocida
await contenedor("muestra pública 16:9", { video_url: "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4" });
// 2) borrador de Reel en la Página → source
const buf = await readFile("v.mp4");
const st = await api("POST", `${PAGE}/video_reels`, { upload_phase: "start" }, pt);
const up = await fetch(st.upload_url, { method: "POST", headers: { Authorization: `OAuth ${pt}`, offset: "0", file_size: String(buf.length) }, body: buf });
console.log("subida FB:", up.status);
await api("POST", `${PAGE}/video_reels`, { upload_phase: "finish", video_id: st.video_id, video_state: "DRAFT" }, pt);
let src = "";
for (let i = 0; i < 30 && !src; i++) { await sleep(8000); src = (await api("GET", st.video_id, { fields: "source" }, pt).catch(() => ({}))).source || ""; }
const h = await fetch(src, { method: "HEAD" });
console.log("source FB:", new URL(src).host, h.status, h.headers.get("content-type"), h.headers.get("content-length"));
await contenedor("source FB sin portada", { video_url: src });
await api("DELETE", st.video_id, {}, pt).catch((e) => console.log("borrar:", e.message));
