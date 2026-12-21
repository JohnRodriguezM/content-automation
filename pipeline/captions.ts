/**
 * Textos para publicar: uno para TikTok y otro para Instagram (desde el 2-dic-2026).
 *
 * TikTok: la búsqueda pesa más que el feed, así que la primera línea es la frase que la gente busca
 * ("¿Quién es el dueño de X?"), luego el gancho y los datos con fuentes. Máximo 5 hashtags, específicos.
 * Instagram: solo se ven ~125 caracteres antes del "más", así que arranca con el gancho; texto más corto,
 * llamado a comentar, "enlace en el perfil" (los enlaces del texto no se pueden tocar) y máximo 5 hashtags,
 * que es el límite de Instagram desde diciembre de 2025.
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
  return { pregunta, titulo, gancho, parrafos, fuentes, tags: tags.slice(0, 5) };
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
  const i = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf(".)"));
  return i > max * 0.4 ? cut.slice(0, i + 1) : cut.slice(0, cut.lastIndexOf(" ")) + "…";
}

export function captionTikTok(g: Guion) {
  const p = partes(g);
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

export function captionInstagram(g: Guion) {
  const p = partes(g);
  const m = marcaDe(g);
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
    [p.fuentes, g.plantilla === "ia" ? "Animación: recreación en 3D." : fotosPropias(g) ? `Fotos: ${m.fotografo}.` : `Fotos: ${bancos(g)} (créditos en el video).`].filter(Boolean).join("\n"),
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
