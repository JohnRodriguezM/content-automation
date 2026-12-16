/**
 * Resumen de los Instagram de los prospectos, para revisar los números de los mensajes antes de enviarlos.
 * Lee drive:clientes/<cliente>/material/instagram/perfil.json (lo deja cliente-ig.yml) de cada cliente de CLIENTES
 * y escribe drive:clientes/_prospectos/resumen-<fecha>.json con conteos por cliente. El log solo dice cuántos se
 * resumieron: nada de nombres, textos ni números de los negocios (el repo y sus logs son públicos).
 */
import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";

const CLIENTES = (process.env.CLIENTES || "").split(/[\s,]+/).filter((c) => /^[a-z0-9-]+$/.test(c));
// MODO=candidatos: en vez de perfiles ya bajados, consulta los usuarios de drive:clientes/_prospectos/candidatos.txt
// (uno por línea) con business_discovery de la API de Meta. Así los usuarios no quedan en el repo ni en el log.
const MODO = process.env.MODO || "perfiles";
if (MODO !== "candidatos" && !CLIENTES.length) throw new Error("Falta CLIENTES");
const hoy = new Date().toISOString().slice(0, 10);
const hace = (d) => new Date(Date.now() - d * 864e5).toISOString().slice(0, 10);
const mediana = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const TEL = /(\+?57\s?)?3\d{2}[\s.-]?\d{3}[\s.-]?\d{4}|wa\.me|whatsapp|whatsApp|WhatsApp/i;
const PRECIO = /\$\s?\d|\d+([.,]\d+)?\s?(millones|mill|M\b)/i;
async function descubrir(usuario) {
  const campos = "name,biography,website,followers_count,media_count," +
    "media.limit(50){caption,media_product_type,media_type,timestamp,like_count,comments_count}";
  const url = new URL("https://graph.facebook.com/v24.0/17841400545777008");
  url.searchParams.set("fields", `business_discovery.username(${usuario}){${campos}}`);
  url.searchParams.set("access_token", process.env.META_TOKEN || "");
  const j = await (await fetch(url)).json();
  if (j.error) throw new Error(j.error.message || "error de Meta");
  const bd = j.business_discovery;
  return { nombre: bd.name || "", bio: bd.biography || "", web: bd.website || "", seguidores: bd.followers_count,
    publicaciones_total: bd.media_count, bajado: new Date().toISOString(),
    publicaciones: (bd.media?.data || []).map((m) => ({ fecha: (m.timestamp || "").slice(0, 10), tipo: m.media_product_type || m.media_type,
      likes: m.like_count ?? null, comentarios: m.comments_count ?? null, texto: m.caption || "" })) };
}
const lista = MODO === "candidatos"
  ? execFileSync("rclone", ["cat", "drive:clientes/_prospectos/candidatos.txt"], { encoding: "utf8" }).split("\n").map((l) => l.trim().replace(/^@/, "")).filter((l) => /^[A-Za-z0-9._]+$/.test(l))
  : CLIENTES;
const res = {};
let ok = 0;
for (const c of lista) {
  try {
    const p = MODO === "candidatos" ? await descubrir(c)
      : JSON.parse(execFileSync("rclone", ["cat", `drive:clientes/${c}/material/instagram/perfil.json`], { encoding: "utf8" }));
    const pubs = (p.publicaciones || []).filter((x) => x.fecha).sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
    const u20 = pubs.slice(0, 20);
    const likes = u20.map((x) => x.likes ?? 0);
    const top = [...pubs].sort((a, b) => (b.likes ?? 0) - (a.likes ?? 0)).slice(0, 3)
      .map((x) => ({ fecha: x.fecha, likes: x.likes, comentarios: x.comentarios, tipo: x.tipo, texto: (x.texto || "").replace(/\s+/g, " ").slice(0, 70) }));
    res[c] = {
      ...(MODO === "candidatos" ? { nombre: p.nombre, bio: p.bio.replace(/\s+/g, " ").slice(0, 220), web: p.web } : {}),
      bajado: p.bajado, seguidores: p.seguidores, publicaciones_total: p.publicaciones_total,
      ultima: pubs[0]?.fecha || null, pub_30d: pubs.filter((x) => x.fecha >= hace(30)).length,
      desde_10dic: pubs.filter((x) => x.fecha >= "2026-12-10").map((x) => ({ fecha: x.fecha, likes: x.likes, comentarios: x.comentarios, tipo: x.tipo })),
      ultimas20: {
        likes_mediana: mediana(likes), likes_promedio: likes.length ? +(likes.reduce((a, b) => a + b, 0) / likes.length).toFixed(1) : null,
        likes_max: Math.max(0, ...likes), sin_comentarios: u20.filter((x) => !x.comentarios).length,
        con_telefono: u20.filter((x) => TEL.test(x.texto || "")).length, con_precio: u20.filter((x) => PRECIO.test(x.texto || "")).length,
        reels: u20.filter((x) => /REELS|VIDEO/.test(x.tipo || "")).length, desde: u20.at(-1)?.fecha || null,
      },
      ultimas50: { n: pubs.length, reels: pubs.filter((x) => /REELS|VIDEO/.test(x.tipo || "")).length },
      top,
    };
    ok++;
  } catch (e) { res[c] = { error: String(e.message || e).slice(0, 120) }; }
}
await mkdir(".resumen", { recursive: true });
await writeFile(`.resumen/resumen-${MODO === "candidatos" ? "candidatos-" : ""}${hoy}.json`, JSON.stringify(res, null, 1));
execFileSync("rclone", ["copy", ".resumen", "drive:clientes/_prospectos"]);
console.log(`Resumidos ${ok} de ${lista.length}.`);
