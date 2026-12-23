/** Compara los reels de Sebas antes y después del publicador y revisa las publicaciones que no cuadran con su estado. Solo números y enlaces. */
const G = "https://graph.facebook.com/v24.0", IG = process.env.IG_ID, T = process.env.META_TOKEN;
const api = async (r, p = {}) => { const u = new URL(`${G}/${r}`); for (const [k, v] of Object.entries({ ...p, access_token: T })) u.searchParams.set(k, v); const j = await (await fetch(u)).json(); if (j.error) throw new Error(j.error.message); return j; };
const est = (await (await fetch("https://raw.githubusercontent.com/JohnRodriguezM/content-automation/main/publicar/sebas/meta.json")).json()).franjas;
const ids = new Map(Object.entries(est).filter(([, f]) => f.ig?.id).map(([k, f]) => [f.ig.id, [k, f]]));
let posts = [], j = await api(`${IG}/media`, { fields: "id,timestamp,media_product_type,permalink", limit: 100 });
for (;;) { posts.push(...j.data); const a = j.paging?.next && j.paging.cursors?.after; if (!a) break; j = await api(`${IG}/media`, { fields: "id,timestamp,media_product_type,permalink", limit: 100, after: a }); }
const hay = new Set(posts.map((p) => p.id));
for (const [id, [k, f]] of ids) if (!hay.has(id)) {
  let ig = "", fb = "";
  try { const m = await api(id, { fields: "id,timestamp,permalink" }); ig = `existe ${m.timestamp} ${m.permalink}`; } catch (e) { ig = `error: ${e.message}`; }
  console.log(`NO LISTADA ${k} ${f.item} · IG ${ig}`);
}
for (const p of posts) if (p.timestamp >= "2026-12-15T18" && !ids.has(p.id)) console.log(`FUERA DEL ESTADO ${p.timestamp} ${p.media_product_type} ${p.permalink}`);
for (const k of ["2026-12-15 13:30", "2026-12-22 19:30"]) { const id = est[k].fb.id; try { const v = await api(id, { fields: "published,created_time,privacy" }); console.log(`FB ${k}`, JSON.stringify(v)); } catch (e) { console.log(`FB ${k} error: ${e.message}`); } }
const reels = posts.filter((p) => p.media_product_type === "REELS" && p.timestamp >= "2026-12-09");
const filas = await Promise.all(reels.map(async (p) => { const r = await api(`${p.id}/insights`, { metric: "views,ig_reels_avg_watch_time" }); const o = { ...p }; for (const d of r.data) o[d.name] = d.values?.[0]?.value ?? 0; return o; }));
const med = (a) => { const o = [...a].sort((x, y) => x - y), n = o.length >> 1; return o.length ? (o.length % 2 ? o[n] : (o[n - 1] + o[n]) / 2) : 0; };
const g = { antes: filas.filter((p) => !ids.has(p.id) && p.timestamp < "2026-12-15T18"), auto_total: filas.filter((p) => ids.has(p.id)), auto_24h: filas.filter((p) => ids.has(p.id) && Date.now() - new Date(p.timestamp) > 864e5) };
for (const [k, x] of Object.entries(g)) console.log(`GRUPO ${k}: n ${x.length} · suma ${x.reduce((a, p) => a + p.views, 0)} · mediana ${med(x.map((p) => p.views))} · visto ${(x.reduce((a, p) => a + p.ig_reels_avg_watch_time, 0) / x.length / 1e3).toFixed(1)} s`);
for (const p of [...g.auto_total].sort((a, b) => b.views - a.views).slice(0, 8)) console.log("TOP", p.views, ids.get(p.id)[0], ids.get(p.id)[1].item, p.permalink);
