/**
 * Métricas de lo publicado en Instagram y Facebook (lee publicar/estado-john.json). No imprime tokens.
 * Uso: node pipeline/metricas-meta.mjs   (necesita META_TOKEN)
 */
import { readFile, appendFile } from "node:fs/promises";
const G = "https://graph.facebook.com/v24.0", PAGE_ID = "1410419578829120", IG_ID = "17841400545777008", T = process.env.META_TOKEN;
async function api(ruta, p = {}, tok = T) {
  const u = new URL(`${G}/${ruta}`); for (const [k, v] of Object.entries({ ...p, access_token: tok })) u.searchParams.set(k, v);
  const j = await (await fetch(u)).json(); if (j.error) throw new Error(j.error.message); return j;
}
/** Pide cada métrica por separado: si una no existe para ese tipo de contenido, las demás igual salen. */
async function metricas(ruta, nombres, tok, extra = {}) {
  const out = {};
  for (const m of nombres) {
    try {
      const j = await api(ruta, { metric: m, ...extra }, tok);
      const v = j.data?.[0]?.values?.[0]?.value ?? j.data?.[0]?.total_value?.value;
      out[m] = typeof v === "object" ? JSON.stringify(v) : v;
    } catch (e) { out[m] = "—"; }
  }
  return out;
}
const pt = (await api(PAGE_ID, { fields: "access_token" })).access_token;
if (process.env.GITHUB_ACTIONS) console.log(`::add-mask::${pt}`);
const e = JSON.parse(await readFile("publicar/estado-john.json", "utf8"));
const filas = [];
for (const [franja, r] of Object.entries(e.franjas)) {
  const item = r.item?.replace(/^(corto|archivo):/, "") || "";
  if (r.ig?.ok) {
    const m = await metricas(`${r.ig.id}/insights`, ["views", "reach", "likes", "comments", "shares", "saved", "ig_reels_avg_watch_time"]);
    filas.push({ red: "IG", franja, item, en: r.ig.en, ...m, enlace: r.ig.permalink });
  }
  if (r.fb?.ok) {
    const m = await metricas(`${r.fb.id}/video_insights`, ["blue_reels_play_count", "post_impressions_unique", "post_video_avg_time_watched", "post_video_social_actions"], pt, { period: "lifetime" });
    filas.push({ red: "FB", franja, item, en: r.fb.en, ...m, enlace: r.fb.permalink });
  }
}
const ig = await api(IG_ID, { fields: "followers_count,media_count" });
const fb = await api(PAGE_ID, { fields: "followers_count,fan_count" }, pt).catch(() => ({}));
const lineas = [`Cuentas: IG ${ig.followers_count} seguidores (${ig.media_count} publicaciones) · FB ${fb.followers_count ?? "?"} seguidores`, ""];
for (const f of filas) lineas.push(JSON.stringify(f));
console.log(lineas.join("\n"));
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, "```\n" + lineas.join("\n") + "\n```\n");
