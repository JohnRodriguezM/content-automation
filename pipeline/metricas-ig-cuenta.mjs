/**
 * Datos de la CUENTA de Instagram (no de cada video): seguidores ganados por día, alcance, vistas de seguidores contra no
 * seguidores, visitas al perfil y altas/bajas. Solo imprime números y fechas. No imprime tokens ni usuarios.
 * Uso: node pipeline/metricas-ig-cuenta.mjs   (necesita META_TOKEN)
 */
const G = "https://graph.facebook.com/v24.0", IG_ID = "17841400545777008", T = process.env.META_TOKEN;
async function api(ruta, p = {}) {
  const u = new URL(`${G}/${ruta}`); for (const [k, v] of Object.entries({ ...p, access_token: T })) u.searchParams.set(k, v);
  const j = await (await fetch(u)).json(); if (j.error) throw new Error(j.error.message); return j;
}
const dia = 864e5, hoy = Math.floor(Date.now() / 1000);
const hace = d => Math.floor((Date.now() - d * dia) / 1000);
const c = await api(IG_ID, { fields: "followers_count,follows_count,media_count" });
console.log("CUENTA", JSON.stringify({ seguidores: c.followers_count, seguidos: c.follows_count, publicaciones: c.media_count }));
// Lo que ve quien entra al perfil (29-dic: de cada 100 visitas siguen 42). Sin usuarios, números ni enlaces completos: el registro es público.
try {
  const p = await api(IG_ID, { fields: "name,biography,website" });
  const tapar = (t) => String(t || "").replace(/@[\w.]+/g, "@…").replace(/https?:\/\/([^/\s]+)\S*/g, "[enlace a $1]").replace(/\S+@\S+\.\w+/g, "[correo]").replace(/\d{4,}/g, "####");
  console.log("PERFIL", JSON.stringify({ nombre: tapar(p.name), bio: tapar(p.biography), enlace: tapar(p.website) }));
} catch (e) { console.log("PERFIL no disponible:", e.message); }
// Series diarias (la API solo da hasta 30 días)
for (const metric of ["follower_count", "reach"]) {
  try {
    const j = await api(`${IG_ID}/insights`, { metric, period: "day", since: hace(29), until: hoy });
    console.log("SERIE", metric, JSON.stringify((j.data?.[0]?.values || []).map(v => [String(v.end_time).slice(0, 10), v.value])));
  } catch (e) { console.log("SERIE", metric, "no disponible:", e.message); }
}
// Totales por semana (4 semanas), con su desglose
const pedidos = [
  ["views", "follow_type"], ["reach", "follow_type"], ["views", "media_product_type"], ["follows_and_unfollows", "follow_type"],
  ["profile_views", ""], ["accounts_engaged", ""], ["total_interactions", "media_product_type"], ["profile_links_taps", ""],
];
for (let s = 0; s < 4; s++) {
  const desde = hace(7 * (s + 1)), hasta = hace(7 * s);
  for (const [metric, breakdown] of pedidos) {
    try {
      const p = { metric, period: "day", metric_type: "total_value", since: desde, until: hasta };
      if (breakdown) p.breakdown = breakdown;
      const t = (await api(`${IG_ID}/insights`, p)).data?.[0]?.total_value || {};
      const des = Object.fromEntries((t.breakdowns?.[0]?.results || []).map(r => [r.dimension_values.join("+"), r.value]));
      console.log("SEMANA", s, metric, JSON.stringify({ total: t.value ?? null, ...des }));
    } catch (e) { console.log("SEMANA", s, metric, "no disponible:", e.message.slice(0, 120)); }
  }
}
