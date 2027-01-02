/**
 * Tomas de un guion de cine: cuáles usa, cuáles ya están hechas y cuáles hay que mandar a renderizar (lo usa producir-cine.yml).
 *
 *   npx tsx pipeline/cine.ts plan guiones/<id>.json out/<id>.timing.json [carpeta con lo que hay en Drive]
 *     → out/cine/plan.json     lo que hay que renderizar, listo para blender/cine/plan.py (con la duración y los "@palabra" resueltos)
 *     → out/cine/tomas.txt     todas las tomas del video
 *
 *   npx tsx pipeline/cine.ts sustituir out/<id>-john.props.json out/cine/plan.json <carpeta con lo de Drive>
 *     → cambia en las props cada toma que no alcanzó a hacerse por una de la biblioteca (si_falta, o la que más se le parece), para que el
 *       video salga a su hora aunque el Mac haya estado apagado
 *
 * La biblioteca (blender/cine/plan.json) sirve para cualquier video. Una toma con `haz` es de este video: sus tiempos salen de la voz, así
 * que si el texto cambia se vuelve a hacer; si no cambia nada, se reutiliza (se compara con <toma>.plan.json, que se guarda al lado).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { COLA_CINE, FPS_CINE, cuando, llave, segmentos, type Seg } from "../src/cineTiempos";
import { guionSchema, type Guion, type Timing, type TomaCine } from "../src/schema";
import { FPS_IMPACTO, conAcentosCine, segmentosImpacto } from "../src/impactoTiempos";
import { COLA_IMPACTO } from "../src/plantillas";
import { huella } from "./cola-cine.mjs";
import { DIA_NUEVO } from "./agenda.mjs";

const RAIZ = path.resolve(__dirname, "..");
const AQ = path.join(RAIZ, "blender/cine");
export type Plan = Record<string, { toma: string; dur?: number; p: Record<string, unknown>; fotos?: number[] }>;
export const biblioteca = (): Plan => JSON.parse(readFileSync(path.join(AQ, "plan.json"), "utf8"));
export const existeToma = (t: string) => existsSync(path.join(AQ, "tomas", `${t}.py`));

const MARGEN = 0.12; // segundos de más al final de cada toma
const r2 = (x: number) => Math.round(x * 100) / 100;

/** Las tomas del guion en su línea de tiempo: todo el video (plantilla cine) o solo el gancho y la respuesta (punto medio, src/impactoTiempos.ts). */
const segsDe = (g: Guion, timing: Timing): { fps: number; segs: Seg[] } => {
  if (!conAcentosCine(g)) return { fps: FPS_CINE, segs: segmentos(g, timing, FPS_CINE, Math.ceil((timing.duracion + COLA_CINE) * FPS_CINE)) };
  return { fps: FPS_IMPACTO, segs: segmentosImpacto(g, timing, FPS_IMPACTO, Math.ceil((timing.duracion + COLA_IMPACTO) * FPS_IMPACTO), Boolean((g.dia && g.dia.n < DIA_NUEVO) || g.cara)) };
};

/** Segundos que necesita cada toma de este guion, contando desde dónde arranca y sus acercamientos. */
export const medidas = (g: Guion, timing: Timing) => {
  const { fps, segs } = segsDe(g, timing);
  const out: Record<string, { dur: number; usos: { ini: number; fin: number; off: number; seg: Seg }[] }> = {};
  for (let k = 0; k < segs.length; k++) {
    const s = segs[k]; if (s.sigue) continue;
    let b = k; while (segs[b + 1]?.sigue) b++;
    const ini = s.from / fps, fin = (segs[b].from + segs[b].dur) / fps, off = s.toma.desde ?? 0, x = (out[s.toma.id] ??= { dur: 0, usos: [] });
    x.dur = Math.max(x.dur, off + fin - ini + MARGEN); x.usos.push({ ini, fin, off, seg: s });
  }
  return out;
};

/** "@firmó-0.1" → segundo de la toma en que se dice esa palabra (menos 0,1). */
const resuelve = (v: unknown, donde: string, ws: Timing["palabras"], ini: number, off: number): unknown => {
  if (Array.isArray(v)) return v.map((x) => resuelve(x, donde, ws, ini, off));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resuelve(x, `${donde}.${k}`, ws, ini, off)]));
  if (typeof v !== "string" || !v.startsWith("@")) return v;
  const m = v.match(/^@(.+?)([+-]\d*\.?\d+)?$/)!, t = cuando(ws, m[1]);
  if (t === null) throw new Error(`${donde}: "${v}" no se dice mientras está la toma (se dice: ${ws.map((p) => p.texto).join(" ")})`);
  return r2(Math.max(0, t - ini + off + Number(m[2] ?? 0)));
};

export const planDe = (g: Guion, timing: Timing): { plan: Plan; ids: string[] } => {
  const B = biblioteca(), M = medidas(g, timing), plan: Plan = {}, hechas = new Map(g.escenas.flatMap((e) => (e.cine?.tomas ?? []).filter((t) => t.haz).map((t) => [t.id, t.haz!] as const)));
  for (const [id, x] of Object.entries(M)) {
    const h = hechas.get(id);
    if (!h) { if (!B[id]) throw new Error(`la toma "${id}" no está en blender/cine/plan.json ni trae "haz"`); plan[id] = B[id]; continue; }
    if (B[id]) throw new Error(`"${id}" ya es de la biblioteca: ponle otro nombre a la toma de este video`);
    if (!existeToma(h.toma)) throw new Error(`"${id}": no existe blender/cine/tomas/${h.toma}.py`);
    const u = x.usos[0], ws = timing.palabras.filter((p) => p.inicio >= u.ini - 0.2 && p.inicio < u.fin);
    plan[id] = { toma: h.toma, dur: r2(x.dur), p: resuelve(h.p, id, ws, u.ini, u.off) as Record<string, unknown> };
  }
  return { plan, ids: Object.keys(M) };
};

/** Con qué se reemplaza cada tipo de toma, en orden: la primera que ya esté en Drive. */
const PARECIDAS: Record<string, string[]> = {
  contrato: ["contrato-vendido", "tierra", "monedas-dos"], tablero: ["monedas-dos", "monedas-triple", "balanza"], monedas: ["monedas-dos", "monedas-triple", "monedas-caen-2"], persiana: ["persiana-abre", "persiana-cierra", "gondola-pasillo"],
  liquido: ["vaso-naranja", "vaso-agua", "gondola-pasillo"], costura: ["costura-flores", "costura-lisa"], vehiculo: ["bus-noche", "tren-tunel", "valla"], tiendas: ["tiendas-abren", "persiana-abre", "gondola-pasillo"], tablon: ["foto-mesa", "valla"], foto_mesa: ["foto-mesa", "foto-mesa-2", "valla"], cuchara: ["vaso-agua", "gota-ajonjoli"], robot_bebe: ["robot-retrato"],
  letras: ["duelo-carritos", "gondola-pasillo", "tierra"], tierra: ["tierra", "cables"], duelo: ["duelo-carritos", "duelo-jumbo-alkosto"], balanza: ["balanza", "monedas-dos"], fabrica: ["fabrica", "gondola-pasillo"], gondola: ["gondola-pasillo", "gondola-precio"],
  chip: ["chip-die", "chip-oro"], neuronal: ["neuronal-aprende", "red-dentro", "neuronal"], pantallas: ["muro-palabras", "celular-chat"], robot_retrato: ["robot-retrato", "retrato-duda"], valla: ["valla", "valla-parpadea"],
};
const CUALQUIERA = { ia: ["tierra", "datacenter-pulso", "robot-retrato", "muro-palabras"], marcas: ["foto-mesa", "tierra", "gondola-pasillo", "monedas-dos", "tierra-seis-paises", "monedas-triple", "valla"] }; // un robot no va en la historia de una marca
/** Lo vivo solo se puede pegar donde la toma lo espera: la foto en una valla, el chat en el celular, las palabras en una pantalla. */
const PEGA: Record<string, RegExp> = { foto: /^(valla|foto)/, chat: /^(celular|telefono)/, palabras: /^(muro|monitor)/, lineas: /^(muro|monitor)/, hilo: /^muro/, examen: /^(muro|monitor)/, barras: /^(muro|monitor)/, precio: /^(gondola-precio|tarjeta)/ };

/** Un tablero que no alcanzó a hacerse traía la cifra del video: pasa a ir grande arriba, en la palabra en que giraba. */
const datoDeTablero = (p: Record<string, unknown>, s: Seg | undefined, ws: Timing["palabras"]) => {
  if (!s) return undefined;
  const ini = s.from / FPS_CINE, off = s.toma.desde ?? 0, t2 = typeof p.t2 === "number" ? p.t2 : 1e9, gira = t2 < off + s.dur / FPS_CINE - 0.4, L = ((gira ? p.lineas2 : p.lineas) ?? []) as string[];
  const valor = L.find((l) => /\d/.test(l)), resto = L.filter((l) => l !== valor).join(" ").toLowerCase(); if (!valor || valor.length > 22) return undefined;
  const t = gira ? Math.max(ini, ini + t2 - off) : ini, luego = ws.filter((q) => q.inicio >= t - 0.25), w = (gira ? luego.find((q) => llave(q.texto) === llave(valor)) : undefined) ?? luego[0]; if (!w) return undefined; // si la cifra se dice, sale con ella
  const n = ws.filter((q) => q.inicio <= w.inicio && llave(q.texto) === llave(w.texto)).length;
  return { valor, ...(resto ? { etiqueta: resto[0].toUpperCase() + resto.slice(1) } : {}), al: llave(w.texto) + (n > 1 ? `#${n}` : "") };
};

if (require.main === module && process.argv[2] === "sustituir") {
  const [, , , props, planArchivo, drive] = process.argv, x = JSON.parse(readFileSync(props, "utf8")), faltan = JSON.parse(readFileSync(planArchivo, "utf8")) as Plan;
  const hay = new Set(readFileSync(path.join(drive, "lista.txt"), "utf8").split("\n").map((l) => l.trim())), esta = (id: string) => hay.has(`${id}.mp4`) && !faltan[id], ids = new Set<string>(), cambio: Record<string, string> = {}; let previa = "";
  const T = x.props.timing as Timing, segs = segmentos(x.props.guion as Guion, T, FPS_CINE, Math.ceil((T.duracion + COLA_CINE) * FPS_CINE));
  // Punto medio: la escena a la que le falte una toma vuelve a sus fotos (o su pieza 3D) de siempre, sin reemplazos
  if (conAcentosCine(x.props.guion as Guion)) for (const [i, e] of (x.props.guion as Guion).escenas.entries()) if (e.cine?.tomas.some((t) => faltan[t.id])) { delete e.cine; console.log(`escena ${i + 1}: sin escena de cine, sale como siempre`); }
  for (const [i, e] of (x.props.guion as Guion).escenas.entries()) for (const t of (e.cine?.tomas ?? []) as TomaCine[]) {
    if (faltan[t.id]) {
      if (faltan[t.id].toma === "tablero" && e.cine && !e.cine.dato) {
        const d = datoDeTablero(faltan[t.id].p, segs.find((q) => q.esc === i && q.toma.id === t.id), T.palabras.filter((q) => q.inicio >= T.escenas[i].inicio - 0.01 && q.inicio < T.escenas[i].fin)); if (d) { e.cine.dato = d; console.log(`  cifra del tablero: ${JSON.stringify(d)}`); }
      }
      const de = t.id, por = cambio[de] ?? [t.si_falta, ...(PARECIDAS[faltan[t.id].toma] ?? []), ...CUALQUIERA[x.props.guion.pilar === "tecnologia" ? "ia" : "marcas"]].find((id) => id && id !== previa && esta(id));
      if (!por) throw new Error(`no hay con qué reemplazar "${de}"`);
      cambio[de] = por; t.id = por; delete t.haz; delete t.numeros; 
      if (t.vivo?.tipo === "nota" && PEGA.lineas.test(por)) t.vivo = { tipo: "lineas", lineas: [...(t.vivo.texto ?? "").split("\n"), ...(t.vivo.detalle ? [t.vivo.detalle] : [])].slice(0, 4) } as TomaCine["vivo"]; // la hoja que iba impresa se escribe en la pantalla
      if (t.vivo && !PEGA[t.vivo.tipo]?.test(por)) delete t.vivo; console.log(`REEMPLAZO ${de} → ${por}`);
    }
    previa = t.id; ids.add(t.id);
  }
  const ab = (x.props.guion as Guion).cine?.abre; if (ab && faltan[ab.id]) delete (x.props.guion as Guion).cine!.abre; else if (ab) ids.add(ab.id); // la escena de la portada (EntradaIA.tsx)
  writeFileSync(props, JSON.stringify(x) + "\n"); writeFileSync(planArchivo, "{}"); writeFileSync(path.join(path.dirname(planArchivo), "tomas.txt"), [...ids].join("\n") + "\n");
} else if (require.main === module) {
  const [modo, archivo, tiempos, drive] = process.argv.slice(2);
  if (modo !== "plan") throw new Error("Uso: cine.ts plan <guion> <timing> [carpeta con lo de Drive] | sustituir <props> <plan> <carpeta con lo de Drive>");
  const g = guionSchema.parse(JSON.parse(readFileSync(archivo, "utf8"))), timing = JSON.parse(readFileSync(tiempos, "utf8")) as Timing, { plan, ids } = planDe(g, timing);
  const ab = g.cine?.abre?.id; if (ab && !ids.includes(ab)) { const b = biblioteca()[ab]; if (!b) throw new Error(`cine.abre: la toma "${ab}" no está en blender/cine/plan.json`); ids.push(ab); plan[ab] = b; }
  const hay = new Set(drive && existsSync(path.join(drive, "lista.txt")) ? readFileSync(path.join(drive, "lista.txt"), "utf8").split("\n").map((x) => x.trim()) : []);
  const igual = (id: string) => { const f = drive && path.join(drive, `${id}.plan.json`); return Boolean(f && existsSync(f) && huella(JSON.parse(readFileSync(f, "utf8"))) === huella(plan[id])); };
  const B = biblioteca(), falta = ids.filter((id) => !hay.has(`${id}.mp4`) || (!B[id] && !igual(id)));
  mkdirSync(path.join(RAIZ, "out/cine"), { recursive: true });
  writeFileSync(path.join(RAIZ, "out/cine/plan.json"), JSON.stringify(Object.fromEntries(falta.map((id) => [id, plan[id]])), null, 1));
  writeFileSync(path.join(RAIZ, "out/cine/tomas.txt"), ids.join("\n") + "\n");
  for (const id of ids) console.log(`${falta.includes(id) ? "HACER " : "lista "} ${id}${B[id] ? "" : ` ${plan[id].dur} s ${JSON.stringify(plan[id].p)}`}`);
}
