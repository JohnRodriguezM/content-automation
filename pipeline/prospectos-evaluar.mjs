/**
 * Consulta el Instagram público de candidatos a cliente (API oficial, business_discovery). Tres modos:
 *   buscar    cada línea trae varias formas posibles de la cuenta ("clave|telefono|ciudad|nombre=forma1,forma2"); mira cuál existe y si es
 *             el mismo negocio (su teléfono en la bio, o nombre y ciudad). En cuanto la comprueba, deja de buscar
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
  buscar: "username,name,biography,website,followers_count,media_count",
  perfil: "username,name,biography,website,followers_count,media_count,media.limit(15){caption,media_type,media_product_type,permalink,timestamp,like_count,comments_count}",
  material: "username,name,biography,website,followers_count,media_count,profile_picture_url,media.limit(15){media_type,media_url,thumbnail_url,permalink,timestamp,children{media_type,media_url}}",
};
const dormir = (ms) => new Promise((r) => setTimeout(r, ms)), G = "https://graph.facebook.com/v24.0", ID = "17841400545777008";
const lineas = execFileSync("rclone", ["cat", `drive:clientes/_prospectos/${NOMBRE}.txt`], { encoding: "utf8" }).split("\n").map((l) => l.trim()).filter(Boolean);
// Si la lista ya se había empezado, sigue donde quedó
const salida = (() => { try { return JSON.parse(execFileSync("rclone", ["cat", `drive:clientes/_prospectos/${NOMBRE}.${MODO}.json`], { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] })); } catch { return []; } })();
const hechas = new Set(salida.flatMap((x) => [x.clave, (x.u || "").toLowerCase(), (x.pedido || "").toLowerCase()]).filter(Boolean));
let uso = 0, det = [0, 0, 0], consultas = 0, hallados = 0, i = 0, fotos = 0, LOTE = { perfil: 8, material: 4 }[MODO] || 1; const inicio = Date.now();
const leerUso = (r) => { try { const v = JSON.parse(r.headers.get("x-app-usage") || "null"); if (v) { det = [v.call_count || 0, v.total_cputime || 0, v.total_time || 0]; uso = Math.max(...det); } } catch {} };
async function sondear() { try { leerUso(await fetch(`${G}/me?fields=id&access_token=${TOKEN}`, { signal: AbortSignal.timeout(20000) })); } catch {} }
// Mientras el uso esté alto espera uno solo por todos y pregunta cada 5 minutos: preguntar también gasta del límite
let espera = null; const frenar = async () => { while (uso >= TOPE) { espera ??= (async () => { await dormir(300000); await sondear(); espera = null; })(); await espera; } };
async function descubrir(usuario) {
  await frenar();
  const u = new URL(`${G}/${ID}`); u.searchParams.set("fields", `business_discovery.username(${usuario}){${CAMPOS[MODO]}}`); u.searchParams.set("access_token", TOKEN);
  const r = await fetch(u, { signal: AbortSignal.timeout(45000) }); consultas++; leerUso(r); const j = await r.json();
  if (j.error) { if ([4, 17, 32, 613, 80002].includes(j.error.code)) { uso = 100; throw new Error("LIMITE"); } return null; }
  return j.business_discovery;
}
// Varias cuentas en una sola consulta: gasta mucho menos del límite. Si una no existe falla todo el grupo, y ese grupo se va de a una
const alias = (k) => `cuenta_${String.fromCharCode(97 + k)}`;
async function varias(us) {
  await frenar(); const antes = det.join("/"), u = new URL(`${G}/${ID}`); u.searchParams.set("fields", us.map((x, k) => `business_discovery.username(${x}).as(${alias(k)}){${CAMPOS[MODO]}}`).join(",")); u.searchParams.set("access_token", TOKEN);
  const r = await fetch(u, { signal: AbortSignal.timeout(90000) }); consultas++; leerUso(r); const j = await r.json(); const limpio = (t) => us.reduce((a, x) => a.split(x).join("*"), String(t || "")).slice(0, 160);
  if (j.error) { console.log(`Grupo de ${us.length}: error ${j.error.code}/${j.error.error_subcode || 0} ${limpio(j.error.message)}`); if ([4, 17, 32, 613, 80002].includes(j.error.code)) { uso = 100; throw new Error("LIMITE"); } return { no: j.error.code !== 110 && !/cannot be found|invalid user/i.test(j.error.message || "") ? [] : us.filter((x) => new RegExp(`(^|[^A-Za-z0-9._])${x.replace(/\./g, "\\.")}([^A-Za-z0-9._]|$)`, "i").test(`${j.error.message || ""} ${j.error.error_user_title || ""} ${j.error.error_user_msg || ""}`)) }; }
  const res = us.map((_, k) => j[alias(k)] || null); console.log(`Grupo de ${us.length}: ${res.filter(Boolean).length} bien, uso ${antes} -> ${det.join("/")}`); return { res };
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
const sin = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** ¿Es el mismo negocio? "tel": su teléfono está en la bio o en la web; "ciudad": coinciden nombre y ciudad; "": no se sabe */
function comprobar(bd, tel, ciudad, nombre) {
  const t = `${bd.name || ""} ${bd.biography || ""} ${bd.website || ""}`, n = t.replace(/\D/g, ""), T = sin(`${t} ${bd.username}`), d = (tel || "").replace(/\D/g, "").slice(-10);
  if (d.length >= 7 && (n.includes(d) || n.includes(d.slice(-7)))) return "tel";
  const pal = sin(nombre).split(/[^a-z0-9]+/).filter((x) => x.length > 2 && !/^(sas|ltda|los|las|del|the|and|para|compra|venta|carros|autos|usados|motos|inmobiliaria|constructora|muebles|cocinas|integrales)$/.test(x)), c = sin(ciudad);
  return c && T.includes(c) && pal.length && pal.every((x) => T.replace(/[^a-z0-9]/g, "").includes(x)) ? "ciudad" : "";
}
const ficha = async (bd, base, codigos) => { hallados++; salida.push({ ...base, u: bd.username, nombre: bd.name || "", bio: bd.biography || "", web: bd.website || "", seguidores: bd.followers_count, total: bd.media_count, pubs: MODO === "material" ? await bajarTodo(bd, codigos) : (bd.media?.data || []).map(pub) }); };
const partir = (linea) => { const [l, cods] = MODO === "material" && linea.includes(":") ? linea.split(":") : [linea, ""]; return { u: l.trim().replace(/^@/, ""), codigos: (cods || "").split(",").map((x) => x.trim()).filter(Boolean) }; };
/** Un grupo de cuentas exactas; devuelve las líneas que hay que intentar de a una */
async function grupo(ls) {
  let g = ls.map(partir), res = null;
  for (let v = 0, k = 0; v < ls.length && k < 4 && g.length;) {
    let q; try { q = await varias(g.map((x) => x.u)); } catch { await dormir(15000 * ++k); continue; }
    if (q.res) { res = q.res; break; } if (!q.no.length) break; v++;
    // La respuesta dice cuál no existe: se saca esa y se repite con las demás
    for (const x of q.no) { salida.push({ clave: "", u: x, error: 1 }); ls = ls.filter((l) => partir(l).u !== x); g = g.filter((y) => y.u !== x); }
  }
  if (!res) return ls; const faltan = []; for (let k = 0; k < g.length; k++) { if (res[k]) await ficha(res[k], { clave: "", pedido: g[k].u }, g[k].codigos); else faltan.push(ls[k]); } return faltan;
}
async function una(linea) {
  const [l, cods] = MODO === "material" && linea.includes(":") ? linea.split(":") : [linea, ""]; const codigos = cods.split(",").map((x) => x.trim()).filter(Boolean);
  const [clavec, resto] = l.includes("=") ? [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)] : ["", l]; const op = resto.split(",").map((x) => x.trim().replace(/^@/, "")).filter((x) => /^[A-Za-z0-9._]{2,30}$/.test(x)); const sirven = [], [clave, tel, ciudad, nombre] = clavec.split("|");
  for (const u of op) {
    let bd = null; for (let k = 0; k < 4; k++) { try { bd = await descubrir(u); break; } catch { await dormir(15000 * (k + 1)); } }
    if (!bd) continue; if (MODO === "buscar") { const v = comprobar(bd, tel, ciudad, nombre); if (bd.media_count >= 12 && bd.followers_count >= 120) sirven.push({ u: bd.username, n: bd.name || "", b: (bd.biography || "").slice(0, 220), w: bd.website || "", s: bd.followers_count, p: bd.media_count, v }); if (v === "tel" || sirven.length >= 3) break; continue; }
    await ficha(bd, { clave, pedido: op[0] }, codigos); return;
  }
  if (sirven.length) { hallados++; salida.push({ clave, sirven }); } else salida.push({ clave, u: op[0], error: 1 });
}
mkdirSync(".eval", { recursive: true });
const guardar = (fin) => { writeFileSync(`.eval/${NOMBRE}.${MODO}.json`, JSON.stringify(salida)); writeFileSync(`.eval/${NOMBRE}.avance.txt`, `${new Date().toISOString()} · ${MODO} · ${fin ? "TERMINADO · " : ""}${salida.length} de ${lineas.length} · ${hallados} halladas · ${consultas} consultas · ${fotos} fotos · uso ${Math.round(uso)} %\n`); execFileSync("rclone", ["copy", ".eval", "drive:clientes/_prospectos"]); };
await sondear(); console.log(`Uso al empezar: ${det.join("/")} %`); guardar(); const reloj = setInterval(() => { try { guardar(); } catch {} }, 120000);
await Promise.all(Array.from({ length: MODO === "buscar" ? 4 : 2 }, async () => { while (i < lineas.length) { const l = lineas[i++]; const clave = (l) => l.includes("=") ? l.slice(0, l.indexOf("=")).split("|")[0] : l.split(":")[0].replace(/^@/, "").toLowerCase(); if (hechas.has(clave(l))) continue;
  if (LOTE > 1 && !l.includes("=")) { const g = [l]; while (g.length < LOTE && i < lineas.length) { const m = lineas[i++]; if (!hechas.has(clave(m))) g.push(m); } const faltan = g.length > 1 ? await grupo(g) : g; if (g.length > 1 && faltan.length === g.length) LOTE = Math.max(1, Math.floor(LOTE / 2)); for (const m of faltan) await una(m); }
  else await una(l);
  if (consultas % 20 === 0) console.log(`${salida.length} de ${lineas.length}, ${hallados} halladas, ${consultas} consultas, uso ${det.join("/")} %, ${Math.round((Date.now() - inicio) / 60000)} min`); } }));
clearInterval(reloj); guardar(true); console.log(`Listo: ${hallados} de ${lineas.length}, ${consultas} consultas, ${fotos} fotos, uso ${Math.round(uso)} %, ${Math.round((Date.now() - inicio) / 60000)} min`);
