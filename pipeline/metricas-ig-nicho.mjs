/** Una línea por reel de Sebas con todos sus números, más seguidores nuevos por día y demografía. Nunca imprime tokens. */
const G = "https://graph.facebook.com/v24.0", IG = process.env.IG_ID, T = process.env.META_TOKEN;
const api = async (r, p = {}) => { const u = new URL(`${G}/${r}`); for (const [k, v] of Object.entries({ ...p, access_token: T })) u.searchParams.set(k, v); const j = await (await fetch(u)).json(); if (j.error) throw new Error(j.error.message); return j; };
const est = (await (await fetch("https://raw.githubusercontent.com/JohnRodriguezM/content-automation/main/publicar/sebas/meta.json").catch(() => null))?.json().catch(() => null))?.franjas ?? {};
const ids = new Map(Object.values(est).filter((f) => f.ig?.id).map((f) => [f.ig.id, f.item]));
const c = await api(IG, { fields: "username,followers_count,media_count" }); console.log("CUENTA", JSON.stringify(c));
const dia = 86400, ahora = Math.floor(Date.now() / 1000);
for (const [m, p] of [["follower_count", { period: "day", since: ahora - 29 * dia, until: ahora }], ["reach", { period: "day", since: ahora - 29 * dia, until: ahora }]])
  try { const j = await api(`${IG}/insights`, { metric: m, ...p }); console.log("DIARIO", m, j.data[0].values.map((v) => `${v.end_time.slice(0, 10)}=${v.value}`).join(" ")); } catch (e) { console.log("DIARIO", m, "error", e.message); }
for (const [desde, hasta] of [[ahora - 7 * dia, ahora], [ahora - 14 * dia, ahora - 7 * dia], [ahora - 30 * dia, ahora]])
  for (const [m, b] of [["reach", "follow_type"], ["views", "follow_type"], ["follows_and_unfollows", "follow_type"], ["profile_views", ""], ["reach", "media_product_type"]])
    try { const j = await api(`${IG}/insights`, { metric: m, period: "day", metric_type: "total_value", since: desde, until: hasta, ...(b ? { breakdown: b } : {}) }); console.log("VENTANA", new Date(desde * 1e3).toISOString().slice(0, 10), new Date(hasta * 1e3).toISOString().slice(0, 10), m, b, JSON.stringify(j.data[0].total_value.breakdowns?.[0]?.results?.map((r) => [r.dimension_values.join("/"), r.value]) ?? j.data[0].total_value.value)); } catch (e) { console.log("VENTANA", m, "error", e.message); }
for (const b of ["age", "gender", "country", "city"]) for (const m of ["follower_demographics", "engaged_audience_demographics"])
  try { const j = await api(`${IG}/insights`, { metric: m, period: "lifetime", metric_type: "total_value", breakdown: b, ...(m[0] === "e" ? { timeframe: "this_month" } : {}) }); console.log("DEMO", m, b, JSON.stringify((j.data[0].total_value.breakdowns?.[0]?.results ?? []).map((r) => [r.dimension_values.join("/"), r.value]).sort((x, y) => y[1] - x[1]).slice(0, 10))); } catch (e) { console.log("DEMO", m, b, "error", e.message); }
const posts = []; let a;
do { const j = await api(`${IG}/media`, { fields: "id,timestamp,media_type,media_product_type,permalink,caption", limit: 100, ...(a ? { after: a } : {}) }); posts.push(...j.data); a = j.paging?.next && j.paging.cursors?.after; } while (a);
const M = ["views", "reach", "likes", "comments", "shares", "saved", "ig_reels_avg_watch_time", "reels_skip_rate", "follows"];
for (const p of posts) {
  const reel = p.media_product_type === "REELS", o = {};
  for (const m of [M.filter((x) => reel || !/reels/.test(x)).filter((x) => x !== "follows" && x !== "reels_skip_rate"), ...(reel ? [["reels_skip_rate"]] : [["follows"]])])
    try { for (const d of (await api(`${p.id}/insights`, { metric: m.join(",") })).data) o[d.name] = d.values?.[0]?.value ?? d.total_value?.value; } catch (e) { o.err = e.message.slice(0, 80); }
  console.log("POST " + JSON.stringify({ t: p.timestamp, tipo: reel ? "REEL" : p.media_type, item: ids.get(p.id) ?? null, url: p.permalink, ...o, cap: (p.caption ?? "").replace(/\s+/g, " ").slice(0, 160) }));
}
