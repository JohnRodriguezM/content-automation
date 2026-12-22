/**
 * Qué plantilla le toca a cada guion de John desde el 22-dic-2026, y su música. Sin JSX: lo usan pipeline/producir.ts y
 * src/Impacto.tsx.
 *   Impacto (src/Impacto.tsx)  videos de marcas de John: portada en el cuadro 0, sin tarjeta final aparte
 *   IA v2   (src/IA2.tsx)      videos de IA de John: elenco de robots 3D sobre fondos de color
 * Los guiones de antes, los de Sebas y los de clientes siguen con su plantilla de siempre.
 */
import { random } from "remotion";
import type { Guion } from "./schema";

export const COLA_IMPACTO = 0.9; // segundos después de la última palabra
export const DESDE_IMPACTO = "2026-12-22";
export const DESDE_IA2 = "2026-12-21";

export const esImpacto = (g: Guion) => g.narrador === "john" && !g.marca && !g.plantilla && g.id >= DESDE_IMPACTO;
export const esIA2 = (g: Guion) => g.narrador === "john" && !g.marca && g.plantilla === "ia" && g.id >= DESDE_IA2;

/** Guerra de marcas: lo dice la serie de la portada. */
export const esGuerra = (g: Guion) => /guerra/i.test(g.portada?.serie ?? "");

/** Igualan el volumen percibido de cada pista (la de tensión es la referencia). */
export const GANANCIA: Record<string, number> = {
  "sonidos/musica-tension.mp3": 1, "sonidos/musica-energia.mp3": 0.38, "sonidos/musica-cine.mp3": 0.58, "sonidos/musica-juego.mp3": 0.53, "sonidos/musica-lujo.mp3": 0.53,
};
const uno = (semilla: string, xs: string[]) => `sonidos/musica-${xs[Math.floor(random(semilla) * xs.length)]}.mp3`;
/** Música del video: las rivalidades con energía; las demás rotan para que no suenen todas igual. */
export const musicaDe = (g: Guion) => (esGuerra(g) ? "sonidos/musica-energia.mp3" : uno(`musica-${g.id}`, ["tension", "juego", "cine", "tension"]));
/** IA: la de concurso (juguetona) casi siempre; si el video va de un riesgo, la de tensión. */
export const musicaIA = (g: Guion) => (g.escenas.some((e) => e.ia?.visual === "alerta") ? uno(`musica-${g.id}`, ["tension", "juego"]) : uno(`musica-${g.id}`, ["juego", "juego", "cine"]));
