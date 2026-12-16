/**
 * Resumen de los Instagram de los prospectos, para revisar los números de los mensajes antes de enviarlos.
 * Lee drive:clientes/<cliente>/material/instagram/perfil.json (lo deja cliente-ig.yml) de cada cliente de CLIENTES
 * y escribe drive:clientes/_prospectos/resumen-<fecha>.json con conteos por cliente. El log solo dice cuántos se
 * resumieron: nada de nombres, textos ni números de los negocios (el repo y sus logs son públicos).
 */
import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";

const CLIENTES = (process.env.CLIENTES || "").split(/[\s,]+/).filter((c) => /^[a-z0-9-]+$/.test(c));
if (!CLIENTES.length) throw new Error("Falta CLIENTES");
const hoy = new Date().toISOString().slice(0, 10);
const hace = (d) => new Date(Date.now() - d * 864e5).toISOString().slice(0, 10);
const mediana = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const TEL = /(\+?57\s?)?3\d{2}[\s.-]?\d{3}[\s.-]?\d{4}|wa\.me|whatsapp|whatsApp|WhatsApp/i;
const PRECIO = /\$\s?\d|\d+([.,]\d+)?\s?(millones|mill|M\b)/i;
const res = {};
let ok = 0;
for (const c of CLIENTES) {
  try {
    const p = JSON.parse(execFileSync("rclone", ["cat", `drive:clientes/${c}/material/instagram/perfil.json`], { encoding: "utf8" }));
    const pubs = (p.publicaciones || []).filter((x) => x.fecha).sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
    const u20 = pubs.slice(0, 20);
    const likes = u20.map((x) => x.likes ?? 0);
    const top = [...pubs].sort((a, b) => (b.likes ?? 0) - (a.likes ?? 0)).slice(0, 3)
      .map((x) => ({ fecha: x.fecha, likes: x.likes, comentarios: x.comentarios, tipo: x.tipo, texto: (x.texto || "").replace(/\s+/g, " ").slice(0, 70) }));
    res[c] = {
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
  } catch (e) { res[c] = { error: String(e.message || e).slice(0, 80).replaceAll(c, "…") }; }
}
await mkdir(".resumen", { recursive: true });
await writeFile(`.resumen/resumen-${hoy}.json`, JSON.stringify(res, null, 1));
execFileSync("rclone", ["copy", ".resumen", "drive:clientes/_prospectos"]);
console.log(`Resumidos ${ok} de ${CLIENTES.length}.`);
