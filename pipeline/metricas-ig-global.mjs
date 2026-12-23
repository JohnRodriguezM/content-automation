/**
 * Métricas globales de una cuenta de Instagram: cuenta, insights por día (todo lo que Meta deje consultar),
 * demografía de seguidores y cada publicación con sus números. Solo números, fechas, tipo y enlace público.
 * No imprime tokens ni textos. Uso: IG_ID=... META_TOKEN=... node pipeline/metricas-ig-global.mjs
 * Deja salida/metricas-ig.json y salida/metricas-ig-posts.csv.
 */
import { appendFile, mkdir, writeFile } from "node:fs/promises";
const G = "https://graph.facebook.com/v24.0", IG = process.env.IG_ID, T = process.env.META_TOKEN;
async function api(ruta, p = {}) {
  const u = new URL(`${G}/${ruta}`); for (const [k, v] of Object.entries({ ...p, access_token: T })) u.searchParams.set(k, v);
  const j = await (await fetch(u)).json(); if (j.error) throw new Error(j.error.message); return j;
}
const L = [], R = { generado: new Date().toISOString() }, n = x => (x ?? 0).toLocaleString("es-CO");
// 1. Cuenta
const c = await api(IG, { fields: "username,followers_count,follows_count,media_count" });
R.cuenta = c;
L.push(`Cuenta @${c.username} · seguidores ${n(c.followers_count)} · sigue ${n(c.follows_count)} · publicaciones ${n(c.media_count)}`);
// 2. Insights de cuenta, totales por ventanas de 30 días hacia atrás hasta que Meta diga que no
const MT = ["reach", "views", "accounts_engaged", "total_interactions", "likes", "comments", "shares", "saves", "replies", "reposts", "profile_links_taps", "follows_and_unfollows", "website_clicks", "profile_views"];
const tot = {}, ventanas = []; let hasta = Math.floor(Date.now() / 1000);
for (let i = 0; i < 26; i++) {
  const desde = hasta - 30 * 86400, fila = { desde: new Date(desde * 1e3).toISOString().slice(0, 10), hasta: new Date(hasta * 1e3).toISOString().slice(0, 10) };
  let algo = false;
  for (const m of MT) {
    try {
      const j = await api(`${IG}/insights`, { metric: m, period: "day", metric_type: "total_value", since: desde, until: hasta, ...(m === "follows_and_unfollows" ? { breakdown: "follow_type" } : {}) });
      const d = j.data?.[0]?.total_value; if (!d) continue;
      if (d.breakdowns?.[0]?.results) for (const r of d.breakdowns[0].results) { const k = `${m}:${r.dimension_values.join("/")}`; fila[k] = r.value; tot[k] = (tot[k] ?? 0) + r.value; }
      else { fila[m] = d.value; tot[m] = (tot[m] ?? 0) + (d.value ?? 0); }
      algo = true;
    } catch (e) { if (i === 0) fila[`error ${m}`] = e.message.slice(0, 120); }
  }
  if (!algo) break;
  ventanas.push(fila); hasta = desde;
}
R.ventanas = ventanas; R.totalesCuenta = tot;
L.push(`\nInsights de cuenta: ${ventanas.length} ventanas de 30 días (${ventanas.at(-1)?.desde ?? "?"} → ${ventanas[0]?.hasta ?? "?"})`);
L.push("  (alcance y cuentas con interacción no se pueden sumar entre ventanas: son únicos por ventana)");
for (const [k, v] of Object.entries(tot)) L.push(`  total ${k}: ${n(v)}`);
for (const v of ventanas) L.push(`  ${v.desde}→${v.hasta} ` + Object.entries(v).filter(([k]) => !["desde", "hasta"].includes(k)).map(([k, x]) => `${k} ${typeof x === "number" ? n(x) : x}`).join(" · "));
// 3. Demografía
R.demografia = {};
for (const b of ["age", "gender", "country", "city"]) for (const met of ["follower_demographics", "engaged_audience_demographics"]) {
  try {
    const j = await api(`${IG}/insights`, { metric: met, period: "lifetime", metric_type: "total_value", breakdown: b, ...(met !== "follower_demographics" ? { timeframe: "this_month" } : {}) });
    const rs = (j.data?.[0]?.total_value?.breakdowns?.[0]?.results ?? []).map(r => [r.dimension_values.join("/"), r.value]).sort((a, b) => b[1] - a[1]);
    R.demografia[`${met}:${b}`] = rs;
  } catch (e) { R.demografia[`${met}:${b}`] = `error: ${e.message.slice(0, 100)}`; }
}
L.push("\nDemografía (top 8)");
for (const [k, v] of Object.entries(R.demografia)) L.push(`  ${k}: ${Array.isArray(v) ? v.slice(0, 8).map(([a, b]) => `${a} ${n(b)}`).join(" · ") : v}`);
// 4. Todas las publicaciones
const PM = ["views", "reach", "likes", "comments", "shares", "saved", "total_interactions", "follows", "profile_visits", "ig_reels_avg_watch_time", "ig_reels_video_view_total_time"];
const posts = []; let p = { fields: "id,timestamp,media_type,media_product_type,permalink,like_count,comments_count", limit: 100 };
for (let i = 0; i < 50; i++) {
  const j = await api(`${IG}/media`, p);
  posts.push(...j.data);
  const nx = j.paging?.cursors?.after; if (!nx || !j.paging?.next) break; p = { ...p, after: nx };
}
const ok = new Set(PM); let filas = [];
for (const m of posts) {
  const f = { id: m.id, fecha: m.timestamp, tipo: m.media_product_type === "REELS" ? "REEL" : m.media_type, enlace: m.permalink, likes: m.like_count ?? 0, comentarios: m.comments_count ?? 0 };
  const pedir = PM.filter(x => ok.has(x) && (m.media_product_type === "REELS" || !x.startsWith("ig_reels")));
  try {
    const j = await api(`${m.id}/insights`, { metric: pedir.join(",") });
    for (const d of j.data) f[d.name] = d.values?.[0]?.value ?? d.total_value?.value ?? 0;
  } catch {
    for (const x of pedir) { try { const j = await api(`${m.id}/insights`, { metric: x }); f[x] = j.data?.[0]?.values?.[0]?.value ?? 0; } catch {} }
  }
  filas.push(f);
}
R.publicaciones = filas;
const sum = k => filas.reduce((a, f) => a + (Number(f[k]) || 0), 0);
L.push(`\nPublicaciones: ${filas.length} (${filas.at(-1)?.fecha?.slice(0, 10)} → ${filas[0]?.fecha?.slice(0, 10)})`);
const porTipo = {}; for (const f of filas) porTipo[f.tipo] = (porTipo[f.tipo] ?? 0) + 1;
L.push(`  por tipo: ${Object.entries(porTipo).map(([a, b]) => `${a} ${b}`).join(" · ")}`);
for (const k of ["views", "reach", "likes", "comentarios", "shares", "saved", "total_interactions", "follows", "profile_visits"]) L.push(`  suma ${k}: ${n(sum(k))}`);
const reels = filas.filter(f => f.tipo === "REEL" && f.ig_reels_avg_watch_time);
if (reels.length) L.push(`  reels: tiempo medio visto promedio ${(reels.reduce((a, f) => a + f.ig_reels_avg_watch_time, 0) / reels.length / 1000).toFixed(1)} s · horas totales vistas ${(sum("ig_reels_video_view_total_time") / 3.6e6).toFixed(1)}`);
const vs = filas.map(f => f.views || 0).sort((a, b) => a - b);
if (vs.length) L.push(`  vistas por publicación: mediana ${n(vs[Math.floor(vs.length / 2)])} · promedio ${n(Math.round(sum("views") / vs.length))} · máx ${n(vs.at(-1))}`);
const mes = {}; for (const f of filas) { const k = f.fecha.slice(0, 7); (mes[k] ??= { pub: 0, views: 0, likes: 0, follows: 0 }); mes[k].pub++; mes[k].views += f.views || 0; mes[k].likes += f.likes || 0; mes[k].follows += f.follows || 0; }
L.push("\nPor mes (publicaciones · vistas · likes · seguidores ganados)");
for (const k of Object.keys(mes).sort()) L.push(`  ${k}: ${mes[k].pub} · ${n(mes[k].views)} · ${n(mes[k].likes)} · ${n(mes[k].follows)}`);
// Por día de Bogotá y por hora de publicación: publicaciones, mediana y suma de vistas
const bog = (t) => new Date(new Date(t).getTime() - 5 * 3600e3).toISOString();
const med = (a) => { const o = [...a].sort((x, y) => x - y), k = o.length >> 1; return o.length % 2 ? o[k] : (o[k - 1] + o[k]) / 2; };
for (const [nombre, clave] of [["día", (f) => `${bog(f.fecha).slice(0, 10)} ${f.tipo}`], ["hora desde el 15-dic 13:00", (f) => (bog(f.fecha) >= "2026-12-15T13:00" ? `${bog(f.fecha).slice(11, 13)}h ${f.tipo}` : null)]]) {
  const g = {}; for (const f of filas) { const k = clave(f); if (k) (g[k] ??= []).push(f); }
  L.push(`\nPor ${nombre} (publicaciones · suma vistas · mediana vistas · guardados · compartidos · s vistos medios · horas)`);
  for (const k of Object.keys(g).sort()) { const x = g[k]; L.push(`  ${k}: ${x.length} · ${x.reduce((a, f) => a + (f.views || 0), 0)} · ${med(x.map((f) => f.views || 0))} · ${x.reduce((a, f) => a + (f.saved || 0), 0)} · ${x.reduce((a, f) => a + (f.shares || 0), 0)} · ${(x.reduce((a, f) => a + (f.ig_reels_avg_watch_time || 0), 0) / x.length / 1000).toFixed(1)} · ${x.map((f) => bog(f.fecha).slice(11, 16)).sort().join(" ")}`); }
}
L.push("\nTop 15 por vistas");
for (const f of [...filas].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 15)) L.push(`  ${f.fecha.slice(0, 10)} ${f.tipo} vistas ${n(f.views)} alcance ${n(f.reach)} likes ${n(f.likes)} comp ${n(f.shares)} guard ${n(f.saved)} seg ${n(f.follows)} ${f.enlace}`);
await mkdir("salida", { recursive: true });
await writeFile("salida/metricas-ig.json", JSON.stringify(R, null, 1));
const cols = ["id", "fecha", "tipo", "enlace", "views", "reach", "likes", "comentarios", "shares", "saved", "total_interactions", "follows", "profile_visits", "ig_reels_avg_watch_time", "ig_reels_video_view_total_time"];
await writeFile("salida/metricas-ig-posts.csv", [cols.join(","), ...filas.map(f => cols.map(k => f[k] ?? "").join(","))].join("\n"));
console.log(L.join("\n"));
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, "```\n" + L.join("\n") + "\n```\n");
