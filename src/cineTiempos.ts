/**
 * Tiempos de la plantilla cine, sin nada de React: los usan el video (src/Cine.tsx) y el que manda a hacer las tomas (pipeline/cine.ts).
 */
import type { Guion, Palabra, Timing, TomaCine } from "./schema";

export const FPS_CINE = 24;
export const COLA_CINE = 0.55; // segundos después de la última palabra: termina seco y empalma con el comienzo
export const ANTES = 0.08; // la imagen cambia un pelo antes que la palabra

export type Seg = { toma: TomaCine; esc: number; from: number; dur: number; sigue?: boolean };

export const llave = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
/** Segundo en que se dice `al` dentro de unas palabras ("sigue#2" = la segunda vez). */
export const cuando = (ws: Palabra[], al: string) => {
  const [w, n] = al.split("#");
  return ws.filter((p) => llave(p.texto) === llave(w))[Number(n ?? 1) - 1]?.inicio ?? null;
};
/** Un momento escrito como número (segundos desde que entra la toma) o como "@palabra±s" (cuando se dice esa palabra). */
export const momento = (v: number | string | undefined, ws: Palabra[], ini: number) => {
  const m = typeof v === "string" ? v.match(/^@(.+?)([+-]\d*\.?\d+)?$/) : null;
  return m ? Math.max(0, (cuando(ws, m[1]) ?? ini) - ini + Number(m[2] ?? 0)) : Number(v ?? 0);
};
export const palabrasDe = (t: Timing, i: number) => t.palabras.filter((p) => p.inicio >= t.escenas[i].inicio - 0.01 && p.inicio < t.escenas[i].fin - 0.001);

/** Qué toma va en cada momento (en cuadros). Un acercamiento es un segmento aparte que `sigue` la misma toma. */
export const segmentos = (g: Guion, timing: Timing, fps: number, total: number): Seg[] => {
  const out: Seg[] = [];
  g.escenas.forEach((e, i) => {
    const ws = palabrasDe(timing, i);
    (e.cine?.tomas ?? []).forEach((t, k) => {
      const dicho = t.al ? cuando(ws, t.al) : null;
      if (t.al && dicho === null) console.warn(`cine: escena ${i + 1}, no encuentro la palabra "${t.al}"`);
      const t0 = !out.length ? 0 : (dicho ?? ws[0]?.inicio ?? timing.escenas[i].inicio) - ANTES;
      const u = out[out.length - 1];
      const sigue = Boolean(u && u.toma.id === t.id && t.desde === undefined && !t.entra);
      if (sigue && !t.zoom) return; // la misma toma sigue de una frase a la otra
      out.push({ toma: sigue ? { ...u!.toma, sonidos: undefined, sello: undefined, ...t, entra: undefined } : t, esc: i, from: Math.max(0, Math.round(t0 * fps)), dur: 0, sigue });
      if (k > 0 && dicho === null && out.length > 1) out[out.length - 1].from = Math.max(out[out.length - 2].from + 12, out[out.length - 1].from);
    });
  });
  out.forEach((s, k) => { s.dur = (out[k + 1]?.from ?? total) - s.from; });
  return out.filter((s) => s.dur > 0);
};
