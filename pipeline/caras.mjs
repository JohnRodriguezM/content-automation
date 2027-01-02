/**
 * Clips con la cara de John (experimento E3 de estrategia.md).
 *
 *   node pipeline/caras.mjs indexar          → procesa los clips nuevos que John sube a Drive (carpeta caras/)
 *   node pipeline/caras.mjs elegir <guion>   → si el guion trae "cara": true, elige un clip y lo baja a public/caras/
 *
 * indexar: John graba cada frase de la lista (proyecto: clips-cara-john.md) y sube los archivos tal cual, sin
 * renombrar. Para cada archivo nuevo: transcribe la voz con ElevenLabs (speech-to-text), reconoce cuál de las 45
 * frases es, recorta desde 0,12 s antes de la primera palabra hasta 0,5 s después de la última, lo deja vertical
 * 1080x1920 a 30 fps con volumen de redes y lo sube a caras/listos/<NN>-<k>.mp4. El índice queda en caras/indice.json
 * (lo sube el workflow caras.yml). Un archivo que no se reconoce queda en el índice con numero null y su transcripción,
 * para no procesarlo otra vez; el log lo avisa. Al final deja en Drive caras/revision/<fecha-hora>-<n>.jpg: una hoja por
 * cada 8 clips nuevos, con 3 cuadros de cada uno (inicio, mitad, final) y su número, para escoger las mejores tomas.
 * Una toma que no sirve se marca en el índice con "descartado": true y no se vuelve a usar.
 *
 * elegir: sección según el video (parte 2 → D, noticia → E, Guerra de marcas → C; si no, la frase de su categoría
 * cuando hay clip para ella, y si no, una genérica A). Entre los clips de la sección elige uno fijo por guion (hash del
 * id), así un re-render sale igual. Los cierres (F) no se usan todavía (desde el 20-dic, cuando termine la prueba E1).
 * Video del Día (E9, John 16-dic): siempre lleva cara, aunque no traiga "cara": true. Abre con G (49, 50, 95 y 96 si el
 * Día es de una persona; las otras G si es de una empresa) y cierra con H después de la tarjeta final. Desde el Día 21
 * (John, 1-ene) abre con la marca y el clip G entra después de la primera escena ("tras": true); además escoge qué
 * cuadro de sus clips, sin retoques, sale en la portada ("portada": {src, segundo}).
 *
 * Necesita rclone (remoto "drive:", raíz = carpeta "Content Automation · Videos") y ffmpeg; indexar además
 * ELEVENLABS_API_KEY_JOHN. Nunca imprime claves.
 */
import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import path from "node:path";
import { DIA_NUEVO } from "./agenda.mjs";

const INDICE = "caras/indice.json";
const TMP = ".tmp-caras";

// La lista que John graba (proyecto marca-personal: clips-cara-john.md). claves = palabras del tema del guion que
// eligen esa apertura de categoría (sección B).
export const FRASES = [
  [1, "A", "¿Sabías esto?"],
  [2, "A", "Esto casi nadie lo sabe."],
  [3, "A", "Te va a sorprender de quién es."],
  [4, "A", "Seguro la usas y no sabías esto."],
  [5, "A", "Adivina de dónde es esta marca."],
  [6, "A", "Te apuesto a que no sabías esto."],
  [7, "A", "Mira esto."],
  [8, "A", "Esto me dejó loco cuando lo investigué."],
  [9, "A", "Nadie te cuenta esto."],
  [10, "A", "Esta te la tengo que contar."],
  [11, "A", "¿Tú creías que era colombiana?"],
  [12, "A", "Esto pocos colombianos lo saben."],
  [13, "A", "Ojo con esta marca."],
  [14, "A", "Esta historia es buenísima."],
  [15, "A", "¿De quién crees que es?"],
  [16, "B", "Si tienes plata en este banco, mira esto.", /\b(banco|bancolombia|davivienda|bbva|nequi|daviplata|nu\b|billetera|ita[uú]|scotiabank|av villas|popular|occidente|serfinanza|falabella financiero)/i],
  [17, "B", "¿Tú mercas aquí? Mira esto.", /\b(supermercado|\bd1\b|\bara\b|[ée]xito|carulla|olímpica|olimpica|jumbo|metro\b|makro|isimo|justo y bueno|surtimax)/i],
  [18, "B", "Si vuelas con esta aerolínea, mira esto.", /\b(aerol[ií]nea|avianca|latam|jetsmart|wingo|satena|clic)\b/i],
  [19, "B", "Si eres de este operador, mira esto.", /\b(operador|claro|movistar|tigo|wom|virgin mobile|etb|telefon)/i],
  [20, "B", "Esto te lo has comido mil veces.", /\b(galleta|chocolate|helado|crem helado|snack|papas|margarita|ramo|zen[uú]|alpina|colanta|nutresa|noel|jet\b|chocoramo)/i],
  [21, "B", "Seguro tienes esta app en el celular.", /\b(apps?\b|rappi|didi|temu|shein|mercado libre)/i],
  [22, "B", "Esta te la tomas desde chiquito.", /\b(gaseosa|postob[oó]n|colombiana|coca-cola|pony malta|cerveza|bavaria|aguila|águila|poker|jugos? hit|h2o|hatsu|cifrut)/i],
  [23, "B", "Seguro has pedido domicilio de aquí.", /\b(restaurante|domicilio|frisby|kokoriko|el corral|crepes|burger king|mcdonald|domino|papa john|presto|subway|kfc|qbano|jeno)/i],
  [24, "B", "A esta empresa le pagas todos los meses.", /\b(servicios p[uú]blicos|epm|enel|codensa|vanti|gas natural|acueducto|directv|internet|eps\b|sura\b|caja de compensaci[oó]n|cafam|colsubsidio|compensar)/i],
  [25, "B", "Esta la ves en todas las esquinas.", /\b(gasolinera|terpel|primax|biomax|texaco|oxxo|tienda de barrio|droguer[ií]a|farmatodo|cruz verde)/i],
  [26, "B", "Seguro tienes algo de esta marca en tu casa.", /\b(hogar|mabe|haceb|imusa|challenger|samsung|lg\b|electrodom[eé]stico|colchon|homecenter|sodimac|tugo)/i],
  [27, "B", "Esta marca es más vieja que tu abuela.", /\b(fundad[ao] en 1[89]\d\d|desde 1[89]\d\d|centenari|m[aá]s de 100 a[nñ]os)/i],
  [28, "B", "Esta la creías paisa, ¿cierto?", /\b(paisa|antioque[nñ]|medell[ií]n)/i],
  [29, "B", "Esta empresa mueve más plata de la que crees.", /\b(billones|grupo empresarial|holding|conglomerado|gea\b|grupo aval|sarmiento)/i],
  [30, "C", "Esta pelea está buenísima."],
  [31, "C", "Una de estas dos va ganando. ¿Cuál?"],
  [32, "C", "¿De qué lado estás?"],
  [33, "C", "Estas dos no se pueden ver."],
  [34, "C", "Esta pelea la pagas tú."],
  [35, "D", "Parte 2, porque me la pidieron."],
  [36, "D", "Esto no cupo en el video anterior."],
  [37, "D", "La historia no terminó ahí."],
  [38, "D", "Me pidieron la segunda parte. Aquí va."],
  [39, "E", "Esto acaba de pasar."],
  [40, "E", "Ojo con esta noticia."],
  [41, "F", "Sígueme, que mañana te cuento otra."],
  [42, "F", "Si te sorprendió, sígueme."],
  [43, "F", "Mándaselo a alguien que use esta marca."],
  [44, "F", "Nos vemos en el próximo."],
  [45, "F", "¿De qué marca quieres que te cuente?"],
  // 16-dic: serie del Día (E9). G abre el video del Día (49 y 50, los Días de una persona); H lo cierra, después de la tarjeta final.
  [46, "G", "Sigo hablando de marcas colombianas hasta que una me dé una entrevista."],
  [47, "G", "Otro día, otra marca. A ver si esta sí me responde."],
  [48, "G", "Hoy le toca a esta marca. Ojalá me conteste."],
  [49, "G", "Hoy no es una empresa: es una persona."],
  [50, "G", "Esta persona volvió su nombre una marca."],
  [51, "H", "Si los conoces, etiquétalos. Quiero esa entrevista."],
  [52, "H", "Ayúdame a que me respondan: etiquétalos aquí abajo."],
  [53, "H", "Si me responden, tú te enteras primero."],
  [54, "H", "Mañana sigue el reto."],
  [55, "H", "No me voy a rendir."],
  [56, "I", "Sígueme: en el próximo viene el reto del día."],
  [57, "I", "Cuéntame en los comentarios, te leo."],
  // 16-dic, John: "no me gustan los mensajes que suenan como necesitados". Versiones naturales, con seguridad.
  [58, "G", "Vamos con la marca de hoy."],
  [59, "G", "La historia de hoy me encanta."],
  [60, "G", "Esta marca tiene una historia que vale la pena."],
  [61, "H", "Mañana seguimos."],
  [62, "H", "Y esto apenas empieza."],
  [63, "H", "Si los conoces, ya sabes qué hacer."],
  [64, "B", "¿Tienes cuenta en este banco? Mira esto.", /\b(banco|bancolombia|davivienda|bbva|nequi|daviplata|nu\b|billetera|ita[uú]|scotiabank|av villas|popular|occidente|serfinanza|falabella financiero)/i],
  [65, "B", "Si mercas aquí, esto te interesa.", /\b(supermercado|\bd1\b|\bara\b|[ée]xito|carulla|olímpica|olimpica|jumbo|metro\b|makro|isimo|justo y bueno|surtimax)/i],
  [66, "B", "Esto te lo has tomado toda la vida.", /\b(gaseosa|postob[oó]n|colombiana|coca-cola|pony malta|cerveza|bavaria|aguila|águila|poker|jugos? hit|h2o|hatsu|cifrut)/i],
  [67, "D", "Me la pidieron, así que aquí va la parte 2."],
  [68, "F", "¿Qué marca quieres que investigue?"],
  // 16-dic, John pidió más aperturas y cierres naturales.
  [69, "A", "Esto no te lo cuentan en ningún lado."],
  [70, "A", "Te voy a contar algo que poca gente sabe."],
  [71, "A", "Esta historia está muy buena."],
  [72, "A", "Pon atención a esto."],
  [73, "A", "Esto me sorprendió muchísimo."],
  [74, "A", "Mira lo que encontré."],
  [75, "A", "Esta no te la sabías."],
  [76, "A", "¿Te has preguntado de quién es esta marca?"],
  [77, "B", "Si pagas plan de celular, esto te interesa.", /\b(operador|claro|movistar|tigo|wom|virgin mobile|etb|telefon)/i],
  [78, "B", "Si vas a viajar en diciembre, mira esto.", /\b(aerol[ií]nea|avianca|latam|jetsmart|wingo|satena|clic)\b/i],
  [79, "B", "Esto seguro lo tienes en la alacena.", /\b(galleta|chocolate|helado|crem helado|snack|papas|margarita|ramo|zen[uú]|alpina|colanta|nutresa|noel|jet\b|chocoramo)/i],
  [80, "B", "Esta app seguro la tienes.", /\b(apps?\b|rappi|didi|temu|shein|mercado libre)/i],
  [81, "B", "Esto lo pagas todos los meses.", /\b(servicios p[uú]blicos|epm|enel|codensa|vanti|gas natural|acueducto|directv|internet|eps\b|sura\b|caja de compensaci[oó]n|cafam|colsubsidio|compensar)/i],
  [82, "B", "Seguro has comprado aquí.", /\b(gasolinera|terpel|primax|biomax|texaco|oxxo|tienda de barrio|droguer[ií]a|farmatodo|cruz verde)/i],
  [83, "B", "Esta marca tiene más años de los que crees.", /\b(fundad[ao] en 1[89]\d\d|desde 1[89]\d\d|centenari|m[aá]s de 100 a[nñ]os)/i],
  [84, "B", "Esta empresa es mucho más grande de lo que parece.", /\b(billones|grupo empresarial|holding|conglomerado|gea\b|grupo aval|sarmiento)/i],
  [85, "C", "Estas dos marcas no se soportan."],
  [86, "C", "Esta competencia es durísima."],
  [87, "C", "Aquí hay una pelea de verdad."],
  [88, "D", "La historia sigue."],
  [89, "D", "Aquí va lo que faltó."],
  [90, "E", "Esto salió hoy."],
  [91, "E", "Esto pasó esta semana."],
  [92, "G", "Hoy les traigo una marca que admiro."],
  [93, "G", "Esta marca es muy colombiana."],
  [94, "G", "Arrancamos con la de hoy."],
  [95, "G", "Hoy la historia es de una persona."],
  [96, "G", "Esta persona convirtió su nombre en un negocio."],
  [97, "H", "Esta historia la quiero contar completa."],
  [98, "H", "Me encantaría sentarme a hablar con ellos."],
  [99, "H", "Ya saben dónde encontrarme."],
  [100, "H", "Nos vemos mañana con otra."],
  [101, "F", "Sígueme para más historias así."],
  [102, "F", "Cuéntame qué marca sigue."],
  [103, "F", "Nos vemos en la próxima."],
  // 21-dic: videos de IA (plantilla ia). I = apertura, J = cierre (después de la tarjeta, como el Día).
  [104, "I", "Como ingeniero de IA, esto me preocupa."],
  [105, "I", "Esto pasó esta semana y casi nadie lo explica bien."],
  [106, "I", "Te lo explico como ingeniero de IA."],
  [107, "I", "Lo que nadie te está diciendo de esta noticia."],
  [108, "I", "Trabajo con agentes de IA todos los días, y esto es raro."],
  [109, "I", "¿Exageración o algo serio? Te explico."],
  [110, "I", "Mi opinión, sin humo."],
  [111, "I", "Esto cambia cómo vamos a trabajar."],
  [112, "J", "¿Tú qué opinas?"],
  [113, "J", "Esto apenas empieza."],
  [114, "J", "Sígueme: la IA sin humo, cada día."],
  [115, "J", "Comenta IA y te mando la noticia completa."],
].map(([numero, seccion, texto, claves]) => ({ numero, seccion, texto, claves }));

const log = (...a) => console.log(...a);
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ñ ]+/g, " ").replace(/\s+/g, " ").trim();
const rclone = (...args) => execFileSync("rclone", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const leerIndice = async () => (existsSync(INDICE) ? JSON.parse(await readFile(INDICE, "utf8")) : []);

/** La frase de la lista más parecida a lo que dijo (palabras en común sobre las de la frase y sobre las dichas). */
export function reconocer(dicho) {
  const d = new Set(norm(dicho).split(" ").filter(Boolean));
  let mejor = null;
  for (const f of FRASES) {
    const p = norm(f.texto).split(" ").filter(Boolean);
    const comunes = p.filter((w) => d.has(w)).length;
    const puntaje = (2 * comunes) / (p.length + d.size || 1);
    if (!mejor || puntaje > mejor.puntaje) mejor = { ...f, puntaje };
  }
  return mejor && mejor.puntaje >= 0.6 ? mejor : null;
}

async function transcribir(audio) {
  const key = process.env.ELEVENLABS_API_KEY_JOHN;
  if (!key) throw new Error("Falta ELEVENLABS_API_KEY_JOHN");
  const form = new FormData();
  form.append("model_id", "scribe_v1");
  form.append("language_code", "spa");
  form.append("timestamps_granularity", "word");
  form.append("file", new Blob([await readFile(audio)], { type: "audio/wav" }), "clip.wav");
  const res = await fetch("https://api.elevenlabs.io/v1/speech-to-text", { method: "POST", headers: { "xi-api-key": key }, body: form });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`ElevenLabs speech-to-text ${res.status}: ${j.detail?.message || j.detail?.status || JSON.stringify(j).slice(0, 160)}`);
  const palabras = (j.words || []).filter((w) => w.type === "word");
  return { texto: j.text || "", palabras, inicio: palabras[0]?.start, fin: palabras[palabras.length - 1]?.end };
}

/** Partes habladas de un clip: se corta donde hay más de 1,2 s de silencio (si John dijo dos frases en un mismo archivo). */
function partes(palabras) {
  const out = [];
  for (const w of palabras) {
    const ultima = out[out.length - 1];
    if (ultima && w.start - ultima.fin <= 1.2) { ultima.fin = w.end; ultima.texto += " " + w.text; }
    else out.push({ inicio: w.start, fin: w.end, texto: w.text });
  }
  return out.map((p) => ({ ...p, texto: p.texto.replace(/\s+([,.;:?!])/g, "$1").replace(/\s+/g, " ").trim() }));
}

/**
 * Corta [desde, hasta] del original y lo deja vertical 1080x1920, 30 fps, con volumen de redes. Encuadre 3 (16-dic):
 * el original completo, sin acercar (John: el logo de la chaqueta no es problema; el 2 acercaba un 8 %).
 */
const ENCUADRE = 3;
function cortar(crudo, desde, hasta, salida) {
  execFileSync("ffmpeg", [
    "-y", "-loglevel", "error", "-ss", desde.toFixed(2), "-to", hasta.toFixed(2), "-i", crudo,
    "-vf", "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,setsar=1,format=yuv420p",
    "-af", "loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000", "-ac", "2",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", salida,
  ]);
  return Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", salida], { encoding: "utf8" }).trim());
}

async function indexar() {
  const indice = await leerIndice();
  const hechos = new Set(indice.map((x) => `${x.origen}|${x.tam}`));
  let lista = [];
  try { lista = JSON.parse(rclone("lsjson", "drive:caras/", "--files-only")); }
  catch (e) { log("No hay carpeta caras/ en Drive todavía (o rclone no la pudo leer)."); return; }
  const nuevos = lista.filter((f) => /\.(mov|mp4|m4v|webm)$/i.test(f.Name) && !hechos.has(`${f.Name}|${f.Size}`)).slice(0, 60);
  if (!nuevos.length) return log(`Sin clips nuevos (${indice.filter((x) => x.seccion && x.archivo && !x.descartado).length} listos en el índice).`);
  await mkdir(TMP, { recursive: true });
  const paraRevisar = [];
  for (const f of nuevos) {
    const crudo = path.join(TMP, f.Name.replace(/[^\w.-]+/g, "_"));
    try {
      rclone("copyto", `drive:caras/${f.Name}`, crudo);
      const wav = `${crudo}.wav`;
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", crudo, "-vn", "-ac", "1", "-ar", "16000", wav]);
      const t = await transcribir(wav);
      const ps = partes(t.palabras);
      if (!ps.length) {
        indice.push({ origen: f.Name, tam: f.Size, numero: null, dicho: t.texto.slice(0, 120), motivo: "no se oye ninguna frase" });
        log(`? ${f.Name}: no se oye ninguna frase`);
        continue;
      }
      // 16-dic (John): no siempre dice la frase exacta de la lista. Cada parte se corta igual; el subtítulo es lo que dijo.
      // Si se parece a una frase de la lista (≥ 0,6) toma su número y sección; si se parece algo (≥ 0,35), igual, marcada
      // "aproximada" para revisarla; si no, queda lista pero sin sección (no se usa hasta que se le asigne una a mano).
      for (const [ip, pt] of ps.entries()) {
        const mejor = FRASES.map((fr) => {
          const d = new Set(norm(pt.texto).split(" ").filter(Boolean));
          const pal = norm(fr.texto).split(" ").filter(Boolean);
          const comunes = pal.filter((w) => d.has(w)).length;
          return { ...fr, puntaje: (2 * comunes) / (pal.length + d.size || 1) };
        }).sort((a, b) => b.puntaje - a.puntaje)[0];
        const frase = mejor && mejor.puntaje >= 0.35 ? mejor : null;
        const desde = Math.max(0, pt.inicio - 0.12);
        const hasta = Math.min(pt.fin + 0.4, desde + 8);
        const base = frase ? String(frase.numero).padStart(2, "0") : "libre";
        const k = indice.filter((x) => x.archivo?.startsWith(`${base}-`)).length + 1;
        const archivo = `${base}-${k}.mp4`;
        const listo = path.join(TMP, archivo);
        const duracion = cortar(crudo, desde, hasta, listo);
        rclone("copyto", listo, `drive:caras/listos/${archivo}`);
        const texto = pt.texto.charAt(0).toUpperCase() + pt.texto.slice(1);
        indice.push({
          origen: f.Name, tam: f.Size, ...(ps.length > 1 ? { parte: ip + 1 } : {}),
          numero: frase?.numero ?? null, seccion: frase?.seccion ?? null, texto, ...(frase ? { frase: frase.texto } : {}),
          ...(frase && frase.puntaje < 0.6 ? { aproximada: true } : {}), desde: Math.round(desde * 100) / 100, hasta: Math.round(hasta * 100) / 100,
          archivo, duracion: Math.round(duracion * 100) / 100, encuadre: ENCUADRE,
        });
        log(`${frase ? (frase.puntaje < 0.6 ? "≈" : "✔") : "?"} ${f.Name}${ps.length > 1 ? ` (parte ${ip + 1})` : ""} → ${frase ? `#${frase.numero} ${frase.seccion}` : "sin sección"} (${duracion.toFixed(1)} s) → caras/listos/${archivo} · dijo: "${texto.slice(0, 120)}"`);
        paraRevisar.push({ ruta: listo, etiqueta: `${frase ? `#${frase.numero}` : "?"} ${archivo.replace(".mp4", "")}  ${duracion.toFixed(1)} s`, duracion });
      }
    } catch (e) {
      log(`✘ ${f.Name}: ${e.message.split("\n")[0]}`);
    } finally {
      await rm(crudo, { force: true });
      await rm(`${crudo}.wav`, { force: true });
    }
  }
  await mkdir("caras", { recursive: true });
  await writeFile(INDICE, JSON.stringify(indice, null, 2) + "\n");
  try { hojasRevision(paraRevisar); } catch (e) { log(`(no salió la hoja de revisión: ${e.message.split("\n")[0]})`); }
  const listos = indice.filter((x) => x.seccion && x.archivo && !x.descartado);
  log(`== índice: ${listos.length} clips listos (${["A", "B", "C", "D", "E", "F", "G", "H", "I"].map((s) => `${s} ${listos.filter((x) => x.seccion === s).length}`).join(", ")})`);
}

/**
 * Vuelve a cortar desde el original los clips del índice con encuadre viejo (o con "recortar": true, por ejemplo
 * después de cambiarles a mano "desde" o "hasta") y los sube encima en caras/listos/. Deja hoja de revisión.
 */
async function recortar() {
  const indice = await leerIndice();
  const pendientes = indice.filter((x) => x.archivo && x.desde != null && x.hasta != null && (x.encuadre !== ENCUADRE || x.recortar));
  if (!pendientes.length) return log("Nada que volver a cortar.");
  await mkdir(TMP, { recursive: true });
  const paraRevisar = [];
  const bajados = new Map();
  for (const x of pendientes) {
    try {
      if (!bajados.has(x.origen)) {
        const crudo = path.join(TMP, x.origen.replace(/[^\w.-]+/g, "_"));
        rclone("copyto", `drive:caras/${x.origen}`, crudo);
        bajados.set(x.origen, crudo);
      }
      const listo = path.join(TMP, x.archivo);
      const duracion = cortar(bajados.get(x.origen), x.desde, x.hasta, listo);
      rclone("copyto", listo, `drive:caras/listos/${x.archivo}`);
      Object.assign(x, { duracion: Math.round(duracion * 100) / 100, encuadre: ENCUADRE });
      delete x.recortar;
      paraRevisar.push({ ruta: listo, etiqueta: `${x.numero ? `#${x.numero}` : "?"} ${x.archivo.replace(".mp4", "")}  ${duracion.toFixed(1)} s`, duracion });
      log(`↻ ${x.archivo} (${x.desde}-${x.hasta} s de ${x.origen}) → ${duracion.toFixed(1)} s`);
    } catch (e) {
      log(`✘ ${x.archivo}: ${e.message.split("\n")[0]}`);
    }
  }
  await writeFile(INDICE, JSON.stringify(indice, null, 2) + "\n");
  for (const f of bajados.values()) await rm(f, { force: true });
  try { hojasRevision(paraRevisar); } catch (e) { log(`(no salió la hoja de revisión: ${e.message.split("\n")[0]})`); }
}

/** Hojas para revisar tomas: por cada clip, 3 cuadros (inicio, mitad y final, para ver si se cuela la mano que graba o
 * pausa) con su número; 8 clips por hoja (2 x 4). */
function hojasRevision(clips) {
  if (!clips.length) return;
  const fuente = ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"].find((x) => existsSync(x));
  const sello = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
  const tiras = [];
  clips.forEach((c, i) => {
    // inicio (0,05 s), mitad y final (0,2 s antes de terminar: un -ss pegado al final no devuelve cuadro)
    const cuadros = [["-ss", "0.05"], ["-ss", (c.duracion / 2).toFixed(2)], ["-sseof", "-0.2"]].map((pos, j) => {
      const out = path.join(TMP, `rev-${i}-${j}.jpg`);
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...pos, "-i", c.ruta, "-frames:v", "1", "-update", "1", "-vf", "scale=270:480", out]);
      return out;
    });
    const tira = path.join(TMP, `tira-${String(i).padStart(3, "0")}.jpg`);
    const texto = fuente ? `,drawtext=fontfile=${fuente}:text='${c.etiqueta.replace(/[':\\]/g, "")}':fontsize=34:fontcolor=white:box=1:boxcolor=black@0.7:boxborderw=8:x=12:y=12` : "";
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...cuadros.flatMap((x) => ["-i", x]), "-filter_complex", `[0][1][2]hstack=inputs=3,pad=iw+12:ih+12:6:6:black${texto}`, "-frames:v", "1", tira]);
    tiras.push(tira);
  });
  for (let h = 0; h * 8 < tiras.length; h++) {
    const lote = tiras.slice(h * 8, h * 8 + 8);
    const lista = path.join(TMP, `lote-${h}`);
    execFileSync("mkdir", ["-p", lista]);
    lote.forEach((t, i) => execFileSync("cp", [t, path.join(lista, `${String(i).padStart(2, "0")}.jpg`)]));
    const hoja = path.join(TMP, `revision-${sello}-${h + 1}.jpg`);
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "1", "-i", path.join(lista, "%02d.jpg"), "-vf", "tile=2x4:color=black", "-frames:v", "1", "-q:v", "3", hoja]);
    rclone("copyto", hoja, `drive:caras/revision/${path.basename(hoja)}`);
    log(`REVISION caras/revision/${path.basename(hoja)} (${lote.length} clips)`);
  }
}

// Cuadros de los clips donde John queda bien para la portada (mirados uno por uno el 1-ene): número de frase, archivo y segundo
const FOTOS_PORTADA = [[59, "59-1.mp4", 1.25], [58, "58-1.mp4", 0.75], [94, "05-2.mp4", 1.25]];
/** Foto de John para la portada del Día: un cuadro real de uno de sus clips. Si algo falla, la portada sale sin él. */
function fotoPortada(g, listos) {
  const hay = FOTOS_PORTADA.filter(([, archivo]) => listos.some((x) => x.archivo === archivo));
  if (!hay.length) return null;
  const [, archivo, segundo] = hay[Math.floor(g.dia.n / 3 + g.dia.n) % hay.length];
  try {
    if (!existsSync(`public/caras/${archivo}`)) rclone("copyto", `drive:caras/listos/${archivo}`, `public/caras/${archivo}`);
    return { src: `caras/${archivo}`, segundo };
  } catch (e) { log(`⚠ ${g.id}: la portada sale sin John: ${String(e.message).split("\n")[0]}`); return null; }
}

async function elegir(rutaGuion) {
  await rm("public/caras/elegida.json", { force: true });
  const g = JSON.parse(await readFile(rutaGuion, "utf8"));
  // John (16-dic) pidió la cara en todos sus videos; el 21-dic la acotó: cara en los videos de IA, el Día y los que la
  // pidan ("cara": true). El calendario de marcas (¿De quién es?, rivalidades) va sin cara desde el 22-dic.
  const siempre = g.narrador === "john" && !g.marca && (g.plantilla === "ia" || (g.id >= "2026-12-16" && g.id < "2026-12-22"));
  if (!g.cara && !g.caraCierre && !g.dia && !siempre) return log(`${g.id}: sin cara (el guion no la pide)`);
  const todos = (await leerIndice()).filter((x) => x.seccion && x.archivo && !x.descartado);
  // Máximo 4,5 s: una apertura larga demora el gancho y un cierre largo alarga el video y baja el % que lo termina
  const listos = todos.filter((x) => (x.duracion ?? 0) <= 4.5);
  const fijo = (sal, lista) => lista[parseInt(createHash("sha1").update(`${g.id}#${sal}`).digest("hex").slice(0, 8), 16) % lista.length];
  const bajar = (c) => { rclone("copyto", `drive:caras/listos/${c.archivo}`, `public/caras/${c.archivo}`); return { src: `caras/${c.archivo}`, duracion: c.duracion, texto: c.texto, numero: c.numero, archivo: c.archivo }; };
  if (g.caraCierre) { // fecha especial (31-dic): sin apertura, y cierra con el clip que pide el guion
    const suyo = todos.find((x) => x.numero === g.caraCierre);
    if (!suyo) return log(`${g.id}: el clip #${g.caraCierre} no está listo: sale sin cara`);
    await mkdir("public/caras", { recursive: true });
    const c = bajar(suyo);
    await writeFile("public/caras/elegida.json", JSON.stringify({ id: g.id, src: null, cierre: c }) + "\n");
    return log(`${g.id}: cierra John con #${c.numero} "${c.texto}"`);
  }
  if (g.dia) {
    const persona = g.dia.tipo === "persona";
    const G = listos.filter((x) => x.seccion === "G");
    const DE_PERSONA = [49, 50, 95, 96];
    // "Creó una marca completa alrededor de su nombre" (50 y 96) solo si la marca lleva su nombre: Celele es de Jaime Rodríguez (1-ene)
    let otras = [];
    try { otras = (JSON.parse(await readFile("temas/historial.json", "utf8")).find((x) => x.id === g.id)?.protagonistas || []).filter((p) => p !== g.dia.marca); } catch {}
    const apellido = g.dia.marca.trim().split(/\s+/).pop().toLowerCase();
    const suNombre = !otras.length || otras.some((p) => p.toLowerCase().includes(apellido));
    const propios = G.filter((x) => (persona ? DE_PERSONA.includes(x.numero) && (suNombre || ![50, 96].includes(x.numero)) : !DE_PERSONA.includes(x.numero)));
    const nuevo = g.dia.n >= DIA_NUEVO;
    let abre = propios.length ? propios : G.filter((x) => !persona ? !DE_PERSONA.includes(x.numero) : true);
    if (nuevo) { // el clip va después del gancho, que ya nombró la marca: 59 ("La historia de hoy…") sirve también en los de persona, y 58 ("Vamos a presentar…") llega tarde
      const otro = G.filter((x) => (persona ? x.numero === 59 : x.numero !== 58) && !propios.includes(x) && !DE_PERSONA.includes(x.numero));
      const van = [...propios.filter((x) => x.numero !== 58), ...otro];
      if (van.length) abre = van;
    }
    const H = listos.filter((x) => x.seccion === "H");
    if (!abre.length && !H.length) return log(`${g.id}: Día sin clips de cara listos (secciones G y H): sale sin cara`);
    await mkdir("public/caras", { recursive: true });
    // Desde el Día 21 abre con la marca y después sale la cara (John, 1-ene)
    const a = abre.length ? { ...bajar(fijo("clip", abre)), ...(nuevo ? { tras: true } : {}) } : null;
    const portada = nuevo ? fotoPortada(g, listos) : null;
    const c = H.length ? bajar(fijo("cierre", H)) : null;
    await writeFile("public/caras/elegida.json", JSON.stringify({ id: g.id, ...(a ?? {}), ...(a ? {} : { src: null }), cierre: c, portada }) + "\n");
    return log(`${g.id}: Día ${g.dia.n} · ${nuevo ? `portada ${portada ? "con John" : "sin John"} · clip después de la marca` : "apertura"} ${a ? `#${a.numero} "${a.texto}"` : "ninguna"} · cierre ${c ? `#${c.numero} "${c.texto}"` : "ninguno"}`);
  }
  if (g.plantilla === "ia") {
    // Apertura de IA (I); mientras John no grabe esas frases, una genérica que no hable de marcas
    const I = listos.filter((x) => x.seccion === "I");
    const abre = I.length ? I : listos.filter((x) => x.seccion === "A" && !/marca|due[nñ]o/i.test(x.texto || ""));
    // 115 ("Comenta IA y te mando la noticia completa") promete un mensaje directo: solo entra cuando el envío automático
    // esté montado ("dmIA": true en duenos/john/config.json)
    let dmIA = false;
    try { dmIA = JSON.parse(await readFile("duenos/john/config.json", "utf8")).dmIA === true; } catch {}
    const J = listos.filter((x) => x.seccion === "J" && (dmIA || x.numero !== 115));
    if (!abre.length && !J.length) return log(`${g.id}: IA sin clips de cara listos: sale sin cara`);
    await mkdir("public/caras", { recursive: true });
    const a = abre.length ? bajar(fijo("clip", abre)) : null;
    const c = J.length ? bajar(fijo("cierre", J)) : null;
    await writeFile("public/caras/elegida.json", JSON.stringify({ id: g.id, ...(a ?? {}), ...(a ? {} : { src: null }), cierre: c }) + "\n");
    return log(`${g.id}: IA · apertura ${a ? `#${a.numero} "${a.texto}"` : "ninguna"} · cierre ${c ? `#${c.numero} "${c.texto}"` : "ninguno"}`);
  }
  let tipo = "";
  try { tipo = JSON.parse(await readFile("temas/historial.json", "utf8")).find((x) => x.id === g.id)?.tipo || ""; } catch {}
  const rivalidad = /guerra de marcas/i.test(g.portada?.serie || "") || /\bcontra\b/i.test(g.portada?.texto || "");
  const de = (s) => listos.filter((x) => x.seccion === s);
  let candidatos = tipo === "parte2" ? de("D") : tipo === "noticia" ? de("E") : rivalidad ? de("C") : [];
  if (!candidatos.length) {
    const tema = `${g.tema} ${g.portada?.texto || ""} ${(g.respuesta || []).join(" ")}`;
    const cat = FRASES.filter((f) => f.seccion === "B" && f.claves?.test(tema)).map((f) => f.numero);
    const deCategoria = listos.filter((x) => cat.includes(x.numero));
    const h = parseInt(createHash("sha1").update(g.id).digest("hex").slice(0, 8), 16);
    // Mitad y mitad entre la frase de su categoría y una genérica, para que no se repita siempre la misma
    candidatos = deCategoria.length && h % 2 === 0 ? deCategoria : de("A");
  }
  if (!candidatos.length) return log(`${g.id}: pide cara pero no hay clips listos de esa sección ni genéricos`);
  const h = parseInt(createHash("sha1").update(`${g.id}#clip`).digest("hex").slice(0, 8), 16);
  const c = candidatos[h % candidatos.length];
  await mkdir("public/caras", { recursive: true });
  rclone("copyto", `drive:caras/listos/${c.archivo}`, `public/caras/${c.archivo}`);
  await writeFile("public/caras/elegida.json", JSON.stringify({ id: g.id, src: `caras/${c.archivo}`, duracion: c.duracion, texto: c.texto, numero: c.numero, archivo: c.archivo }) + "\n");
  log(`${g.id}: apertura #${c.numero} "${c.texto}" (${c.archivo}, ${c.duracion} s)`);
}

const [paso, arg] = process.argv.slice(2);
if (paso === "indexar") await indexar();
else if (paso === "recortar") await recortar();
else if (paso === "revisar") {
  // Hojas de revisión de clips ya listos: node pipeline/caras.mjs revisar "58-1.mp4 59-1.mp4" (o "todos")
  const indice = await leerIndice();
  const quiere = (arg || "").split(/[\s,]+/).filter(Boolean);
  const elegidos = indice.filter((x) => x.archivo && (quiere.includes("todos") || quiere.includes(x.archivo)));
  await mkdir(TMP, { recursive: true });
  const clips = elegidos.map((x) => {
    const ruta = path.join(TMP, x.archivo);
    rclone("copyto", `drive:caras/listos/${x.archivo}`, ruta);
    return { ruta, etiqueta: `${x.numero ? `#${x.numero}` : "?"} ${x.seccion ?? "-"} ${x.archivo.replace(".mp4", "")}  ${x.duracion} s`, duracion: x.duracion };
  });
  hojasRevision(clips);
}
else if (paso === "elegir") await elegir(arg);
else if (paso === "stt") {
  // Prueba de la clave: transcribe un archivo de Drive sin tocar el índice (workflow caras.yml, input "probar")
  await mkdir(TMP, { recursive: true });
  const local = path.join(TMP, "prueba" + path.extname(arg));
  rclone("copyto", `drive:${arg}`, local);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", local, "-vn", "-t", "8", "-ac", "1", "-ar", "16000", `${local}.wav`]);
  const t = await transcribir(`${local}.wav`);
  log(`STT ok: "${t.texto.slice(0, 100)}" (palabras de ${t.inicio} s a ${t.fin} s) → ${reconocer(t.texto)?.numero ?? "sin frase de la lista"}`);
} else if (paso === "probar") {
  for (const t of ["Sabías esto", "esto casi nadie lo sabe", "Si tienes plata en este banco mira esto", "parte dos porque me la pidieron", "hola cómo estás",
    "sigo hablando de marcas colombianas hasta que una me dé una entrevista", "otro día otra marca a ver si esta sí me responde", "hoy le toca a esta marca ojalá me conteste",
    "hoy no es una empresa es una persona", "esta persona volvió su nombre una marca", "si los conoces etiquétalos quiero esa entrevista",
    "ayúdame a que me respondan etiquétalos aquí abajo", "si me responden tú te enteras primero", "mañana sigue el reto", "no me voy a rendir",
    "sígueme en el próximo viene el reto del día", "cuéntame en los comentarios te leo", "sígueme que mañana te cuento otra", "mira esto"]) {
    const r = reconocer(t); log(`"${t}" → ${r ? `#${r.numero} (${r.puntaje.toFixed(2)})` : "sin coincidencia"}`);
  }
} else { console.error("Uso: node pipeline/caras.mjs indexar | elegir <guion.json> | probar"); process.exitCode = 1; }
