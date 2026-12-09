/**
 * Lo que está pegando en el nicho, en Instagram, por la API oficial (sin el computador de John).
 *
 * Dos fuentes:
 *   1. Hashtags del nicho: los "top media" que Instagram muestra para cada uno (ig_hashtag_search + top_media).
 *   2. Cuentas del nicho (opcional): las publicaciones recientes de cuentas de creador o empresa (business_discovery).
 *      La lista sale de Drive (drive:nicho/cuentas.txt, una cuenta por línea) para no dejarla en el repo público.
 *
 * Salida: líneas "NICHO {...}" con fuente ("#hashtag" o "cuenta"), fecha, likes, comentarios, tipo, texto (inicio del
 * caption, sin @ ni enlaces) y url. Nunca imprime nombres de usuario. Las lee el Radar para elegir temas: solo el tema,
 * nunca el guion ni el video de otro.
 *
 * Límites de Instagram: máximo 30 hashtags distintos por semana; las vistas de videos ajenos no salen por la API
 * (se ordena por likes: los comentarios no sirven, porque muchos piden "comenta X" para mandar un enlace).
 */
import { execFileSync } from "node:child_process";

const G = "https://graph.facebook.com/v24.0";
const IG_ID = "17841400545777008";
const TOKEN = process.env.META_TOKEN || "";
const DIAS = Number(process.env.DIAS || 60);
const MAX = Number(process.env.MAX || 60);
// 9-dic: la búsqueda por hashtag pide "Instagram Public Content Access" (revisión de Meta); mientras no esté aprobada,
// solo se usan las cuentas. Para probarla: input hashtags del workflow.
const HASHTAGS = (process.env.HASHTAGS || "")
  .split(",").map((h) => h.trim().replace(/^#/, "").toLowerCase()).filter(Boolean);

async function api(ruta, params = {}) {
  const url = new URL(`${G}/${ruta}`);
  for (const [k, v] of Object.entries({ ...params, access_token: TOKEN })) url.searchParams.set(k, v);
  const res = await fetch(url);
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error) throw new Error(j.error?.message || `HTTP ${res.status}`);
  return j;
}

const limpio = (t = "") => t.replace(/@[\w.]+/g, "@…").replace(/https?:\/\/\S+|www\.\S+/g, "").replace(/\s+/g, " ").trim().slice(0, 180);
const desde = Date.now() - DIAS * 864e5;
const vistos = new Map();
function sumar(m, fuente) {
  if (!m?.permalink || vistos.has(m.permalink)) return;
  if (m.timestamp && new Date(m.timestamp).getTime() < desde) return;
  const likes = m.like_count ?? 0, comentarios = m.comments_count ?? 0;
  vistos.set(m.permalink, {
    fuente, fecha: (m.timestamp || "").slice(0, 10), likes, comentarios,
    tipo: m.media_product_type || m.media_type || "", texto: limpio(m.caption), url: m.permalink, puntaje: likes,
  });
}

if (!TOKEN) throw new Error("Falta META_TOKEN");

// 1. Hashtags
for (const tag of HASHTAGS) {
  try {
    const { data } = await api("ig_hashtag_search", { user_id: IG_ID, q: tag });
    const id = data?.[0]?.id;
    if (!id) { console.log(`#${tag}: no existe`); continue; }
    const top = await api(`${id}/top_media`, { user_id: IG_ID, limit: 50, fields: "caption,like_count,comments_count,media_type,media_product_type,permalink,timestamp" });
    const n = vistos.size;
    for (const m of top.data || []) sumar(m, `#${tag}`);
    console.log(`#${tag}: ${(top.data || []).length} publicaciones, ${vistos.size - n} nuevas de los últimos ${DIAS} días`);
  } catch (e) { console.log(`#${tag}: ✘ ${e.message}`); }
}

// 2. Cuentas del nicho (lista en Drive; si no hay, se salta)
let cuentas = [];
try {
  cuentas = execFileSync("rclone", ["cat", "drive:nicho/cuentas.txt"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
    .split("\n").map((c) => c.trim().replace(/^@/, "")).filter((c) => c && !c.startsWith("#"));
} catch {}
let i = 0;
for (const c of cuentas) {
  i++;
  try {
    const j = await api(IG_ID, { fields: `business_discovery.username(${c}){media.limit(30){caption,like_count,comments_count,media_type,media_product_type,permalink,timestamp}}` });
    const n = vistos.size;
    for (const m of j.business_discovery?.media?.data || []) sumar(m, "cuenta");
    console.log(`cuenta ${i}: ${vistos.size - n} publicaciones de los últimos ${DIAS} días`);
  } catch (e) { console.log(`cuenta ${i}: ✘ ${e.message.replace(new RegExp(c, "gi"), "…")}`); }
}

const lista = [...vistos.values()].sort((a, b) => b.puntaje - a.puntaje).slice(0, MAX);
console.log(`== ${vistos.size} publicaciones del nicho; las ${lista.length} con más likes:`);
for (const { puntaje, ...x } of lista) console.log(`NICHO ${JSON.stringify(x)}`);
