/**
 * Evalúa candidatos a cliente con su Instagram público (API oficial, business_discovery) y deja todo lo que hace falta
 * para escogerlos y escribir sus piezas: perfil, textos de las últimas 50 publicaciones y las direcciones de sus fotos.
 * Lee drive:clientes/_prospectos/<NOMBRE>.txt: una cuenta por línea, o varias formas posibles separadas por coma (se
 * queda con la primera que exista). Un "clave=" al comienzo de la línea pasa tal cual a la salida (para cruzar con Maps).
 * Escribe drive:clientes/_prospectos/<NOMBRE>.eval.json. El log solo lleva conteos: nada de nombres ni cuentas.
 */
import { execFileSync } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";

const NOMBRE = (process.env.NOMBRE || "").replace(/[^a-z0-9-]/g, "");
const TOKEN = process.env.META_TOKEN || "";
if (!NOMBRE || !TOKEN) throw new Error("Falta NOMBRE o META_TOKEN");
const TOPE = Number(process.env.TOPE || 65); // % de uso de la API al que se frena: la misma cuenta publica el canal
const lineas = execFileSync("rclone", ["cat", `drive:clientes/_prospectos/${NOMBRE}.txt`], { encoding: "utf8" }).split("\n").map((l) => l.trim()).filter(Boolean);
const campos = "username,name,biography,website,followers_count,media_count,profile_picture_url,media.limit(24){caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count,children{media_type,media_url,thumbnail_url}}";
let uso = 0, llamadas = 0, avisos = 0;
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
// La consulta más barata que existe, solo para leer cuánto uso lleva la app en la última hora
async function sondear() {
  try { const r = await fetch(`https://graph.facebook.com/v24.0/me?fields=id&access_token=${TOKEN}`, { signal: AbortSignal.timeout(20000) }); const v = JSON.parse(r.headers.get("x-app-usage") || "null"); if (v) uso = Math.max(v.call_count || 0, v.total_cputime || 0, v.total_time || 0); } catch {}
}
async function descubrir(usuario, ligero = false) {
  while (uso >= TOPE) { if (avisos++ % 10 === 0) console.log(`En pausa: uso ${Math.round(uso)} %, ${llamadas} consultas`); await dormir(60000); await sondear(); }
  const url = new URL("https://graph.facebook.com/v24.0/17841400545777008");
  url.searchParams.set("fields", `business_discovery.username(${usuario}){${ligero ? "username,followers_count,media_count" : campos}}`);
  url.searchParams.set("access_token", TOKEN);
  const r = await fetch(url, { signal: AbortSignal.timeout(40000) }); llamadas++;
  let u = 0; const ver = [];
  for (const h of ["x-app-usage", "x-business-use-case-usage"]) {
    try { const v = JSON.parse(r.headers.get(h) || "null"); if (!v) continue;
      for (const f of h === "x-app-usage" ? [v] : Object.values(v).flat()) { u = Math.max(u, f.call_count || 0, f.total_cputime || 0, f.total_time || 0); ver.push([h === "x-app-usage" ? "app" : f.type, f.call_count, f.total_cputime, f.total_time].join("/")); } } catch {}
  }
  uso = u; if (llamadas <= 3 || llamadas % 10 === 0) console.log(`${llamadas} consultas, ${hallados} halladas, uso ${ver.join(" ") || "sin dato"}`);
  const j = await r.json();
  if (j.error) { if ([4, 17, 32, 613, 80002].includes(j.error.code)) { console.log(`Límite (${j.error.code})`); uso = 100; throw new Error("LIMITE"); } return null; }
  return j.business_discovery;
}
const salida = []; let i = 0, hallados = 0;
async function trabajador() {
  while (i < lineas.length) {
    const l = lineas[i++];
    const [clave, resto] = l.includes("=") ? [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)] : ["", l];
    const opciones = resto.split(",").map((x) => x.trim().replace(/^@/, "")).filter((x) => /^[A-Za-z0-9._]{2,30}$/.test(x));
    let bd = null;
    for (const u of opciones) {
      for (let k = 0; k < 3 && !bd; k++) { try { bd = await descubrir(u, opciones.length > 1); break; } catch { await dormir(20000 * (k + 1)); } }
      if (bd && opciones.length > 1) { if ((bd.media_count ?? 0) < 12 || (bd.followers_count ?? 0) < 150) { bd = null; continue; } try { bd = (await descubrir(u)) ?? null; } catch { bd = null; } }
      if (bd) break;
    }
    if (!bd) { salida.push({ clave, pedido: opciones[0], error: "no está" }); continue; }
    hallados++;
    salida.push({ clave, pedido: opciones[0], u: bd.username, nombre: bd.name || "", bio: bd.biography || "", web: bd.website || "", seguidores: bd.followers_count, total: bd.media_count,
      perfil: bd.profile_picture_url || "", pubs: (bd.media?.data || []).map((m) => ({ c: (m.permalink || "").split("/").filter(Boolean).pop(), f: (m.timestamp || "").slice(0, 10),
        t: m.media_product_type === "REELS" ? "REEL" : m.media_type, l: m.like_count ?? null, k: m.comments_count ?? null, x: m.caption || "",
        i: m.media_type === "CAROUSEL_ALBUM" ? (m.children?.data || []).filter((c) => c.media_type !== "VIDEO").map((c) => c.media_url) : [m.media_type === "VIDEO" ? m.thumbnail_url : m.media_url].filter(Boolean) })) });
  }
}
mkdirSync(".eval", { recursive: true });
const guardar = () => { writeFileSync(`.eval/${NOMBRE}.eval.json`, JSON.stringify(salida)); writeFileSync(`.eval/${NOMBRE}.avance.txt`, `${new Date().toISOString()} · ${i} de ${lineas.length} · ${hallados} halladas · ${llamadas} consultas · uso ${Math.round(uso)} %\n`); execFileSync("rclone", ["copy", ".eval", "drive:clientes/_prospectos"]); };
await sondear(); guardar(); const reloj = setInterval(() => { try { guardar(); } catch {} }, 150000);
await Promise.all(Array.from({ length: Number(process.env.HILOS || 2) }, trabajador));
clearInterval(reloj); guardar();
console.log(`Hallados ${hallados} de ${lineas.length}. Consultas: ${llamadas}. Uso de la API: ${Math.round(uso)} %.`);
