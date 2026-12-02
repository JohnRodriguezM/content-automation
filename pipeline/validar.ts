/**
 * Valida guiones antes de subirlos: esquema, duración, fuentes, gráficos e historial.
 *   npx tsx pipeline/validar.ts guiones/<id>.json [...]
 * Sale con código 1 si algún guion tiene errores.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { guionSchema } from "../src/schema";
import { sinEtiquetas } from "../src/timing";

const RAIZ = path.resolve(__dirname, "..");

async function main() {
  const archivos = process.argv.slice(2);
  const historial: { id: string; tema: string }[] = JSON.parse(await readFile(path.join(RAIZ, "temas/historial.json"), "utf8"));
  let fallos = 0;
  for (const a of archivos) {
    const errores: string[] = [];
    const avisos: string[] = [];
    let crudo: unknown;
    try { crudo = JSON.parse(await readFile(a, "utf8")); } catch (e) { errores.push(`JSON inválido: ${(e as Error).message}`); }
    const r = crudo ? guionSchema.safeParse(crudo) : null;
    if (r && !r.success) errores.push(...r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`));
    if (r?.success) {
      const g = r.data;
      if (path.basename(a, ".json") !== g.id) errores.push(`el archivo debe llamarse ${g.id}.json`);
      const palabras = sinEtiquetas(g.escenas.map((e) => e.narracion).join(" ")).split(/\s+/).length;
      const etiquetas = g.escenas.flatMap((e) => e.narracion.match(/\[[^\]]*\]/g) ?? []);
      if (etiquetas.length > 10) avisos.push(`${etiquetas.length} etiquetas de voz: más de 10 suele sonar sobreactuado`);
      const malas = etiquetas.filter((t) => !/^\[[a-z ]{2,30}\]$/.test(t));
      if (malas.length) errores.push(`etiquetas de voz mal escritas (deben ir en inglés, minúsculas, entre corchetes): ${malas.join(" ")}`);
      // Tope: 1:30. Según el ritmo del narrador salen entre 2,3 y 3,3 palabras por segundo, así que 210 palabras es el máximo seguro.
      // John: la tanda larga (30-nov a 6-dic, 12-16 escenas, más de 1 minuto) ya salió; desde el 2-dic vuelve a 35-50 s
      // (7-10 escenas) porque la prueba larga no subió seguidores y casi nadie terminaba los videos.
      const tandaLarga = g.narrador === "john" && g.id >= "2026-11-30" && g.escenas.length >= 12;
      if (g.narrador === "john" && g.id >= "2026-12-02" && !tandaLarga) {
        if (palabras < 95 || palabras > 140) errores.push(`${palabras} palabras de narración (John: 100-135 para quedar en 35-50 s)`);
        else if (palabras > 135) avisos.push(`${palabras} palabras: puede pasar de 50 s; apunta a 100-135`);
        if (g.escenas.length > 10) avisos.push(`${g.escenas.length} escenas: para 35-50 s bastan 7-10`);
      } else if (tandaLarga) {
        // Desde la tanda del 30-nov, John publica videos de más de 1 minuto: con 2,8-3,2 palabras/s hacen falta ~185 palabras para pasar de 1:00.
        if (palabras < 175 || palabras > 210) errores.push(`${palabras} palabras de narración (John: 185-205 para pasar de 1:00 sin llegar a 1:30)`);
        else if (palabras < 185) avisos.push(`${palabras} palabras: puede quedar por debajo de 1:00; apunta a 185-205`);
      } else if (palabras < 70 || palabras > 210) errores.push(`${palabras} palabras de narración (objetivo 80-100, ≈35-40 s; máx. 210 para no pasar de 1:30)`);
      else if (palabras > 105) avisos.push(`${palabras} palabras: para retención (meta ≥30 % lo ve completo) apunta a 80-100 (≈35-40 s)`);
      // Gancho: frase corta y título obligatorio
      const gancho = g.escenas.find((e) => e.bloque === "gancho");
      const primera = sinEtiquetas(gancho?.narracion ?? "").split(/(?<=[.!?…])\s/)[0] ?? "";
      const nPrimera = primera.split(/\s+/).filter(Boolean).length;
      if (nPrimera > 12) avisos.push(`gancho: la primera frase tiene ${nPrimera} palabras (máx. 10): "${primera}"`);
      if (!gancho?.titulo) errores.push("el gancho necesita `titulo`: sale arriba en el arranque (2-5 palabras, idealmente con el número)");
      else if (gancho.titulo.length > 40) avisos.push(`título del gancho largo (${gancho.titulo.length} caracteres): mejor 2-5 palabras`);
      // Cierre corto con UNA sola llamada: pregunta con bando o "Mándaselo a alguien que…"
      const cierre = sinEtiquetas(g.escenas.filter((e) => e.bloque === "cierre").map((e) => e.narracion).join(" "));
      if (/síguenos/i.test(cierre)) errores.push("el cierre no lleva \"síguenos\" en la voz: va solo en el caption");
      const nCierre = cierre.split(/\s+/).filter(Boolean).length;
      if (nCierre > 15) errores.push(`cierre de ${nCierre} palabras (máx. 15): una sola llamada, pregunta con bando o envío dirigido`);
      if (/te leo en los comentarios/i.test(cierre)) errores.push('el cierre ya no lleva "Te leo en los comentarios": es relleno; usa una pregunta con bando o "Mándaselo a…"');
      if (/coment[aá]\s+(s[ií]|no|\S+)\s+si\b/i.test(cierre)) errores.push('nada de "comenta X si…": las plataformas lo castigan como cebo de interacción');
      if (g.escenas.some((e) => /lecci[oó]n es esta/i.test(e.narracion))) errores.push('frase fija prohibida: "La lección es esta"');
      const orden = ["gancho", "contexto", "decision", "consecuencia", "aprendizaje", "cierre"];
      const bloques: string[] = [...new Set(g.escenas.map((e) => e.bloque as string))];
      if (bloques.join() !== orden.filter((b) => bloques.includes(b)).join() || !orden.every((b) => bloques.includes(b)))
        errores.push(`bloques fuera de orden o incompletos: ${bloques.join(" → ")}`);
      if (g.pilar !== "tecnologia" && g.fuentes.length < 2) errores.push("menos de 2 fuentes: cada dato sobre empresas o personas reales necesita fuente");
      const sinMotion = g.escenas.filter((e) => !e.motion).length;
      if (sinMotion > 1) avisos.push(`${sinMotion} escenas sin gráficos (motion)`);
      if (!g.narrador) errores.push("falta narrador (sebas | john)");
      const repetido = historial.find((h) => h.id !== g.id && (h.id.slice(11) === g.id.slice(11) || h.tema.toLowerCase() === g.tema.toLowerCase()));
      if (repetido) errores.push(`tema ya hecho: ${repetido.id}`);
      for (const [i, e] of g.escenas.entries())
        if (e.rotulo && !e.imagenes.some((im) => im.busqueda.toLowerCase().includes(e.rotulo!.toLowerCase().split(" ")[0])))
          avisos.push(`escena ${i + 1}: rótulo "${e.rotulo}" sin una imagen que lo busque por nombre`);
    }
    if (errores.length) fallos++;
    console.log(`${errores.length ? "✗" : "✓"} ${a}`);
    errores.forEach((e) => console.log(`   error: ${e}`));
    avisos.forEach((w) => console.log(`   aviso: ${w}`));
  }
  process.exit(fallos ? 1 : 0);
}
main();
