/**
 * Dueños de cuentas que publican desde este repo. Cada dueño tiene su configuración en duenos/<dueño>/config.json
 * (cuentas, carpeta de Drive, archivos de estado, franjas, fecha de inicio). Los publicadores (publicar-meta.mjs y
 * publicar-tiktok.mjs) leen el dueño de la variable DUENO ("john" por defecto) y toman de ahí todo lo suyo. Así el
 * mismo código publica para John y para Sebas sin que uno toque lo del otro.
 *
 * Cada dueño publica solo los guiones de temas/historial.json con su `narrador` (y de sus `categorias`, si las tiene fijas:
 * John publica "marcas-colombia" e "ia"; antes del 22-dic solo estaba la primera y los videos de IA nunca se programaban en
 * TikTok ni en YouTube, aunque sí salían en Instagram).
 * Los archivos en Drive llevan el narrador en el nombre (<id>-<narrador>-<estilo>.mp4) y van en <carpeta>/<fecha>/.
 *
 * Variables de entorno que mandan sobre el JSON (las pone el workflow desde las variables de GitHub):
 *   META_PAGE_ID, META_IG_ID, ZERNIO_TIKTOK_ID, ZERNIO_YOUTUBE_ID: IDs de cuentas.
 *   INICIO_<DUEÑO> (AAAA-MM-DD): primer día que publica ese dueño.
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const env = (k) => (process.env[k] || "").trim();

function leer(dueno) {
  const archivo = path.join(RAIZ, "duenos", dueno, "config.json");
  if (!existsSync(archivo)) return null;
  const c = JSON.parse(readFileSync(archivo, "utf8"));
  for (const k of ["nombre", "narrador", "drive", "meta", "zernio"]) if (!c[k]) throw new Error(`${archivo}: falta "${k}"`);
  const inicio = env(`INICIO_${dueno.toUpperCase()}`);
  const fecha = (f) => (/^\d{4}-\d{2}-\d{2}$/.test(f) ? `${f}T00:00:00-05:00` : f);
  return {
    nombre: c.nombre,
    narrador: c.narrador,
    categorias: c.categorias ?? (c.categoria ? [c.categoria] : null),
    carpeta: c.drive.carpeta,
    carpetasViejas: c.drive.carpetasViejas || [],
    franjas: c.franjas || null,
    carruseles: c.carruseles || null,
    etiquetaIA: c.etiquetaIA || "",
    meta: {
      secreto: c.meta.secreto,
      pagina: env("META_PAGE_ID") || c.meta.pagina || "",
      ig: env("META_IG_ID") || c.meta.instagram || "",
      estado: c.meta.estado,
      inicio: fecha(inicio || c.meta.inicio),
    },
    zernio: {
      secreto: c.zernio.secreto,
      tiktok: env("ZERNIO_TIKTOK_ID") || c.zernio.tiktok || "",
      youtube: env("ZERNIO_YOUTUBE_ID") || c.zernio.youtube || "",
      estado: c.zernio.estado,
      inicio: (inicio || c.zernio.inicio).slice(0, 10),
    },
  };
}

export const DUENO = (env("DUENO") || "john").toLowerCase();
export const D = leer(DUENO);
if (!D) {
  const hay = readdirSync(path.join(RAIZ, "duenos")).filter((d) => existsSync(path.join(RAIZ, "duenos", d, "config.json")));
  throw new Error(`DUENO desconocido: ${DUENO} (opciones: ${hay.join(", ")})`);
}

/** ¿Esta entrada del historial es de este dueño? */
export const esDelDueno = (x) => x.narrador === D.narrador && (!D.categorias || D.categorias.includes(x.categoria));

/** ¿Esta entrada del historial sale ese día? Normalmente el día de su id; "publicarEl" (AAAA-MM-DD) la pasa a otro día
 * (p. ej. un video ya renderizado que se reprograma). */
export const esDelDia = (x, fecha) => (x.publicarEl || x.id.slice(0, 10)) === fecha;

/** ¿Esta entrada va a esa red? "soloEn" (["tiktok","youtube"]) sirve para sacar en unas redes lo que ya salió en las otras. */
export const vaEn = (x, red) => !Array.isArray(x.soloEn) || x.soloEn.includes(red);

/**
 * ¿El video de esa red lleva la etiqueta de contenido hecho con IA? (22-dic) Desde el 2-dic-2026 Instagram y Facebook no
 * recomiendan a gente nueva el video o audio realista hecho con IA que no la lleve, y si se repite, a toda la cuenta; TikTok
 * también la exige. La voz de los videos es un clon. Se enciende por dueño en duenos/<dueño>/config.json ("etiquetaIA": "todas",
 * o las redes: "ig,fb,tiktok"); la variable del repo ETIQUETA_IA, si trae algo, manda ("no" = apagada).
 */
export const etiquetaIA = (red) => {
  const v = (env("ETIQUETA_IA") || D.etiquetaIA || "").toLowerCase().split(/[\s,]+/);
  return v.includes("todas") || v.includes("1") || v.includes(red);
};

/** Carpetas de Drive donde buscar los archivos de una fecha, en orden. */
export const carpetasDe = (fecha) => [`${D.carpeta}/${fecha}`, ...D.carpetasViejas.map((c) => `${c}/${fecha}`), fecha];
