/**
 * Consulta el Instagram público de candidatos a cliente (API oficial, business_discovery). Tres modos:
 *   buscar    cada línea trae varias formas posibles de la cuenta ("clave=forma1,forma2"); mira cuál existe (consulta mínima)
 *   perfil    por cuenta: bio, web, seguidores y los textos, fechas, likes y comentarios de las últimas 15 publicaciones (sin fotos)
 *   material  por cuenta escogida ("cuenta:CODIGO,CODIGO"): las fotos de esas publicaciones y su avatar, en drive:clientes/_prospectos/fotos/<cuenta>/
 * Lee drive:clientes/_prospectos/<NOMBRE>.txt y escribe <NOMBRE>.<modo>.json al lado. El log solo lleva conteos: nada de cuentas.
 * La misma app publica el canal de John: se frena cuando el uso de la última hora llega a TOPE %.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";

const NOMBRE = (process.env.NOMBRE || "").replace(/[^a-z0-9-]/g, ""), MODO = process.env.MODO || "perfil", TOKEN = process.env.META_TOKEN || "", TOPE = Number(process.env.TOPE || 55);
if (!NOMBRE || !TOKEN || !["buscar", "perfil", "material"].includes(MODO)) throw new Error("Falta NOMBRE, META_TOKEN o MODO");
const CAMPOS = {
  buscar: "username,followers_count,media_count",
  perfil: "username,name,biography,website,followers_count,media_count,media.limit(15){caption,media_type,media_product_type,permalink,timestamp,like_count,comments_count}",
  material: "username,name,biography,website,followers_count,media_count,profile_picture_url,media.limit(15){media_type,media_url,thumbnail_url,permalink,timestamp,children{media_type,media_url}}",
};
const dormir = (ms) => new Promise((r) => setTimeout(r, ms)), G = "https://graph.facebook.com/v24.0", ID = "17841400545777008";
const lineas = execFileSync("rclone", ["cat", `drive:clientes/_prospectos/${NOMBRE}.txt`], { encoding: "utf8" }).split("\n").map((l) => l.trim()).filter(Boolean);
// Si la lista ya se había empezado, sigue donde quedó
const salida = (() => { try { return JSON.parse(execFileSync("rclone", ["cat", `drive:clientes/_prospectos/${NOMBRE}.${MODO}.json`], { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] })); } catch { return []; } })();
const hechas = new Set(salida.flatMap((x) => [x.clave, (x.u || "").toLowerCase(), (x.pedido || "").toLowerCase()]).filter(Boolean));
let uso = 0, consultas = 0, hallados = 0, i = 0, fotos = 0; const inicio = Date.now();
const leerUso = (r) => { try { const v = JSON.parse(r.headers.get("x-app-usage") || "null"); if (v) uso = Math.max(v.call_count || 0, v.total_cputime || 0, v.total_time || 0); } catch {} };
async function sondear() { try { leerUso(await fetch(`${G}/me?fields=id&access_token=${TOKEN}`, { signal: AbortSignal.timeout(20000) })); } catch {} }
async function descubrir(usuario) {
  while (uso >= TOPE) { await dormir(90000); await sondear(); }
  const u = new URL(`${G}/${ID}`); u.searchParams.set("fields", `business_discovery.username(${usuario}){${CAMPOS[MODO]}}`); u.searchParams.set("access_token", TOKEN);
  const r = await fetch(u, { signal: AbortSignal.timeout(45000) }); consultas++; leerUso(r); const j = await r.json();
  if (j.error) { if ([4, 17, 32, 613, 80002].includes(j.error.code)) { uso = 100; throw new Error("LIMITE"); } return null; }
  return j.business_discovery;
}
const pub = (m) => ({ c: (m.permalink || "").split("/").filter(Boolean).pop(), f: (m.timestamp || "").slice(0, 10), t: m.media_product_type === "REELS" ? "REEL" : m.media_type, l: m.like_count ?? null, k: m.comments_count ?? null, x: m.caption || "" });
async function bajarTodo(bd, codigos) {
  const dir = `.fotos/${bd.username}`; mkdirSync(dir, { recursive: true }); const bajar = async (src, n) => { for (let k = 0; k < 2; k++) { try { const r = await fetch(src, { signal: AbortSignal.timeout(30000) }); if (r.ok) { writeFileSync(`${dir}/${n}`, Buffer.from(await r.arrayBuffer())); fotos++; return true; } } catch {} } return false; };
  if (bd.profile_picture_url) await bajar(bd.profile_picture_url, "perfil.jpg"); const pubs = [];
  for (const m of bd.media?.data || []) {
    const c = (m.permalink || "").split("/").filter(Boolean).pop(); if (codigos.length && !codigos.includes(c)) continue;
    const src = m.media_type === "CAROUSEL_ALBUM" ? (m.children?.data || []).filter((x) => x.media_type !== "VIDEO").map((x) => x.media_url) : [m.media_type === "VIDEO" ? m.thumbnail_url : m.media_url];
    const ok = await Promise.all(src.filter(Boolean).slice(0, 10).map((s, n) => bajar(s, `${c}-${n + 1}.jpg`).then((b) => (b ? n + 1 : 0)))); pubs.push({ c, n: ok.filter(Boolean) });
  }
  execFileSync("rclone", ["copy", dir, `drive:clientes/_prospectos/fotos/${bd.username}`, "--transfers", "12"]); rmSync(dir, { recursive: true, force: true }); return pubs;
}
async function una(linea) {
  const [l, cods] = MODO === "material" && linea.includes(":") ? linea.split(":") : [linea, ""]; const codigos = cods.split(",").map((x) => x.trim()).filter(Boolean);
  const [clave, resto] = l.includes("=") ? [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)] : ["", l]; const op = resto.split(",").map((x) => x.trim().replace(/^@/, "")).filter((x) => /^[A-Za-z0-9._]{2,30}$/.test(x)); const sirven = [];
  for (const u of op) {
    let bd = null; for (let k = 0; k < 4; k++) { try { bd = await descubrir(u); break; } catch { await dormir(15000 * (k + 1)); } }
    if (!bd) continue; if (MODO === "buscar") { if (bd.media_count >= 12 && bd.followers_count >= 120) sirven.push({ u: bd.username, s: bd.followers_count, p: bd.media_count }); if (sirven.length >= 2) break; continue; }
    hallados++; const base = { clave, pedido: op[0], u: bd.username, nombre: bd.name || "", bio: bd.biography || "", web: bd.website || "", seguidores: bd.followers_count, total: bd.media_count };
    salida.push({ ...base, pubs: MODO === "material" ? await bajarTodo(bd, codigos) : (bd.media?.data || []).map(pub) }); return;
  }
  if (sirven.length) { hallados++; salida.push({ clave, sirven }); } else salida.push({ clave, u: op[0], error: 1 });
}
mkdirSync(".eval", { recursive: true });
const guardar = (fin) => { writeFileSync(`.eval/${NOMBRE}.${MODO}.json`, JSON.stringify(salida)); writeFileSync(`.eval/${NOMBRE}.avance.txt`, `${new Date().toISOString()} · ${MODO} · ${fin ? "TERMINADO · " : ""}${salida.length} de ${lineas.length} · ${hallados} halladas · ${consultas} consultas · ${fotos} fotos · uso ${Math.round(uso)} %\n`); execFileSync("rclone", ["copy", ".eval", "drive:clientes/_prospectos"]); };
await sondear(); console.log(`Uso al empezar: ${Math.round(uso)} %`); guardar(); const reloj = setInterval(() => { try { guardar(); } catch {} }, 120000);
await Promise.all(Array.from({ length: MODO === "buscar" ? 4 : 2 }, async () => { while (i < lineas.length) { const l = lineas[i++]; const k = l.includes("=") ? l.slice(0, l.indexOf("=")) : l.split(":")[0].replace(/^@/, "").toLowerCase(); if (hechas.has(k)) continue; await una(l); if (consultas % 20 === 0) console.log(`${salida.length} de ${lineas.length}, ${hallados} halladas, ${consultas} consultas, uso ${Math.round(uso)} %, ${Math.round((Date.now() - inicio) / 60000)} min`); } }));
clearInterval(reloj); guardar(true); console.log(`Listo: ${hallados} de ${lineas.length}, ${consultas} consultas, ${fotos} fotos, uso ${Math.round(uso)} %, ${Math.round((Date.now() - inicio) / 60000)} min`);
