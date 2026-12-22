/**
 * Textos para publicar: uno para TikTok y otro para Instagram (desde el 2-dic-2026).
 *
 * TikTok: la búsqueda pesa más que el feed, así que la primera línea es la frase que la gente busca
 * ("¿Quién es el dueño de X?"), luego el gancho y los datos con fuentes. Máximo 5 hashtags, específicos.
 * Instagram: solo se ven ~125 caracteres antes del "más", así que arranca con el gancho; texto más corto,
 * llamado a comentar, "enlace en el perfil" (los enlaces del texto no se pueden tocar) y máximo 5 hashtags,
 * que es el límite de Instagram desde diciembre de 2025.
 *
 * Desde el 22-dic, los de John son cortos y no cuentan la respuesta: antes el texto traía la historia completa (1.000 a 1.700
 * caracteres) y hasta el hashtag decía quién era el dueño. Ahora: gancho con la marca → 1 a 3 frases que dan ganas de ver →
 * la pregunta → una sola invitación (TikTok: seguir; Instagram: mandárselo a alguien, que es la señal que más pesa para
 * llegar a gente nueva) → fuentes con el nombre del medio. El campo `copy` del guion manda; si no viene, se arma solo.
 *
 * Sirve también para guiones viejos: quita del caption la pregunta final y el "Síguenos…" que antes se pegaban adentro.
 *
 * Uso: npx tsx pipeline/captions.ts guiones/<id>.json [...]   → imprime los dos textos
 *      npx tsx pipeline/captions.ts --dir <carpeta> guiones/<id>.json [...] → escribe <id>.tiktok.txt e <id>.instagram.txt
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Guion } from "../src/schema";
import { sinEtiquetas } from "../src/timing";

// Canal de WhatsApp "¿De quién es? · Marcas de Colombia" (creado el 2-dic-2026). CANAL_WHATSAPP=0 apaga la invitación.
export const CANAL_WHATSAPP = "https://whatsapp.com/channel/0029Vb9euuD7oQhZ81wa3J0y";
const hayCanal = (g?: Guion) => process.env.CANAL_WHATSAPP !== "0" && (!g || marcaDe(g).canal);
export const INVITACION_CANAL = "📲 Cada día un dueño nuevo en mi canal de WhatsApp (enlace en el perfil).";
const LEMA = "Cada día, el dueño de una marca que usas en Colombia.";

/**
 * E9 (John, 15-dic): serie "Día N hablando de marcas colombianas hasta que una me dé una entrevista". El texto arranca con el día
 * (lo primero que se lee, también en la búsqueda) y antes de las fuentes etiqueta a la marca con su cuenta oficial de
 * esa red (temas/cuentas-marcas.json, verificada en la web de la marca). Sin cuenta verificada, no se etiqueta.
 */
const SERIE_DIA = "#HastaLaEntrevista";
type Cuentas = Record<string, { instagram?: string; tiktok?: string }>;
let cuentasCache: Cuentas | null = null;
function cuentaDe(marca: string, red: "instagram" | "tiktok"): string {
  if (!cuentasCache) {
    try { cuentasCache = JSON.parse(readFileSync(path.resolve(__dirname, "..", "temas/cuentas-marcas.json"), "utf8")); } catch { cuentasCache = {}; }
  }
  const u = cuentasCache?.[marca]?.[red];
  return u && /^[A-Za-z0-9._]{1,30}$/.test(u) ? u : "";
}
// La meta (John, 15-dic): que una marca nos responda y nos deje entrevistarla para conocer su historia.
const lineaDia = (g: Guion) => (g.dia ? `Día ${g.dia.n} hablando de marcas colombianas hasta que una me dé una entrevista 🎙️🇨🇴` : "");
const llamadoMarca = (g: Guion, red: "instagram" | "tiktok") => {
  if (!g.dia) return "";
  const u = cuentaDe(g.dia.marca, red);
  if (!u) return "";
  return g.dia.tipo === "persona" ? `@${u}, ¿me cuentas tu historia en una entrevista? 🎙️ Día ${g.dia.n}.` : `@${u}, ¿nos cuentan su historia en una entrevista? 🎙️ Día ${g.dia.n}.`;
};

/**
 * Lo que cambia en los textos según el dueño de la cuenta (narrador del guion). El lema, el canal de WhatsApp, el buscador
 * de dueños y los hashtags fijos son de la cuenta de John; Sebas publica en sus propias cuentas sin nada de eso.
 */
type Marca = { lema: string; canal: boolean; buscador: boolean; tagsFijos: string[]; relleno: string; fotografo: string };
const MARCAS: Record<string, Marca> = {
  john: { lema: LEMA, canal: true, buscador: true, tagsFijos: ["#DeQuienEs"], relleno: "#MarcasColombianas", fotografo: "John Rodríguez" },
  sebas: { lema: "", canal: false, buscador: false, tagsFijos: [], relleno: "", fotografo: "Sebastián Barrero" },
};
// Videos de IA de John (plantilla ia, 21-dic): sin el lema, el canal ni el buscador de marcas, ni #DeQuienEs
const IA: Marca = { lema: "", canal: false, buscador: false, tagsFijos: [], relleno: "#InteligenciaArtificial", fotografo: "" };
const marcaDe = (g: Guion) => (g.plantilla === "ia" ? IA : MARCAS[(g.narrador ?? "john").toLowerCase()] ?? MARCAS.john);
const GENERICOS = new Set(["#negocios", "#colombia", "#fyp", "#parati", "#viral", "#emprendimiento"]);

const sinCorchetes = (t: string) => t.replace(/\[\[|\]\]/g, "");
const norm = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function partes(g: Guion) {
  const pregunta = g.pregunta_principal.trim();
  // Solo sirve como frase de búsqueda si es pregunta ("¿Quién es el dueño de X?"); "Cero créditos" no.
  const titulo = g.portada?.texto && sinCorchetes(g.portada.texto).trim().endsWith("?") ? sinCorchetes(g.portada.texto).trim() : "";
  const gancho = sinEtiquetas(g.escenas[0]?.narracion ?? "");
  // Párrafos del caption sin lo que antes se pegaba al final (pregunta, "Síguenos…", créditos) y sin la línea de fuentes.
  let fuentes = "";
  const parrafos = g.caption.split(/\n\s*\n/).map((p) => p.trim()).filter((p) => {
    if (!p) return false;
    if (/^fuentes?:/i.test(p)) { fuentes = p; return false; }
    if (/^s[ií]gue(nos|me)\b/i.test(p) || /^fotos:/i.test(p)) return false;
    if (norm(p) === norm(pregunta)) return false;
    return true;
  });
  // Si el primer párrafo arranca con la misma pregunta del título ("¿Quién es el dueño de X en Colombia?"), se quita la
  // pregunta entera, hasta su "?". Antes se cortaba por el largo del título y quedaba "… en Colombia?" pegado al gancho.
  if (titulo && parrafos[0]) {
    const q = parrafos[0].match(/^¿[^?]*\?\s*/);
    if (q && norm(q[0]).startsWith(norm(titulo))) parrafos[0] = parrafos[0].slice(q[0].length).trim();
    if (!parrafos[0]) parrafos.shift();
  }
  const tags: string[] = [];
  const m = marcaDe(g);
  for (const h of [...m.tagsFijos, ...g.hashtags]) {
    if (GENERICOS.has(h.toLowerCase()) || tags.some((t) => t.toLowerCase() === h.toLowerCase())) continue;
    tags.push(h);
  }
  if (g.dia && !tags.some((t) => t.toLowerCase() === SERIE_DIA.toLowerCase())) tags.splice(Math.min(1, tags.length), 0, SERIE_DIA);
  if (m.relleno && tags.length < 5 && !tags.some((t) => t.toLowerCase() === m.relleno.toLowerCase())) tags.push(m.relleno);
  // Los de John: primero se quitan los hashtags que dicen la respuesta y después se cortan a 5
  const pegado = (t: string) => norm(t).replace(/ /g, "");
  const utiles = esJohn(g) ? tags.filter((t) => !secretos(g).some((x) => pegado(t).includes(pegado(x)))) : tags;
  return { pregunta, titulo, gancho, parrafos, fuentes, tags: utiles.slice(0, 5) };
}

/** De dónde salen las fotos que no son propias (desde el 15-dic también Pixabay). */
function bancos(g: Guion) {
  const f = new Set(g.escenas.flatMap((e) => e.imagenes.map((i) => (i.fuente === "commons" || !i.fuente ? "Wikimedia Commons" : i.fuente.startsWith("pexels") ? "Pexels" : "Pixabay"))));
  return [...f].join(", ").replace(/, ([^,]*)$/, " y $1") || "Wikimedia Commons";
}

/** ¿Todas las fotos del video son propias (licencia "Propia")? */
const fotosPropias = (g: Guion) => g.escenas.every((e) => e.imagenes.every((i) => i.licencia === "Propia"));

/** Recorta en el último punto antes de `max` caracteres. */
function corto(t: string, max: number) {
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const i = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf(".)"), cut.lastIndexOf("? "));
  return i > max * 0.4 ? cut.slice(0, i + 1) : cut.slice(0, cut.lastIndexOf(" ")) + "…";
}

const esJohn = (g: Guion) => (g.narrador ?? "john").toLowerCase() === "john";
/** Nombres de la respuesta: no salen en el texto ni en los hashtags (el video es el que la cuenta). */
const secretos = (g: Guion) => (g.dia ? [] : g.respuesta ?? []).map(norm).filter((x) => x.length > 2);
const revela = (g: Guion, t: string) => { const n = ` ${norm(t)} `; return secretos(g).some((x) => n.includes(` ${x} `)); };

/** Frases de un texto, sin los paréntesis de fuentes y sin partir abreviaturas ("EE. UU.", "S. A."). */
const frases = (t: string) =>
  t.replace(/\s*\([^()]*\)/g, "").replace(/\b(EE|S|A|UU|Sr|Dr|No|Av|may|ene|feb|mar|abr|jun|jul|ago|sep|oct|nov|dic)\.(?=\s*[A-Z0-9])/g, "$1\u2024")
    .split(/(?<=[.!?…])\s+(?=[A-ZÁÉÍÓÚÑ¿¡«“"0-9])/).map((x) => x.replace(/\u2024/g, ".").trim()).filter(Boolean);

/** Cuerpo corto: las primeras frases del caption que no revelan la respuesta. */
function cuerpoCorto(g: Guion, parrafos: string[], max: number) {
  if (g.copy?.cuerpo) return g.copy.cuerpo.trim();
  const out: string[] = [];
  for (const f of parrafos.flatMap(frases)) {
    if (revela(g, f)) continue;
    if (f.length < 14 || (g.dia && /^d[ií]a \d+/i.test(f))) continue;
    if (out.join(" ").length + f.length > max) { if (!out.length) out.push(corto(f, max)); break; }
    out.push(f);
    if (out.length === 3) break;
  }
  return out.join(" ");
}

/** Primera línea: lo que se ve antes del "más". La frase que la gente busca y el gancho, sin repetir la pregunta. */
function primeraLinea(g: Guion, titulo: string, gancho: string) {
  if (g.copy?.gancho) return g.copy.gancho.trim();
  const fs = frases(gancho).filter((f) => !(g.dia && /^d[ií]a \d+\.?$/i.test(f)));
  if (titulo && fs.length > 1 && /^¿(sabes|adivinas?|cu[aá]l|qui[eé]n|de qui[eé]n)/i.test(fs[fs.length - 1])) fs.pop();
  return [titulo, fs.join(" ")].filter(Boolean).join(" ");
}

/** "Fuentes: La República (2 y 3 may. 2025), Xataka (5 may. 2025)" → "Fuentes: La República y Xataka." */
function fuentesCortas(fuentes: string) {
  const xs = [...new Set(fuentes.replace(/^fuentes?:\s*/i, "").replace(/\s*\([^()]*\)/g, "").replace(/\.\s*$/, "").split(/[,;]\s*/).map((x) => x.trim()).filter(Boolean))].slice(0, 5);
  return xs.length ? `Fuentes: ${xs.join(", ").replace(/, ([^,]*)$/, " y $1")}.` : "";
}

export function captionTikTok(g: Guion) {
  const p = partes(g);
  if (!esJohn(g)) {
    const cabeza = [p.titulo, p.gancho].filter(Boolean).join(" ");
    return [
      lineaDia(g),
      cabeza,
      p.parrafos.join("\n\n"),
      `${p.pregunta} 👇`,
      llamadoMarca(g, "tiktok"),
      [p.fuentes, [marcaDe(g).lema, "Sígueme para la próxima."].filter(Boolean).join(" "), hayCanal(g) ? INVITACION_CANAL : ""].filter(Boolean).join("\n"),
      p.tags.join(" "),
    ].filter(Boolean).join("\n\n");
  }
  const ia = g.plantilla === "ia";
  return [
    lineaDia(g),
    primeraLinea(g, p.titulo, p.gancho),
    cuerpoCorto(g, p.parrafos, ia ? 420 : 300),
    preguntaFinal(g, p.titulo, p.pregunta),
    llamadoMarca(g, "tiktok"),
    ia ? "➕ Sígueme: te explico la IA como ingeniero, sin humo." : hayCanal(g) ? "➕ Sígueme y entra al canal de WhatsApp (enlace en el perfil): un dueño nuevo cada día." : `➕ Sígueme: ${LEMA.toLowerCase()}`,
    [fuentesCortas(p.fuentes), ia ? "Las imágenes son una recreación en 3D." : ""].filter(Boolean).join(" "),
    p.tags.join(" "),
  ].filter(Boolean).join("\n\n");
}

/** La pregunta que cierra el texto. Si es la misma de la primera línea, no se repite. */
const preguntaFinal = (g: Guion, titulo: string, pregunta: string) => {
  // Cierre de promesa ("Sígueme: en el próximo, el Día 8 del reto."): la invitación a seguir ya va en su línea
  if (/^s[ií]gue(me|nos)\b/i.test(pregunta)) return g.promesa ? `🔜 Lo que sigue: ${/^d[ií]a \d/i.test(g.promesa) ? `el ${g.promesa} del reto` : `el dueño de ${g.promesa}`}.` : "";
  return titulo && norm(titulo) === norm(pregunta) ? "¿Tú lo sabías? Cuéntame 👇" : `${pregunta} 👇`;
};

export function captionInstagram(g: Guion) {
  const p = partes(g);
  const m = marcaDe(g);
  if (!esJohn(g)) {
    const cuerpo = corto(p.parrafos[0] ?? "", 480);
    return [
      lineaDia(g),
      p.gancho || p.titulo,
      [p.titulo && p.gancho ? p.titulo : "", cuerpo].filter(Boolean).join(" "),
      g.dia ? `${p.pregunta} 👇` : `${p.pregunta} Te leo en los comentarios 👇`,
      llamadoMarca(g, "instagram"),
      [
        m.buscador ? "🔎 Busca el dueño de cualquier marca: enlace en el perfil." : "",
        hayCanal(g) ? INVITACION_CANAL : "",
        m.lema,
      ].filter(Boolean).join("\n"),
      [p.fuentes, fotosPropias(g) ? `Fotos: ${m.fotografo}.` : `Fotos: ${bancos(g)} (créditos en el video).`].filter(Boolean).join("\n"),
      p.tags.join(" "),
    ].filter(Boolean).join("\n\n");
  }
  const ia = g.plantilla === "ia";
  const envio = g.copy?.envio?.trim() || (ia ? "a quien usa ChatGPT todos los días" : "a quien no te lo va a creer");
  return [
    lineaDia(g),
    primeraLinea(g, p.titulo, p.gancho),
    cuerpoCorto(g, p.parrafos, ia ? 420 : 300),
    preguntaFinal(g, p.titulo, p.pregunta),
    llamadoMarca(g, "instagram"),
    g.dia ? "" : `📤 Mándaselo ${envio}.`,
    m.buscador ? `🔎 Busca el dueño de cualquier marca${hayCanal(g) ? " y entra al canal de WhatsApp" : ""}: enlace en el perfil.` : "",
    [fuentesCortas(p.fuentes), ia ? "Las imágenes son una recreación en 3D." : fotosPropias(g) ? `Fotos: ${m.fotografo}.` : `Fotos: ${bancos(g)} (créditos en el video).`].filter(Boolean).join(" "),
    p.tags.join(" "),
  ].filter(Boolean).join("\n\n");
}

async function main() {
  const args = process.argv.slice(2);
  const i = args.indexOf("--dir");
  const dir = i >= 0 ? args.splice(i, 2)[1] : null;
  if (dir) await mkdir(dir, { recursive: true });
  for (const f of args) {
    const g = JSON.parse(await readFile(f, "utf8")) as Guion;
    const tk = captionTikTok(g), ig = captionInstagram(g);
    if (dir) {
      await writeFile(path.join(dir, `${g.id}.tiktok.txt`), tk + "\n");
      await writeFile(path.join(dir, `${g.id}.instagram.txt`), ig + "\n");
    } else {
      console.log(`===== ${g.id} · TIKTOK (${tk.length}) =====\n${tk}\n\n===== INSTAGRAM (${ig.length}) =====\n${ig}\n`);
    }
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) main();
