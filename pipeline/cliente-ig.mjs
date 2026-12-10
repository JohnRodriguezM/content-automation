/**
 * Material de arranque de un cliente desde su Instagram público (API oficial, business_discovery).
 * La cuenta sale de Drive (drive:clientes/<cliente>/instagram.txt) para no dejarla en el repo público.
 * Baja a .cliente-ig/: perfil.jpg (foto de perfil, casi siempre el logo), NN.jpg (fotos de sus publicaciones,
 * miniaturas en los videos) y perfil.json (nombre, bio, seguidores y los textos de sus publicaciones: sirven
 * para escribir sus guiones). El workflow lo sube a drive:clientes/<cliente>/material/instagram/.
 * En el log solo van conteos: nada de nombres, textos ni enlaces.
 */
import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";

const G = "https://graph.facebook.com/v24.0";
const IG_ID = "17841400545777008";
const TOKEN = process.env.META_TOKEN || "";
const CLIENTE = process.env.CLIENTE || "";
const MAX = Number(process.env.MAX || 60);
const POR_POST = Number(process.env.POR_POST || 3); // máximo de fotos por publicación, para cubrir más carros
const OUT = ".cliente-ig";
if (!TOKEN) throw new Error("Falta META_TOKEN");
if (!/^[a-z0-9-]+$/.test(CLIENTE)) throw new Error("CLIENTE inválido");

const usuario = execFileSync("rclone", ["cat", `drive:clientes/${CLIENTE}/instagram.txt`], { encoding: "utf8" })
  .split("\n").map((l) => l.trim().replace(/^@/, "")).find((l) => l && !l.startsWith("#"));
if (!usuario) throw new Error("instagram.txt está vacío");

const campos = "name,biography,website,followers_count,media_count,profile_picture_url," +
  `media.limit(50){caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count,children{media_type,media_url,thumbnail_url}}`;
const url = new URL(`${G}/${IG_ID}`);
url.searchParams.set("fields", `business_discovery.username(${usuario}){${campos}}`);
url.searchParams.set("access_token", TOKEN);
const res = await fetch(url);
const j = await res.json();
if (!res.ok || j.error) throw new Error((j.error?.message || `HTTP ${res.status}`).replaceAll(usuario, "…"));
const bd = j.business_discovery;

await mkdir(OUT, { recursive: true });
async function bajar(src, nombre) {
  if (!src) return false;
  try {
    const r = await fetch(src);
    if (!r.ok) return false;
    await writeFile(`${OUT}/${nombre}`, Buffer.from(await r.arrayBuffer()));
    return true;
  } catch { return false; }
}

const logo = await bajar(bd.profile_picture_url, "perfil.jpg");
// CLIPS=<código>,<código>: además baja el video original de esos reels a clips/<código>.mp4 (para el formato de recorrido)
const CLIPS = (process.env.CLIPS || "").split(",").map((c) => c.trim()).filter((c) => /^[A-Za-z0-9_-]+$/.test(c));
if (CLIPS.length) {
  await mkdir(`${OUT}/clips`, { recursive: true });
  for (const m of bd.media?.data || []) {
    const codigo = (m.permalink || "").split("/").filter(Boolean).pop();
    if (!CLIPS.includes(codigo)) continue;
    const ok = m.media_type === "VIDEO" && (await bajar(m.media_url, `clips/${codigo}.mp4`));
    console.log(`Clip ${CLIPS.indexOf(codigo) + 1}: ${ok ? "bajado" : m.media_url ? "no se pudo bajar" : "Instagram no da el archivo"}`);
  }
}
const posts = bd.media?.data || [];
let n = 0;
const publicaciones = [];
for (const m of posts) {
  const imgs = m.media_type === "CAROUSEL_ALBUM"
    ? (m.children?.data || []).map((c) => (c.media_type === "VIDEO" ? c.thumbnail_url : c.media_url))
    : [m.media_type === "VIDEO" ? m.thumbnail_url : m.media_url];
  const archivos = [];
  const codigo = (m.permalink || "").split("/").filter(Boolean).pop() || String(publicaciones.length);
  for (const src of imgs.slice(0, POR_POST)) {
    if (n >= MAX) break;
    const nombre = `${(m.timestamp || "").slice(0, 10)}-${codigo}-${archivos.length + 1}.jpg`;
    if (await bajar(src, nombre)) { archivos.push(nombre); n++; }
  }
  publicaciones.push({ fecha: (m.timestamp || "").slice(0, 10), tipo: m.media_product_type || m.media_type, likes: m.like_count ?? null,
    comentarios: m.comments_count ?? null, texto: m.caption || "", url: m.permalink, fotos: archivos });
}
await writeFile(`${OUT}/perfil.json`, JSON.stringify({
  nombre: bd.name || "", bio: bd.biography || "", web: bd.website || "", seguidores: bd.followers_count, publicaciones_total: bd.media_count,
  bajado: new Date().toISOString(), publicaciones,
}, null, 2));
console.log(`Perfil: ${bd.followers_count ?? "?"} seguidores, ${bd.media_count ?? "?"} publicaciones. Logo: ${logo ? "sí" : "no"}. Fotos bajadas: ${n} de ${posts.length} publicaciones recientes.`);
