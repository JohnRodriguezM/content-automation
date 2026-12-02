// Diagnóstico temporal: límites de Instagram con este token. No publica nada (solo crea contenedores).
import { readFile } from "node:fs/promises";
const V = "v24.0", G = `https://graph.facebook.com/${V}`, IG = "17841400545777008", T = process.env.META_TOKEN;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function api(m, ruta, p = {}) {
  const url = new URL(`${G}/${ruta}`); const body = new URLSearchParams({ ...p, access_token: T });
  const res = m === "GET" ? (body.forEach((v, k) => url.searchParams.set(k, v)), await fetch(url)) : await fetch(url, { method: m, body });
  const j = await res.json(); if (j.error) throw new Error(`${ruta.split("/").pop()}: ${j.error.message}`); return j;
}
async function esperar(id) {
  for (let i = 0; i < 40; i++) { await sleep(8000); const s = await api("GET", id, { fields: "status_code,status" }); if (s.status_code !== "IN_PROGRESS") return `${s.status_code} ${s.status_code === "FINISHED" ? "" : s.status}`; }
  return "sigue procesando";
}
async function rupload(archivo) {
  try {
    const buf = await readFile(archivo);
    const c = await api("POST", `${IG}/media`, { media_type: "REELS", upload_type: "resumable" });
    const r = await fetch(c.uri, { method: "POST", headers: { Authorization: `OAuth ${T}`, offset: "0", file_size: String(buf.length) }, body: buf });
    const t = await r.text();
    console.log(`rupload ${archivo} (${(buf.length / 1e6).toFixed(1)} MB): HTTP ${r.status} ${t.slice(0, 90)}${r.ok ? " → " + await esperar(c.id) : ""}`);
  } catch (e) { console.log(`rupload ${archivo}: ✘ ${e.message}`); }
}
async function porUrl(nombre, url) {
  try { const c = await api("POST", `${IG}/media`, { media_type: "REELS", video_url: url }); console.log(`video_url ${nombre}: ${await esperar(c.id)}`); }
  catch (e) { console.log(`video_url ${nombre}: ✘ ${e.message}`); }
}
try { const c = await api("POST", `${IG}/media`, { image_url: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3f/Fronalpstock_big.jpg/800px-Fronalpstock_big.jpg" }); console.log(`imagen: ${await esperar(c.id)}`); } catch (e) { console.log(`imagen: ✘ ${e.message}`); }
for (const f of ["c20.mp4", "c38.mp4", "c45.mp4"]) await rupload(f);
for (const [n, u] of Object.entries(JSON.parse(process.env.URLS || "{}"))) await porUrl(n, u);
