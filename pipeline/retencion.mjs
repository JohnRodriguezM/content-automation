/**
 * En qué segundo se va la gente en TikTok: la curva de retención de cada video con el id de su guion.
 * Solo imprime ids de guiones y números. Necesita ZERNIO_API_KEY. DIAS = hacia atrás (45).
 */
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { indiceGuiones } from "./contexto.mjs";
const API = "https://zernio.com/api/v1", KEY = process.env.ZERNIO_API_KEY || "", CUENTA = "6b14a9272b679400eb148bc6", DIAS = Number(process.env.DIAS || 45);
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function z(ruta, i = 0) {
  await espera(700);
  const r = await fetch(`${API}${ruta}`, { headers: { Authorization: `Bearer ${KEY}` } }); const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch {}
  if (r.status === 429 && i < 6) { await espera((Number((t.match(/after (\d+) second/) || [])[1] || 15) + 1) * 1000); return z(ruta, i + 1); }
  if (!r.ok) throw new Error(`${r.status}`); return j;
}
const porTexto = indiceGuiones(), porVideo = new Map();
const vid = (u = "") => (String(u).match(/\/video\/(\d+)/) || [])[1] || "";
if (existsSync("publicar/estado-tiktok.json")) { const e = JSON.parse(await readFile("publicar/estado-tiktok.json", "utf8")); for (const [id, p] of Object.entries(e.posts?.tiktok || {})) if (vid(p.url)) porVideo.set(vid(p.url), id); }
const desde = new Date(Date.now() - DIAS * 864e5).toISOString().slice(0, 10), vistos = new Set();
for (let page = 1; page <= 60; page++) {
  const j = await z(`/analytics?accountId=${CUENTA}&fromDate=${desde}&sortBy=date&order=desc&limit=20&page=${page}&view=full`);
  for (const p of j.posts || []) {
    if (vistos.has(p._id)) continue; vistos.add(p._id);
    const a = p.analytics || {}; if (!a.retentionCurve || !Object.keys(a.retentionCurve).length) continue;
    const c = Object.fromEntries(Object.entries(a.retentionCurve).map(([k, v]) => [k, Math.round(v * 1000) / 10]));
    console.log(`CURVA ${JSON.stringify({ guion: porVideo.get(vid(p.platformPostUrl)) || porTexto(p.content) || "", en: String(p.publishedAt).slice(0, 10), v: a.views, dur: Math.round((a.videoDurationSeconds || 0) * 10) / 10, prom: Math.round((a.igReelsAvgWatchTime || 0) / 100) / 10, fin: Math.round((a.completionRate || 0) * 1000) / 10, seg: a.follows, comp: a.shares, com: a.comments, c })}`);
  }
  if (!(j.posts || []).length || page >= (j.pagination?.pages || 1)) break;
}
