/**
 * Qué sale, cuándo y en qué red en las cuentas de John. Lo usan los textos para publicar (captions.ts: "lo próximo es…"), las
 * respuestas a comentarios (contexto.mjs) y los anuncios (anunciar.mjs). Lee temas/historial.json y guiones/.
 *
 * Nunca dice la respuesta de un video ni la marca o persona del Día: solo el título que ya lleva la portada.
 * Sin dependencias: Node 20.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const json = (f, si) => { try { return JSON.parse(readFileSync(path.join(RAIZ, f), "utf8")); } catch { return si; } };

export const limpio = (s) => String(s || "").replace(/\[\[|\]\]/g, "").replace(/\[[a-z ]+\]\s*/g, "").replace(/\s+/g, " ").trim();
export const norm = (s) => limpio(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/**
 * Serie del Día, formato nuevo (John, 1-ene-2027; Límite 18 de estrategia.md): desde este Día dura 35 s en total, abre con la marca (sin
 * clip de cara al inicio ni "Día N" de primero) y dos de cada tres son de persona. Los Días 18 a 20 ya estaban hechos.
 */
export const DIA_NUEVO = 21;
/** John: "vamos a intentarlo hasta el dia 100" (25-mar-2027). */
export const DIA_FINAL = 100;
/** ¿Ese Día es de una persona? Días 5 a 20: uno de cada tres (5, 8, 11…). Desde el 21: todos menos los múltiplos de 3 (así el 30, recapitulación, es de empresa). */
export const diaDePersona = (n) => (n >= DIA_NUEVO ? n % 3 !== 0 : n >= 5 && n % 3 === 2);

let _h = null;
export const historial = () => (_h ||= json("temas/historial.json", []));
const _g = new Map();
/** El guion de ese id, o null. */
export function guion(id) {
  if (!id) return null;
  if (!_g.has(id)) _g.set(id, existsSync(path.join(RAIZ, "guiones", `${id}.json`)) ? json(`guiones/${id}.json`, null) : null);
  return _g.get(id);
}
export const entrada = (id) => historial().find((x) => x.id === id) || null;
/** Para pruebas y para quien acaba de escribir un guion que todavía no está en el historial. */
export const recargar = () => { _h = null; _g.clear(); };

// Hora de cada franja del calendario por red (las mismas de publicar-tiktok.mjs y publicar-meta.mjs). null = ahí no sale.
const HORAS = {
  tiktok: { "07:30": "07:30", "10:30": "10:30", "12:30": "12:30", "14:30": "14:30", "16:30": "16:30", "19:30": "19:30", "21:00": "21:00", "21:45": "21:45" },
  youtube: { "12:30": "12:30" }, // y los de IA (John, 28-dic: 3 al día)
  ig: { "10:30": "10:30", "12:30": "13:30", "14:30": "14:30", "16:30": "17:30", "19:30": "19:30", "21:00": "20:30", "21:45": "22:30" },
};
HORAS.fb = HORAS.ig;
/** A qué hora sale en esa red (o null si no sale). */
export function horaEn(x, red) {
  if (!/^\d\d:\d\d$/.test(x?.franja || "") || x.publicado === true || (Array.isArray(x.soloEn) && !x.soloEn.includes(red))) return null;
  if (red === "youtube" && x.categoria === "ia") return x.franja;
  return HORAS[red]?.[x.franja] || null;
}
export const diaDe = (x) => x.publicarEl || x.id.slice(0, 10);
export const cuandoSale = (x, red) => { const h = horaEn(x, red); return h ? new Date(`${diaDe(x)}T${h}:00-05:00`) : null; };

export const esIA = (x) => x?.categoria === "ia";
export const esRivalidad = (id) => { const g = guion(id); return limpio(g?.portada?.serie) === "Guerra de marcas" || /-contra-/.test(id || ""); };
/** Los dos bandos de una rivalidad, en el orden del título: ["Olímpica", "Éxito"]; [] si no es una rivalidad. */
export function bandos(id) {
  if (!esRivalidad(id)) return [];
  const slug = norm(String(id).slice(11).replace(/-parte-\d+$/, "").split("-contra-").join(" contra ").replace(/-/g, " ")).split(" contra ");
  // El nombre bonito (tildes y mayúsculas: "DiDi", "Antioqueño") sale de la portada o de protagonistas; si no está, del slug.
  const portada = String(guion(id)?.portada?.texto || "");
  const lista = Object.values(json("temas/marcas-primera-fila.json", {}).categorias || {}).flat();
  const ps = [...[...portada.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1]), ...(entrada(id)?.protagonistas || []), ...lista, ...limpio(portada).split(/[\s¿?¡!,.:]+/)].filter((x) => norm(x).length > 1);
  if (slug.length < 2) return (entrada(id)?.protagonistas || []).slice(0, 2);
  const bonito = (s) => ps.find((p) => norm(p) === s) || ps.find((p) => norm(p).startsWith(s) || s.startsWith(norm(p))) || s.replace(/\b[a-z]/g, (c) => c.toUpperCase());
  return [bonito(slug[0]), bonito(slug[1])];
}

/** Cómo se anuncia un video sin contar nada: "la pelea de D1 contra Oxxo", "el Día 8 del reto", "¿De dónde es el Milo?". */
export function titulo(id) {
  const g = guion(id), x = entrada(id);
  if (!g) return "";
  if (g.dia?.n || x?.serie === "dia") return `el Día ${g.dia?.n ?? x?.dia} del reto`;
  const b = bandos(id);
  if (b.length === 2 && !/-parte-\d+$/.test(id)) return `${b[0]} contra ${b[1]}`;
  return limpio(g.portada?.texto) || limpio(g.pregunta_principal);
}

/**
 * Prueba E13 (29-dic): ¿este video lleva la franja de seguir después de la respuesta (FranjaSeguir en src/Impacto.tsx)?
 * De las dos rivalidades del día la lleva una sola, para comparar en las mismas fechas: la de las 12:30 los días impares y la de las 19:30 los
 * pares. Las partes 2, noticias y hits (14:30 y 21:45) la llevan siempre. La 07:30 no (ya pide seguir con la voz y se mide aparte el 3-ene), ni
 * el Día ni los de IA. `"franjaSeguir": true|false` en el historial manda sobre la regla.
 */
export function franjaSeguir(x) {
  if (!x || x.narrador !== "john" || x.categoria !== "marcas-colombia" || x.serie === "dia") return false;
  if (typeof x.franjaSeguir === "boolean") return x.franjaSeguir;
  const dia = diaDe(x), par = Number(dia.slice(8)) % 2 === 0;
  if (dia === "2026-12-29") return x.franja === "21:45"; // los demás de ese día ya estaban hechos
  return dia > "2026-12-29" && ["14:30", "21:45", par ? "19:30" : "12:30"].includes(x.franja);
}

/** Lo que sale en esa red desde `ahora`, en orden: [{ id, cuando: Date, titulo, marcas, ia, dia }]. */
export function agenda(red, ahora = new Date(), dias = 3) {
  const fin = new Date(ahora.getTime() + dias * 864e5);
  return historial()
    .filter((x) => x.narrador === "john" && (x.categoria === "marcas-colombia" || esIA(x)))
    .map((x) => ({ id: x.id, cuando: cuandoSale(x, red), titulo: titulo(x.id), marcas: x.serie === "dia" ? [] : x.protagonistas || [], ia: esIA(x), dia: x.serie === "dia" }))
    .filter((x) => x.cuando && x.titulo && x.cuando > ahora && x.cuando <= fin)
    .sort((a, b) => a.cuando - b.cuando);
}

// El carrusel de TikTok sale horas después de su video (las mismas horas de publicar-tiktok.mjs): lo próximo se cuenta desde ahí.
const HORA_CARRUSEL = { "07:30": "12:00", "19:30": "20:45" };
/**
 * El que sigue después de `id` en esa red (del mismo tema: marcas con marcas, IA con IA), si sale en las 36 h siguientes.
 * carrusel: cuenta desde la hora en que sale el carrusel de ese video, no el video.
 */
export function siguiente(id, red, ahora = new Date(), { carrusel = false } = {}) {
  const x = entrada(id);
  const h = carrusel && HORA_CARRUSEL[x?.franja];
  const desde = (h && new Date(`${diaDe(x)}T${h}:00-05:00`)) || (x && cuandoSale(x, red)) || (x && new Date(`${diaDe(x)}T${/^\d\d:\d\d$/.test(x.franja || "") ? x.franja : "12:00"}:00-05:00`)) || ahora;
  const base = desde > ahora ? desde : ahora;
  const ia = esIA(x);
  return agenda(red, base, 1.5).find((y) => y.id !== id && y.ia === ia) || null;
}

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const enBogota = (d) => new Date(d.getTime() - 5 * 3600e3);
/** "hoy a las 7:30 p. m.", "mañana a las 10:30 a. m.", "el 24 de dic". */
export function cuandoEnPalabras(d, ahora = new Date()) {
  const a = enBogota(d), h = enBogota(ahora);
  const dias = Math.round((Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), a.getUTCDate()) - Date.UTC(h.getUTCFullYear(), h.getUTCMonth(), h.getUTCDate())) / 864e5);
  const hh = a.getUTCHours(), hora = `${hh % 12 || 12}:${String(a.getUTCMinutes()).padStart(2, "0")} ${hh < 12 ? "a. m." : "p. m."}`;
  return dias === 0 ? `hoy a las ${hora}` : dias === 1 ? `mañana a las ${hora}` : `el ${a.getUTCDate()} de ${MESES[a.getUTCMonth()]}`;
}
