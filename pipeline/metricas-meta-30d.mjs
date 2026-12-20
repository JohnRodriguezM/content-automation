/**
 * Tendencia de 30 días en Instagram y Facebook: vistas por publicación y totales por semana.
 * Solo imprime números y fechas (sin textos, enlaces ni usuarios). No imprime tokens.
 * Uso: node pipeline/metricas-meta-30d.mjs   (necesita META_TOKEN)
 */
import { appendFile } from "node:fs/promises";
const G = "https://graph.facebook.com/v24.0", PAGE_ID = "1410419578829120", IG_ID = "17841400545777008", T = process.env.META_TOKEN;
async function api(ruta, p = {}, tok = T) {
  const u = new URL(`${G}/${ruta}`); for (const [k, v] of Object.entries({ ...p, access_token: tok })) u.searchParams.set(k, v);
  const j = await (await fetch(u)).json(); if (j.error) throw new Error(j.error.message); return j;
}
const desde = Date.now() - 30 * 864e5, L = [];
const sem = d => { const t = new Date(d); const lunes = new Date(t - ((t.getUTCDay() + 6) % 7) * 864e5); return lunes.toISOString().slice(0, 10); };
const med = a => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
function resumen(nombre, filas) {
  const g = {};
  for (const f of filas) (g[sem(f.en)] ??= []).push(f.vistas);
  L.push(`${nombre}: ${filas.length} publicaciones en 30 días`);
  for (const k of Object.keys(g).sort()) { const a = g[k]; L.push(`  semana ${k}: ${a.length} pub · vistas ${a.reduce((x, y) => x + y, 0)} · mediana ${med(a)} · máx ${Math.max(...a)}`); }
}
// Instagram
try {
  const ig = await api(IG_ID, { fields: "followers_count,media_count" });
  L.push(`IG seguidores ${ig.followers_count} · publicaciones ${ig.media_count}`);
  let url = `${IG_ID}/media`, p = { fields: "id,timestamp,media_product_type,like_count,comments_count", limit: 50 }, filas = [];
  outer: for (let i = 0; i < 6; i++) {
    const j = await api(url, p);
    for (const m of j.data) {
      if (new Date(m.timestamp) < desde) break outer;
      let v = 0; try { v = (await api(`${m.id}/insights`, { metric: "views" })).data?.[0]?.values?.[0]?.value ?? 0; } catch {}
      filas.push({ en: m.timestamp, vistas: v, likes: m.like_count ?? 0, tipo: m.media_product_type });
    }
    const n = j.paging?.cursors?.after; if (!n || !j.paging?.next) break; p = { ...p, after: n };
  }
  resumen("IG", filas);
  for (const f of filas.slice(0, 40)) L.push(`  ${f.en.slice(0, 16)} ${f.tipo} vistas ${f.vistas} likes ${f.likes}`);
} catch (e) { L.push(`IG error: ${e.message}`); }
// Facebook
try {
  const pt = (await api(PAGE_ID, { fields: "access_token" })).access_token;
  if (process.env.GITHUB_ACTIONS) console.log(`::add-mask::${pt}`);
  const fb = await api(PAGE_ID, { fields: "followers_count" }, pt).catch(() => ({}));
  L.push(`FB seguidores ${fb.followers_count ?? "?"}`);
  const j = await api(`${PAGE_ID}/video_reels`, { fields: "id,created_time", limit: 100 }, pt);
  const filas = [];
  for (const r of j.data.filter(r => new Date(r.created_time) >= desde)) {
    let v = 0; try { v = (await api(`${r.id}/video_insights`, { metric: "blue_reels_play_count", period: "lifetime" }, pt)).data?.[0]?.values?.[0]?.value ?? 0; } catch {}
    filas.push({ en: r.created_time, vistas: v });
  }
  resumen("FB reels", filas);
} catch (e) { L.push(`FB error: ${e.message}`); }
console.log(L.join("\n"));
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, "```\n" + L.join("\n") + "\n```\n");
