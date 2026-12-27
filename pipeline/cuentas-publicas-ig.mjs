/** Datos públicos de otras cuentas profesionales de Instagram (business_discovery): perfil y publicaciones recientes. Solo lectura; nunca imprime tokens. */
import { readFile } from "node:fs/promises";
const G = "https://graph.facebook.com/v24.0", IG = process.env.IG_ID, T = process.env.META_TOKEN;
const cuentas = [...new Set((await readFile("pipeline/cuentas-publicas-ig.txt", "utf8")).split(/\s+/).filter((x) => /^[\w.]+$/.test(x)))];
const N = Number(process.env.POSTS || 90);
const pedir = async (u, campos) => {
  const url = new URL(`${G}/${IG}`);
  url.searchParams.set("fields", `business_discovery.username(${u}){username,name,biography,followers_count,media_count,media.limit(${N}){${campos}}}`);
  url.searchParams.set("access_token", T);
  const r = await fetch(url), j = await r.json();
  if (j.error) throw Object.assign(new Error(j.error.error_user_title || j.error.message), { code: j.error.code });
  return { d: j.business_discovery, uso: r.headers.get("x-app-usage") };
};
const base = "id,timestamp,media_type,media_product_type,like_count,comments_count,permalink,caption";
let uso;
for (const u of cuentas) {
  try {
    let r;
    try { r = await pedir(u, base + ",view_count"); } catch (e) { if (![1, 2, 100].includes(e.code) || /find|user/i.test(e.message)) throw e; console.log("SIN_VISTAS", u, e.message); r = await pedir(u, base); }
    uso = r.uso;
    const { media, ...p } = r.d;
    console.log("PERFIL " + JSON.stringify({ u, n: p.name, s: p.followers_count, m: p.media_count, bio: (p.biography ?? "").replace(/\s+/g, " ") }));
    for (const x of media?.data ?? []) console.log("P " + JSON.stringify({ u, t: x.timestamp, k: x.media_product_type === "REELS" ? "R" : x.media_type, v: x.view_count, l: x.like_count, c: x.comments_count, url: x.permalink, cap: (x.caption ?? "").replace(/\s+/g, " ").slice(0, 220) }));
  } catch (e) { console.log("NO", u, e.code, e.message); if ([4, 17, 32, 613].includes(e.code)) break; }
}
console.log("USO", uso);
