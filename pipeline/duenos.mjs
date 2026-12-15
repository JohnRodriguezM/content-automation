/**
 * Dueños de cuentas que publican desde este repo. Los publicadores (publicar-meta.mjs y publicar-tiktok.mjs) leen el
 * dueño de la variable DUENO ("john" por defecto) y toman de aquí sus cuentas, su carpeta de Drive, su archivo de estado
 * y sus franjas. Así el mismo código publica para John y para Sebas sin que uno toque lo del otro.
 *
 * Cada dueño publica solo los guiones de temas/historial.json con su `narrador` (y su `categoria`, si la tiene fija).
 * Los archivos en Drive llevan el narrador en el nombre (<id>-<narrador>-<estilo>.mp4) y van en <carpeta>/<fecha>/.
 */
const env = (k) => (process.env[k] || "").trim();

// Franjas de calendario de Sebas (15-dic-2026: 7 por día, las mismas horas que John).
const FRANJAS_SEBAS = ["07:30", "10:30", "12:30", "13:30", "16:30", "19:30", "21:00"];

export const DUENOS = {
  john: {
    nombre: "John",
    narrador: "john",
    categoria: "marcas-colombia",
    carpeta: "JOHN",
    carpetasViejas: [],
    meta: {
      pagina: "1410419578829120", // Página "John - Marcas de Colombia"
      ig: "17841400545777008", // @johnjrodriguez09
      estado: "publicar/estado-john.json",
      inicio: "2026-12-02T13:00:00-05:00",
      secreto: "META_TOKEN",
    },
    zernio: {
      tiktok: env("ZERNIO_TIKTOK_ID") || "6b14a9272b679400eb148bc6", // @johnjrodriguez_
      youtube: env("ZERNIO_YOUTUBE_ID") || "6b14a9667892f7a2b48259aa", // johnrodriguez1433
      estado: "publicar/estado-tiktok.json",
      inicio: "2026-12-06",
      secreto: "ZERNIO_API_KEY_JOHN",
    },
  },
  sebas: {
    nombre: "Sebas",
    narrador: "sebas",
    categoria: null, // cualquier categoría con narrador "sebas"
    carpeta: "SEBAS",
    carpetasViejas: ["SEBASTIAN"], // antes del 15-dic el render subía ahí
    meta: {
      // Si están vacías, el publicador las busca con el token (Página "Sebastián Barrero" con @sebastianbarrero_).
      pagina: env("META_PAGE_ID"),
      ig: env("META_IG_ID"),
      estado: "publicar/estado-sebas-meta.json",
      inicio: env("INICIO_SEBAS") ? `${env("INICIO_SEBAS")}T00:00:00-05:00` : "2026-12-17T00:00:00-05:00",
      secreto: "META_TOKEN_SEBAS",
    },
    zernio: {
      // Si están vacías, el publicador las busca en la cuenta de Zernio de ZERNIO_API_KEY_SEBAS.
      tiktok: env("ZERNIO_TIKTOK_ID"),
      youtube: env("ZERNIO_YOUTUBE_ID"),
      estado: "publicar/estado-sebas-zernio.json",
      inicio: env("INICIO_SEBAS") || "2026-12-17",
      secreto: "ZERNIO_API_KEY_SEBAS",
    },
    franjas: FRANJAS_SEBAS,
  },
};

export const DUENO = (env("DUENO") || "john").toLowerCase();
export const D = DUENOS[DUENO];
if (!D) throw new Error(`DUENO desconocido: ${DUENO} (opciones: ${Object.keys(DUENOS).join(", ")})`);

/** ¿Esta entrada del historial es de este dueño? */
export const esDelDueno = (x) => x.narrador === D.narrador && (!D.categoria || x.categoria === D.categoria);

/** Carpetas de Drive donde buscar los archivos de una fecha, en orden. */
export const carpetasDe = (fecha) => [`${D.carpeta}/${fecha}`, ...D.carpetasViejas.map((c) => `${c}/${fecha}`), fecha];
