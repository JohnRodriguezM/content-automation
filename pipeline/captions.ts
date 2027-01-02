/**
 * Textos para publicar: uno por red (TikTok, Instagram y Facebook, YouTube) y otro para el carrusel de TikTok.
 *
 * 22-dic, con los datos de 633 publicaciones de John (45 días) y los estudios de GUIA-GUIONES.md ("Texto para publicar"):
 * - El largo de la descripción no mueve las vistas (rho +0,10): se escribe para que la persona haga algo, no para llenar.
 * - Entre los de "¿de quién es?" que no pegaron, los que llevan la frase que la gente busca ("¿Quién es el dueño de X?") reciben
 *   el 2,9 % de sus vistas desde la búsqueda de TikTok y los que no, el 0,3 % (n=69 y 14): va siempre, en `copy.busqueda` o la de
 *   la portada.
 * - La pregunta de escoger trae 5,7 comentarios por 1.000 vistas; "¿Tú lo sabías?", 1,6: `copy.pregunta`, nunca "¿lo sabías?".
 * - TikTok: 5 hashtags siempre (9,5 millones de posts, Buffer: +18 % de alcance con 5; aquí, la semana que hubo con y sin, 745
 *   contra 203 vistas) y uno es #Colombia (dos semanas, 2.164 y 986 contra 560 y 216). Instagram y YouTube: 3 y específicos.
 * - "Un dueño nuevo cada día" salía en todas: ahora la invitación a seguir dice cuál es el próximo video (pipeline/agenda.mjs).
 *
 * Los de John nunca cuentan la respuesta: gancho con la marca → 1 a 3 frases que dan ganas de ver → la búsqueda → la pregunta →
 * mandárselo a alguien (Instagram) y seguir por el próximo → fuentes con el nombre del medio → hashtags. Manda el campo `copy`
 * del guion; si no viene, se arma solo. Los publicadores piden estos textos al publicar (--json), así que un cambio aquí o en
 * `copy` no necesita volver a renderizar.
 *
 * Los de Sebas (narrador "sebas") se quedan como estaban. Sirve también para guiones viejos: quita del caption la pregunta final
 * y el "Síguenos…" que antes se pegaban adentro.
 *
 * Uso: npx tsx pipeline/captions.ts guiones/<id>.json [...]   → imprime los textos
 *      npx tsx pipeline/captions.ts --dir <carpeta> guiones/<id>.json [...] → escribe <id>.tiktok.txt e <id>.instagram.txt
 *      npx tsx pipeline/captions.ts --json guiones/<id>.json → {"tiktok","instagram","youtube","carrusel","titulo","tituloYouTube"}
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Guion } from "../src/schema";
import { sinEtiquetas } from "../src/timing";
import { agenda, bandos, DIA_NUEVO, esRivalidad, siguiente, type Red } from "./agenda.mjs";

// Canal de WhatsApp "¿De quién es? · Marcas de Colombia" (creado el 2-dic-2026). CANAL_WHATSAPP=0 apaga la invitación.
export const CANAL_WHATSAPP = "https://whatsapp.com/channel/0029Vb9euuD7oQhZ81wa3J0y";
const hayCanal = (g?: Guion) => process.env.CANAL_WHATSAPP !== "0" && (!g || marcaDe(g).canal);
export const INVITACION_CANAL = "📲 Cada día un dueño nuevo en mi canal de WhatsApp (enlace en el perfil).";
const LEMA = "Cada día, el dueño de una marca que usas en Colombia.";

/**
 * E9 (John, 15-dic): serie "Día N hablando de marcas colombianas hasta que una me dé una entrevista". El texto arranca con el día
 * (lo primero que se lee, también en la búsqueda; desde el Día 21 abre con la marca y el día va abajo) y antes de las fuentes etiqueta a la marca con su cuenta oficial de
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
// Desde el Día 21 el texto abre con la marca y el contador baja, antes del llamado a la marca (John, 1-ene).
const diaArriba = (g: Guion) => (g.dia && g.dia.n < DIA_NUEVO ? lineaDia(g) : "");
const diaAbajo = (g: Guion) => (g.dia && g.dia.n >= DIA_NUEVO ? lineaDia(g) : "");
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
/** Los de IA van con la plantilla "ia" o, desde el 26-dic, con la de cine (pilar tecnologia). */
/** Tema del momento que no es de marcas ni de IA (26-dic, el calor; 27-dic, la capital de América Latina): "experimento": "tema".
 *  Lleva sus propios hashtags. En cine avisa que las imágenes son recreadas; con fotos reales, no. */
const esTema = (g: Guion) => g.experimento === "tema";
const temaEnCine = (g: Guion) => esTema(g) && g.plantilla === "cine";
const esIA = (g: Guion) => g.plantilla === "ia" || (g.plantilla === "cine" && g.pilar === "tecnologia" && !esTema(g));
const marcaDe = (g: Guion) => (esIA(g) ? IA : MARCAS[(g.narrador ?? "john").toLowerCase()] ?? MARCAS.john);
const GENERICOS = new Set(["#negocios", "#colombia", "#fyp", "#parati", "#viral", "#emprendimiento"]);

const sinCorchetes = (t: string) => t.replace(/\[\[|\]\]/g, "").replace(/(?<=[\p{L}\d])\s*\n\s*(?=¿)/gu, ": ").replace(/\s*\n\s*/g, " "); // en cine el título trae saltos de línea: "Ara u Olímpica: ¿cuál gana plata?"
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
/**
 * Guiones de antes del 6-dic (el archivo de Instagram): no traen `respuesta`, así que en los de "¿de quién es?" se toma por respuesta
 * toda frase que diga de quién es la marca.
 */
const DE_QUIEN = /\b(due[ñn][oa]s?|pertenece\w*|matriz|filial|controla\w*|propiedad de|accionista\w*|(es|son|era|sigue siendo) (hoy )?(del?|de la|de los|parte del?) )\b/i;
const sinRespuesta = (g: Guion) => !g.dia && !g.respuesta?.length && !esIA(g) && /due[ñn]o|de qui[eé]n/i.test(g.portada?.texto ?? g.pregunta_principal);
const revela = (g: Guion, t: string) => { const n = ` ${norm(t)} `; return secretos(g).some((x) => n.includes(` ${x} `)) || (sinRespuesta(g) && !t.includes("?") && DE_QUIEN.test(t)); };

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
  if (titulo && fs.length > 1 && norm(fs[0]) === norm(titulo)) fs.shift(); // el gancho arranca con la misma pregunta de la portada
  return [titulo, fs.join(" ")].filter(Boolean).join(" ");
}

/** "Fuentes: La República (2 y 3 may. 2025), Xataka (5 may. 2025)" → "Fuentes: La República y Xataka." */
function fuentesCortas(fuentes: string) {
  const xs = [...new Set(fuentes.replace(/^fuentes?:\s*/i, "").replace(/\s*\([^()]*\)/g, "").replace(/\.\s*$/, "").split(/[,;]\s*/).map((x) => x.trim()).filter(Boolean))].slice(0, 4);
  return xs.length ? `Fuentes: ${xs.join(", ").replace(/, ([^,]*)$/, " y $1")}.` : "";
}

/** Que se sepa qué es real y qué está recreado. */
const notaImagenes = (g: Guion) => (esIA(g) || temaEnCine(g) ? "Las imágenes son una recreación en 3D." : g.plantilla === "cine" || g.escenas.some((e) => e.cine) ? "Escenas recreadas en 3D; las fotos son reales." : "");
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
  const ia = esIA(g);
  return [
    diaArriba(g),
    primeraLinea(g, p.titulo, p.gancho),
    conBusqueda(g, cuerpoCorto(g, p.parrafos, ia || esTema(g) ? 420 : 300)),
    preguntaFinal(g, p.titulo, p.pregunta),
    diaAbajo(g),
    llamadoMarca(g, "tiktok"),
    [seguirPor(g, "tiktok"), !ia && !g.dia && hayCanal(g) ? "Aviso por mi canal de WhatsApp (enlace en el perfil)." : ""].filter(Boolean).join(" "),
    [fuentesCortas(p.fuentes), notaImagenes(g)].filter(Boolean).join(" "),
    etiquetas(g, "tiktok").join(" "),
  ].filter(Boolean).join("\n\n");
}

/**
 * El carrusel de fotos de TikTok: lo que más gente nueva trae (24-53 %) y lo que menos seguidores deja (0,4 por 1.000 vistas contra
 * 1,7 del video). Su texto manda a deslizar hasta el final y a seguir; no es una copia del texto del video.
 */
export function captionCarrusel(g: Guion) {
  if (!esJohn(g) || esIA(g)) return captionTikTok(g);
  const p = partes(g);
  return [
    diaArriba(g),
    primeraLinea(g, p.titulo, p.gancho),
    "👉 Desliza hasta el final: ahí está la respuesta.",
    seguirPor(g, "tiktok", true),
    preguntaFinal(g, p.titulo, p.pregunta),
    [cuerpoCorto(g, p.parrafos, 300), busquedaDe(g)].filter(Boolean).join(" "),
    diaAbajo(g),
    llamadoMarca(g, "tiktok"),
    `${fuentesCortas(p.fuentes)} Créditos en cada foto.`.trim(),
    etiquetas(g, "tiktok").join(" "),
  ].filter(Boolean).join("\n\n");
}

/** YouTube: el 82 % de su público no es de Colombia y allá se "suscribe", no se "sigue"; no hay enlace en el perfil que valga. */
export function captionYouTube(g: Guion) {
  if (!esJohn(g)) return captionTikTok(g);
  const p = partes(g), ia = esIA(g);
  return [
    primeraLinea(g, p.titulo, p.gancho),
    conBusqueda(g, cuerpoCorto(g, p.parrafos, ia || esTema(g) ? 420 : 300)),
    preguntaFinal(g, p.titulo, p.pregunta),
    seguirPor(g, "youtube"),
    [fuentesCortas(p.fuentes), notaImagenes(g)].filter(Boolean).join(" "),
    etiquetas(g, "youtube").join(" "),
  ].filter(Boolean).join("\n\n");
}
/** Título del Short: el del guion o la pregunta de la portada, que es lo que la gente busca. */
export const tituloYouTube = (g: Guion) => sinCorchetes(g.youtube?.titulo || g.portada?.texto || g.pregunta_principal).trim().slice(0, 100);

/** La frase que la gente escribe en el buscador y que el video contesta. "" si el texto ya la trae o si el video no es de eso. */
function busquedaDe(g: Guion) {
  if (g.copy?.busqueda) return g.copy.busqueda.trim();
  const t = sinCorchetes(g.portada?.texto ?? "").trim();
  return !g.dia && !esIA(g) && /^¿.*(due[ñn]o|de qui[eé]n (es|son)).*\?$/i.test(t) ? t : "";
}
/** El cuerpo con la búsqueda al final, si el gancho y el cuerpo no la traen ya. */
function conBusqueda(g: Guion, cuerpo: string) {
  const b = busquedaDe(g), dicho = norm(`${g.copy?.gancho ?? ""} ${cuerpo}`);
  if (!b || (g.copy?.gancho && dicho.includes(norm(b)))) return cuerpo;
  // Sin `copy`, la primera línea ya arranca con la pregunta de la portada
  if (!g.copy?.gancho && norm(b) === norm(sinCorchetes(g.portada?.texto ?? ""))) return cuerpo;
  return `${cuerpo} ${b} ${REMATES[[...g.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 0) % REMATES.length]}`.trim();
}
// Cierto siempre: la respuesta va en la segunda mitad del video (lo exige el validador)
const REMATES = ["Está en el video 👀", "Lo digo en el video.", "La respuesta sale cerca del final 👀", "Te lo cuento en el video."];

/** Desde cuándo se cuenta "lo próximo": ahora, o la hora en que va a salir (TEXTO_PARA, hora de Bogotá; la manda textos.mjs). */
const DESDE = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(process.env.TEXTO_PARA ?? "") ? new Date(`${process.env.TEXTO_PARA}:00-05:00`) : new Date();
/** Por qué seguir: el próximo video de esa red, con su título (nunca su respuesta). Si no hay uno cerca, la promesa de siempre. */
function seguirPor(g: Guion, red: Red, carrusel = false) {
  const verbo = red === "youtube" ? "🔔 Suscríbete" : "➕ Sígueme";
  if (esIA(g)) return `${verbo}: te explico la IA como ingeniero, sin humo.`;
  if (esTema(g)) return `${verbo}: te explico lo que pasa en Colombia y quién está detrás.`;
  if (g.dia) return `${verbo} para ver qué marca dice que sí primero.`;
  // El texto anuncia lo mismo que la voz (28-dic): "Sígueme, que ya viene D1 contra Olímpica", mientras ese video no haya salido en esa red.
  const voz = !carrusel && g.promesa ? agenda(red, DESDE, 2).find((y) => norm(y.titulo) === norm(g.promesa!)) : undefined;
  if (voz) return `${verbo}, que ya viene ${voz.titulo}.`;
  const s = siguiente(g.id, red, DESDE, { carrusel });
  if (!s) return `${verbo}: ${LEMA[0].toLowerCase()}${LEMA.slice(1)}`;
  if (s.dia) return `${verbo}: lo próximo es ${s.titulo.replace(/ del reto$/, "")} hasta que una marca me dé una entrevista.`;
  return / contra /.test(s.titulo) && !s.titulo.includes("?") ? `${verbo}: la próxima pelea es ${s.titulo}.` : `${verbo}, que lo próximo es: ${s.titulo}`;
}

// Hashtags que solo dicen el nombre de la marca pero significan otra cosa ("éxito" es motivación; "claro", "ara", "jet"…): el
// algoritmo los lee como el tema equivocado.
const PRECISOS: Record<string, string> = { "#exito": "#AlmacenesExito", "#ara": "#TiendasAra", "#d1": "#TiendasD1", "#claro": "#ClaroColombia", "#jet": "#ChocolatinaJet", "#diana": "#ArrozDiana", "#roa": "#ArrozRoa",
  "#familia": "#GrupoFamilia", "#metro": "#SupermercadosMetro", "#uno": "#EstacionesUno", "#rica": "#CarnesRica", "#ramo": "#ProductosRamo", "#presto": "#PrestoHamburguesas", "#easy": "#EasyColombia", "#nu": "#NuColombia" };
const DE_SERIE = new Set(["#dequienes", "#guerrademarcas", "#hastalaentrevista", "#marcascolombianas", "#marcasdecolombia", "#marcasencolombia", "#inteligenciaartificial", "#ia", "#tecnologia"]);
/**
 * Hashtags por red: la marca (o las dos), la categoría como la busca la gente, #Colombia y la serie. TikTok, 5 siempre; Instagram y
 * YouTube, 3. Nunca uno que diga la respuesta.
 */
export function etiquetas(g: Guion, red: Red) {
  const ia = esIA(g), max = red === "tiktok" ? 5 : 3;
  if (esTema(g)) return g.hashtags.slice(0, max);
  const pegado = (t: string) => norm(t).replace(/ /g, "");
  // En los guiones viejos (sin `respuesta`), un hashtag que solo aparece en las frases que dicen de quién es la marca también la cuenta
  const delatan = sinRespuesta(g) ? pegado(g.caption.split(/(?<=[.!?])\s+/).filter((f) => !f.includes("?") && DE_QUIEN.test(f)).join(" ")) : "";
  const visto = pegado(`${g.portada?.texto ?? ""} ${g.pregunta_principal}`);
  const secreto = (t: string) => secretos(g).some((x) => pegado(t).includes(pegado(x))) || (!!delatan && delatan.includes(pegado(t)) && !visto.includes(pegado(t)));
  const propios = [...new Set(g.hashtags.map((h) => PRECISOS[norm(h) ? `#${pegado(h)}` : h] ?? h))].filter((h) => !GENERICOS.has(h.toLowerCase()) && !DE_SERIE.has(`#${pegado(h)}`) && !secreto(h));
  const nombres = [...bandos(g.id), ...[...(g.portada?.texto ?? "").matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1])].map(pegado).filter((x) => x.length > 1);
  const deMarca = propios.filter((h) => nombres.some((n) => pegado(h).includes(n)) || (g.dia && propios.indexOf(h) < 2));
  const resto = propios.filter((h) => !deMarca.includes(h));
  const serie = ia ? "#InteligenciaArtificial" : g.dia ? SERIE_DIA : esRivalidad(g.id) ? "#GuerraDeMarcas" : "#DeQuienEs";
  const orden = ia
    ? [...propios.slice(0, max === 5 ? 2 : 1), serie, "#IA", "#Tecnologia", ...propios.slice(2)]
    : max === 5
      ? [...deMarca.slice(0, 2), ...resto.slice(0, deMarca.length >= 2 ? 1 : 2), "#Colombia", serie, ...resto.slice(1), "#MarcasColombianas", "#SabiasQue"]
      : [...deMarca.slice(0, 2), ...resto.slice(0, 1), serie, ...resto.slice(1), "#Colombia"];
  const out: string[] = [];
  for (const h of orden) if (h && !out.some((x) => pegado(x) === pegado(h))) out.push(h);
  return out.slice(0, max);
}

/**
 * La pregunta que cierra el texto: una que se contesta en una palabra y sale de la vida de la gente. Si la del video ya la contesta el
 * video ("¿Quién es el dueño de X?") o es una promesa ("Sígueme: en el próximo…"), va la de `copy.pregunta` o la del comentario fijado.
 */
const preguntaFinal = (g: Guion, titulo: string, pregunta: string) => {
  const limpia = (t: string) => t.replace(/\s*👇\s*$/u, "").trim();
  const contestada = (titulo && norm(titulo) === norm(pregunta)) || /^(s[ií]gue(me|nos)|m[aá]nda(selo|le))\b/i.test(pregunta) || (!g.dia && /^¿(qui[eé]n(es)?|de qui[eé]n(es)?|de d[oó]nde)\s+(es|son)\b/i.test(pregunta));
  const q = g.copy?.pregunta || (contestada ? (g.fijado && !revela(g, g.fijado) ? g.fijado : "¿Te sorprendió o ya lo sabías?") : pregunta);
  return `${limpia(q)} 👇`;
};

/** Los mensajes por comentario solo se ofrecen cuando ya funcionan de verdad (publicar/mensajes.json, `activo`). */
const mensajesListos = () => { try { return JSON.parse(readFileSync(path.join(process.cwd(), "publicar/mensajes.json"), "utf8")).activo === true; } catch { return false; } };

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
  const ia = esIA(g);
  const envio = g.copy?.envio?.trim() || p.pregunta.match(/^m[aá]ndaselo (a[l ].+?)\.?$/i)?.[1] || (ia ? "a quien usa ChatGPT todos los días" : "a quien no te lo va a creer");
  return [
    diaArriba(g),
    primeraLinea(g, p.titulo, p.gancho),
    conBusqueda(g, cuerpoCorto(g, p.parrafos, ia || esTema(g) ? 420 : 300)),
    preguntaFinal(g, p.titulo, p.pregunta),
    g.dm && mensajesListos() ? `💬 Comenta ${g.dm.palabra.toUpperCase()} y te mando por privado ${g.dm.promesa}.` : "",
    diaAbajo(g),
    llamadoMarca(g, "instagram"),
    [g.dia ? "" : `📤 Mándaselo ${envio}.`, seguirPor(g, "ig")].filter(Boolean).join("\n"),
    m.buscador ? `🔎 En el enlace del perfil: el dueño de cualquier marca${hayCanal(g) ? " y mi canal de WhatsApp" : ""}.` : "",
    [fuentesCortas(p.fuentes), ia || temaEnCine(g) ? "" : fotosPropias(g) ? `Fotos: ${m.fotografo}.` : `Fotos: ${bancos(g)} (créditos en el video).`, notaImagenes(g)].filter(Boolean).join(" "),
    etiquetas(g, "ig").join(" "),
  ].filter(Boolean).join("\n\n");
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--json")) {
    const g = JSON.parse(await readFile(args.find((a) => a.endsWith(".json"))!, "utf8")) as Guion;
    console.log(JSON.stringify({ tiktok: captionTikTok(g), instagram: captionInstagram(g), youtube: captionYouTube(g), carrusel: captionCarrusel(g), titulo: sinCorchetes(g.portada?.texto ?? "").trim(), tituloYouTube: tituloYouTube(g) }));
    return;
  }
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
      if (esJohn(g)) console.log(`===== CARRUSEL =====\n${captionCarrusel(g)}\n\n===== YOUTUBE · ${tituloYouTube(g)} =====\n${captionYouTube(g)}\n`);
    }
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) main();
