/**
 * Resuelve las imágenes de un guion: busca en Wikimedia Commons o en un banco de stock (Pexels o Pixabay: fotos y clips),
 * filtra por licencia libre, descarga a public/img/<id>/ y escribe en el guion
 * archivo + crédito + licencia + página de origen, para que puedas revisarlas.
 *
 *   npx tsx pipeline/imagenes.ts guiones/<id>.json [--rehacer]
 *
 * Solo se usan licencias que permiten uso comercial con atribución:
 * dominio público, CC0, CC BY y CC BY-SA. El crédito sale en pantalla.
 */
import { mkdir, readFile, writeFile, access } from "node:fs/promises";
import path from "node:path";
import { guionSchema, type Guion, type Imagen } from "../src/schema";

const RAIZ = path.resolve(__dirname, "..");
try { process.loadEnvFile(path.join(RAIZ, ".env")); } catch { /* opcional */ }
const UA = "content-automation/0.1 (video pipeline; contact via GitHub JohnRodriguezM)";

const LIBRE = /^(public domain|pd|cc0|cc[- ]by(-sa)?( \d\.\d)?)/i;
const limpiarHtml = (s = "") => s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

/** Nombre de autor corto y limpio: sin "(en:User:...)", sin "Self-made image submitted by", máx. 50 caracteres. */
const acortarAutor = (a: string) => {
  let x = a.replace(/\([^)]*\)?/g, "").replace(/^(self-made image )?(submitted |uploaded )?by /i, "").replace(/\s+/g, " ").trim();
  if (x.length > 50) x = x.slice(0, 50).replace(/\s+\S*$/, "") + "…";
  return x || "Autor desconocido";
};

/** Archivos de Commons que nunca deben salir en un video aunque coincidan con la búsqueda. "EFTA0000…" son las fotos
 *  publicadas del caso Epstein: una búsqueda tan inocente como "Calculator and coins" trajo una de ellas. */
const VETADOS = /EFTA\d{5,}|Epstein|mugshot/i;

/** `url` es siempre una imagen (en un clip, su póster); `video` es el mp4 del clip. */
type Candidato = Required<Pick<Imagen, "url" | "credito" | "licencia" | "pagina">> & { ancho?: number; alto?: number; video?: string };

/**
 * Pexels trae mucha gente posando. John no quiere fotos de personas (pueden pasar por alguien de la historia): se
 * descartan las que la describen. Manos solas sí ("hands counting money"), porque no identifican a nadie.
 */
const CON_PERSONAS = /\b(man|men|woman|women|girl|girls|boy|boys|guy|guys|lady|ladies|child|children|kid|kids|baby|toddler|couple|family|friends|crowd|portrait|face|faces|selfie|businessman|businesswoman|businessmen|model|smiling|smile|teen|teenager|elderly|grandma|grandpa|mother|father|mom|dad|daughter|son|bride|groom|student|students|worker|workers|customer|customers|cashier|vendor|chef|doctor|nurse|player|players|athlete|goalkeeper|footballer|cameraman|photographer|kermit|muppet|puppet|mascot|keeper|goalie|referee|fans|spectators|audience|dancer|singer|musician|actor|actress|soldier|police|policeman|meeting|conference|colleagues|coworkers|teamwork|team|employees|employee|office workers|passengers|tourists|traveler|travelers)\b/i;
const conPersonas = (texto = "") => {
  const t = texto.replace(/[-_/]+/g, " ");
  if (CON_PERSONAS.test(t)) return true;
  return /\b(person|people|someone|somebody)\b/i.test(t) && !/\bhands?\b/i.test(t);
};

/**
 * Marcas, monedas y lugares que Pixabay cuela en búsquedas genéricas (revisión visual del 15-dic: latas de Monster y
 * Guinness, Coca-Cola, Alipay, Greyhound, pesos mexicanos, dólares, una pistola). Se descarta la foto o el clip cuyas
 * etiquetas traen una de estas palabras si la búsqueda no la pide.
 */
const AJENAS = ["coca", "cola", "coke", "pepsi", "monster", "redbull", "guinness", "heineken", "budweiser", "corona", "kfc", "mcdonald", "mcdonalds", "starbucks", "nike", "adidas", "apple", "iphone", "samsung", "alipay", "wechat", "paypal", "amazon", "walmart", "ikea", "greyhound", "chupa", "chups", "mamba", "haribo", "skittles", "mentos", "trident", "ferrero", "kinder", "wrigley", "wrigleys", "disney", "mexico", "mexican", "euro", "euros", "pound", "pounds", "sterling", "yen", "yuan", "rupee", "dollar", "dollars", "usd", "cent", "cents", "penny", "pennies", "dating", "military", "army", "vuitton", "gun", "pistol", "weapon", "rifle", "blood", "horror", "zombie", "skull", "gambling", "casino", "poker", "handcuffs", "prison"];
const ajena = (q: string, etiquetas = "") => {
  const pide = new Set(q.toLowerCase().split(/[^a-z]+/));
  const tiene = new Set(etiquetas.toLowerCase().replace(/red bull/g, "redbull").split(/[^a-z]+/));
  if (pide.has("red") && pide.has("bull")) pide.add("redbull");
  return AJENAS.some((w) => tiene.has(w) && !pide.has(w) && !(w.endsWith("s") && pide.has(w.slice(0, -1))) && !pide.has(w + "s"));
};

/** Hash corto y estable: el mismo guion siempre escoge el mismo resultado, y otro guion con la misma búsqueda, otro. */
const hash = (s: string) => {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619);
  return h >>> 0;
};
/** Entre los primeros 4 resultados buenos, uno según la semilla: así una búsqueda repetida en otro video no trae la misma toma. */
const elegir = <T,>(xs: T[], semilla: string): T | null => (xs.length ? xs[hash(semilla) % Math.min(xs.length, 4)] : null);

/**
 * Una consulta a la API de Commons, completa. Dos fallas silenciosas que llenaban los videos de fotos equivocadas (22-dic):
 *   - "cirrussearch-too-busy-error" llega con código 200: la mitad de las búsquedas fallaba y se tomaba como "no hay foto".
 *     Ahora se espera y se reintenta.
 *   - imageinfo llega por partes (los metadatos pesan): sin seguir su `continue`, casi todos los resultados llegaban sin datos.
 */
async function consultarCommons(params: Record<string, string>): Promise<any[]> {
  const juntas = new Map<string, any>();
  let sigue: Record<string, string> = {};
  let ocupado = 0;
  for (let vuelta = 0; vuelta < 8; vuelta++) {
    const u = new URL("https://commons.wikimedia.org/w/api.php");
    Object.entries({
      action: "query", format: "json", prop: "imageinfo", iiprop: "url|extmetadata|mime|size", iiextmetadatafilter: "LicenseShortName|Artist",
      ...params, ...sigue,
    }).forEach(([k, v]) => u.searchParams.set(k, v));
    const r = await pedir(u);
    if (!r.ok) throw new Error(`Commons ${r.status}`);
    const j = await r.json();
    if (j.error) {
      if (!/busy|ratelimit|maxlag|readonly|timeout/i.test(`${j.error.code} ${j.error.info}`) || ++ocupado > 7) throw new Error(`Commons: ${j.error.code}`);
      await esperar(Math.min(15_000, 1500 * 1.7 ** ocupado) + Math.random() * 1200);
      vuelta--;
      continue;
    }
    for (const p of Object.values(j.query?.pages ?? {}) as any[]) {
      const antes = juntas.get(p.title);
      juntas.set(p.title, { ...antes, ...p, imageinfo: antes?.imageinfo ?? p.imageinfo });
    }
    // Con un solo título, `iistart` no trae lo que falta sino la versión anterior del archivo (sin licencia): seguirla hacía
    // descartar cualquier foto que tuviera más de una versión subida.
    if (!j.continue || j.continue.iistart) break;
    sigue = j.continue;
  }
  return [...juntas.values()].sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
}

/**
 * Commons. Primero, si la búsqueda es el título de un archivo, se pide ese archivo directo (sin pasar por el buscador). Si no,
 * se busca; y si no trae nada, una vez más con intitle:"…".
 */
async function buscarCommons(q: string, usadas: Set<string>, esLogo = false, paso: "titulo" | "busqueda" | "intitle" = "titulo"): Promise<Candidato | null> {
  // Anchos estándar de Wikimedia (960, 1280…): ya están en caché. Un ancho no estándar como 1600 obliga a generar la
  // miniatura en el momento, y a los bots les responden 429 con mucha más frecuencia.
  const iiurlwidth = esLogo ? "960" : "1280";
  const base = q.replace(/^File:/i, "").trim();
  const conExt = /\.(jpe?g|png|svg|tiff?|webp)$/i.test(base);
  const limpia = base.replace(/[#<>[\]{}|]/g, " ").trim();
  const params: Record<string, string> = paso === "titulo"
    ? { titles: (conExt ? [limpia] : ["jpg", "JPG", "jpeg", "png", "JPEG", "PNG"].map((x) => `${limpia}.${x}`)).map((t) => `File:${t}`).join("|"), redirects: "1", iiurlwidth }
    : { generator: "search", gsrnamespace: "6", gsrlimit: "15", iiurlwidth, gsrsearch: esLogo ? q : paso === "intitle" ? `intitle:"${base.replace(/"/g, "").replace(/\.(jpe?g|png|tiff?|webp)$/i, "")}" filetype:bitmap` : `${q} filetype:bitmap` };
  const pages = paso === "titulo" && (limpia.length < 6 || limpia.length > 200) ? [] : await consultarCommons(params);
  for (const p of pages) {
    const ii = p.imageinfo?.[0];
    if (VETADOS.test(p.title ?? "")) continue;
    if (!ii || !(esLogo ? /svg|png/ : /jpeg|png/).test(ii.mime) || (!esLogo && ii.width < 900)) continue;
    const m = ii.extmetadata ?? {};
    const lic = limpiarHtml(m.LicenseShortName?.value);
    if (!LIBRE.test(lic)) continue;
    const url = ii.thumburl ?? ii.url;
    if (usadas.has(url)) continue;
    const autor = limpiarHtml(m.Artist?.value) || "Autor desconocido";
    return {
      url,
      credito: `Foto: ${acortarAutor(autor)} · ${lic} · Wikimedia Commons`,
      licencia: lic,
      pagina: ii.descriptionurl,
      ancho: ii.thumbwidth ?? ii.width,
      alto: ii.thumbheight ?? ii.height,
    };
  }
  if (paso === "titulo") return buscarCommons(q, usadas, esLogo, "busqueda");
  if (paso === "busqueda" && !esLogo) {
    await esperar(900);
    return buscarCommons(q, usadas, esLogo, "intitle");
  }
  return null;
}

/** Pexels: gratis con clave (200 pedidos por hora, 20.000 al mes). Sin la clave PEXELS_API_KEY, no busca. */
async function pedirPexels(ruta: string, q: string): Promise<any | null> {
  const key = process.env.PEXELS_API_KEY;
  if (!key) return null;
  const u = new URL(`https://api.pexels.com/${ruta}`);
  Object.entries({ query: q, orientation: "portrait", per_page: "20", locale: "es-ES" }).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await pedir(u, { headers: { Authorization: key } }, 3);
  if (!r.ok) throw new Error(`Pexels ${r.status}`);
  return r.json();
}

/**
 * Una búsqueda de stock (Pixabay o Pexels) nunca cae a Commons: en Commons, una búsqueda genérica en inglés trae
 * cualquier cosa, a veces con gente o con marcas. Sin resultado, la escena queda sin esa foto y usa otra del guion.
 */
let avisoSinClave = false;
const hayStock = () => Boolean(process.env.PEXELS_API_KEY || process.env.PIXABAY_API_KEY);
async function sinStock(q: string, usadas: Set<string>): Promise<Candidato | null> {
  if (!hayStock()) {
    if (!avisoSinClave) console.warn("  ⚠ Pixabay sin clave (secreto PIXABAY_API_KEY): las búsquedas de stock quedan sin foto");
    avisoSinClave = true;
  }
  // Tampoco con clave: "pharmacy shelves" en Commons trajo toallas higiénicas de marcas y "graph down" una gráfica de un
  // laminador (15-dic). Una búsqueda de stock sin resultado en el stock queda sin foto y la escena usa otra del guion.
  void q; void usadas;
  return null;
}

/** Foto vertical de Pexels, recortada por su CDN a 1080×1920 exactos (pantalla completa sin estirar). */
async function buscarPexels(q: string, usadas: Set<string>, semilla: string): Promise<Candidato | null> {
  const datos = await pedirPexels("v1/search", q);
  const vertical = (ph: any) => `${ph.src.original}?auto=compress&cs=tinysrgb&fit=crop&w=1080&h=1920`;
  const buenas = (datos?.photos ?? []).filter(
    (ph: any) => ph.height >= 1600 && ph.height > ph.width && !conPersonas(ph.alt) && !conPersonas(ph.url) && !usadas.has(vertical(ph)),
  );
  const ph = elegir(buenas, semilla + q) as any;
  if (!ph) return null;
  return {
    url: vertical(ph),
    credito: `Foto: ${ph.photographer} / Pexels`,
    licencia: "Pexels License",
    pagina: ph.url,
    ancho: 1080,
    alto: 1920,
  };
}

/**
 * Clip vertical de Pexels (5-60 s) en el archivo más cercano a 1080×1920 sin pasarse de 1920 de alto: los 4K pesan
 * 100+ MB y el render no los necesita. `url` es su póster (para portada y carrusel) y `video`, el mp4.
 */
async function buscarPexelsVideo(q: string, usadas: Set<string>, semilla: string): Promise<Candidato | null> {
  const datos = await pedirPexels("videos/search", q);
  const poster = (v: any) => `${String(v.image).split("?")[0]}?auto=compress&cs=tinysrgb&fit=crop&w=1080&h=1920`;
  const buenos = (datos?.videos ?? [])
    .filter((v: any) => v.image && v.duration >= 5 && v.duration <= 60 && !conPersonas(v.url) && !usadas.has(poster(v)))
    .map((v: any) => {
      const archivos = (v.video_files ?? []).filter(
        (f: any) => /mp4/.test(f.file_type ?? "") && f.height > f.width && f.height >= 1280 && f.height <= 1920 && f.link,
      );
      archivos.sort((a: any, b: any) => b.height - a.height);
      return { v, f: archivos[0] };
    })
    .filter((x: any) => x.f);
  const x = elegir(buenos, semilla + q) as any;
  if (!x) return null;
  return {
    url: poster(x.v),
    video: x.f.link,
    credito: `Video: ${x.v.user?.name ?? "Pexels"} / Pexels`,
    licencia: "Pexels License",
    pagina: x.v.url,
    ancho: x.f.width,
    alto: x.f.height,
  };
}

/**
 * Pixabay (15-dic): Pexels pausó las claves nuevas sin fecha de regreso, así que las búsquedas de stock (`pexels` y
 * `pexels-video`) caen aquí cuando no hay PEXELS_API_KEY. Gratis, 100 pedidos por minuto. Sus fotos llegan a 1280 px
 * por el lado largo (más grande exige cuenta aprobada); hay que descargarlas, no enlazarlas, y dar el crédito.
 */
async function pedirPixabay(ruta: "" | "videos/", q: string, extra: Record<string, string>): Promise<any | null> {
  const key = process.env.PIXABAY_API_KEY;
  if (!key) return null;
  const u = new URL(`https://pixabay.com/api/${ruta}`);
  Object.entries({ key, ...(q ? { q: q.slice(0, 100) } : {}), safesearch: "true", per_page: "30", ...extra }).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await pedir(u, {}, 3);
  if (!r.ok) throw new Error(`Pixabay ${r.status}`);
  return r.json();
}

/**
 * Pixabay ordena por popularidad y no exige todas las palabras: "industrial robot arm factory" trajo un puente viejo y
 * "biscuits cookies" un pastel (15-dic). Solo pasan resultados cuyas etiquetas comparten al menos una palabra de la
 * búsqueda, y se escoge entre los que más comparten.
 */
const PARADAS = new Set(["the", "and", "with", "for", "from", "close", "closeup", "view", "top", "shot", "background", "una", "los", "las", "del"]);
const palabras = (t = "") =>
  t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z]+/)
    .filter((w) => w.length >= 3 && !PARADAS.has(w))
    .map((w) => (w.endsWith("ies") ? w.slice(0, -3) + "y" : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w));
const coinciden = (q: string, tags: string) => {
  const t = new Set(palabras(tags));
  return [...new Set(palabras(q))].filter((w) => t.has(w)).length;
};
/**
 * Los que más palabras comparten con la búsqueda, en el orden de Pixabay. Con una sola palabra basta que coincida; con
 * dos o más, tienen que coincidir dos: con una sola, "bank vault door" trajo una catedral (por "door"), "colombian
 * peso bills" un tucán y "retirement savings jar" un frasco de miel (15-dic). Mejor sin foto que con una equivocada.
 */
const minimo = (q: string) => Math.min(2, new Set(palabras(q)).size);
const relevantes = <T,>(xs: T[], q: string, tags: (x: T) => string): T[] => {
  const con = xs.map((x) => ({ x, n: coinciden(q, tags(x)) })).filter((y) => y.n > 0 && y.n >= minimo(q));
  const max = Math.max(0, ...con.map((y) => y.n));
  return con.filter((y) => y.n === max).map((y) => y.x);
};

/** Foto de Pixabay: primero vertical (pantalla completa); si no hay, cualquiera (la horizontal se recorre con paneo). */
async function buscarPixabay(q: string, usadas: Set<string>, semilla: string): Promise<Candidato | null> {
  // "chicharrón de paquete #4756831": esa foto exacta, escogida viéndola con el buscador visual (pipeline/fotos.ts)
  const id = q.match(/#(\d{4,})\s*$/)?.[1];
  if (id) {
    const h = (await pedirPixabay("", "", { id }))?.hits?.[0];
    if (!h) return null;
    const k = Math.min(1, 1280 / Math.max(h.imageWidth, h.imageHeight));
    return { url: h.largeImageURL, credito: `Foto: ${h.user} / Pixabay`, licencia: "Pixabay Content License", pagina: h.pageURL, ancho: Math.round(h.imageWidth * k), alto: Math.round(h.imageHeight * k) };
  }
  for (const orientation of ["vertical", "all"]) {
    const datos = await pedirPixabay("", q, { image_type: "photo", orientation, min_width: "960" });
    const buenas = relevantes(
      (datos?.hits ?? []).filter(
        (h: any) => h.largeImageURL && !conPersonas(h.tags) && !conPersonas(h.pageURL) && !ajena(q, `${h.tags} ${h.pageURL}`) && !usadas.has(h.pageURL) && Math.max(h.imageWidth, h.imageHeight) >= 1280,
      ),
      q,
      (h: any) => h.tags,
    );
    const h = elegir(buenas, semilla + q) as any;
    if (!h) continue;
    const k = Math.min(1, 1280 / Math.max(h.imageWidth, h.imageHeight));
    return {
      url: h.largeImageURL,
      credito: `Foto: ${h.user} / Pixabay`,
      licencia: "Pixabay Content License",
      pagina: h.pageURL,
      ancho: Math.round(h.imageWidth * k),
      alto: Math.round(h.imageHeight * k),
    };
  }
  return null;
}

/**
 * Clip de Pixabay (5-60 s). Los verticales primero, en la versión más grande que no pase de 1920 de alto; si no hay
 * verticales, uno horizontal de 1920×1080 (el render lo recorta a pantalla completa). Nunca el 4K: pesa demasiado.
 */
async function buscarPixabayVideo(q: string, usadas: Set<string>, semilla: string): Promise<Candidato | null> {
  const datos = await pedirPixabay("videos/", q, { video_type: "film" });
  const versiones = (h: any) => ["large", "medium", "small"].map((t) => h.videos?.[t]).filter((v: any) => v?.url && v.size > 0 && v.size <= 80e6);
  const candidatos = (datos?.hits ?? [])
    .filter((h: any) => h.duration >= 5 && h.duration <= 60 && !conPersonas(h.tags) && !conPersonas(h.pageURL) && !ajena(q, `${h.tags} ${h.pageURL}`))
    .map((h: any) => {
      const vs = versiones(h);
      const vertical = vs.filter((v: any) => v.height > v.width && v.height >= 1280 && v.height <= 1920).sort((a: any, b: any) => b.height - a.height)[0];
      const horizontal = vs.filter((v: any) => v.width >= v.height && v.height === 1080).sort((a: any, b: any) => b.width - a.width)[0];
      return { h, v: vertical ?? horizontal, vertical: Boolean(vertical) };
    })
    .filter((x: any) => x.v && x.v.thumbnail && !usadas.has(x.h.pageURL) && coinciden(q, x.h.tags) >= minimo(q));
  const verticales = relevantes(candidatos.filter((x: any) => x.vertical), q, (x: any) => x.h.tags);
  const x = (elegir(verticales, semilla + q) ?? elegir(relevantes(candidatos, q, (x: any) => x.h.tags), semilla + q)) as any;
  if (!x) return null;
  return {
    url: x.v.thumbnail,
    video: x.v.url,
    credito: `Video: ${x.h.user} / Pixabay`,
    licencia: "Pixabay Content License",
    pagina: x.h.pageURL,
    ancho: x.v.width,
    alto: x.v.height,
  };
}

/** Banco de stock (John, 15-dic: "usemos Pixabay por defecto"): Pixabay primero; Pexels solo si hay su clave y Pixabay no trajo nada. */
const stockFoto = async (q: string, usadas: Set<string>, semilla: string) =>
  (await buscarPixabay(q, usadas, semilla)) ?? (await buscarPexels(q, usadas, semilla));
const stockVideo = async (q: string, usadas: Set<string>, semilla: string) =>
  (await buscarPixabayVideo(q, usadas, semilla)) ?? (await buscarPexelsVideo(q, usadas, semilla));
const esClip = (f?: string) => f === "pixabay-video" || f === "pexels-video";
const esStock = (f?: string) => f === "pixabay" || f === "pexels";

/** ¿La búsqueda es el nombre del archivo de Commons (sin "File:" ni extensión)? */
const esTituloExacto = (busqueda: string, pagina?: string) => {
  const m = pagina?.match(/\/wiki\/File:(.+)$/);
  if (!m) return false;
  const titulo = decodeURIComponent(m[1]).replace(/_/g, " ").replace(/\.[a-z0-9]+$/i, "");
  return titulo.toLowerCase() === busqueda.trim().toLowerCase();
};

const existe = (f: string) => access(f).then(() => true, () => false);
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** fetch con reintentos: Commons responde 429 si se le pide muy rápido. */
async function pedir(url: string | URL, init: RequestInit = {}, intentos = 5): Promise<Response> {
  const inicio = Date.now();
  for (let i = 0; ; i++) {
    const r = await fetch(url, { ...init, headers: { "User-Agent": UA, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(30_000) });
    // Commons limita por ráfagas. Se espera Retry-After pero nunca más de 20 s por intento ni 90 s en total por archivo:
    // con un Retry-After largo, una sola imagen llegó a frenar el job 12 minutos y el render se pasó del límite de 45.
    if ((r.status === 429 || r.status >= 500) && i < intentos - 1 && Date.now() - inicio < 90_000) {
      const ra = Number(r.headers.get("retry-after"));
      await esperar(Math.min(20_000, Number.isFinite(ra) && ra > 0 ? ra * 1000 : 2500 * 2 ** Math.min(i, 3)));
      continue;
    }
    return r;
  }
}

/**
 * Descarga una foto de Commons. Si la miniatura de 1280 sigue en 429 después de los reintentos, prueba la de 960
 * (otra caché) y luego el original: con varios renders en paralelo, la de 1280 se quedaba sin bajar y la escena
 * terminaba con una foto repetida.
 */
async function descargar(url: string): Promise<Response> {
  const variantes = [url];
  const m = url.match(/^(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons)\/thumb(\/[0-9a-f]\/[0-9a-f]{2}\/[^/]+)\/(\d+)px-[^/]+$/);
  if (m) {
    if (m[3] !== "960") variantes.push(url.replace(/\/\d+px-([^/]+)$/, "/960px-$1"));
    variantes.push(m[1] + m[2]);
  }
  let r!: Response;
  for (const v of variantes) {
    r = await pedir(v, {}, v === url ? 5 : 3);
    if (r.ok) return r;
  }
  return r;
}

export async function resolverImagenes(g: Guion, rehacer = false, guardar?: () => Promise<void>, vuelta = 0): Promise<Guion> {
  const dir = path.join(RAIZ, "public", "img", g.id);
  await mkdir(dir, { recursive: true });
  const usadas = new Set(g.escenas.flatMap((e) => e.imagenes.flatMap((i) => [i.url, i.pagina]).filter(Boolean) as string[]));
  // Búsqueda repetida en el guion (p. ej. el cierre vuelve a la foto del gancho): si no hay otra foto, se reusa la misma
  const yaResueltas = new Map<string, Imagen>();
  const pendientes: { i: number; j: number; img: Imagen; rel: string }[] = [];
  let ocupadas = 0; // búsquedas que Commons no contestó por estar ocupado (no es lo mismo que "no hay foto")
  if (vuelta) for (const im of g.escenas.flatMap((e) => e.imagenes)) if (im.archivo) { yaResueltas.set(im.busqueda, im); if (im.pagina) yaResueltas.set(`pagina:${im.pagina}`, im); }
  for (const [i, e] of g.escenas.entries()) {
    for (const [j, img] of e.imagenes.entries()) {
      const rel = `img/${g.id}/${i + 1}-${j + 1}.jpg`;
      if (!rehacer && img.archivo && (await existe(path.join(RAIZ, "public", img.archivo)))) continue;
      let videoPendiente: string | undefined; // el mp4 de un clip de Pexels, que se baja después de su póster
      try {
      if (rehacer || !img.url) {
        // Si la búsqueda es el título exacto de un archivo que ya salió en otra escena, se reusa ese archivo:
        // buscar "el siguiente resultado" de un título exacto trae fotos vecinas que no tienen nada que ver.
        // (vale también si ese archivo salió antes con otra búsqueda: "Banco Caja Social" → "Banco CS cc Rosetta Btá")
        const exacta = [...yaResueltas.values()].find((r) => r.archivo && esTituloExacto(img.busqueda, r.pagina));
        if (exacta) {
          Object.assign(img, { url: exacta.url, credito: exacta.credito, licencia: exacta.licencia, pagina: exacta.pagina, archivo: exacta.archivo, clip: exacta.clip, ancho: exacta.ancho, alto: exacta.alto });
          console.log(`  ${i + 1}.${j + 1} ${img.busqueda} → misma foto (título exacto)`);
          continue;
        }
        // Semilla por guion y posición: la misma búsqueda en otro video (u otra escena) escoge otra toma de Pexels.
        const semilla = `${g.id}#${i}.${j}`;
        const q = img.busqueda;
        const c =
          esClip(img.fuente)
            ? (await stockVideo(q, usadas, semilla)) ?? (await stockFoto(q, usadas, semilla)) ?? (await sinStock(q, usadas))
            : esStock(img.fuente)
              ? (await stockFoto(q, usadas, semilla)) ?? (await sinStock(q, usadas))
              : await buscarCommons(q, usadas); // sin caer al stock: "Interior de una Tienda D1 en Ábrego" en Pixabay trajo Ipanema (15-dic)
        const previa = yaResueltas.get(img.busqueda);
        if (!c && previa?.archivo) {
          Object.assign(img, { url: previa.url, credito: previa.credito, licencia: previa.licencia, pagina: previa.pagina, archivo: previa.archivo, clip: previa.clip, ancho: previa.ancho, alto: previa.alto });
          console.log(`  ${i + 1}.${j + 1} ${img.busqueda} → misma foto que antes`);
          continue;
        }
        if (!c) { console.warn(`  ⚠ escena ${i + 1}.${j + 1}: sin resultados para "${img.busqueda}"`); continue; }
        const { video, ...foto } = c;
        Object.assign(img, foto);
        img.clip = undefined;
        videoPendiente = video;
        usadas.add(c.url);
        usadas.add(c.pagina); // Pixabay cambia la URL de la imagen en cada pedido: la misma foto se reconoce por su página
      }
      const r = await descargar(img.url!);
      if (!r.ok) {
        console.warn(`  ⚠ escena ${i + 1}.${j + 1}: descarga ${r.status} (se reintenta al final)`);
        pendientes.push({ i, j, img, rel });
        continue;
      }
      await writeFile(path.join(RAIZ, "public", rel), Buffer.from(await r.arrayBuffer()));
      img.archivo = rel;
      // El clip de Pexels: si no baja, la escena queda con su póster (foto fija), nunca sin imagen.
      if (videoPendiente) {
        const relClip = rel.replace(/\.jpg$/, ".mp4");
        try {
          const rv = await pedir(videoPendiente, {}, 3);
          const peso = Number(rv.headers.get("content-length") ?? 0);
          if (rv.ok && peso <= 80e6) {
            await writeFile(path.join(RAIZ, "public", relClip), Buffer.from(await rv.arrayBuffer()));
            img.clip = relClip;
          } else console.warn(`  ⚠ escena ${i + 1}.${j + 1}: el clip no bajó (${rv.status}${peso ? `, ${Math.round(peso / 1e6)} MB` : ""}); queda el póster`);
        } catch (err) {
          console.warn(`  ⚠ escena ${i + 1}.${j + 1}: el clip no bajó (${(err as Error).message}); queda el póster`);
        }
      }
      yaResueltas.set(img.busqueda, img);
      if (img.pagina) yaResueltas.set(`pagina:${img.pagina}`, img); // para encontrarla por título exacto aunque otra búsqueda pise la clave
      console.log(`  ${i + 1}.${j + 1} ${img.busqueda} → ${img.pagina}${img.clip ? " (clip)" : ""}`);
      await guardar?.();
      await esperar(900);
      } catch (err) {
        console.warn(`  ⚠ escena ${i + 1}.${j + 1} (${img.busqueda}): ${(err as Error).message}`);
        if (/busy|ratelimit|maxlag|timeout|abort/i.test((err as Error).message)) ocupadas++;
      }
    }
  }
  // Commons ocupado un buen rato (28-dic: con ocho carruseles a la vez, varias portadas salieron sin foto): otra vuelta con pausa, solo por las que faltan.
  if (ocupadas && !rehacer && vuelta < 2 && process.uptime() < 720) {
    console.log(`  Commons estaba ocupado en ${ocupadas} búsquedas: se repiten en ${45 * (vuelta + 1)} segundos`);
    await esperar(45_000 * (vuelta + 1));
    return resolverImagenes(g, false, guardar, vuelta + 1);
  }
  // Segunda pasada para las fotos que no bajaron (429 de Commons): tras una pausa se reintenta LA MISMA foto, dos veces.
  // Si sigue fallando, la escena reusa una foto ya bajada de la misma búsqueda (o queda para el reemplazo con otra foto
  // del guion). Antes se probaba "el siguiente resultado" y con nombres como "El Corral" traía un pueblo de España
  // o una carnicería de México (24-nov): una foto repetida es mejor que una equivocada.
  if (pendientes.length) {
    await esperar(30_000);
    for (const { i, j, img, rel } of pendientes) {
      try {
        let r = await descargar(img.url!);
        if (!r.ok) { await esperar(45_000); r = await descargar(img.url!); }
        if (!r.ok) {
          const previa = yaResueltas.get(img.busqueda);
          if (previa?.archivo) {
            Object.assign(img, { url: previa.url, credito: previa.credito, licencia: previa.licencia, pagina: previa.pagina, archivo: previa.archivo, clip: previa.clip, ancho: previa.ancho, alto: previa.alto });
            console.log(`  ${i + 1}.${j + 1} ${img.busqueda} → misma foto que antes (no bajó la suya)`);
            continue;
          }
          console.warn(`  ⚠ escena ${i + 1}.${j + 1}: descarga ${r.status} también en el reintento`);
          continue;
        }
        await writeFile(path.join(RAIZ, "public", rel), Buffer.from(await r.arrayBuffer()));
        img.archivo = rel;
        console.log(`  ${i + 1}.${j + 1} ${img.busqueda} → ${img.pagina} (reintento)`);
        await guardar?.();
        await esperar(900);
      } catch (err) {
        console.warn(`  ⚠ escena ${i + 1}.${j + 1} (${img.busqueda}) en el reintento: ${(err as Error).message}`);
      }
    }
  }
  // Logo de la portada (SVG de Commons se descarga ya convertido a PNG)
  if (g.logo && (rehacer || !g.logo.archivo || !(await existe(path.join(RAIZ, "public", g.logo.archivo))))) {
    try {
      if (!g.logo.url) {
        const c = await buscarCommons(g.logo.busqueda, new Set(), true);
        if (c) Object.assign(g.logo, c);
      }
      if (g.logo.url) {
        let r = await pedir(g.logo.url);
        if (!r.ok) { await esperar(20_000); r = await descargar(g.logo.url); } // 429 de Commons: pausa y otra variante
        if (r.ok) {
          const rel = `img/${g.id}/logo.png`;
          await writeFile(path.join(RAIZ, "public", rel), Buffer.from(await r.arrayBuffer()));
          g.logo.archivo = rel;
          console.log(`  logo ${g.logo.busqueda} → ${g.logo.pagina ?? g.logo.url}`);
          await guardar?.();
        } else console.warn(`  ⚠ logo: descarga ${r.status}`);
      } else console.warn(`  ⚠ logo: sin resultados para "${g.logo.busqueda}"`);
    } catch (err) { console.warn(`  ⚠ logo: ${(err as Error).message}`); }
    // Sin archivo local, el render pediría el logo a Commons en vivo y un 429 tumba todo el video (El Corral, 24-nov):
    // mejor sin logo que sin video.
    if (!g.logo.archivo || !(await existe(path.join(RAIZ, "public", g.logo.archivo)))) {
      console.warn("  ⚠ logo: se omite (no se pudo descargar)");
      g.logo = undefined;
    }
  }
  return g;
}

if (require.main === module) {
  (async () => {
    const archivo = process.argv[2];
    const g = guionSchema.parse(JSON.parse(await readFile(archivo, "utf8")));
    const guardar = () => writeFile(archivo, JSON.stringify(g, null, 2) + "\n");
    await resolverImagenes(g, process.argv.includes("--rehacer"), guardar);
    await guardar();
    const faltan = g.escenas.flatMap((e, i) => e.imagenes.map((im, j) => (im.archivo ? null : `${i + 1}.${j + 1} "${im.busqueda}"`))).filter(Boolean);
    if (faltan.length) console.warn(`⚠ sin imagen: ${faltan.join(", ")}. Cambia la búsqueda o pega una url y vuelve a correr.`);
    console.log(`✓ imágenes resueltas en ${archivo}`);
  })().catch((e) => { console.error(e); process.exit(1); });
}
