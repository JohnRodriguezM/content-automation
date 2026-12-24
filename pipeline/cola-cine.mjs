/**
 * La cola de escenas de cine que hace el Mac de John (blender/cine/mac/cola.py). Dos archivos en blender/cine/:
 *   cola.json    lo que falta para videos con fecha: { "<toma>": { toma, dur, p, para: "2026-12-26T10:30", guiones: ["<ruta>"] } }
 *   hechas.json  lo que ya está en Drive: { "<toma>": "<huella>" } (la huella sale de toma, dur y p: si cambian, se vuelve a hacer)
 *
 *   V=<toma> DATOS=<toma>.datos.json node pipeline/cola-cine.mjs recibida     → la anota, la saca de la cola e imprime los guiones que ya tienen todo
 *   PLAN=out/cine/plan.json GUION=guiones/<id>.json PARA=<fecha> node pipeline/cola-cine.mjs pedir → mete en la cola lo que le falta a un guion
 *   node pipeline/cola-cine.mjs estado                                         → qué falta
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
const D = "blender/cine", leer = (f) => (existsSync(`${D}/${f}`) ? JSON.parse(readFileSync(`${D}/${f}`, "utf8")) : {});
const guardar = (f, x) => writeFileSync(`${D}/${f}`, JSON.stringify(x, null, 1) + "\n");
/** Igual que en cola.py: sha256 del JSON con las llaves en orden. */
const orden = (x) => (Array.isArray(x) ? x.map(orden) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, orden(x[k])])) : x);
export const huella = (x) => createHash("sha256").update(aPython(orden({ toma: x.toma, dur: x.dur ?? null, p: x.p ?? null }))).digest("hex").slice(0, 12);
/** JSON escrito como lo escribe Python (json.dumps): ", " y ": " y lo que no es ASCII, escapado. */
function aPython(x) {
  if (Array.isArray(x)) return `[${x.map(aPython).join(", ")}]`;
  if (x && typeof x === "object") return `{${Object.entries(x).map(([k, v]) => `${aPython(k)}: ${aPython(v)}`).join(", ")}}`;
  if (typeof x === "string") return JSON.stringify(x).replace(/[\u007f-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
  return JSON.stringify(x ?? null);
}
const directo = process.argv[1]?.endsWith("cola-cine.mjs"), modo = directo ? process.argv[2] : "", cola = leer("cola.json"), hechas = leer("hechas.json");
if (modo === "recibida") {
  const V = process.env.V, d = JSON.parse(readFileSync(process.env.DATOS, "utf8")), suyos = cola[V]?.guiones ?? [];
  hechas[V] = d.huella; if (cola[V] && huella(cola[V]) === d.huella) delete cola[V];
  guardar("hechas.json", hechas); guardar("cola.json", cola);
  const faltan = new Set(Object.values(cola).flatMap((x) => x.guiones ?? [])); console.log(suyos.filter((g) => !faltan.has(g)).join(" "));
} else if (modo === "pedir") {
  const plan = JSON.parse(readFileSync(process.env.PLAN, "utf8")), g = process.env.GUION, para = process.env.PARA || "9999";
  for (const k of Object.keys(cola)) { cola[k].guiones = (cola[k].guiones ?? []).filter((x) => x !== g); if (!cola[k].guiones.length) delete cola[k]; } // lo que pedía una versión vieja del guion
  for (const [id, x] of Object.entries(plan)) {
    if (hechas[id] === huella(x)) continue;
    const y = cola[id]; cola[id] = { toma: x.toma, ...(x.dur ? { dur: x.dur } : {}), p: x.p ?? {}, para: y && y.para < para ? y.para : para, guiones: [...new Set([...(y?.guiones ?? []), g])] }; console.log(`a la cola: ${id}`);
  }
  guardar("cola.json", cola);
} else if (modo === "estado") {
  const P = leer("plan.json"), bib = Object.entries(P).filter(([n, x]) => x.biblioteca && hechas[n] !== huella(x));
  console.log(`en la cola: ${Object.keys(cola).length} · de la biblioteca faltan: ${bib.length} (${bib.map(([n]) => n).join(", ")})`);
} else if (modo) throw new Error("modos: recibida | pedir | estado");
