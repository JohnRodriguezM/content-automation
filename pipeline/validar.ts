/**
 * Valida guiones antes de subirlos: esquema, duración, fuentes, gráficos e historial.
 *   npx tsx pipeline/validar.ts guiones/<id>.json [...]
 * Sale con código 1 si algún guion tiene errores.
 */
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { guionSchema, type Guion } from "../src/schema";
import { sinEtiquetas } from "../src/timing";
import { cuando } from "../src/cineTiempos";
import { conAcentosCine, norm as pelada, primera as claveDe } from "../src/impactoTiempos";
import { biblioteca, existeToma } from "./cine";
import { existsSync } from "node:fs";
import { DIA_FINAL, DIA_NUEVO, diaDePersona, norm as normTexto } from "./agenda.mjs";

const RAIZ = path.resolve(__dirname, "..");

/**
 * Imágenes (15-dic, John: "que sean muchísimo mejores y que no sean tan repetidas"). En los 100 videos del 8 al 15-dic,
 * "Skyline downtown Bogota" salió en 67 escenas, las 20 búsquedas más usadas fueron el 36 % de las fotos y el 39 % de
 * las fotos repetía una búsqueda del mismo video. Desde los guiones del 16-dic:
 *  - cada búsqueda una sola vez por video (se tolera una repetida: el cierre que vuelve a la foto del gancho);
 *  - una búsqueda de Commons (misma foto exacta) que ya salió en 2 o más videos de John de los 7 días anteriores, no;
 *  - en Pixabay (fotos o clips), nada que pida personas (John: sin fotos de personas);
 *  - aviso si no hay ningún clip (fuente "pixabay-video").
 */
const DESDE_IMAGENES = "2026-12-16";
const PIDE_PERSONAS = /\b(man|men|woman|women|girl|boy|people|person|couple|family|crowd|portrait|face|businessman|businesswoman|worker|customer|cashier|student|child|kid|hombre|mujer|gente|persona|personas|niño|niña|familia|cliente|trabajador)\b/i;
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * E9 (John, 15-dic): "Día N hablando de marcas colombianas hasta que una me dé una entrevista". Un solo video del Día por fecha,
 * con el número que le toca (Día 1 = 16-dic; John lo adelantó el 15-dic), "Día N" como serie de la portada y la marca con su cuenta oficial
 * verificada en temas/cuentas-marcas.json (de ahí salen los @ y el collab de Instagram).
 */
const INICIO_E9 = "2026-12-16";
async function revisarDia(g: Guion, errores: string[], avisos: string[]) {
  const d = g.dia!;
  const fecha = g.id.slice(0, 10);
  const n = Math.round((Date.parse(`${fecha}T12:00:00Z`) - Date.parse(`${INICIO_E9}T12:00:00Z`)) / 86400e3) + 1;
  if (n < 1) errores.push(`dia: la serie del Día arranca el ${INICIO_E9}`);
  else if (d.n !== n) errores.push(`dia.n es ${d.n} pero el ${fecha} es el Día ${n}`);
  if (g.portada?.serie !== `Día ${d.n}`) errores.push(`portada.serie tiene que ser "Día ${d.n}"`);
  let cuentas: Record<string, { colombiana?: boolean; instagram?: string; tiktok?: string }> = {};
  try { cuentas = JSON.parse(await readFile(path.join(RAIZ, "temas/cuentas-marcas.json"), "utf8")); } catch { /* sin archivo */ }
  const c = cuentas[d.marca];
  if (!c) errores.push(`dia.marca "${d.marca}" no está en temas/cuentas-marcas.json: verifica sus cuentas en su web oficial y mándalas en "cuentas" de datos.json`);
  else {
    if (c.colombiana !== true) errores.push(`dia.marca "${d.marca}" no está marcada como colombiana`);
    if (!c.instagram || !c.tiktok) avisos.push(`"${d.marca}" sin ${!c.instagram ? "Instagram" : "TikTok"} verificado: esa red sale sin @ de la marca`);
  }
  for (const f of await readdir(path.join(RAIZ, "guiones"))) {
    if (!f.startsWith(fecha) || f === `${g.id}.json`) continue;
    try {
      const otro = JSON.parse(await readFile(path.join(RAIZ, "guiones", f), "utf8"));
      if (otro.dia && otro.narrador === g.narrador) errores.push(`ya hay un video del Día para el ${fecha}: ${f}`);
    } catch { /* ignora */ }
  }
  // Formato nuevo (John, 1-ene; Límite 18 de estrategia.md): abre con la marca o la persona, no con "Día N".
  if (d.n > DIA_FINAL) errores.push(`la serie va hasta el Día ${DIA_FINAL} (John, 1-ene): para seguir, que lo diga él`);
  if (d.n >= DIA_NUEVO) {
    const plano = (t: string) => normTexto(t); // sin tildes, signos ni etiquetas de voz
    const nombre = plano(d.marca), apellido = d.tipo === "persona" ? nombre.split(" ").pop()! : nombre;
    const dice = (t: string) => ` ${plano(t)} `.includes(` ${nombre} `) || ` ${plano(t)} `.includes(` ${apellido} `);
    const primera = sinEtiquetas(g.escenas[0]?.narracion ?? "").split(/(?<=[.!?…])\s+/)[0] ?? "";
    if (!dice(primera)) errores.push(`el Día abre con la marca: "${d.marca}" va en la primera frase del gancho, y dice "${primera}"`);
    if (!dice(g.portada?.texto ?? "")) errores.push(`el Día abre con la marca: "${d.marca}" va en portada.texto`);
    if (g.copy?.gancho && !dice(g.copy.gancho)) errores.push(`el Día abre con la marca: "${d.marca}" va en copy.gancho, la primera línea del texto`);
    const abren = { "el gancho": primera, "portada.texto": g.portada?.texto, "el título del gancho": g.escenas[0]?.titulo, "copy.gancho": g.copy?.gancho };
    for (const [donde, t] of Object.entries(abren)) if (/^(el )?dia \d+\b/.test(plano(t ?? ""))) errores.push(`${donde} arranca con "Día N": desde el Día ${DIA_NUEVO} abre con la marca (el número ya va en la etiqueta)`);
  }
  const cierre = g.escenas[g.escenas.length - 1]?.narracion ?? "";
  if (!/etiqu[eé]t/i.test(cierre)) avisos.push('cierre del Día sin "etiquétalo/etiquétala": es lo que hace que la gente le avise a la marca');

  // Personas (John, 16-dic: "las marcas de Colombia no son solo empresas, también son personas"). Desde el Día 5, los
  // Días 5, 8, 11, 14, 17, 20, 23, 26 y 29 son de una persona que volvió su nombre una marca (nunca cae en las
  // recapitulaciones de los días 7, 15 y 30). Sin fotos de la persona: ni su nombre en una búsqueda de Pixabay ni una
  // búsqueda de Commons con su nombre que no sea el título exacto de un archivo (de su local, su producto…).
  // Desde el Día 21 (John, 1-ene: "más personas que empresas"), dos de cada tres: todos menos los múltiplos de 3.
  const tocaPersona = diaDePersona(d.n);
  const cuales = d.n >= DIA_NUEVO ? "desde el Día 21, todos menos los múltiplos de 3" : "Días 5, 8, 11, 14, 17 y 20";
  if (tocaPersona && d.tipo !== "persona") errores.push(`el Día ${d.n} es de una persona (${cuales}): pon "dia": {"tipo": "persona"} y escoge una persona que volvió su nombre una marca`);
  if (!tocaPersona && d.tipo === "persona") errores.push(`el Día ${d.n} es de una empresa (de persona: ${cuales})`);
  if (d.tipo === "persona") {
    const partes = norm(d.marca).normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(" ").filter((w) => w.length >= 4);
    const nombre = norm(d.marca).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    for (const im of g.escenas.flatMap((e) => e.imagenes)) {
      const b = norm(im.busqueda).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const esArchivo = /\.(jpe?g|png|webp|tiff?|gif)$/i.test(im.busqueda.trim());
      if (im.fuente && im.fuente !== "commons" && partes.some((w) => b.includes(w))) errores.push(`búsqueda de Pixabay con el nombre de la persona: "${im.busqueda}" (sin fotos de la persona)`);
      else if ((im.fuente ?? "commons") === "commons" && b.includes(nombre) && !esArchivo) errores.push(`búsqueda de Commons con el nombre de la persona: "${im.busqueda}". Sin fotos de la persona: usa el título exacto de un archivo de su local, su producto o su ciudad`);
    }
  }
}

async function revisarImagenes(g: Guion, errores: string[], avisos: string[]) {
  const imgs = g.escenas.flatMap((e) => e.imagenes);
  const cuenta = new Map<string, number>();
  for (const im of imgs) cuenta.set(norm(im.busqueda), (cuenta.get(norm(im.busqueda)) ?? 0) + 1);
  const repetidas = [...cuenta].filter(([, n]) => n > 1);
  if (repetidas.reduce((s, [, n]) => s + n - 1, 0) > 1)
    errores.push(`fotos repetidas en el mismo video: ${repetidas.map(([b, n]) => `"${b}" ×${n}`).join(", ")}. Cada búsqueda una sola vez (se tolera una: el cierre que vuelve al gancho); usa otra toma, un clip de Pixabay o un gráfico`);

  // Commons: la misma búsqueda trae la misma foto exacta. Pixabay rota entre resultados, así que ahí no cuenta.
  const fecha = new Date(`${g.id.slice(0, 10)}T12:00:00Z`);
  const desde = new Date(fecha.getTime() - 7 * 86400e3).toISOString().slice(0, 10);
  const hasta = g.id.slice(0, 10);
  const usos = new Map<string, Set<string>>();
  for (const f of await readdir(path.join(RAIZ, "guiones"))) {
    const dia = f.slice(0, 10);
    if (!f.endsWith(".json") || dia < desde || dia > hasta || f === `${g.id}.json`) continue;
    let otro: any;
    try { otro = JSON.parse(await readFile(path.join(RAIZ, "guiones", f), "utf8")); } catch { continue; }
    if (otro.narrador !== "john" || !Array.isArray(otro.escenas)) continue;
    for (const e of otro.escenas)
      for (const im of e.imagenes ?? [])
        if (im?.busqueda && (im.fuente ?? "commons") === "commons") {
          const k = norm(im.busqueda);
          if (!usos.has(k)) usos.set(k, new Set());
          usos.get(k)!.add(otro.id ?? f);
        }
  }
  const gastadas = [...new Set(imgs.filter((im) => im.fuente === "commons").map((im) => norm(im.busqueda)))]
    .map((b) => [b, usos.get(b)?.size ?? 0] as const)
    .filter(([, n]) => n >= 2);
  if (gastadas.length)
    (g.plantilla === "cine" ? avisos : errores).push(`fotos de Commons ya usadas en 2+ videos de los últimos 7 días: ${gastadas.map(([b, n]) => `"${b}" (${n})`).join(", ")}. Busca otra foto de esa marca o lugar, o usa Pixabay para lo genérico`);

  const conGente = imgs.filter((im) => im.fuente !== "commons" && PIDE_PERSONAS.test(im.busqueda));
  if (conGente.length) errores.push(`búsquedas de Pixabay que piden personas: ${conGente.map((im) => `"${im.busqueda}"`).join(", ")} (sin fotos de personas; manos sí: "hands …")`);
  if (g.id.slice(0, 10) < "2026-12-22" && !imgs.some((im) => im.fuente === "pixabay-video" || im.fuente === "pexels-video")) avisos.push('ningún clip en movimiento: pon 1-2 imágenes con "fuente": "pixabay-video" (gancho o giro)');
}

/**
 * Descuidos que se corrigieron a mano el 1-ene en lo que había escrito el Radar para el 2 y el 4-ene. Ahora los ve el validador:
 * el dato de la portada que repite el título, el titular de prensa copiado entero, el gancho de la prueba E12 que no niega en la primera
 * frase y la pregunta que ofrece una marca que ya no existe.
 */
const NIEGA = /\b(no|ni|nunca|nadie|ningun[oa]?|tampoco|sin|perdio|cerro|quebro|dejo de|le quitaron|se acabo)\b/; // sin tildes: en JS, \b no reconoce la "ó"
const YA_NO_EXISTE = /\b(movistar|algarra)\b/i; // se fueron en 2026 (guion del 31-dic-2026)
function revisarDescuidos(g: Guion, experimento: string | undefined, errores: string[], avisos: string[]) {
  const limpia = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\[\[|\]\]/g, "").replace(/[^a-z0-9 ]+/g, " ");
  const fuertes = (t: string) => limpia(t).split(/\s+/).filter((w) => w.length > 3 || /\d/.test(w));
  const dato = fuertes(g.portada?.dato ?? ""), titulo = new Set(fuertes(g.portada?.texto ?? ""));
  if (dato.length && dato.every((w) => titulo.has(w))) errores.push(`portada.dato "${g.portada!.dato}" repite el título: pon algo que el título no dice (dónde queda, cuánto vale, qué pasó)`);
  g.escenas.forEach((e, i) => (e.motion ?? []).forEach((m) => {
    if (m.tipo !== "recorte") return;
    const n = m.titular.split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w)).length;
    if (n > 14) errores.push(`escena ${i + 1}: el titular de ${m.medio} va con ${n} palabras; de la prensa se citan máximo 14: corta con "…" al principio o al final`);
  }));
  const primera = sinEtiquetas(g.escenas[0]?.narracion ?? "").split(/(?<=[.!?])\s+/)[0] ?? "";
  if (experimento === "E12" && !NIEGA.test(limpia(primera))) errores.push(`E12 (día par): la primera frase del gancho tiene que negar algo ("X no…", "X ya no…", "X perdió…") y dice "${primera}"`);
  const opciones = [g.fijado, g.pregunta_principal, g.copy?.pregunta, g.escenas[g.escenas.length - 1]?.narracion].filter(Boolean).join(" ").match(YA_NO_EXISTE);
  if (opciones) avisos.push(`"${opciones[0]}" ya no existe desde 2026: no la pongas como opción en la pregunta ni en \`fijado\``);
}

/**
 * John desde el 22-dic (rediseño): temas que TikTok quita, primera foto de la marca y textos escritos a mano.
 * Regulados: en diciembre TikTok dejó sin publicar Baloto (12-dic) y Gato Negro (19-dic) y quitó el carrusel de Águila (21-dic).
 */
const REGULADOS = /\b(cervezas?|aguardientes?|ron|rones|whisk(y|ey)s?|vodka|tequila|vinos|vino (tinto|blanco)|licor(es|era)?|cigarrillos?|tabacos?|vapeador(es)?|apuestas|casinos|loterias?|baloto|betplay|wplay|rush\s?bet|poker|aguila|club colombia|old parr|gato negro|buchanan'?s?)\b/i; // sin tildes; "Casino" (el ex dueño del Éxito) y "vino" (de venir) no cuentan
function revisarImpacto(g: Guion, errores: string[], avisos: string[]) {
  const texto = [g.portada?.texto, g.portada?.dato, g.pregunta_principal, ...(g.respuesta ?? []), g.escenas[0]?.titulo, sinEtiquetas(g.escenas[0]?.narracion ?? "")].filter(Boolean).join(" ").replace(/\[\[|\]\]/g, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/aguila roja/gi, "");
  const m = g.plantilla === "ia" || (g.plantilla === "cine" && g.pilar === "tecnologia") ? null : texto.match(REGULADOS);
  if (m && !g.dia) errores.push(`tema regulado ("${m[0]}"): TikTok quita o no publica licores, cervezas, apuestas, loterías y tabaco (regla 3 de estrategia.md). Escoge otra marca`);
  if (g.plantilla !== "ia" && g.plantilla !== "cine") {
    const [e, i] = (g.portada?.foto ?? "1.1").split(".").map((n) => Number(n) - 1);
    const foto = g.escenas[e]?.imagenes[i];
    if (!foto) errores.push(`portada.foto "${g.portada?.foto ?? "1.1"}" no existe: apunta a la foto de la marca o su tienda`);
    else if (foto.fuente === "pixabay-video" || foto.fuente === "pexels-video") errores.push("la portada es un clip genérico: portada.foto tiene que ser una foto real de la marca, su producto o su tienda (Diseño Impacto, punto 2)");
    else if (foto.fuente !== "commons" && !/#\d{4,}\s*$/.test(foto.busqueda)) avisos.push(`la portada sale de una búsqueda suelta de Pixabay ("${foto.busqueda}"): escógela viéndola con fotos.yml y ponla con su número (#…)`);
    const sueltas = g.escenas.flatMap((x) => x.imagenes).filter((x) => x.fuente !== "commons" && !/#\d{4,}\s*$/.test(x.busqueda));
    if (sueltas.length > 2) avisos.push(`${sueltas.length} fotos de Pixabay sin número (${sueltas.slice(0, 3).map((x) => `"${x.busqueda}"`).join(", ")}…): míralas antes con fotos.yml`);
    // La foto con su palabra (30-dic): en el gancho, `al` dice en qué palabra entra. La de la portada no la necesita: está desde el cuadro 0
    const dichas = sinEtiquetas(g.escenas[0]?.narracion ?? "").split(/\s+/).filter(Boolean).map((t, k) => ({ texto: t, inicio: k, fin: k + 1 }));
    g.escenas.forEach((x, a) => x.imagenes.forEach((im, k) => {
      if (im.al && a > 0) avisos.push(`escena ${a + 1}, foto ${k + 1}: \`al\` solo mueve las fotos del gancho`);
      else if (im.al && cuando(dichas, im.al) === null) errores.push(`gancho, foto ${k + 1}: \`al\` "${im.al}" no se dice en el gancho (una sola palabra, tal cual)`);
    }));
    const enGancho = (g.escenas[0]?.imagenes ?? []).filter((im) => im !== foto);
    if (g.id >= "2027-01-02" && enGancho.length > 1 && !enGancho.some((im) => im.al)) avisos.push("gancho: ninguna foto trae `al` (la palabra en la que entra): sin eso cae donde toque (Diseño Impacto, punto 9)");
  }
  if (!g.copy?.gancho || !g.copy?.cuerpo) avisos.push("sin `copy` (gancho y cuerpo): el texto se arma solo con el caption y queda más plano");
  else if (!g.dia) {
    const n = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const dicho = (g.respuesta ?? []).find((r) => n(`${g.copy!.gancho} ${g.copy!.cuerpo} ${g.copy!.envio ?? ""} ${g.copy!.pregunta ?? ""} ${g.copy!.busqueda ?? ""}`).includes(n(r)));
    if (dicho) errores.push(`copy ya dice la respuesta (${dicho}): va solo en el video`);
  }
  if (!g.fijado) avisos.push("sin `fijado`: pon el comentario que la cuenta deja en TikTok e Instagram (que se conteste en una palabra)");
  // Textos de John (22-dic, GUIA-GUIONES.md "Texto para publicar"): lo que trae comentarios y búsquedas
  const rival = g.portada?.serie === "Guerra de marcas" || /-contra-/.test(g.id);
  if (g.copy?.pregunta && (!/\?/.test(g.copy.pregunta) || /sab[ií]as/i.test(g.copy.pregunta))) errores.push("copy.pregunta: tiene que ser una pregunta de escoger, y nunca \"¿lo sabías?\" (1,6 comentarios por 1.000 vistas contra 5,7)");
  if (g.copy?.busqueda && !/^¿.+\?$/.test(g.copy.busqueda.trim())) errores.push("copy.busqueda: es la frase que alguien escribe en el buscador, entre signos de pregunta (\"¿Quién es el dueño de D1?\")");
  if (g.copy && !g.dia && !rival && g.plantilla !== "ia" && !g.copy.pregunta) avisos.push("sin `copy.pregunta`: pon una de escoger sobre la vida de la gente (\"¿Con leche fría, caliente o a cucharadas?\")");
  if (g.copy && !g.dia && !g.copy.busqueda && !/due[ñn]o|de qui[eé]n/i.test(g.portada?.texto ?? "")) avisos.push("sin `copy.busqueda`: si el video contesta algo que la gente busca (\"¿Quién es el dueño de D1 y quién el de Oxxo?\"), ponlo");
  if (rival && !/-parte-\d/.test(g.id) && g.fijado && !/1\uFE0F?\u20E3[^]*2\uFE0F?\u20E3/u.test(g.fijado)) avisos.push("`fijado` de una rivalidad: que sea votación (\"Voto abierto: 1️⃣ D1 o 2️⃣ Oxxo. Escribe tu número y te digo cómo va 👇\")");
}

/**
 * Plantilla cine (GUIA-CINE.md): que cada toma exista o se pueda hacer, que entre con una palabra que sí se dice y que la historia tenga
 * con qué moverse. El ritmo real de John es de unas 2,8 palabras por segundo.
 */
/** Tomas oscuras: sirven adentro del video, no de portada (28-dic, brillo medido en toda la biblioteca). */
const NO_ABRE = /^(muro-|monitor-|balanza|tierra|agentes|caja-encerrado|neuronal$|neuronal-aprende|valla)/;
function revisarCine(g: Guion, errores: string[], avisos: string[], medio = false) {
  const B = biblioteca(), hechas = new Set<string>(), usos = new Map<string, number>(); let previa = "";
  if (medio) { // punto medio (GUIA-CINE.md): escenas de cine solo en el gancho y la respuesta; lo demás, como siempre
    const con = g.escenas.flatMap((e, i) => (e.cine ? [i + 1] : []));
    if (!g.escenas[0]?.cine) avisos.push("punto medio: el gancho va sin escena de cine");
    if (con.length > 3) errores.push(`punto medio: escenas de cine en ${con.length} frases (${con.join(", ")}): van en el gancho y la respuesta (máx. 3)`);
    if (g.escenas[g.escenas.length - 1]?.cine) errores.push("punto medio: el cierre no lleva escena de cine");
  } else if (!g.portada?.texto) errores.push("cine: falta portada.texto (el título del primer cuadro; \\n parte las líneas)");
  else { const ls = g.portada.texto.replace(/\[\[|\]\]/g, "").split("\n"); if (ls.length > 3) errores.push("cine: portada.texto de más de 3 líneas"); if (ls.some((l) => l.length > 24)) avisos.push("cine: línea del título de más de 24 letras: queda chiquita"); }
  g.escenas.forEach((e, i) => {
    const n = `escena ${i + 1}`;
    if (!e.cine) { if (!medio) errores.push(`${n}: sin \`cine\` (sus tomas)`); return; }
    const enPalabras = (s: string) => sinEtiquetas(s).split(/\s+/).filter(Boolean).map((texto, k) => ({ texto, inicio: k, fin: k + 1 }));
    const ws = enPalabras(e.narracion), dice = (al: string) => cuando(ws, al) !== null, dice2 = (al?: string) => !al || cuando(enPalabras(`${e.narracion} ${g.escenas[i + 1]?.narracion ?? ""}`), al) !== null;
    const mal = (al: string | undefined, que: string) => { if (al && !dice(al)) errores.push(`${n}: ${que} "${al}" no se dice en la frase`); };
    e.cine.tomas.forEach((t, k) => {
      if (t.haz) {
        if (B[t.id]) errores.push(`${n}: "${t.id}" ya es de la biblioteca; ponle otro nombre a la toma de este video`);
        if (!existeToma(t.haz.toma)) errores.push(`${n}: no existe la toma "${t.haz.toma}" (blender/cine/tomas)`);
        hechas.add(t.id);
      } else if (!B[t.id] && !hechas.has(t.id)) errores.push(`${n}: la toma "${t.id}" no está en la biblioteca ni trae \`haz\``);
      if (k > 0 && !t.al) errores.push(`${n}: la toma ${k + 1} (${t.id}) necesita \`al\`: la palabra en la que entra`);
      mal(t.al, "al"); mal(t.sello?.al, "sello.al"); mal(t.numeros, "numeros");
      for (const v of [t.vivo, t.vivo2]) if (v?.tipo === "foto" && !g.escenas[v.esc ? v.esc - 1 : i]?.imagenes[v.n - 1]) errores.push(`${n}: la foto ${v.n} de "${t.id}" no está en \`imagenes\``);
      if (t.vivo?.tipo === "palabras") t.vivo.pasos.forEach((p) => mal(p.al, "pasos.al"));
      if (t.vivo?.tipo === "barras") mal(t.vivo.al, "vivo.al");
      if (t.vivo?.tipo === "lineas") { mal(t.vivo.borra?.al, "vivo.borra.al"); (t.vivo.al ?? []).forEach((x) => mal(x, "vivo.al")); }
      if (t.vivo?.tipo === "examen") { mal(t.vivo.al, "vivo.al"); if (!dice2(t.vivo.pega)) errores.push(`${n}: vivo.pega "${t.vivo.pega}" no se dice en esta frase ni en la siguiente`); }
      if (t.vivo?.tipo === "chat") mal(t.vivo.responde, "vivo.responde");
      if (t.vivo?.tipo === "hilo") for (const k of ["llega", "lee", "borra", "cae"] as const) mal(t.vivo[k], `vivo.${k}`);
      for (const x of t.sonidos ?? []) if (!existsSync(path.join(RAIZ, "public/sonidos", `${x.n}.mp3`))) errores.push(`${n}: no existe el sonido "${x.n}"`); else if (typeof x.en === "string") mal(x.en.match(/^@(.+?)([+-]\d*\.?\d+)?$/)?.[1], "sonidos.en");
      if (t.zoom && !t.vivo && t.id !== previa && i + k > 0) avisos.push(`${n}: \`zoom\` en "${t.id}" sin la misma toma antes: entra ya acercada`);
      if (t.id !== previa) usos.set(t.id, (usos.get(t.id) ?? 0) + 1);
      previa = t.id;
    });
    mal(e.cine.dato?.al, "dato.al"); mal(e.cine.cartel?.al, "cartel.al"); mal(e.cine.al, "cine.al"); e.cine.tacha?.forEach((x) => mal(x.al, "tacha.al"));
    const seg = medio && i > 0 ? 0 : (ws.length / 2.8 - (medio ? 2.4 : 0)) / e.cine.tomas.length; // en punto medio el gancho empieza con la portada y termina con el "?"
    if (medio && e.cine.tomas[0]?.id.startsWith("valla")) {
      const donde = (al: string) => ws.findIndex((w) => pelada(w.texto).startsWith(pelada(al))), nombre = e.cine.cartel?.al ?? g.respuesta?.map(claveDe).find((r) => donde(r) >= 0);
      const apagada = nombre ? (donde(nombre) - (e.cine.al ? donde(e.cine.al) : 0)) / 2.8 : 0;
      if (apagada > 2.8) avisos.push(`${n}: la valla estaría apagada unos ${apagada.toFixed(0)} s hasta "${nombre}": pon cine.al en una palabra más cerca del nombre (antes va el primer dato)`);
    }
    if (seg > 5.5) avisos.push(`${n}: unos ${seg.toFixed(0)} s por toma: agrega otra o un acercamiento (\`zoom\`)`);
  });
  for (const [id, k] of usos) if (k > 2) avisos.push(`la toma "${id}" sale ${k} veces`);
  const primera = g.escenas[0]?.cine?.tomas ?? [];
  if (medio) return;
  if (primera.length < 2) avisos.push("cine: la primera frase con una sola toma: ahí se va la mitad de la gente (van 2 o 3)");
  if (!medio && g.pilar === "tecnologia" && !g.dia && g.id >= "2026-12-30") {
    // YouTube (30-dic): con "ChatGPT" en el título, 5 de 5 pasaron de 1.000 vistas; de los cortos que no lo nombran, ninguno llegó a 500
    const yt = (g.youtube?.titulo ?? g.portada?.texto ?? "").replace(/\[\[|\]\]/g, "").replace(/\s+/g, " ");
    if (!/chat\s?gpt|gemini|claude|copilot|grok|meta ai|siri|alexa|deepseek/i.test(yt)) avisos.push(`YouTube: el título ("${yt}") no dice de qué IA habla: escribe youtube.titulo como lo buscaría la gente ("¿Por qué ChatGPT…?")`);
  }
  // La entrada como la de marcas (src/EntradaIA.tsx): se probó del 28 al 30-dic y no subió el segundo 2. Solo si el guion la pide con "entrada": "clara"
  if (!medio && g.pilar === "tecnologia" && !g.dia && g.cine?.entrada === "clara") {
    const abre = g.cine?.abre?.id ?? primera[0]?.id ?? "", conLetras = !g.cine?.abre && !!primera[0]?.vivo;
    if (g.cine?.abre && !biblioteca()[g.cine.abre.id]) errores.push(`cine.abre: "${g.cine.abre.id}" no está en la biblioteca (blender/cine/plan.json)`);
    if (NO_ABRE.test(abre)) errores.push(`cine: la portada saldría de "${abre}", que es oscura: pon cine.abre con una clara (lista en GUIA-CINE.md, "La entrada")`);
    else if (conLetras) avisos.push(`cine: la primera toma ("${abre}") ya trae letras: pon cine.abre con una escena limpia y clara para la portada`);
    if (!/\[\[[^\]]+\]\]/.test(g.portada?.texto ?? "")) avisos.push("cine: portada.texto sin [[palabra]]: es la que va en el bloque amarillo");
    const preg = (g.escenas[0]?.narracion.match(/¿[^¿?]*\?\s*$/) ?? [""])[0].trim().split(/\s+/).filter(Boolean).length;
    if (!preg) avisos.push('cine: el gancho no termina en pregunta: ahí sale el "?" del canal');
    else if (preg > 5) avisos.push(`cine: la pregunta del gancho tiene ${preg} palabras: con 1 a 4 el "?" cae entero ("¿Cómo?", "¿Sabes por qué?")`);
  }
  if (!/\?/.test(g.escenas[g.escenas.length - 1]?.narracion ?? "")) avisos.push("cine: el cierre no es una pregunta");
}

/**
 * Moneda en los guiones de Sebas (pedido suyo, 26-dic): el canal habla de Colombia y "$" son pesos, pero la voz puede leer
 * "$40" como "cuarenta dólares". En la voz la moneda va en palabras, y los dólares solo entran si la fuente habla de dólares.
 */
const DESDE_MONEDA = "2026-12-27";
function revisarMoneda(g: Guion, errores: string[]) {
  const DOLAR = /d[oó]lar|\bUSD\b|US\s?\$/i;
  g.escenas.forEach((e, i) => {
    if (sinEtiquetas(e.narracion).includes("$")) errores.push(`escena ${i + 1}: "$" en la voz se puede leer como dólares; escribe la moneda en palabras ("40 pesos", "1,2 millones de pesos")`);
  });
  const { fuentes, ...visible } = g;
  if (DOLAR.test(JSON.stringify(visible)) && !fuentes.some((f) => DOLAR.test(f.afirmacion)))
    errores.push('el guion habla de dólares y ninguna fuente lo hace: en Colombia "$" son pesos. Si la cifra sí es en dólares, dilo en la "afirmacion" de su fuente');
}

async function main() {
  const archivos = process.argv.slice(2);
  const historial: { id: string; tema: string }[] = JSON.parse(await readFile(path.join(RAIZ, "temas/historial.json"), "utf8"));
  let fallos = 0;
  for (const a of archivos) {
    const errores: string[] = [];
    const avisos: string[] = [];
    let crudo: unknown;
    try { crudo = JSON.parse(await readFile(a, "utf8")); } catch (e) { errores.push(`JSON inválido: ${(e as Error).message}`); }
    const r = crudo ? guionSchema.safeParse(crudo) : null;
    if (r && !r.success) errores.push(...r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`));
    if (r?.success) {
      const g = r.data;
      if (path.basename(a, ".json") !== g.id) errores.push(`el archivo debe llamarse ${g.id}.json`);
      const palabras = sinEtiquetas(g.escenas.map((e) => e.narracion).join(" ")).split(/\s+/).length;
      const etiquetas = g.escenas.flatMap((e) => e.narracion.match(/\[[^\]]*\]/g) ?? []);
      if (etiquetas.length > 10) avisos.push(`${etiquetas.length} etiquetas de voz: más de 10 suele sonar sobreactuado`);
      const malas = etiquetas.filter((t) => !/^\[[a-z ]{2,30}\]$/.test(t));
      if (malas.length) errores.push(`etiquetas de voz mal escritas (deben ir en inglés, minúsculas, entre corchetes): ${malas.join(" ")}`);
      // Tope: 1:30. Según el ritmo del narrador salen entre 2,3 y 3,3 palabras por segundo, así que 210 palabras es el máximo seguro.
      // John: la tanda larga (30-nov a 6-dic, 12-16 escenas, más de 1 minuto) ya salió; desde el 2-dic vuelve a 35-50 s
      // (7-10 escenas) porque la prueba larga no subió seguidores y casi nadie terminaba los videos.
      const tandaLarga = g.narrador === "john" && g.id >= "2026-11-30" && g.id <= "2026-12-06" && g.escenas.length >= 12;
      // Videos de clientes (con `marca`): mismo largo que los cortos del canal (30-38 s), según la oferta de 30 a 40 s.
      // John (21-dic): IA explicada, larga y educativa. Tope 3:00 con apertura y tarjeta (Reel y Short): a ~3 palabras/s
      // con la voz acelerada, 400-490 palabras dejan la narración en 2:15-2:45.
      const explicado = g.plantilla === "ia" && g.formato === "explicado";
      if (g.formato === "explicado" && g.plantilla !== "ia") errores.push('formato "explicado" es solo para la plantilla ia');
      if (!explicado && g.escenas.length > 16) errores.push(`${g.escenas.length} escenas: máximo 16 (más solo en formato "explicado")`);
      const cine = g.plantilla === "cine", john6dic = g.narrador === "john" && g.id >= "2026-12-06" && !tandaLarga && !explicado;
      if (explicado) {
        if (palabras < 380 || palabras > 500) errores.push(`${palabras} palabras de narración (explicado: 400-490 para quedar entre 2:15 y 2:50)`);
        else if (palabras > 490) avisos.push(`${palabras} palabras: puede pasar de 2:50 con la apertura y la tarjeta; apunta a 400-490`);
        if (g.escenas.length < 16) avisos.push(`${g.escenas.length} escenas: en un explicado van 18-28 (una idea y un visual por escena, 6-8 s cada una)`);
        const largas = g.escenas.map((e, i) => [i + 1, sinEtiquetas(e.narracion).split(/\s+/).length] as const).filter(([, n]) => n > 32);
        if (largas.length) avisos.push(`escenas de más de 32 palabras (más de ~10 s con el mismo visual): ${largas.map(([i, n]) => `${i} (${n})`).join(", ")}`);
        const repetidos = g.escenas.map((e) => e.ia?.visual).flatMap((v, i, a) => (i && v && v === a[i - 1] ? [i + 1] : []));
        if (repetidos.length) errores.push(`visual repetido en escenas seguidas: ${repetidos.join(", ")}`);
      }
      if (john6dic || explicado) {
        // 5-dic: los cortos que pegaron tenían 83-96 palabras (31-39 s) y los terminaba el 25-33 %; los de 44-55 s, el 2-8 %.
        if (explicado) {} else if (cine || conAcentosCine(g)) {
          const [a, b] = g.pilar === "tecnologia" ? [100, 225] : [85, 125]; // IA: hasta 1:15; marcas: hasta 42 s
          if (palabras < a || palabras > b) errores.push(`${palabras} palabras de narración (cine, ${g.pilar === "tecnologia" ? "IA" : "marcas"}: ${a}-${b})`);
        } else if (g.dia && g.dia.n >= DIA_NUEVO) {
          // 35 s en total (John, 1-ene): 0,9 s de cola, 2,3-3,7 s del clip de cara después de la marca y 2,4-3,1 s del cierre dejan ~28 s de voz, a ~0,39 s por palabra (Días 14-20)
          if (palabras < 62 || palabras > 72) errores.push(`${palabras} palabras de narración (el Día desde el ${DIA_NUEVO}: 62-72, para quedar en 35 s con sus dos clips de cara)`);
        } else if (palabras < 75 || palabras > 105) errores.push(`${palabras} palabras de narración (John: 78-100 para quedar en 30-38 s)`);
        else if (palabras > 100) avisos.push(`${palabras} palabras: puede pasar de 38 s; apunta a 78-100`);
        if (!explicado && !cine && (g.escenas.length < 7 || g.escenas.length > 9)) avisos.push(`${g.escenas.length} escenas: para 30-38 s van 8 (7-9)`);
      } else if (g.narrador === "john" && g.id >= "2026-12-02" && !tandaLarga) {
        if (palabras < 95 || palabras > 140) errores.push(`${palabras} palabras de narración (John: 100-135 para quedar en 35-50 s)`);
        else if (palabras > 135) avisos.push(`${palabras} palabras: puede pasar de 50 s; apunta a 100-135`);
        if (g.escenas.length > 10) avisos.push(`${g.escenas.length} escenas: para 35-50 s bastan 7-10`);
      } else if (tandaLarga) {
        // Desde la tanda del 30-nov, John publica videos de más de 1 minuto: con 2,8-3,2 palabras/s hacen falta ~185 palabras para pasar de 1:00.
        if (palabras < 175 || palabras > 210) errores.push(`${palabras} palabras de narración (John: 185-205 para pasar de 1:00 sin llegar a 1:30)`);
        else if (palabras < 185) avisos.push(`${palabras} palabras: puede quedar por debajo de 1:00; apunta a 185-205`);
      } else if (palabras < 70 || palabras > 210) errores.push(`${palabras} palabras de narración (objetivo 80-100, ≈35-40 s; máx. 210 para no pasar de 1:30)`);
      else if (palabras > 105) avisos.push(`${palabras} palabras: para retención (meta ≥30 % lo ve completo) apunta a 80-100 (≈35-40 s)`);
      // Gancho: frase corta y título obligatorio
      const gancho = g.escenas.find((e) => e.bloque === "gancho");
      const primera = sinEtiquetas(gancho?.narracion ?? "").split(/(?<=[.!?…])\s/)[0] ?? "";
      const nPrimera = primera.split(/\s+/).filter(Boolean).length;
      if (nPrimera > 12) avisos.push(`gancho: la primera frase tiene ${nPrimera} palabras (máx. 10): "${primera}"`);
      // 5-dic: el gancho deja la pregunta abierta y no dice la respuesta (con la respuesta en la primera frase, la retención
      // a los 5 s cayó de 55 % a 40 % y ningún video volvió a pasar de 5.000 vistas).
      if (john6dic || explicado) {
        const escenasGancho = g.escenas.filter((e) => e.bloque === "gancho");
        const textoGancho = sinEtiquetas(escenasGancho.map((e) => e.narracion).join(" "));
        if (!textoGancho.includes("?")) errores.push('el gancho no deja pregunta abierta: termina con "¿Sabes quién?", "¿Cuál?", "¿Adivinas de dónde?"');
        if (!g.respuesta) errores.push("falta `respuesta`: 1-3 palabras clave de lo que el video revela al final (dueño, país o giro)");
        else {
          const n = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
          const dice = (t: string) => g.respuesta!.some((r) => n(t).includes(n(r)));
          if (dice(textoGancho) || dice(gancho?.titulo ?? "") || dice(g.portada?.dato ?? "") || dice(g.portada?.texto ?? ""))
            errores.push(`el gancho, su título o la portada ya dicen la respuesta (${g.respuesta.join(", ")}): se revela al final`);
          const escenaResp = g.escenas.findIndex((e) => dice(sinEtiquetas(e.narracion)));
          if (escenaResp === -1) errores.push(`la respuesta (${g.respuesta.join(", ")}) no aparece en la narración`);
          else if (escenaResp < Math.floor(g.escenas.length / 2)) errores.push(`la respuesta sale en la escena ${escenaResp + 1} de ${g.escenas.length}: va en la segunda mitad (ideal 6-7 de 8)`);
          else if (escenaResp < g.escenas.length - 3) avisos.push(`la respuesta sale en la escena ${escenaResp + 1} de ${g.escenas.length}: los que pegaron la decían en la 7 de 8`);
        }
      }
      if (conAcentosCine(g)) {
        revisarCine(g, errores, avisos, true);
        errores.push("trae `cine`, y John lo quiere solo en los videos de IA completos (plantilla \"cine\"): los de marcas van sin nada de cine (Límite 14, 24-dic). Quita el campo `cine`");
      }
      if (cine) revisarCine(g, errores, avisos);
      else if (!gancho?.titulo) errores.push("el gancho necesita `titulo`: sale arriba en el arranque (2-5 palabras, idealmente con el número)");
      else if (gancho.titulo.length > 40) avisos.push(`título del gancho largo (${gancho.titulo.length} caracteres): mejor 2-5 palabras`);
      // Cierre corto con UNA sola llamada: pregunta con bando o "Mándaselo a alguien que…"
      const cierre = sinEtiquetas(g.escenas.filter((e) => e.bloque === "cierre").map((e) => e.narracion).join(" "));
      if (/síguenos/i.test(cierre)) errores.push("el cierre no lleva \"síguenos\" en la voz: va solo en el caption");
      const nCierre = cierre.split(/\s+/).filter(Boolean).length;
      if (nCierre > 15) errores.push(`cierre de ${nCierre} palabras (máx. 15): una sola llamada, pregunta con bando o envío dirigido`);
      if (/te leo en los comentarios/i.test(cierre)) errores.push('el cierre ya no lleva "Te leo en los comentarios": es relleno; usa una pregunta con bando o "Mándaselo a…"');
      if (g.promesa) {
        const n = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
        if (!n(cierre).includes(n(g.promesa)) || !/pr[oó]xim|ya viene/i.test(cierre))
          errores.push(`cierre de promesa: debe anunciar el video que viene (${g.promesa}), ej. "Sígueme, que ya viene ${g.promesa}."`);
      }
      if (g.youtube?.titulo !== undefined) {
        const t = String(g.youtube.titulo);
        if (!t.trim() || t.length > 100) errores.push(`youtube.titulo: entre 1 y 100 caracteres (tiene ${t.length})`);
        if (/#/.test(t)) errores.push("youtube.titulo: sin hashtags");
      }
      if (g.youtube?.gancho !== undefined) {
        const yg = sinEtiquetas(String(g.youtube.gancho));
        const nYg = yg.split(/\s+/).filter(Boolean).length;
        const p1 = yg.split(/(?<=[.!?…])\s/)[0] ?? "";
        if (!yg.includes("?")) errores.push("youtube.gancho: tiene que dejar la pregunta abierta (\"¿Sabes quién?\", \"¿Adivinas de dónde?\")");
        if (nYg > 28) errores.push(`youtube.gancho: ${nYg} palabras (máx. 28: es solo la escena del gancho)`);
        if (p1.split(/\s+/).filter(Boolean).length > 12) avisos.push(`youtube.gancho: la primera frase pasa de 12 palabras: "${p1}"`);
        if (g.respuesta) {
          const n = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
          const dice = (t: string) => g.respuesta!.some((r) => n(t).includes(n(r)));
          if (dice(yg) || dice(g.youtube.pantalla ?? "") || dice(g.youtube.titulo ?? "")) errores.push(`youtube: el gancho, la pantalla o el título ya dicen la respuesta (${g.respuesta.join(", ")})`);
        }
        if (!g.escenas.some((e) => e.bloque === "gancho")) errores.push("youtube.gancho: el guion no tiene escena de gancho para reemplazar");
      }
      if (/coment[aá]\s+(s[ií]|no|\S+)\s+si\b/i.test(cierre)) errores.push('nada de "comenta X si…": las plataformas lo castigan como cebo de interacción');
      if (g.escenas.some((e) => /lecci[oó]n es esta/i.test(e.narracion))) errores.push('frase fija prohibida: "La lección es esta"');
      const orden = ["gancho", "contexto", "decision", "consecuencia", "aprendizaje", "cierre"];
      const bloques: string[] = [...new Set(g.escenas.map((e) => e.bloque as string))];
      if (bloques.join() !== orden.filter((b) => bloques.includes(b)).join() || !orden.every((b) => bloques.includes(b)))
        errores.push(`bloques fuera de orden o incompletos: ${bloques.join(" → ")}`);
      // Videos de clientes: sus precios, productos y condiciones salen de la empresa misma (una fuente basta).
      if (g.pilar !== "tecnologia" && g.fuentes.length < (g.marca ? 1 : 2)) errores.push("menos de 2 fuentes: cada dato sobre empresas o personas reales necesita fuente");
      const sinMotion = g.escenas.filter((e) => !e.motion).length;
      if (sinMotion > 1 && !cine && g.plantilla !== "ia") avisos.push(`${sinMotion} escenas sin gráficos (motion)`);
      if (!g.narrador) errores.push("falta narrador (sebas | john)");
      // Una versión nueva a propósito (28-dic: hits de TikTok que se rehacen para el archivo de Instagram) lo dice en el historial: "versionDe": "<id>"
      const original = (historial.find((h) => h.id === g.id) as { versionDe?: string } | undefined)?.versionDe;
      const repetido = historial.find((h) => h.id !== g.id && h.id !== original && (h.id.slice(11) === g.id.slice(11) || h.tema.toLowerCase() === g.tema.toLowerCase()));
      if (repetido) errores.push(`tema ya hecho: ${repetido.id}`);
      for (const [i, e] of g.escenas.entries())
        if (e.rotulo && !e.imagenes.some((im) => im.busqueda.toLowerCase().includes(e.rotulo!.toLowerCase().split(" ")[0])))
          avisos.push(`escena ${i + 1}: rótulo "${e.rotulo}" sin una imagen que lo busque por nombre`);
      if (g.narrador === "john" && g.id.slice(0, 10) >= DESDE_IMAGENES) await revisarImagenes(g, errores, avisos);
      if (g.narrador === "john" && !g.marca && g.id.slice(0, 10) >= "2026-12-22") revisarImpacto(g, errores, avisos);
      if (g.narrador === "john" && !g.marca && g.id.slice(0, 10) >= "2027-01-02") revisarDescuidos(g, (historial.find((h) => h.id === g.id) as { experimento?: string } | undefined)?.experimento, errores, avisos);
      if (g.dia) await revisarDia(g, errores, avisos);
      if (g.narrador === "sebas" && !g.marca && g.id.slice(0, 10) >= DESDE_MONEDA) revisarMoneda(g, errores);
    }
    if (errores.length) fallos++;
    console.log(`${errores.length ? "✗" : "✓"} ${a}`);
    errores.forEach((e) => console.log(`   error: ${e}`));
    avisos.forEach((w) => console.log(`   aviso: ${w}`));
  }
  process.exit(fallos ? 1 : 0);
}
main();
