/**
 * Publica los videos de John en Instagram (@johnjrodriguez09) y en la Página de Facebook "John - Marcas de Colombia"
 * con la API de Meta, desde Google Drive. Sin dependencias: Node 20 (fetch) + rclone.
 *
 * Calendario (hora de Bogotá), desde el 6-dic: los 5 cortos diarios de TikTok + 2 del archivo (paridad con TikTok;
 * el archivo son los videos que ya salieron en TikTok y todavía no en Instagram):
 *   07:30 corto 07:30     10:30 corto 10:30     13:30 corto 12:30
 *   14:30 corto 14:30 (parte 2 o el que desplaza la noticia), solo si lo hay     15:30 archivo
 *   17:30 corto 16:30     19:30 corto 19:30 (Guerra de marcas)     21:30 archivo     22:30 parte 2 de las 21:45, solo si la hay
 *   Desde el 14-dic, solo si ese día existen (extra de calendario): 11:30 corto 11:30, 12:30 corto 13:30,
 *   16:15 corto 15:30, 20:15 corto 20:15 y 21:00 corto 21:00.
 * (Hasta el 7-dic la parte 2 ocupaba el puesto del archivo de las 15:30 o de las 21:30.)
 * Si una franja de corto no tiene video ese día, o no está en Drive, se usa el siguiente del archivo. Cuando el archivo
 * se acabe, quedan solo los cortos: lo mismo que TikTok.
 * Portada: la del item; si falta en ig-john, se busca <id>-portada.jpg en el resto de Drive. Si no hay ninguna, el log dice
 * "⚠ sin portada" (la tarea programada que dispara el publicador se lo avisa a John).
 *
 * Modos (variable MODO):
 *   programado  publica la franja vencida más antigua que falte (una por corrida) y guarda el estado
 *   ensayo      sube el video a IG y FB SIN publicar (IG queda sin publicar, FB como borrador que se borra) para probar
 *   ahora       publica ya el ITEM indicado y lo anota en el estado
 *   archivo     no publica nada: imprime qué videos siguen en el archivo de las 21:30, en orden (★ = de la lista)
 *   carrusel    publica ya el carrusel (láminas <id>-john-carrusel-NN.jpg de pipeline/carrusel.ts) de los guiones en ITEM
 *               ("<id>,<id>"), en IG como carrusel y en FB como publicación de varias fotos; queda en estado.carruseles
 * ITEM: "corto:<id>" | "archivo:<NNN>" | vacío = siguiente del archivo.   REDES: "ig,fb" (por defecto) | "ig" | "fb"
 * Carruseles programados (desde el 11-dic): FRANJAS_CARRUSEL, con el carrusel del corto de John de esa franja.
 *
 * DUENO: "john" (por defecto) | "sebas". Cuentas, carpeta de Drive, estado y franjas de cada uno en duenos/<dueño>/config.json.
 *   Sebas: sus 7 franjas (solo sus cortos: sin archivo ni carruseles) y su estado en publicar/sebas/meta.json.
 *
 * Uso: node pipeline/publicar-meta.mjs decidir   → escribe hay=1 en GITHUB_OUTPUT si hay algo vencido
 *      node pipeline/publicar-meta.mjs publicar
 * Nunca imprime tokens.
 */
import { readFileSync } from "node:fs";
import { crearMensaje } from "./mensajes.mjs";
import { readFile, writeFile, mkdir, appendFile, rm, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { D, DUENO, carpetasDe, esDelDia, etiquetaIA, vaEn } from "./duenos.mjs";
import { textosAlDia } from "./textos.mjs";
import { firmar } from "./firma.mjs";

const V = "v24.0";
const G = `https://graph.facebook.com/${V}`;
const GV = `https://graph-video.facebook.com/${V}`;
let PAGE_ID = D.meta.pagina;
let IG_ID = D.meta.ig;
const TOKEN = process.env.META_TOKEN || "";
const MODO = process.env.MODO || "programado";
const ITEM = (process.env.ITEM || "").trim();
const REDES = (process.env.REDES || "ig,fb").split(",").map((s) => s.trim()).filter(Boolean);
const ESTADO = D.meta.estado;
const HISTORIAL = "temas/historial.json";
const ARCHIVO = DUENO === "john" ? "ig-john/1-marcas-colombia" : null; // solo John tiene archivo
const TMP = "tmp-publicar";
const INICIO = new Date(D.meta.inicio); // las franjas anteriores no se publican
const MAX_INTENTOS = 3;
const ATRASO_MAX = 40; // minutos: una franja con más atraso que esto se publica en la misma corrida (ponerse al día)
const FRANJAS_JOHN = [
  { hora: "07:30", corto: "07:30", hasta: "2026-12-12" },
  // Experimento IG1 (estrategia por red, 11-dic): desde el 13-dic la franja de 07:30 de Instagram y Facebook sale del
  // archivo (tercera franja de archivo); el corto de 07:30 sigue en TikTok y YouTube. Se decide el 19-dic.
  { hora: "07:30", desde: "2026-12-13", hasta: "2026-12-19" }, // archivo
  { hora: "11:30", hasta: "2026-12-05" }, // archivo (hasta el 5-dic)
  { hora: "10:30", corto: "10:30", desde: "2026-12-06", hasta: "2026-12-19" },
  { hora: "13:30", corto: "12:30", hasta: "2026-12-19" },
  { hora: "15:30", corto: "14:30", desde: "2026-12-06", hasta: "2026-12-07" }, // hasta el 7-dic: la parte 2 desplazaba al archivo
  // Desde el 8-dic las partes 2 (y la noticia desplazada) salen en su propia franja y no le quitan el puesto al archivo,
  // que es lo que más rinde en Instagram (6-dic: 63.000 de 112.000 vistas). Si ese día no hay, la franja se salta.
  { hora: "14:30", corto: "14:30", soloCorto: true, desde: "2026-12-08", hasta: "2026-12-19" },
  { hora: "15:30", desde: "2026-12-08", hasta: "2026-12-19" }, // archivo
  // Meta de 20.000 al 5-ene (John, 14-dic): Instagram es el que convierte (~2,8 seguidores por 1.000 vistas) y no recibía
  // los cortos de las 13:30 y las 21:00 de TikTok. Desde el 14-dic salen también aquí (sin corto, la franja usa el archivo).
  { hora: "11:30", corto: "13:30", desde: "2026-12-14", hasta: "2026-12-19" },
  { hora: "17:30", corto: "16:30", hasta: "2026-12-19" },
  { hora: "19:30", corto: "19:30", hasta: "2026-12-19" },
  { hora: "21:30", corto: "21:45", desde: "2026-12-06", hasta: "2026-12-07" }, // hasta el 7-dic: archivo salvo parte 2
  { hora: "20:30", corto: "21:00", desde: "2026-12-14", hasta: "2026-12-19" },
  { hora: "21:30", desde: "2026-12-08", hasta: "2026-12-19" }, // archivo
  { hora: "22:30", corto: "21:45", soloCorto: true, desde: "2026-12-08", hasta: "2026-12-19" }, // parte 2 de las 21:45 de TikTok
  // Estrategia por red (11-dic): Instagram y Facebook se quedan en 7 reels al día (4 cortos nuevos + 3 de archivo) más
  // partes 2 y carruseles. Los extra de calendario (13:30, 21:00 y, si se sube a 10, 11:30, 15:30 y 20:15) salen solo en
  // TikTok y YouTube: así cada franja de aquí tiene su corrida y el publicador no se atrasa.
  // Menos volumen (John, 19-dic): con 12-17 piezas al día la mediana por reel cayó de ~2.200 a ~800 vistas en IG.
  // Desde el 20-dic: 5 reels al día (4 cortos + 1 de archivo, el que más rinde), las partes 2 cuando hay hit, y sin
  // carruseles de feed (sacan 30-450 vistas).
  { hora: "10:30", corto: "10:30", desde: "2026-12-20" },
  { hora: "13:30", corto: "12:30", desde: "2026-12-20" },
  { hora: "17:30", corto: "16:30", desde: "2026-12-20" },
  { hora: "19:30", corto: "19:30", desde: "2026-12-20" },
  { hora: "21:30", desde: "2026-12-20" }, // archivo
  // Uno más de archivo en Instagram (John, 28-dic: "vale si hazlo"): videos que pegaron en TikTok y allá nunca salieron. Solo Instagram (en Facebook
  // el archivo saca 0-1 vistas) y solo hasta el 3-ene; ese día se mide contra las 21:30 y si la mediana de los demás reels bajó.
  { hora: "07:30", desde: "2026-12-29", hasta: "2027-01-03", redes: ["ig"] }, // archivo
  { hora: "14:30", corto: "14:30", soloCorto: true, desde: "2026-12-20" }, // parte 2 (solo si hubo hit)
  { hora: "15:30", corto: "15:30", soloCorto: true, desde: "2026-12-31", hasta: "2026-12-31" }, // el de fin de año (John, 31-dic: "lo subas antes de las 5pm")
  { hora: "22:30", corto: "21:45", soloCorto: true, desde: "2026-12-20" }, // parte 2 (solo si hubo hit)
  // Prueba de IA (John, 21-dic: 16:30 y 21:00 hasta el 4-ene, se decide por seguidores por video en cada red). El de 16:30 ya
  // salía a las 17:30; el de las 21:00 no tenía franja aquí y Instagram, la red que más convierte, se quedaba sin la mitad de la prueba.
  { hora: "20:30", corto: "21:00", soloCorto: true, desde: "2026-12-22", hasta: "2027-01-04" },
];

// Sebas: cada franja publica su corto de esa misma hora; si ese día no hay, la franja se salta (no tiene archivo).
const FRANJAS = D.franjas ? D.franjas.map((h) => ({ hora: h, corto: h, soloCorto: true })) : FRANJAS_JOHN;

// Carruseles (11-dic, pedido de John: 7 videos + 2 carruseles al día): el del corto de esa franja de TikTok, unas horas
// después de su reel. Las horas coinciden con corridas que ya existen (la tarea programada dispara este publicador a
// las :31): el carrusel sale en la misma corrida, después del video de esa franja. En TikTok van a las 12:00 y 20:45.
const FRANJAS_CARRUSEL = DUENO !== "john" ? (D.carruseles?.meta || []) : [
  // IG2 (estrategia.md, desde el 20-dic): si ese día hay una lista en listas/<fecha>-lista-*.json, el carrusel de las
  // 13:30 es la lista (carrusel guardable); si no hay, el del corto de las 07:30 como siempre.
  { hora: "13:30", corto: "07:30", desde: "2026-12-11", hasta: "2026-12-19", listaDesde: "2026-12-20" },
  { hora: "21:30", corto: "19:30", desde: "2026-12-11", hasta: "2026-12-19" }, // Guerra de marcas: la que más comentarios saca
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);
const resumen = async (t) => process.env.GITHUB_STEP_SUMMARY && appendFile(process.env.GITHUB_STEP_SUMMARY, t + "\n");
const salida = async (k, v) => process.env.GITHUB_OUTPUT && appendFile(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
const fechaBogota = (d) => new Date(d.getTime() - 5 * 3600e3).toISOString().slice(0, 10);
const horaFranja = (fecha, hora) => new Date(`${fecha}T${hora}:00-05:00`);

// ---------- estado ----------
async function leerEstado() {
  return existsSync(ESTADO) ? JSON.parse(await readFile(ESTADO, "utf8")) : { franjas: {} };
}
async function guardarEstado(e) {
  await mkdir(path.dirname(ESTADO), { recursive: true });
  await writeFile(ESTADO, JSON.stringify(e, null, 2) + "\n");
}
const terminada = (red) => !!red && (red.ok || red.omitido || (red.intentos || 0) >= MAX_INTENTOS);
const franjaLista = (f) => !!f && REDES.every((r) => terminada(f[r]));
function usados(e) {
  const s = new Set();
  for (const f of Object.values(e.franjas)) if (f.item) s.add(f.item);
  return s;
}

/** Franjas vencidas (últimas 24 h, desde INICIO) que todavía tienen redes pendientes, de la más antigua a la más nueva. */
function vencidas(e, ahora = new Date()) {
  const hoy = fechaBogota(ahora);
  const ayer = fechaBogota(new Date(ahora.getTime() - 24 * 3600e3));
  const out = [];
  for (const fecha of [ayer, hoy]) for (const f of FRANJAS) {
    const t = horaFranja(fecha, f.hora);
    if (t > ahora || t < INICIO || ahora - t > 24 * 3600e3 || (f.desde && fecha < f.desde) || (f.hasta && fecha > f.hasta)) continue;
    const clave = `${fecha} ${f.hora}`;
    if (!franjaLista(e.franjas[clave])) out.push({ clave, fecha, t, ...f });
  }
  return out.sort((a, b) => a.t - b.t); // FRANJAS no está en orden de hora desde que hay extra (14-dic)
}

/** Franjas de carrusel vencidas (últimas 24 h) sin terminar. */
function carruselesVencidos(e, ahora = new Date()) {
  const out = [];
  for (const dias of [1, 0]) {
    const fecha = fechaBogota(new Date(ahora.getTime() - dias * 24 * 3600e3));
    for (const f of FRANJAS_CARRUSEL) {
      const t = horaFranja(fecha, f.hora);
      if (t > ahora || ahora - t > 24 * 3600e3 || (f.desde && fecha < f.desde) || (f.hasta && fecha > f.hasta)) continue;
      const clave = `carrusel ${fecha} ${f.hora}`;
      if (!franjaLista(e.franjas[clave])) out.push({ clave, fecha, t, ...f });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

// ---------- Drive (rclone con la configuración del entorno) ----------
const rclone = (...args) => execFileSync("rclone", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const lsf = (dir, ...inc) => rclone("lsf", `drive:${dir}`, "--files-only", ...inc.flatMap((i) => ["--include", i])).split("\n").filter(Boolean);
async function bajar(dir, nombre) {
  await mkdir(TMP, { recursive: true });
  const dst = path.join(TMP, nombre);
  rclone("copyto", `drive:${dir}/${nombre}`, dst);
  return dst;
}

// El orden del archivo lo manda temas/archivo-prioridad.json (ids de guion, del que más chance tiene al que menos).
const ORDEN = (() => { try { return JSON.parse(readFileSync("temas/archivo-prioridad.json", "utf8")).orden; } catch { return []; } })();
// "fijos": { "2027-01-01 07:30": "<id>" } = el que va en esa franja de ese día (28-dic). Los que tienen franja no se adelantan a otra; si el fijo ya salió o
// no está, la franja usa el orden de siempre.
const FIJOS = (() => { try { return JSON.parse(readFileSync("temas/archivo-prioridad.json", "utf8")).fijos || {}; } catch { return {}; } })();
// 6-dic: no salen del archivo los que ya no sirven: resultados de una empresa que la gente no usa (Tecnoglass), una norma
// que puede haber cambiado (IVA de Shein y Temu) y el Presto viejo (sale la versión nueva, presto-nutresa).
const EXCLUIR = ["tecnoglass-aranceles", "shein-temu-iva", "presto-rescate"];
// Cortos que salieron en TikTok pero no están en ig-john: van al archivo justo después de los de PRIORIDAD.
const EXTRA = ["2026-12-06-pony-malta-espana", "2026-12-06-presto-nutresa", "2026-12-06-makro-contra-d1"];
let _archivo = null;
/**
 * Claves del archivo en orden. Primero temas/archivo-prioridad.json, tal cual: el id que está en ig-john sale como "archivo:NNN" y el que no,
 * como "corto:<id>" (27-dic: videos que salieron en TikTok y nunca en Instagram, como los de las 07:30 desde el 13-dic). Después, EXTRA y el
 * resto de ig-john por número: si se llega ahí, la lista se acabó y hay que llenarla (el 25-dic pasó y nadie avisó; ahora lo dice el log).
 */
function listaArchivo() {
  if (!ARCHIVO) return [];
  if (!_archivo) {
    // 5-dic: primero los documentales (en Instagram sacan ~5 veces más vistas que los cortos); los de formatos viejos
    // (mixto, tablero: 008-017) quedan al final del archivo.
    const viejo = (n) => (/-john-(mixto|tablero)\.mp4$/.test(n) ? 1 : 0);
    const ig = lsf(`${ARCHIVO}/`, "*.mp4").filter((n) => /^\d{3}-/.test(n) && !EXCLUIR.some((x) => n.includes(x))).sort((a, b) => viejo(a) - viejo(b) || a.localeCompare(b));
    const clave = (n) => `archivo:${n.slice(0, 3)}`;
    const claveDe = (id) => {
      const n = ig.find((x) => x.includes(`${id}-john-`)) ?? ig.find((x) => x.includes(`-${id.slice(11)}-john-`));
      return n ? clave(n) : existsSync(`guiones/${id}.json`) ? `corto:${id}` : null;
    };
    const primero = ORDEN.map(claveDe).filter(Boolean);
    _archivo = { orden: [...new Set([...primero, ...EXTRA.map((id) => `corto:${id}`), ...ig.map(clave)])], nombres: Object.fromEntries(ig.map((n) => [clave(n), n.slice(4).replace(/-john-[a-z]+\.mp4$/, "")])), lista: new Set(primero), fijos: Object.fromEntries(Object.entries(FIJOS).map(([k, id]) => [k, claveDe(id)])) };
  }
  return _archivo.orden;
}
const ahoraBogota = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 16).replace("T", " ");
function siguienteArchivo(e, franja = "") {
  const u = usados(e), lista = listaArchivo(), fijos = _archivo?.fijos || {};
  if (fijos[franja] && !u.has(fijos[franja])) return fijos[franja];
  const apartados = new Set(Object.entries(fijos).filter(([k]) => k !== franja && k > ahoraBogota()).map(([, x]) => x));
  const k = lista.find((x) => !u.has(x) && !apartados.has(x)) || null;
  if (k && _archivo.orden.filter((x) => _archivo.lista.has(x) && !u.has(x)).length < 3) log("  ⚠ archivo de Instagram: quedan menos de 3 videos en temas/archivo-prioridad.json; hay que llenarla");
  return k;
}

/** El corto de John para esa fecha y franja (según temas/historial.json), si existe y no es de los largos ya publicados. */
async function cortoDe(fecha, franja) {
  const h = JSON.parse(await readFile(HISTORIAL, "utf8"));
  const v = h.find((x) => x.narrador === D.narrador && esDelDia(x, fecha) && x.franja === franja && x.publicado !== true && (vaEn(x, "ig") || vaEn(x, "fb")));
  return v ? `corto:${v.id}` : null;
}

/**
 * Collab de Instagram (John, 15-dic): "collab": ["usuario", …] (hasta 3, sin @) en la entrada del historial de ese guion, o
 * la variable COLLAB (usuarios separados por coma) en una publicación manual. Cada usuario recibe la invitación y, si la
 * acepta, el reel o carrusel sale también en su perfil. Solo Instagram (Facebook no tiene coautores por API).
 */
async function collabDe(id) {
  const manual = (process.env.COLLAB || "").split(",").map((u) => u.trim().replace(/^@/, "")).filter(Boolean);
  let lista = manual;
  if (!lista.length && id) {
    const h = JSON.parse(await readFile(HISTORIAL, "utf8"));
    const x = h.find((e) => e.id === id);
    lista = Array.isArray(x?.collab) ? x.collab.map((u) => String(u).trim().replace(/^@/, "")) : [];
  }
  // E9 (15-dic): el video del Día invita como coautora a la marca de ese día (su Instagram oficial verificado en
  // temas/cuentas-marcas.json). Si acepta, el reel sale también en su perfil: es el segundo escalón de la serie.
  if (!lista.length && id && D.narrador === "john") {
    try {
      const g = JSON.parse(await readFile(`guiones/${id}.json`, "utf8"));
      const cuentas = JSON.parse(await readFile("temas/cuentas-marcas.json", "utf8"));
      const u = g?.dia?.marca ? cuentas[g.dia.marca]?.instagram : "";
      if (u) lista = [String(u).replace(/^@/, "")];
    } catch { /* sin guion o sin cuentas: sin collab */ }
  }
  return [...new Set(lista.filter((u) => /^[A-Za-z0-9._]{1,30}$/.test(u)))].slice(0, 3);
}

/** Baja video, portada y texto de Instagram de un item. */
async function preparar(item) {
  const [tipo, ref] = item.split(":");
  let dir, mp4, portada, caption;
  if (tipo === "corto") {
    // Normalmente está en JOHN/<fecha>/ (antes, en <fecha>/); si se movió, se busca en todo Drive menos ig-john.
    let rutas = [];
    for (const carpeta of carpetasDe(ref.slice(0, 10))) {
      try { rutas = lsf(`${carpeta}/`, `${ref}-${D.narrador}*`, `${ref}-portada.jpg`).map((n) => `${carpeta}/${n}`); } catch { rutas = []; }
      if (rutas.some((x) => x.endsWith(".mp4"))) break;
    }
    if (!rutas.some((x) => x.endsWith(".mp4"))) {
      rutas = rclone("lsf", "drive:", "-R", "--files-only", "--filter", "- ig-john/**", "--filter", `+ ${ref}-${D.narrador}*`, "--filter", `+ ${ref}-portada.jpg`, "--filter", "- **")
        .split("\n").filter(Boolean);
    }
    // Los de antes del 2-dic que no son de marcas colombianas (Lamborghini…) quedaron solo en las otras carpetas de ig-john, con número adelante
    if (!rutas.some((x) => x.endsWith(".mp4")))
      rutas = rclone("lsf", "drive:ig-john/", "-R", "--files-only", "--include", `*${ref}-${D.narrador}*`, "--include", `*${ref}-portada.jpg`).split("\n").filter(Boolean).map((n) => `ig-john/${n}`);
    // Copias de revisión (.liviana.mp4 de hoja-video.yml, .crudo.mp4) nunca se publican: solo el render final.
    // Si hay versión de cine y la de antes (respaldo), sale la de cine.
    const finales = rutas.filter((x) => x.endsWith(".mp4") && !x.endsWith("-yt.mp4") && !/\.(liviana|crudo)\.mp4$/.test(x)), n = finales.find((x) => x.endsWith("-cine.mp4")) ?? finales[0];
    const d = rutas.find((x) => x.endsWith(".descripcion.txt") && path.dirname(x) === path.dirname(n || ""));
    // Los de John se arman al publicar (textos.mjs: dicen cuál es el próximo video); el de Drive queda de respaldo.
    const fresco = D.narrador === "john" ? textosAlDia(ref, log, n ?? "") : null;
    if (!n || (!d && !fresco)) throw new Error(`no está en Drive (${ref}-${D.narrador}*)`);
    dir = path.dirname(n);
    mp4 = await bajar(dir, path.basename(n));
    const p = rutas.find((x) => x.endsWith(`${ref}-${D.narrador}-portada.jpg`)) ?? rutas.find((x) => x.endsWith(`${ref}-portada.jpg`));
    if (p) portada = await bajar(path.dirname(p), path.basename(p));
    caption = fresco?.instagram;
    if (!caption) {
      const txt = await readFile(await bajar(dir, path.basename(d)), "utf8");
      const m = txt.match(/===== INSTAGRAM[^\n]*=====\n([\s\S]*?)\n=====/);
      if (!m) throw new Error(`${d} no tiene la sección INSTAGRAM`);
      // Quita la línea de control "(685 caracteres de 2.200 · …)" que va debajo del texto.
      caption = m[1].replace(/\n\(\d[\d.]* caracteres de [^\n]*\)\s*$/, "").trim();
    }
  } else {
    if (!ARCHIVO) throw new Error(`${DUENO} no tiene archivo`);
    dir = ARCHIVO;
    const nombres = lsf(`${dir}/`, `${ref}-*`);
    const n = nombres.find((x) => x.endsWith(".mp4"));
    const t = nombres.find((x) => x.endsWith(".instagram.txt"));
    if (!n || !t) throw new Error(`falta el video o el texto ${ref} en ${dir}`);
    mp4 = await bajar(dir, n);
    const p = nombres.find((x) => x.endsWith("-portada.jpg"));
    if (p) portada = await bajar(dir, p);
    else {
      // Los del archivo más viejos (008-017) no traían portada: se usa la de su guion, renderizada en la carpeta de su fecha.
      const id = n.replace(/^\d{3}-/, "").replace(/-john-[a-z]+\.mp4$/, "");
      const otra = rclone("lsf", "drive:", "-R", "--files-only", "--filter", "- ig-john/**", "--filter", `+ ${id}-portada.jpg`, "--filter", `+ ${id}-john-portada.jpg`, "--filter", "- **")
        .split("\n").filter(Boolean)[0];
      if (otra) portada = await bajar(path.dirname(otra), path.basename(otra));
    }
    // El archivo también estrena texto: el que se arma hoy con su guion (sin contar la respuesta y con el próximo video).
    caption = textosAlDia(n.replace(/^\d{3}-/, "").replace(/-john-[a-z]+\.mp4$/, ""), log)?.instagram || (await readFile(await bajar(dir, t), "utf8")).trim();
  }
  if (!portada) {
    log(`  ⚠ sin portada: ${item} sale con el primer cuadro del video`);
    await resumen(`- ⚠ sin portada: ${item}`);
  }
  const duracion = duracionMp4(await readFile(mp4));
  const collab = tipo === "corto" ? await collabDe(ref) : [];
  return { item, mp4, portada, caption, duracion, nombre: path.basename(mp4), collab };
}

/** Duración en segundos leyendo la caja mvhd del MP4. */
function duracionMp4(buf) {
  const i = buf.indexOf(Buffer.from("mvhd"));
  if (i < 0) return 0;
  const v = buf[i + 4];
  // tipo(4) versión(1) flags(3) creación modificación escala duración
  if (v === 1) return Number(buf.readBigUInt64BE(i + 28)) / buf.readUInt32BE(i + 24);
  return buf.readUInt32BE(i + 20) / buf.readUInt32BE(i + 16);
}

// ---------- API de Meta ----------
async function api(method, ruta, params = {}, token = TOKEN) {
  const url = new URL(ruta.startsWith("http") ? ruta : `${G}/${ruta}`);
  const body = new URLSearchParams({ ...params, access_token: token });
  let res;
  if (method === "GET") { for (const [k, v] of body) url.searchParams.set(k, v); res = await fetch(url); }
  else res = await fetch(url, { method, body });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error) {
    const e = j.error || {};
    throw new Error(`${method} ${ruta.split("?")[0]}: ${e.message || res.status}${e.error_user_msg ? " · " + e.error_user_msg : ""}`);
  }
  return j;
}
async function subirBinario(url, archivo, token) {
  const buf = await readFile(archivo);
  const res = await fetch(url, { method: "POST", headers: { Authorization: `OAuth ${token}`, offset: "0", file_size: String(buf.length) }, body: buf });
  const texto = await res.text();
  let j = {};
  try { j = JSON.parse(texto); } catch {}
  if (!res.ok || j.error || j.success === false) {
    const det = j.debug_info ? JSON.stringify(j.debug_info) : j.error ? JSON.stringify(j.error) : texto.slice(0, 300);
    throw new Error(`subida (${res.status}): ${det}`);
  }
  return j;
}
async function multipart(url, campos, archivo, campoArchivo, tipo) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(campos)) fd.set(k, v);
  fd.set(campoArchivo, new Blob([await readFile(archivo)], { type: tipo }), path.basename(archivo));
  const res = await fetch(url, { method: "POST", body: fd });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error) throw new Error(`${url.replace(/\?.*/, "").split("/").slice(-2).join("/")}: ${j.error?.message || res.status}`);
  return j;
}

/**
 * Si el dueño no tiene fijos los IDs de su Página y su Instagram (Sebas), se buscan con el token: la Página que ve el
 * usuario del sistema y que tiene una cuenta de Instagram vinculada. Si hay más de una, hay que fijarlos (META_PAGE_ID y
 * META_IG_ID). Los IDs no son secretos: se imprimen para fijarlos después en duenos/<dueño>/config.json.
 */
async function resolverCuentas() {
  if (PAGE_ID && IG_ID) return;
  const r = await api("GET", "me/accounts", { fields: "id,name,instagram_business_account{id,username}" });
  const con = (r.data || []).filter((p) => p.instagram_business_account?.id && (!PAGE_ID || p.id === PAGE_ID));
  if (con.length !== 1) throw new Error(`no pude elegir la Página: el token ve ${con.length} con Instagram (${con.map((p) => p.name).join(", ") || "ninguna"}); fija META_PAGE_ID y META_IG_ID`);
  PAGE_ID = con[0].id;
  IG_ID = con[0].instagram_business_account.id;
  log(`Cuentas de ${D.nombre}: Página "${con[0].name}" (${PAGE_ID}) · IG @${con[0].instagram_business_account.username} (${IG_ID})`);
}

let _pageToken = null;
async function tokenPagina() {
  if (!_pageToken) {
    _pageToken = (await api("GET", PAGE_ID, { fields: "access_token" })).access_token;
    if (!_pageToken) throw new Error("no se pudo obtener el token de la Página");
    if (process.env.GITHUB_ACTIONS) console.log(`::add-mask::${_pageToken}`);
  }
  return _pageToken;
}

/**
 * URL pública del video para Instagram. Con este token, la subida binaria de Instagram (rupload) solo acepta videos
 * de ~30 s o menos (20 s pasa; 38 s y 45 s dan ProcessingFailedError, probado el 2-dic-2026), y video_url desde el
 * CDN de Facebook o Google da el error 2207076. Lo que sí funciona: video_url con una copia en un release del repo
 * (público). Video y portada se suben como recursos del release "ig-temporal", Instagram los descarga y se borran.
 */
const REPO = process.env.GITHUB_REPOSITORY || "JohnRodriguezM/content-automation";
const RELEASE = "ig-temporal";
const gh = (...args) => execFileSync("gh", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
async function subirTemporal(archivo, ext) {
  try { gh("release", "view", RELEASE, "-R", REPO, "--json", "tagName"); }
  catch { gh("release", "create", RELEASE, "-R", REPO, "--prerelease", "--title", "Temporal para Instagram", "--notes", "Copias temporales de videos y portadas mientras Instagram los descarga. Se borran solas después de publicar."); }
  const nombre = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
  const copia = path.join(TMP, nombre);
  await writeFile(copia, await readFile(archivo));
  gh("release", "upload", RELEASE, copia, "-R", REPO, "--clobber");
  return { nombre, url: `https://github.com/${REPO}/releases/download/${RELEASE}/${nombre}` };
}
function borrarTemporal(t) {
  if (!t) return;
  try { gh("release", "delete-asset", RELEASE, t.nombre, "-R", REPO, "--yes"); }
  catch (e) { log(`  (no se pudo borrar la copia temporal ${t.nombre}: ${e.message.split("\n")[0]})`); }
}

async function publicarIG(v, ensayo) {
  const params = { media_type: "REELS", caption: v.caption, share_to_feed: "true" };
  if (etiquetaIA("ig")) params.is_ai_generated = "true";
  if (v.collab?.length) { params.collaborators = JSON.stringify(v.collab); log(`  Collab con ${v.collab.length} cuenta(s)`); }
  const tmp = await subirTemporal(v.mp4, "mp4");
  let tmpPortada = null;
  if (v.portada) {
    try { tmpPortada = await subirTemporal(v.portada, "jpg"); params.cover_url = tmpPortada.url; }
    catch (e) { log(`  (IG sin portada: ${e.message.split("\n")[0]})`); }
  }
  try {
    params.video_url = tmp.url;
    let c;
    try {
      try { c = await api("POST", `${IG_ID}/media`, params); }
      catch (e) {
        if (!params.is_ai_generated || !/is_ai_generated/i.test(e.message)) throw e;
        log(`  ✘ IG no aceptó la etiqueta de IA (${e.message.split("\n")[0]}): sale sin ella`);
        delete params.is_ai_generated;
        c = await api("POST", `${IG_ID}/media`, params);
      }
    } catch (e) {
      if (!params.collaborators) throw e;
      log(`  ⚠ IG no aceptó el Collab (${e.message.split("\n")[0]}): sale sin coautores`);
      delete params.collaborators;
      c = await api("POST", `${IG_ID}/media`, params);
    }
    for (let i = 0; ; i++) {
      await sleep(10000);
      const s = await api("GET", c.id, { fields: "status_code,status" });
      if (s.status_code === "FINISHED") break;
      if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new Error(`IG no procesó el video: ${s.status}`);
      if (i >= 50) throw new Error("IG tardó más de 8 minutos procesando");
    }
    if (ensayo) return { ensayo: true, contenedor: c.id };
    const m = await api("POST", `${IG_ID}/media_publish`, { creation_id: c.id });
    const info = await api("GET", m.id, { fields: "permalink" }).catch(() => ({}));
    if (params.is_ai_generated) log("  IG: con etiqueta de IA");
    return { id: m.id, permalink: info.permalink || "" };
  } finally {
    borrarTemporal(tmp);
    borrarTemporal(tmpPortada);
  }
}

async function publicarFB(v, ensayo) {
  const pt = await tokenPagina();
  // Los Reels de Facebook aceptan hasta 90 s según la documentación. Si uno más largo es rechazado, Facebook se omite
  // para ese video (Instagram sí sale): el usuario del sistema no puede subir videos normales a la Página (#200).
  if (v.duracion > 90) {
    try { return await reelFB(v, pt, ensayo); }
    catch (e) { const err = new Error(`video de ${Math.round(v.duracion)} s, Facebook no lo aceptó como Reel: ${e.message}`); err.omitir = true; throw err; }
  }
  return reelFB(v, pt, ensayo);
}

async function reelFB(v, pt, ensayo) {
  const s = await api("POST", `${PAGE_ID}/video_reels`, { upload_phase: "start" }, pt);
  await subirBinario(s.upload_url || `https://rupload.facebook.com/video-upload/${V}/${s.video_id}`, v.mp4, pt);
  const fin = { upload_phase: "finish", video_id: s.video_id, video_state: ensayo ? "DRAFT" : "PUBLISHED", description: v.caption, ...(etiquetaIA("fb") ? { is_ai_generated: "true" } : {}) };
  try { await api("POST", `${PAGE_ID}/video_reels`, fin, pt); }
  catch (e) {
    if (!fin.is_ai_generated || !/is_ai_generated/i.test(e.message)) throw e;
    log(`  ✘ FB no aceptó la etiqueta de IA (${e.message.split("\n")[0]}): sale sin ella`);
    delete fin.is_ai_generated;
    await api("POST", `${PAGE_ID}/video_reels`, fin, pt);
  }
  if (v.portada) {
    for (let i = 0; i < 3; i++) {
      try { await multipart(`${G}/${s.video_id}/thumbnails`, { is_preferred: "true", access_token: pt }, v.portada, "source", "image/jpeg"); break; }
      catch (e) { if (i === 2) log(`  (FB sin portada: ${e.message})`); else await sleep(15000); }
    }
  }
  if (ensayo) { await sleep(5000); await api("DELETE", s.video_id, {}, pt).catch((e) => log(`  (no se pudo borrar el borrador: ${e.message})`)); return { ensayo: true, video: s.video_id, formato: "reel" }; }
  return { id: s.video_id, permalink: `https://www.facebook.com/reel/${s.video_id}`, formato: "reel" };
}

/**
 * Invitación al canal de WhatsApp para los textos que se escribieron antes de que existiera (archivo ig-john y cortos ya
 * renderizados). Va antes de la línea de hashtags. En Facebook los enlaces del texto sí se pueden tocar, así que va el enlace.
 */
const CANAL_WHATSAPP = "https://whatsapp.com/channel/0029Vb9euuD7oQhZ81wa3J0y";
function conCanal(caption, red) {
  if (process.env.CANAL_WHATSAPP === "0" || DUENO !== "john") return caption; // el canal es de John
  if (/recreaci[oó]n en 3D/i.test(caption)) return caption; // los de IA no van de dueños de marcas: sin invitación a ese canal
  const linea = red === "fb" ? `📲 Cada día un dueño nuevo en mi canal de WhatsApp: ${CANAL_WHATSAPP}` : "📲 Cada día un dueño nuevo en mi canal de WhatsApp (enlace en el perfil).";
  let t = caption;
  if (red === "fb") t = t.replace(/(📲|🔎)[^\n]*WhatsApp[^\n]*/g, "").replace(/ y entra al canal de WhatsApp(?=: enlace en el perfil)/g, "").replace(/\n{3,}/g, "\n\n");
  else if (/WhatsApp/i.test(t)) return t;
  const partes = t.trim().split(/\n\n/);
  const i = partes.length && /^#/.test(partes[partes.length - 1]) ? partes.length - 1 : partes.length;
  partes.splice(i, 0, linea);
  return partes.join("\n\n");
}

// La firma "by Vuupy" se pone aquí, sobre una copia: el archivo de Drive queda limpio (pipeline/firma.mjs)
const PUBLICAR = {
  ig: (v, e) => publicarIG({ ...v, mp4: firmar(v.mp4, "ig", log), caption: conCanal(v.caption, "ig") }, e),
  fb: (v, e) => publicarFB({ ...v, mp4: firmar(v.mp4, "fb", log), caption: conCanal(v.caption, "fb") }, e),
};

/** Publica un item en las redes pendientes de `reg` (un registro de franja) y actualiza `reg`. */
async function publicarEn(reg, v, ensayo) {
  for (const red of REDES) {
    if (terminada(reg[red])) continue;
    const t0 = Date.now();
    try {
      const r = await PUBLICAR[red](v, ensayo);
      reg[red] = { ok: !ensayo, ...r, en: new Date().toISOString() };
      log(`  ${red.toUpperCase()} ✔ ${r.permalink || JSON.stringify(r)} (${Math.round((Date.now() - t0) / 1000)} s)`);
      if (red === "ig" && !ensayo && r.id && v.item?.startsWith("corto:") && DUENO === "john") reg.ig.mensaje = (await crearMensaje({ id: v.item.slice(6), post: r.id, log })) || undefined;
      await resumen(`- ${red.toUpperCase()} ✔ ${v.item} ${r.permalink ? `[ver](${r.permalink})` : "(ensayo)"}`);
    } catch (e) {
      if (e.omitir) {
        reg[red] = { omitido: e.message, en: new Date().toISOString() };
        log(`  ${red.toUpperCase()} — omitido: ${e.message}`);
        await resumen(`- ${red.toUpperCase()} — ${v.item} omitido: ${e.message} (súbelo a mano si quieres)`);
        continue;
      }
      const intentos = (reg[red]?.intentos || 0) + 1;
      reg[red] = { intentos, error: e.message, en: new Date().toISOString() };
      log(`  ${red.toUpperCase()} ✘ intento ${intentos}: ${e.message}`);
      await resumen(`- ${red.toUpperCase()} ✘ ${v.item}: ${e.message} (intento ${intentos} de ${MAX_INTENTOS})`);
    }
  }
}

// ---------- Carruseles ----------
/** Baja las láminas y el texto de Instagram del carrusel de un guion (de JOHN/<fecha>/ o de donde esté en Drive). */
async function prepararCarrusel(id) {
  let rutas = [];
  for (const carpeta of carpetasDe(id.slice(0, 10))) {
    try { rutas = lsf(`${carpeta}/`, `${id}-${D.narrador}-carrusel-*.jpg`, `${id}-${D.narrador}*.descripcion.txt`).map((n) => `${carpeta}/${n}`); } catch { rutas = []; }
    if (rutas.some((x) => /-carrusel-\d+\.jpg$/.test(x))) break;
  }
  if (!rutas.some((x) => /-carrusel-\d+\.jpg$/.test(x))) {
    rutas = rclone("lsf", "drive:", "-R", "--files-only", "--filter", "- ig-john/**", "--filter", `+ ${id}-${D.narrador}-carrusel-*.jpg`, "--filter", `+ ${id}-${D.narrador}*.descripcion.txt`, "--filter", "- **")
      .split("\n").filter(Boolean);
  }
  const laminas = rutas.filter((x) => /-carrusel-\d+\.jpg$/.test(x)).sort();
  const d = rutas.find((x) => x.endsWith(".descripcion.txt") && !x.includes("sin-voz")) ?? rutas.find((x) => x.endsWith(".descripcion.txt"));
  if (laminas.length < 2 || !d) throw new Error(`no está el carrusel en Drive (${id}-${D.narrador}-carrusel-*.jpg: ${laminas.length}, texto: ${d ? "sí" : "no"})`);
  if (laminas.length > 10) laminas.length = 10; // tope de Instagram
  const archivos = [];
  for (const l of laminas) archivos.push(await bajar(path.dirname(l), path.basename(l)));
  const txt = await readFile(await bajar(path.dirname(d), path.basename(d)), "utf8");
  const m = txt.match(/===== INSTAGRAM[^\n]*=====\n([\s\S]*?)\n=====/);
  if (!m) throw new Error(`${d} no tiene la sección INSTAGRAM`);
  const caption = m[1].replace(/\n\(\d[\d.]* caracteres de [^\n]*\)\s*$/, "").trim()
    .replace(/créditos en el video/gi, "créditos en cada lámina");
  return { item: `carrusel:${id}`, laminas: archivos, caption, collab: await collabDe(id) };
}

async function carruselIG(v) {
  const tmps = [];
  try {
    const hijos = [];
    for (const l of v.laminas) {
      const t = await subirTemporal(l, "jpg");
      tmps.push(t);
      hijos.push((await api("POST", `${IG_ID}/media`, { image_url: t.url, is_carousel_item: "true" })).id);
    }
    const pc = { media_type: "CAROUSEL", children: hijos.join(","), caption: v.caption };
    if (v.collab?.length) pc.collaborators = JSON.stringify(v.collab);
    let c;
    try { c = await api("POST", `${IG_ID}/media`, pc); }
    catch (e) {
      if (!pc.collaborators) throw e;
      log(`  ⚠ IG no aceptó el Collab del carrusel (${e.message.split("\n")[0]}): sale sin coautores`);
      delete pc.collaborators;
      c = await api("POST", `${IG_ID}/media`, pc);
    }
    for (let i = 0; ; i++) {
      const s = await api("GET", c.id, { fields: "status_code,status" });
      if (s.status_code === "FINISHED") break;
      if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new Error(`IG no procesó el carrusel: ${s.status}`);
      if (i >= 30) throw new Error("IG tardó más de 5 minutos procesando el carrusel");
      await sleep(10000);
    }
    const m = await api("POST", `${IG_ID}/media_publish`, { creation_id: c.id });
    const info = await api("GET", m.id, { fields: "permalink" }).catch(() => ({}));
    return { id: m.id, permalink: info.permalink || "" };
  } finally {
    for (const t of tmps) borrarTemporal(t);
  }
}

async function carruselFB(v) {
  const pt = await tokenPagina();
  const fotos = [];
  for (const l of v.laminas) fotos.push((await multipart(`${G}/${PAGE_ID}/photos`, { published: "false", access_token: pt }, l, "source", "image/jpeg")).id);
  const params = { message: v.caption };
  fotos.forEach((id, i) => { params[`attached_media[${i}]`] = JSON.stringify({ media_fbid: id }); });
  const p = await api("POST", `${PAGE_ID}/feed`, params, pt);
  const info = await api("GET", p.id, { fields: "permalink_url" }, pt).catch(() => ({}));
  return { id: p.id, permalink: info.permalink_url || `https://www.facebook.com/${p.id}` };
}

const PUBLICAR_CARRUSEL = { ig: (v) => carruselIG({ ...v, caption: conCanal(v.caption, "ig") }), fb: (v) => carruselFB({ ...v, caption: conCanal(v.caption, "fb") }) };

/** Publica un carrusel en las redes pendientes de `reg`. */
async function publicarCarruselEn(reg, v) {
  for (const red of REDES) {
    if (terminada(reg[red])) continue;
    try {
      const r = await PUBLICAR_CARRUSEL[red](v);
      reg[red] = { ok: true, ...r, en: new Date().toISOString() };
      log(`  ${red.toUpperCase()} ✔ carrusel ${r.permalink}`);
      await resumen(`- ${red.toUpperCase()} ✔ ${v.item} [ver](${r.permalink})`);
    } catch (e) {
      const intentos = (reg[red]?.intentos || 0) + 1;
      reg[red] = { intentos, error: e.message, en: new Date().toISOString() };
      log(`  ${red.toUpperCase()} ✘ intento ${intentos}: ${e.message}`);
      await resumen(`- ${red.toUpperCase()} ✘ ${v.item}: ${e.message} (intento ${intentos} de ${MAX_INTENTOS})`);
    }
  }
}

/** Carruseles ya publicados (o en curso) por id de guion, para no repetir. */
function carruselesUsados(e) {
  const s = new Set();
  for (const f of Object.values(e.franjas)) if (f.item?.startsWith("carrusel:")) s.add(f.item);
  return s;
}

/** La franja de carrusel vencida más antigua: el carrusel del corto de John de esa franja, si ya está en Drive. */
async function publicarCarruselProgramado(e) {
  const [f] = carruselesVencidos(e);
  if (!f) return false;
  const reg = (e.franjas[f.clave] ||= {});
  if (!reg.item && f.listaDesde && f.fecha >= f.listaDesde) {
    const lista = (await readdir("listas").catch(() => [])).filter((n) => n.startsWith(`${f.fecha}-lista-`) && n.endsWith(".json")).sort()[0];
    if (lista && !carruselesUsados(e).has(`carrusel:${lista.slice(0, -5)}`)) reg.item = `carrusel:${lista.slice(0, -5)}`;
  }
  if (!reg.item) {
    const corto = await cortoDe(f.fecha, f.corto).catch(() => null);
    const id = corto?.split(":")[1];
    if (!id || carruselesUsados(e).has(`carrusel:${id}`)) {
      reg.item = "ninguno";
      for (const red of REDES) reg[red] = { omitido: "ese día no hay corto de John para esta franja" };
      log(`${f.clave}: sin corto de John en la franja ${f.corto}; se salta`);
      await guardarEstado(e);
      return true;
    }
    reg.item = `carrusel:${id}`;
  }
  log(`${f.clave} → ${reg.item}`);
  let v;
  try { v = await prepararCarrusel(reg.item.split(":")[1]); }
  catch (err) {
    for (const red of REDES) if (!terminada(reg[red])) reg[red] = { intentos: (reg[red]?.intentos || 0) + 1, error: err.message };
    log(`  ✘ ${err.message}`);
    await resumen(`- ✘ ${f.clave} ${reg.item}: ${err.message}`);
    await guardarEstado(e);
    return true;
  }
  log(`  ${v.laminas.length} láminas`);
  await publicarCarruselEn(reg, v);
  await guardarEstado(e);
  return true;
}

// ---------- main ----------
async function decidir() {
  const e = await leerEstado();
  const pend = MODO === "programado" ? [...vencidas(e), ...carruselesVencidos(e)] : [{ clave: "manual" }];
  log(pend.length ? `Pendientes: ${pend.map((p) => p.clave).join(", ")}` : "Nada vencido por ahora.");
  await salida("hay", pend.length ? "1" : "0");
}

async function publicar() {
  if (MODO === "archivo") { // solo lee: qué sigue en el archivo de las 21:30, en orden
    const u = usados(await leerEstado()), faltan = listaArchivo().filter((k) => !u.has(k));
    log(`Archivo: quedan ${faltan.length} videos.`);
    for (const [k, x] of Object.entries(_archivo?.fijos || {}).sort()) log(`${k}  ${x ?? "✘ no está ni en ig-john ni en guiones/"}  ${FIJOS[k]}${u.has(x) ? "  (ya salió)" : ""}`);
    faltan.forEach((k, i) => log(`${String(i + 1).padStart(3)}  ${k}  ${_archivo.nombres[k] ?? ""}${_archivo.lista.has(k) ? "  ★" : ""}`));
    return;
  }
  if (!TOKEN) throw new Error(`Falta el token de Meta (secreto ${D.meta.secreto})`);
  await resolverCuentas();
  const e = await leerEstado();

  if (MODO === "portada") {
    // Pone la portada a un item ya publicado en Facebook. Instagram no deja cambiarla por la API: eso se hace en la app
    // (reel → ⋯ → Editar → Portada → Agregar desde el carrete).
    const item = ITEM.includes(":") ? ITEM : `archivo:${ITEM}`;
    const regs = Object.entries(e.franjas).filter(([, f]) => f.item === item && f.fb?.ok && f.fb.id);
    if (!regs.length) throw new Error(`${item} no está publicado en Facebook según el estado`);
    const v = await preparar(item);
    if (!v.portada) throw new Error(`${item} sigue sin portada en Drive`);
    const pt = await tokenPagina();
    for (const [clave, f] of regs) {
      await multipart(`${G}/${f.fb.id}/thumbnails`, { is_preferred: "true", access_token: pt }, v.portada, "source", "image/jpeg");
      f.fb.portada = new Date().toISOString();
      log(`  FB ✔ portada puesta a ${item} (${clave}): ${f.fb.permalink}`);
      if (f.ig?.ok) log(`  IG: cámbiala en la app (${f.ig.permalink}): ⋯ → Editar → Portada → Agregar desde el carrete`);
    }
    return guardarEstado(e);
  }

  // 28-dic: un reel por fuera del calendario, cuando John lo pide (post-suelto.yml): SUELTO = carpeta con post.json, el video y la portada
  if (MODO === "suelto") {
    await mkdir(TMP, { recursive: true });
    const dir = process.env.SUELTO, p = JSON.parse(await readFile(path.join(dir, "post.json"), "utf8")).ig, item = `suelto:${ITEM}`;
    if (Object.values(e.franjas).some((f) => f.item === item && f.ig?.ok)) { log(`${item} ya está en el estado; no lo publico dos veces`); return; }
    const reg = { item };
    await publicarEn(reg, { item, nombre: p.video, mp4: path.join(dir, path.basename(p.video)), portada: path.join(dir, path.basename(p.portada)), caption: p.texto }, false);
    e.franjas[`manual ${new Date().toISOString().slice(0, 16)}`] = reg;
    await guardarEstado(e);
    if (!reg.ig?.ok) throw new Error(`Instagram: ${reg.ig?.error || "no salió"}`);
    return;
  }

  if (MODO === "carrusel") {
    const ids = ITEM.split(",").map((x) => x.trim().replace(/^carrusel:/, "")).filter(Boolean);
    if (!ids.length) throw new Error("ITEM: ids de guion separados por coma");
    for (const id of ids) {
      if (carruselesUsados(e).has(`carrusel:${id}`)) { log(`carrusel:${id} ya está en el estado; no lo publico dos veces`); continue; }
      const v = await prepararCarrusel(id);
      log(`CARRUSEL ${id}: ${v.laminas.length} láminas, texto de ${v.caption.length} caracteres`);
      const reg = { item: v.item };
      e.franjas[`carrusel manual ${new Date().toISOString().slice(0, 16)} ${id}`] = reg;
      await publicarCarruselEn(reg, v);
      await guardarEstado(e);
    }
    return;
  }

  if (MODO !== "programado") {
    const item = ITEM ? (ITEM.includes(":") ? ITEM : `archivo:${ITEM}`) : siguienteArchivo(e);
    if (!item) return log("No quedan videos en el archivo.");
    if (MODO === "ahora" && usados(e).has(item)) throw new Error(`${item} ya está en el estado; no lo publico dos veces`);
    const v = await preparar(item);
    log(`${MODO === "ensayo" ? "ENSAYO" : "AHORA"} ${item}: ${v.nombre}, ${v.duracion.toFixed(1)} s, texto de ${v.caption.length} caracteres`);
    const reg = { item };
    await publicarEn(reg, v, MODO === "ensayo");
    if (MODO === "ahora") { e.franjas[`manual ${new Date().toISOString().slice(0, 16)}`] = reg; await guardarEstado(e); }
    return;
  }

  // Una franja por corrida, más ponerse al día: si después de publicar todavía queda otra franja con más de
  // ATRASO_MAX minutos de atraso (corrida que no llegó, carrusel que tardó), se publica en la misma corrida
  // (hasta 2 más). El 11-dic el atraso se arrastró todo el día (reels de las 21:30 a las 00:14 y de las 22:30 a las 7:33).
  if (!(await publicarSiguienteVideo(e))) {
    if (await publicarCarruselProgramado(e)) return;
    return log("Nada vencido por ahora.");
  }
  for (let extra = 0; extra < 2; extra++) {
    const [g] = vencidas(e);
    if (!g || Date.now() - g.t < ATRASO_MAX * 60e3) break;
    log(`  ponerse al día: ${g.clave} lleva ${Math.round((Date.now() - g.t) / 60e3)} min de atraso`);
    await publicarSiguienteVideo(e);
  }
  // Y en la misma corrida, el carrusel vencido (si hay).
  await publicarCarruselProgramado(e);
}

/**
 * Publica el video de la franja vencida más antigua. Devuelve false si no hay ninguna vencida.
 */
async function publicarSiguienteVideo(e) {
  let f, reg;
  for (;;) {
    [f] = vencidas(e);
    if (!f) return false;
    reg = (e.franjas[f.clave] ||= {});
    if (!reg.item) {
      const u = usados(e);
      let item = f.corto ? await cortoDe(f.fecha, f.corto) : null;
      if (item && u.has(item)) item = null;
      if (!item && f.soloCorto) {
        // Franja solo para parte 2 o noticia desplazada: si ese día no hay, se salta y se sigue con la siguiente vencida.
        reg.item = "ninguno";
        for (const red of REDES) reg[red] = { omitido: "ese día no hay video para esta franja" };
        log(`${f.clave}: ese día no hay video para esta franja (parte 2, noticia o extra); se salta`);
        await guardarEstado(e);
        continue;
      }
      reg.item = item || siguienteArchivo(e, f.clave) || "vacio";
      if (f.redes) for (const red of REDES) if (!f.redes.includes(red)) reg[red] = { omitido: `esta franja es solo para ${f.redes.join(", ")}` };
    }
    break;
  }
  if (reg.item === "vacio") {
    for (const red of REDES) reg[red] = { omitido: "no quedan videos en el archivo" };
    log(`${f.clave}: sin video (se acabó el archivo; desde ahora 3 al día)`);
    { await guardarEstado(e); return true; }
  }
  log(`${f.clave} → ${reg.item}`);
  let v;
  try { v = await preparar(reg.item); }
  catch (err) {
    // Si el corto del día no está en Drive, la franja se llena con el siguiente del archivo (salvo en las franjas
    // solo para partes 2: ahí se reintenta en la próxima corrida, hasta MAX_INTENTOS, para no duplicar el archivo).
    if (reg.item.startsWith("corto:") && f.soloCorto) {
      for (const red of REDES) if (!terminada(reg[red])) reg[red] = { intentos: (reg[red]?.intentos || 0) + 1, error: err.message };
      log(`  ${err.message}; se reintenta en la próxima corrida`);
      { await guardarEstado(e); return true; }
    }
    if (reg.item.startsWith("corto:")) {
      const alt = siguienteArchivo(e);
      log(`  ${err.message}; uso ${alt || "nada"} del archivo`);
      reg.nota = `${reg.item} no estaba en Drive`;
      reg.item = alt || "vacio";
      if (!alt) { for (const red of REDES) reg[red] = { omitido: "sin video" }; { await guardarEstado(e); return true; } }
    }
    try { v ||= await preparar(reg.item); }
    catch (err2) {
      for (const red of REDES) if (!terminada(reg[red])) reg[red] = { intentos: (reg[red]?.intentos || 0) + 1, error: err2.message };
      log(`  ✘ ${err2.message}`);
      await resumen(`- ✘ ${f.clave} ${reg.item}: ${err2.message}`);
      { await guardarEstado(e); return true; }
    }
  }
  log(`  ${v.nombre}, ${v.duracion.toFixed(1)} s`);
  await publicarEn(reg, v, false);
  await guardarEstado(e);
  return true;
}

const paso = process.argv[2];
(paso === "decidir" ? decidir() : publicar())
  .catch((err) => { console.error(`✘ ${err.message}`); process.exitCode = 1; })
  .finally(() => existsSync(TMP) && rm(TMP, { recursive: true, force: true }));
