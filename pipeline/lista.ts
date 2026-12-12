/**
 * Carrusel "guardable" de lista (experimento IG2 de estrategia.md, desde el 20-dic): una lista que la gente guarda y
 * manda ("7 marcas que creías colombianas y no son"), armada con marcas que ya tienen video y sus fuentes.
 *
 * Formato: listas/<AAAA-MM-DD>-lista-<slug>.json con la misma forma de un guion (src/schema.ts) y narrador "john":
 *   - escena 1 (bloque "gancho"): solo da la foto de la portada; portada.texto es el título de la lista ([[ ]] resalta)
 *   - escenas 2..N-1 (4 a 7): una por marca. narracion = la lámina ("Juan Valdez → de los cafeteros de Colombia"),
 *     máximo 110 caracteres, con `destacar` para el dueño; una imagen por escena (fuente commons, título exacto)
 *   - última escena (bloque "cierre"): la pregunta va en pregunta_principal
 *   - caption con cada dato y su medio + "Fuentes: …"; fuentes con URL (al menos 2)
 * El carrusel lo renderiza pipeline/carrusel.ts igual que los demás; este script valida la lista y escribe su
 * descripción (<id>-john.descripcion.txt), que el publicador de Instagram y Facebook usa como texto.
 *
 *   npx tsx pipeline/lista.ts listas/<id>.json
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { guionSchema } from "../src/schema";
import { descripcion } from "./producir";

const OUT = path.resolve(__dirname, "..", "out");

async function main() {
  const ruta = process.argv[2];
  if (!ruta) throw new Error("uso: npx tsx pipeline/lista.ts listas/<id>.json");
  const g = guionSchema.parse(JSON.parse(await readFile(ruta, "utf8")));
  const errores: string[] = [];
  if (g.id !== path.basename(ruta, ".json")) errores.push(`id (${g.id}) distinto al nombre del archivo`);
  if (!/^\d{4}-\d{2}-\d{2}-lista-/.test(g.id)) errores.push("el id empieza con AAAA-MM-DD-lista-");
  if ((g.narrador ?? "").toLowerCase() !== "john") errores.push('narrador "john"');
  const items = g.escenas.slice(1, -1);
  if (g.escenas[0].bloque !== "gancho") errores.push("la primera escena es el gancho (portada)");
  if (g.escenas[g.escenas.length - 1].bloque !== "cierre") errores.push("la última escena es el cierre");
  if (items.length < 4 || items.length > 7) errores.push(`${items.length} marcas: entre 4 y 7 (el carrusel tiene máximo 7 láminas de contenido)`);
  items.forEach((e, k) => {
    const t = e.narracion.replace(/\[[a-z ]+\]\s*/gi, "").trim();
    if (t.length > 110) errores.push(`lámina ${k + 2}: ${t.length} caracteres (máx. 110)`);
    if (!e.imagenes.length) errores.push(`lámina ${k + 2}: sin imagen`);
  });
  if (!g.portada?.texto) errores.push("portada.texto es el título de la lista");
  if (!g.pregunta_principal || g.pregunta_principal === "-") errores.push("pregunta_principal: la pregunta del cierre");
  if (g.fuentes.length < 2) errores.push("al menos 2 fuentes con URL");
  if (!/Fuentes:/.test(g.caption)) errores.push('el caption termina con "Fuentes: …"');
  if (errores.length) {
    for (const e of errores) console.error(`✘ ${e}`);
    process.exit(1);
  }
  await mkdir(OUT, { recursive: true });
  await writeFile(path.join(OUT, `${g.id}-john.descripcion.txt`), descripcion(g) + "\n");
  console.log(`✓ ${g.id}: ${items.length} marcas, descripción lista`);
}

main().catch((e) => { console.error(e); process.exit(1); });
