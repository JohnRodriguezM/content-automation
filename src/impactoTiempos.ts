/**
 * Tiempos de las plantillas impacto e IA, sin nada de React: los usan los videos (src/Impacto.tsx, src/IA2.tsx) y el que manda a hacer las
 * escenas de cine (pipeline/cine.ts).
 *
 * Punto medio (John, 23-dic: "vamos de una vez con ese punto medio"): los videos de marcas siguen como el 22-dic (portada, fotos reales,
 * texto grande, pistas y respuesta) y las escenas de cine van solo donde se decide el video: el gancho, después de la portada, y la
 * respuesta. En los de IA (plantilla "ia") es igual, y el título del gancho va encima de la escena de cine desde el cuadro 0. En el guion es
 * el campo `cine` de esas escenas; si la escena de cine no está lista, sale lo de siempre.
 */
import { ANTES, cuando, palabrasDe, type Seg } from "./cineTiempos";
import type { Guion, Palabra, Timing } from "./schema";

export const FPS_IMPACTO = 30;
export const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]/gu, "");
/** Primera palabra con peso de una `respuesta`. */
export const primera = (t: string) => t.split(/\s+/).map(norm).filter((w) => w.length > 2 || /\d/.test(w))[0] ?? norm(t);

/** Revelaciones: en qué cuadro se dice cada `respuesta` (la primera vez, después de la mitad del guion). */
export const revelaciones = (g: Guion, timing: Timing, fps: number) => {
  const out: { esc: number; f: number; texto: string }[] = [];
  const desde = Math.floor(g.escenas.length / 2) - 1;
  const plano = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  for (const r of g.respuesta ?? []) {
    const clave = primera(r);
    // La escena que dice la respuesta completa manda: "Uber tiene un pedazo de DiDi" no se confunde con otra mención de Uber
    const suya = g.escenas.findIndex((e, i) => i >= desde && plano(e.narracion).includes(plano(r)));
    const p = timing.palabras.find((w) => {
      const esc = timing.escenas.findIndex((e) => w.inicio >= e.inicio - 0.02 && w.inicio < e.fin);
      return (suya >= 0 ? esc === suya : esc >= desde) && norm(w.texto).startsWith(clave);
    });
    if (!p) continue;
    const esc = timing.escenas.findIndex((e) => p.inicio >= e.inicio - 0.02 && p.inicio < e.fin);
    if (esc < 0 || esc === g.escenas.length - 1 || out.some((x) => x.esc === esc)) continue;
    out.push({ esc, f: Math.max(0, Math.round(p.inicio * fps) - 3), texto: r });
  }
  return out.sort((a, b) => a.f - b.f);
};

/** Cuadro en que empieza cada escena (la imagen se adelanta un pelo a la voz). */
export const iniDe = (timing: Timing, fps: number, i: number) => (i === 0 ? 0 : Math.max(0, Math.round(timing.escenas[i].inicio * fps) - 3));
/** La portada se queda ~1,1 s (con cara ya se vio en la pantalla partida: entra directo a la historia). */
export const finPortada = (fin0: number, fps: number, conCara: boolean) => (conCara ? 0 : Math.min(Math.round(1.15 * fps), Math.round(fin0 * 0.45)));
/** Cuadro en que se destapa la respuesta y cuánto se queda. */
export const destape = (f: number, a: number, b: number, fps: number, segundos = 1.7) => {
  const f0 = Math.min(Math.max(f, a), b - Math.round(0.9 * fps));
  return { f0, largo: Math.min(Math.round(segundos * fps), b - f0) };
};

/**
 * Ráfaga del gancho: qué fotos van y en qué tramo, desde que termina la portada (`a`) hasta el final de la escena (`b`), en cuadros. Un corte cada
 * ~0,75 s: primero las suyas y después un adelanto de las pistas; el último tramo cierra con el "?". Una foto con `al` abre su propio tramo
 * cuando se dice esa palabra (30-dic: en Clic, "buses" caía sobre un avión) y las demás se reparten alrededor. Sin ningún `al` queda igual que antes.
 */
export const rafagaGancho = <T extends { al?: string }>(propias: T[], adelanto: T[], ws: Palabra[], a: number, b: number, fps: number): { a: number; b: number; fotos: T[] }[] => {
  const corto = Math.round(0.55 * fps), cola = Math.round(1.3 * fps), sobran = [...adelanto];
  const tramos: { a: number; fotos: T[] }[] = [{ a, fotos: [] }];
  for (const x of propias) {
    const u = tramos[tramos.length - 1], s = x.al ? cuando(ws, x.al) : null, c = s === null ? null : Math.round(s * fps) - 3;
    if (c !== null && c >= u.a + corto && c <= b - cola) tramos.push({ a: c, fotos: [x] });
    else u.fotos.push(x); // muy pegada a la portada, a la anterior o al "?": va en su turno
  }
  const out: { a: number; b: number; fotos: T[] }[] = [];
  let desde = a;
  tramos.forEach((t, k) => {
    const ultimo = k === tramos.length - 1, hasta = ultimo ? b : tramos[k + 1].a;
    const caben = (hasta - desde) / (0.75 * fps); // la que entra con su palabra se queda un poco más: solo se le mete otra detrás si caben enteras
    const huecos = Math.max(1, (k ? Math.floor(caben) : Math.round(caben)) - (ultimo ? 1 : 0)), fotos = t.fotos.slice(0, huecos);
    while (fotos.length < huecos && sobran.length) fotos.push(sobran.shift()!);
    if (!fotos.length && !ultimo) return; // nada para este tramo: la foto que sigue entra antes
    out.push({ a: desde, b: hasta, fotos });
    desde = hasta;
  });
  return out;
};

export type VentanaCine = { esc: number; a: number; b: number; f0?: number };
/** Entre qué cuadros va el cine de cada escena que lo trae. Gancho: de la portada al "?". Respuesta: hasta que se lee. Otra: la primera parte. */
export const ventanasCine = (g: Guion, timing: Timing, fps: number, total: number, conCara: boolean): VentanaCine[] => {
  const n = g.escenas.length, ini = (i: number) => iniDe(timing, fps, i), fin = (i: number) => (i < n - 1 ? ini(i + 1) : total), rev = revelaciones(g, timing, fps);
  return g.escenas.flatMap((e, i): VentanaCine[] => {
    if (!e.cine?.tomas.length || i === n - 1) return [];
    const b = fin(i), entra = e.cine.al ? cuando(palabrasDe(timing, i), e.cine.al) : null, a = Math.max(ini(i), entra === null ? 0 : Math.round(entra * fps) - 3);
    const r = rev.find((x) => x.esc === i), dicho = e.cine.cartel?.al ? cuando(palabrasDe(timing, i), e.cine.cartel.al) : null; // el cartel puede caer en otra palabra
    const fr = dicho !== null ? Math.round(dicho * fps) - 3 : r?.f;
    if (g.plantilla === "ia") return [{ esc: i, a, b, ...(r && e.cine.cartel ? { f0: destape(fr!, a, b, fps).f0 } : {}) }];
    if (i === 0) {
      const p = finPortada(b, fps, conCara), pregunta = [...palabrasDe(timing, 0)].reverse().find((w) => w.texto.includes("¿"));
      const q = Math.min(b - Math.round(0.7 * fps), Math.max(b - Math.round(1.25 * fps), pregunta ? Math.round(pregunta.inicio * fps) - 3 : 0));
      return [{ esc: 0, a: p, b: Math.max(p + Math.round(0.8 * fps), q) }];
    }
    const nm = e.motion?.length ?? 0, quedan = Math.max(0, e.imagenes.length - 1) + Math.max(0, nm - (e.cine.al ? 1 : 0)) > 0; // con `al`, el primer dato va antes del cine
    if (r) {
      const { f0, largo } = destape(fr!, a, b, fps, e.cine.cartel?.dura ?? 1.7);
      return [{ esc: i, a, b: quedan && f0 + largo < b - Math.round(0.6 * fps) ? f0 + largo : b, f0 }];
    }
    return [{ esc: i, a, b: quedan && b - a > 2.4 * fps ? a + Math.round((b - a) * 0.6) : b }];
  });
};

/** Segundo de la toma en que se prende cada valla: en la respuesta, la luz cae justo cuando entra el cartel con el nombre. */
export const GOLPE: Record<string, number> = { valla: 1.28, "valla-larga": 1.28, "valla-parpadea": 2.1 };

/** El sonido de cada escena de cine (nombre, volumen y segundo de la toma): en el punto medio solo se escribe `sonidos` para cambiarlo. */
const SONIDOS: [RegExp, [string, number, number][]][] = [
  [/^valla-parpadea/, [["cine-neon", 0.45, 0], ["cine-neon", 0.45, 1.35]]], [/^valla/, [["cine-enchufe", 0.9, 1.18], ["cine-neon", 0.3, 1.2]]],
  [/^duelo-jumbo/, [["cine-carrito", 0.45, 0.6], ["cine-metal", 0.9, 1.72], ["cine-golpe", 0.5, 1.72]]], [/^duelo|^gondola/, [["cine-carrito", 0.4, 0]]],
  [/^monedas-caen/, [["cine-monedas", 0.6, 0.5]]], [/^monedas/, [["cine-monedas", 0.4, 0.3]]], [/^balanza/, [["cine-balanza", 0.55, 0.1]]],
  [/^persiana/, [["cine-persiana", 0.45, 0]]], [/^tiendas/, [["cine-persianas", 0.5, 0]]], [/^tablero/, [["cine-paletas", 0.6, 0]]], [/^foto-mesa/, [["cine-foto", 0.8, 0.52]]],
  [/^vaso/, [["cine-servir", 0.6, 0]]], [/^lab-limon/, [["cine-gotas", 0.7, 0.3]]], [/^lab/, [["cine-mezcla", 0.6, 0]]], [/^costura/, [["cine-costura", 0.5, 0]]],
  [/^bus/, [["cine-bus", 0.55, 0], ["cine-lluvia", 0.3, 0]]], [/^tren/, [["cine-tren", 0.42, 0]]], [/^tierra|^red-|^neuronal/, [["cine-espacio", 0.22, 0]]],
  [/^robot-retrato/, [["cine-servo", 0.4, 0.4]]], [/^retrato-duda/, [["cine-servo", 0.3, 0.1], ["cine-servo", 0.28, 0.95]]], [/^celular-chat/, [["cine-encendido", 0.16, 0.1], ["ping", 0.8, 1.5]]],
  [/^fondo-del-mar|^cables/, [["cine-espacio", 0.2, 0], ["cine-datos", 0.18, 0]]], [/^datacenter/, [["cine-servidores", 0.4, 0]]], [/^chip/, [["cine-encendido", 0.3, 0]]], [/^agentes/, [["cine-oficina", 0.5, 0]]],
];
const sonidosDe = (t: Seg["toma"]) => (SONIDOS.find(([r]) => r.test(t.id))?.[1] ?? []).map(([n, v, en]) => ({ n, v, en: en - (t.desde ?? 0) })).filter((x) => x.en > -0.2).map((x) => ({ ...x, en: Math.max(0, x.en) }));

/** Las tomas de cine de un guion de impacto, en cuadros del video (sin contar la apertura con cara). */
export const segmentosImpacto = (g: Guion, timing: Timing, fps: number, total: number, conCara: boolean): Seg[] =>
  ventanasCine(g, timing, fps, total, conCara).flatMap(({ esc, a, b, f0 }) => {
    const ws = palabrasDe(timing, esc), out: Seg[] = [];
    g.escenas[esc].cine!.tomas.forEach((t, k) => {
      const dicho = t.al ? cuando(ws, t.al) : null;
      if (t.al && dicho === null) console.warn(`cine: escena ${esc + 1}, no encuentro la palabra "${t.al}"`);
      const from = k === 0 ? a : Math.max((out[out.length - 1]?.from ?? a) + Math.round(0.4 * fps), dicho === null ? 0 : Math.round((dicho - ANTES) * fps));
      if (from >= b - Math.round(0.4 * fps) && k > 0) return; // ya no cabe
      const u = out[out.length - 1], sigue = Boolean(u && u.toma.id === t.id && t.desde === undefined && !t.entra);
      if (sigue && !t.zoom) return;
      out.push({ toma: sigue ? { ...u!.toma, sonidos: undefined, sello: undefined, ...t, entra: undefined } : { ...t, sonidos: t.sonidos ?? sonidosDe(t) }, esc, from, dur: 0, sigue });
    });
    out.forEach((s, k) => { s.dur = (out[k + 1]?.from ?? b) - s.from; });
    // La valla: apagada hasta el nombre (se recorta o va más lenta) y prendida desde ahí
    const k = f0 === undefined ? -1 : out.findIndex((s) => f0 > s.from + 2 && f0 < s.from + s.dur && GOLPE[s.toma.id] && s.toma.desde === undefined && !s.sigue);
    if (k >= 0) {
      const s = out[k], golpe = GOLPE[s.toma.id], dt = (f0! - s.from) / fps;
      out.splice(k, 1,
        { ...s, dur: f0! - s.from, toma: { ...s.toma, ...(s.toma.id === "valla-parpadea" ? {} : { vivo: undefined }), desde: Math.max(0, golpe - dt), vel: Math.min(1, golpe / dt), sonidos: s.toma.sonidos?.map((x) => (typeof x.en === "number" ? { ...x, en: Math.max(0, dt + x.en - golpe) } : x)) } },
        { ...s, from: f0!, dur: s.from + s.dur - f0!, toma: { ...s.toma, desde: golpe, sonidos: undefined, entra: undefined } });
    }
    return out;
  });
/** ¿Trae escenas de cine y es de la plantilla impacto? */
export const conAcentosCine = (g: Guion) => g.plantilla !== "cine" && g.escenas.some((e) => e.cine?.tomas.length);
