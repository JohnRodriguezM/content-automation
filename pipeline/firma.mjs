/**
 * Firma "by Vuupy" al final de los videos de John (John, 28-dic: "que aparezca al final de los videos como una especie de by Vuupy").
 *
 * Se pone al publicar, encima del video ya terminado, en los últimos 2 segundos: el video no se alarga (los 3 s de logo sobre negro que
 * había antes bajaban el % que lo termina), no hay que volver a renderizar nada y el archivo de Drive queda limpio. Sirve igual para los de
 * marcas, los de IA, el Día y el archivo de Instagram. Si algo falla, el video sale sin firma: nunca frena una publicación.
 *
 * Qué redes: publicar/firma.json (las cuatro desde el 28-dic). En TikTok va sin la etiqueta "Contenido promocional", por decisión de John. La regla de allá
 * (support.tiktok.com, "Promoting a brand, product, or service") no hace excepción por tamaño: si TikTok marca un video, se apaga ahí.
 *
 * Muy discreta y solo al final (John, 28-dic: "debe salir solamente al final. No debe salir en ninguna otra parte"; "necesito que sea aun mas discreta la
 * marca"): del tamaño de un crédito, de un solo color, a media opacidad y siempre en la misma esquina, la del crédito de la foto. Nada de Vuupy en el texto,
 * la portada, los carruseles ni la voz.
 *
 * El logotipo (public/marca/vuupy/) está trazado de las tres publicaciones fijas de @get_vuupy; el "by" usa sus mismas letras. Dos versiones, hechas
 * por scripts/firma-logo.py: "clara" (blanca) para fondos oscuros o de color y "tinta" (oscura) para fondos claros.
 *
 * Uso: import { conFirma, firmar } from "./firma.mjs"   ·   node pipeline/firma.mjs <video.mp4> <salida.mp4>
 * ffmpeg: la variable FFMPEG (scripts/ffmpeg-firma.sh la deja puesta en GitHub) o el del sistema.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONFIG = (() => { try { return JSON.parse(readFileSync(path.join(RAIZ, "publicar/firma.json"), "utf8")); } catch { return {}; } })();
const FFMPEG = process.env.FFMPEG && existsSync(process.env.FFMPEG) ? process.env.FFMPEG : "ffmpeg";
const SEGUNDOS = 2; // los últimos: caen siempre dentro de la última escena
const W = 1080, H = 1920;
// El binario no recibe las claves del publicador
const ENV = { PATH: process.env.PATH, HOME: process.env.HOME };
const ff = (args, opciones = {}) => execFileSync(FFMPEG, ["-hide_banner", "-nostdin", ...args], { env: ENV, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64e6, timeout: 240e3, ...opciones });

/** ¿Esa red lleva firma? (publicar/firma.json; solo los videos de John) */
export const conFirma = (red) => CONFIG.activa === true && CONFIG.redes?.[red] === true && (process.env.DUENO || "john") === "john" && process.env.FIRMA !== "0";

/** Duración, tamaño, cuadros por segundo y rango de color, leídos de lo que imprime ffmpeg (el binario estático no trae ffprobe). */
function datos(video) {
  let t = "";
  try { ff(["-i", video]); } catch (e) { t = String(e.stderr || ""); }
  const d = t.match(/Duration: (\d+):(\d+):([\d.]+)/), v = t.match(/Video: [^\n]*?(\w*yuv\w+)(\(([^)]*)\))?[^\n]*?, (\d{3,4})x(\d{3,4})[^\n]*?([\d.]+) fps/);
  if (!d || !v) throw new Error("no se pudo leer el video");
  return { dur: +d[1] * 3600 + +d[2] * 60 + +d[3], pix: v[1], ancho: +v[4], alto: +v[5], fps: +v[6] };
}

/** Un cuadro cerca del final, en RGB: dice cuál versión cabe y dónde. */
function cuadroFinal(video, dur) {
  const b = ff(["-v", "error", "-ss", (dur - 0.3).toFixed(2), "-i", video, "-frames:v", "1", "-vf", `scale=${W}:${H}`, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);
  if (b.length < W * H * 3) throw new Error("no se pudo leer el último cuadro");
  return (x, y) => { const i = (y * W + x) * 3; return [b[i], b[i + 1], b[i + 2]]; };
}
const parte = (px, x0, x1, y0, y1, cumple) => { let n = 0, si = 0; for (let y = y0; y < y1; y += 3) for (let x = x0; x < x1; x += 3) { n++; if (cumple(px(x, y))) si++; } return si / n; };

/** Versión y centro (y): en la esquina de abajo a la izquierda, encima del crédito de la foto si lo hay; blanca u oscura según lo que haya detrás. */
const X = 56; // las letras empiezan en 66: más a la izquierda, un celular alto las corta (Instagram recorta ~48 px por lado)
export function lugar(px) {
  const luz = ([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b;
  const media = (x0, x1, y0, y1) => { let s = 0, n = 0; for (let y = y0; y < y1; y += 3) for (let x = x0; x < x1; x += 3) { s += luz(px(x, y)); n++; } return s / n; };
  // El Día cierra con John en pantalla partida: va en la esquina del panel amarillo, que es liso (abajo quedaba encima de la silla)
  if (parte(px, 60, 1020, 790, 880, ([r, g, b]) => r > 200 && g > 150 && b < 90) > 0.8) return { version: "tinta", y: 866 };
  // El crédito son letras claras: puntos más claros que el promedio de esa franja. Si se confunde con el fondo, la firma queda 40 px más arriba y no pasa nada.
  const m = media(44, 560, 1562, 1592), credito = parte(px, 44, 560, 1562, 1592, (c) => luz(c) > m + 16) > 0.02;
  const y = credito ? 1534 : 1574;
  return { version: media(X, X + 200, y - 20, y + 20) > 165 ? "tinta" : "clara", y };
}

/** Deja en `salida` el video con la firma en los últimos segundos. Devuelve qué versión usó. */
export function ponerFirma(video, salida) {
  const { dur, pix, ancho, alto } = datos(video);
  if (Math.abs(ancho / alto - W / H) > 0.01) throw new Error(`no es vertical 9:16 (${ancho}x${alto})`);
  const { version, y } = lugar(cuadroFinal(video, dur));
  const png = path.join(RAIZ, `public/marca/vuupy/firma-${version}.png`), k = ancho / W, t = Math.max(0, dur - SEGUNDOS).toFixed(3);
  // Rango y matriz de color iguales a los del video (Remotion entrega yuvj420p: rango completo, bt601): así la crema y el naranja salen exactos
  const rango = /^yuvj/.test(pix) ? "full" : "limited";
  const f = `[1:v]scale=iw*${k.toFixed(4)}:-1:out_color_matrix=bt601:out_range=${rango},format=yuva420p,fade=t=in:st=0:d=0.4:alpha=1,setpts=PTS+${t}/TB[f];`
    + `[0:v][f]overlay=x=${(X * k).toFixed(1)}:y=${(y * k).toFixed(1)}-h/2:eof_action=pass:enable='gte(t\\,${t})'[v]`;
  ff(["-v", "error", "-y", "-i", video, "-loop", "1", "-framerate", "30", "-t", String(SEGUNDOS + 0.5), "-i", png, "-filter_complex", f, "-map", "[v]", "-map", "0:a?",
    "-c:v", "libx264", "-preset", "fast", "-crf", "15", "-pix_fmt", pix, "-c:a", "copy", "-t", dur.toFixed(3), "-movflags", "+faststart", salida]);
  const r = datos(salida);
  if (Math.abs(r.dur - dur) > 0.15 || statSync(salida).size < statSync(video).size * 0.2) throw new Error(`salió raro (${r.dur} s de ${dur} s)`);
  return { version, y, dur };
}

const _hechos = new Map();
/** El video con firma si esa red la lleva; si algo falla, el de siempre. */
export function firmar(video, red, log = console.log) {
  if (!conFirma(red)) return video;
  if (_hechos.has(video)) return _hechos.get(video);
  let sal = video;
  try {
    const s = video.replace(/\.mp4$/, ".firma.mp4"), t0 = Date.now(), r = ponerFirma(video, s);
    log(`  firma "by Vuupy": ${r.version} (${Math.round((Date.now() - t0) / 1000)} s)`);
    sal = s;
  } catch (e) { log(`  ⚠ sale sin la firma "by Vuupy": ${String(e.stderr || e.message).split("\n")[0].slice(0, 160)}`); }
  _hechos.set(video, sal);
  return sal;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , a, b] = process.argv;
  if (!a || !b) { console.error("uso: node pipeline/firma.mjs <video.mp4> <salida.mp4>"); process.exit(1); }
  console.log(JSON.stringify(ponerFirma(a, b)));
}
