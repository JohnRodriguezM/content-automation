/**
 * Tomas de un guion de cine: cuáles usa, cuáles ya están hechas y cuáles hay que mandar a renderizar (lo usa producir-cine.yml).
 *
 *   npx tsx pipeline/cine.ts plan guiones/<id>.json out/<id>.timing.json [carpeta con lo que hay en Drive]
 *     → out/cine/plan.json     lo que hay que renderizar, listo para blender/cine/plan.py (con la duración y los "@palabra" resueltos)
 *     → out/cine/tomas.txt     todas las tomas del video
 *
 * La biblioteca (blender/cine/plan.json) sirve para cualquier video. Una toma con `haz` es de este video: sus tiempos salen de la voz, así
 * que si el texto cambia se vuelve a hacer; si no cambia nada, se reutiliza (se compara con <toma>.plan.json, que se guarda al lado).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { COLA_CINE, FPS_CINE, cuando, segmentos, type Seg } from "../src/cineTiempos";
import { guionSchema, type Guion, type Timing } from "../src/schema";

const RAIZ = path.resolve(__dirname, "..");
const AQ = path.join(RAIZ, "blender/cine");
export type Plan = Record<string, { toma: string; dur?: number; p: Record<string, unknown>; fotos?: number[] }>;
export const biblioteca = (): Plan => JSON.parse(readFileSync(path.join(AQ, "plan.json"), "utf8"));
export const existeToma = (t: string) => existsSync(path.join(AQ, "tomas", `${t}.py`));

const MARGEN = 0.12; // segundos de más al final de cada toma
const r2 = (x: number) => Math.round(x * 100) / 100;

/** Segundos que necesita cada toma de este guion, contando desde dónde arranca y sus acercamientos. */
export const medidas = (g: Guion, timing: Timing) => {
  const total = Math.ceil((timing.duracion + COLA_CINE) * FPS_CINE), segs = segmentos(g, timing, FPS_CINE, total);
  const out: Record<string, { dur: number; usos: { ini: number; fin: number; off: number; seg: Seg }[] }> = {};
  for (let k = 0; k < segs.length; k++) {
    const s = segs[k]; if (s.sigue) continue;
    let b = k; while (segs[b + 1]?.sigue) b++;
    const ini = s.from / FPS_CINE, fin = (segs[b].from + segs[b].dur) / FPS_CINE, off = s.toma.desde ?? 0, x = (out[s.toma.id] ??= { dur: 0, usos: [] });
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

if (require.main === module) {
  const [modo, archivo, tiempos, drive] = process.argv.slice(2);
  if (modo !== "plan") throw new Error("Uso: cine.ts plan <guion> <timing> [carpeta con lo de Drive]");
  const g = guionSchema.parse(JSON.parse(readFileSync(archivo, "utf8"))), timing = JSON.parse(readFileSync(tiempos, "utf8")) as Timing, { plan, ids } = planDe(g, timing);
  const hay = new Set(drive && existsSync(path.join(drive, "lista.txt")) ? readFileSync(path.join(drive, "lista.txt"), "utf8").split("\n").map((x) => x.trim()) : []);
  const igual = (id: string) => { const f = drive && path.join(drive, `${id}.plan.json`); return Boolean(f && existsSync(f) && JSON.stringify(JSON.parse(readFileSync(f, "utf8"))) === JSON.stringify(plan[id])); };
  const B = biblioteca(), falta = ids.filter((id) => !hay.has(`${id}.mp4`) || (!B[id] && !igual(id)));
  mkdirSync(path.join(RAIZ, "out/cine"), { recursive: true });
  writeFileSync(path.join(RAIZ, "out/cine/plan.json"), JSON.stringify(Object.fromEntries(falta.map((id) => [id, plan[id]])), null, 1));
  writeFileSync(path.join(RAIZ, "out/cine/tomas.txt"), ids.join("\n") + "\n");
  for (const id of ids) console.log(`${falta.includes(id) ? "HACER " : "lista "} ${id}${B[id] ? "" : ` ${plan[id].dur} s ${JSON.stringify(plan[id].p)}`}`);
}
