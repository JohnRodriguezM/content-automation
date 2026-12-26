/**
 * Lo que está pegando AHORA en Instagram, por la API oficial: no lo que más likes tiene (eso es nicho.mjs), sino lo que
 * va más rápido de lo normal para la cuenta que lo publicó.
 *
 * Para cada cuenta de drive:nicho/cuentas.txt (creador o empresa) trae sus últimas publicaciones con sus vistas
 * (view_count: Instagram sí las da para los reels de otras cuentas por business_discovery) y saca:
 *   vistas_hora = vistas ÷ horas desde que salió
 *   veces       = vistas ÷ la mediana de los reels de esa cuenta que ya tienen 3 días o más
 * Un hit es un reel de HORAS horas o menos con `veces` >= VECES o con VISTAS vistas o más.
 *
 * El resultado va a Drive (nicho/hits-ig.json), no al log: el repo y sus corridas son públicos. En el log quedan solo
 * conteos. De ahí sale el TEMA, nunca el guion ni el video de otro.
 */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const G = "https://graph.facebook.com/v24.0/17841400545777008";
const TOKEN = process.env.META_TOKEN || "";
const HORAS = Number(process.env.HORAS || 72);
const VECES = Number(process.env.VECES || 3);
const VISTAS = Number(process.env.VISTAS || 300000);
if (!TOKEN) throw new Error("Falta META_TOKEN");

const mediana = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
// MODO=probar: revisa cuentas candidatas (drive:nicho/candidatos-hits.txt) antes de sumarlas a la lista: si existen y son
// de creador o empresa, cuántos seguidores tienen, la mediana de vistas de sus reels y de qué hablan.
if (process.env.MODO === "probar") {
  const cand = execFileSync("rclone", ["cat", "drive:nicho/candidatos-hits.txt"], { encoding: "utf8" })
    .split("\n").map((c) => c.trim().replace(/^@/, "")).filter((c) => /^[A-Za-z0-9._]{1,30}$/.test(c));
  const hay = []; let no = 0;
  for (const c of [...new Set(cand)]) {
    const url = new URL(G);
    url.searchParams.set("fields", `business_discovery.username(${c}){name,biography,followers_count,media_count,media.limit(30){caption,view_count,media_product_type,timestamp}}`);
    url.searchParams.set("access_token", TOKEN);
    const j = await (await fetch(url)).json().catch(() => ({}));
    const bd = j.business_discovery;
    if (!bd) { no++; if (/limit|too many/i.test(j.error?.message || "")) { console.log(`tope de la API: ${j.error.message}`); break; } continue; }
    const reels = (bd.media?.data || []).filter((m) => m.media_product_type === "REELS" && m.view_count > 0).sort((a, b) => b.view_count - a.view_count);
    hay.push({ cuenta: c, nombre: bd.name || "", bio: (bd.biography || "").replace(/\s+/g, " ").slice(0, 140), seguidores: bd.followers_count,
      publicaciones: bd.media_count, reels: reels.length, mediana: mediana(reels.map((m) => m.view_count)),
      ultimo: (bd.media?.data || [])[0]?.timestamp?.slice(0, 10) || "", mejores: reels.slice(0, 3).map((m) => `${m.view_count} · ${(m.caption || "").replace(/\s+/g, " ").slice(0, 90)}`) });
  }
  writeFileSync("/tmp/prueba-cuentas.json", JSON.stringify(hay, null, 1));
  execFileSync("rclone", ["copyto", "/tmp/prueba-cuentas.json", "drive:nicho/prueba-cuentas.json"]);
  console.log(`${cand.length} candidatas: ${hay.length} existen, ${no} no → Drive nicho/prueba-cuentas.json`);
  process.exit(0);
}

const cuentas = execFileSync("rclone", ["cat", "drive:nicho/cuentas.txt"], { encoding: "utf8" })
  .split("\n").map((c) => c.trim().replace(/^@/, "")).filter((c) => c && !c.startsWith("#"));

const campos = "followers_count,media.limit(50){caption,like_count,comments_count,view_count,media_product_type,permalink,timestamp}";
const filas = [], fallas = [];
let conVistas = 0, reels = 0;
for (const c of cuentas) {
  const url = new URL(G);
  url.searchParams.set("fields", `business_discovery.username(${c}){${campos}}`);
  url.searchParams.set("access_token", TOKEN);
  const j = await (await fetch(url)).json().catch(() => ({}));
  if (j.error || !j.business_discovery) { fallas.push({ cuenta: c, error: j.error?.message || "sin respuesta" }); continue; }
  const bd = j.business_discovery;
  const suyos = (bd.media?.data || []).filter((m) => m.media_product_type === "REELS")
    .map((m) => ({ ...m, horas: (Date.now() - new Date(m.timestamp).getTime()) / 36e5 }));
  reels += suyos.length; conVistas += suyos.filter((m) => m.view_count > 0).length;
  const base = mediana(suyos.filter((m) => m.horas >= 72 && m.view_count > 0).map((m) => m.view_count));
  for (const m of suyos) {
    if (m.horas > HORAS) continue;
    const vistas = m.view_count || 0, veces = base ? vistas / base : 0;
    filas.push({
      cuenta: c, seguidores: bd.followers_count, horas: +m.horas.toFixed(1), vistas, vistas_hora: Math.round(vistas / Math.max(1, m.horas)),
      veces: +veces.toFixed(1), mediana_cuenta: base, likes: m.like_count ?? null, comentarios: m.comments_count ?? null,
      hit: veces >= VECES || vistas >= VISTAS, texto: (m.caption || "").replace(/\s+/g, " ").slice(0, 300), url: m.permalink,
    });
  }
}
filas.sort((a, b) => b.hit - a.hit || b.vistas_hora - a.vistas_hora);
writeFileSync("/tmp/hits-ig.json", JSON.stringify({ al: new Date().toISOString(), horas: HORAS, fallas, reels: filas }, null, 1));
execFileSync("rclone", ["copyto", "/tmp/hits-ig.json", "drive:nicho/hits-ig.json"]);
console.log(`${cuentas.length} cuentas (${fallas.length} no respondieron), ${reels} reels, ${conVistas} con vistas`);
console.log(`${filas.length} de las últimas ${HORAS} h, ${filas.filter((f) => f.hit).length} hits → Drive nicho/hits-ig.json`);
