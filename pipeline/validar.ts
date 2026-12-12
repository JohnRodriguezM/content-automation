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
      const tandaLarga = g.narrador === "john" && g.id >= "2026-11-30" && g.id <= "2026-12-06" && g.escenas.length >= 12;
      // Videos de clientes (con `marca`): mismo largo que los cortos del canal (30-38 s), según la oferta de 30 a 40 s.
      const john6dic = g.narrador === "john" && g.id >= "2026-12-06" && !tandaLarga;
      if (john6dic) {
        // 5-dic: los cortos que pegaron tenían 83-96 palabras (31-39 s) y los terminaba el 25-33 %; los de 44-55 s, el 2-8 %.
        if (palabras < 75 || palabras > 105) errores.push(`${palabras} palabras de narración (John: 78-100 para quedar en 30-38 s)`);
        else if (palabras > 100) avisos.push(`${palabras} palabras: puede pasar de 38 s; apunta a 78-100`);
        if (g.escenas.length < 7 || g.escenas.length > 9) avisos.push(`${g.escenas.length} escenas: para 30-38 s van 8 (7-9)`);
      } else if (g.narrador === "john" && g.id >= "2026-12-02" && !tandaLarga) {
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
      // 5-dic: el gancho deja la pregunta abierta y no dice la respuesta (con la respuesta en la primera frase, la retención
      // a los 5 s cayó de 55 % a 40 % y ningún video volvió a pasar de 5.000 vistas).
      if (john6dic) {
        const escenasGancho = g.escenas.filter((e) => e.bloque === "gancho");
        const textoGancho = sinEtiquetas(escenasGancho.map((e) => e.narracion).join(" "));
        if (!textoGancho.includes("?")) errores.push('el gancho no deja pregunta abierta: termina con "¿Sabes quién?", "¿Cuál?", "¿Adivinas de dónde?"');
        if (!g.respuesta) errores.push("falta `respuesta`: 1-3 palabras clave de lo que el video revela al final (dueño, país o giro)");
        else {
          const n = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
          const dice = (t: string) => g.respuesta!.some((r) => n(t).includes(n(r)));
          if (dice(textoGancho) || dice(gancho?.titulo ?? "") || dice(g.portada?.dato ?? "") || dice(g.portada?.texto ?? ""))
            errores.push(`el gancho, su título o la portada ya dicen la respuesta (${g.respuesta.join(", ")}): se revela al final`);
          const escenaResp = g.escenas.findIndex((e) => dice(sinEtiquetas(e.narracion)));
          if (escenaResp === -1) errores.push(`la respuesta (${g.respuesta.join(", ")}) no aparece en la narración`);
          else if (escenaResp < Math.floor(g.escenas.length / 2)) errores.push(`la respuesta sale en la escena ${escenaResp + 1} de ${g.escenas.length}: va en la segunda mitad (ideal 6-7 de 8)`);
          else if (escenaResp < g.escenas.length - 3) avisos.push(`la respuesta sale en la escena ${escenaResp + 1} de ${g.escenas.length}: los que pegaron la decían en la 7 de 8`);
        }
      }
      if (!gancho?.titulo) errores.push("el gancho necesita `titulo`: sale arriba en el arranque (2-5 palabras, idealmente con el número)");
      else if (gancho.titulo.length > 40) avisos.push(`título del gancho largo (${gancho.titulo.length} caracteres): mejor 2-5 palabras`);
      // Cierre corto con UNA sola llamada: pregunta con bando o "Mándaselo a alguien que…"
      const cierre = sinEtiquetas(g.escenas.filter((e) => e.bloque === "cierre").map((e) => e.narracion).join(" "));
      if (/síguenos/i.test(cierre)) errores.push("el cierre no lleva \"síguenos\" en la voz: va solo en el caption");
      const nCierre = cierre.split(/\s+/).filter(Boolean).length;
      if (nCierre > 15) errores.push(`cierre de ${nCierre} palabras (máx. 15): una sola llamada, pregunta con bando o envío dirigido`);
      if (/te leo en los comentarios/i.test(cierre)) errores.push('el cierre ya no lleva "Te leo en los comentarios": es relleno; usa una pregunta con bando o "Mándaselo a…"');
      if (g.promesa) {
        const n = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
        if (!n(cierre).includes(n(g.promesa)) || !/pr[oó]xim/i.test(cierre))
          errores.push(`cierre de promesa: debe decir el próximo video con la marca (${g.promesa}), ej. "Sígueme: en el próximo, el dueño de ${g.promesa}."`);
      }
      if (g.youtube?.titulo !== undefined) {
        const t = String(g.youtube.titulo);
        if (!t.trim() || t.length > 100) errores.push(`youtube.titulo: entre 1 y 100 caracteres (tiene ${t.length})`);
        if (/#/.test(t)) errores.push("youtube.titulo: sin hashtags");
      }
      if (g.youtube?.gancho !== undefined) {
        const yg = sinEtiquetas(String(g.youtube.gancho));
        const nYg = yg.split(/\s+/).filter(Boolean).length;
        const p1 = yg.split(/(?<=[.!?…])\s/)[0] ?? "";
        if (!yg.includes("?")) errores.push("youtube.gancho: tiene que dejar la pregunta abierta (\"¿Sabes quién?\", \"¿Adivinas de dónde?\")");
        if (nYg > 28) errores.push(`youtube.gancho: ${nYg} palabras (máx. 28: es solo la escena del gancho)`);
        if (p1.split(/\s+/).filter(Boolean).length > 12) avisos.push(`youtube.gancho: la primera frase pasa de 12 palabras: "${p1}"`);
        if (g.respuesta) {
          const n = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
          const dice = (t: string) => g.respuesta!.some((r) => n(t).includes(n(r)));
          if (dice(yg) || dice(g.youtube.pantalla ?? "") || dice(g.youtube.titulo ?? "")) errores.push(`youtube: el gancho, la pantalla o el título ya dicen la respuesta (${g.respuesta.join(", ")})`);
        }
        if (!g.escenas.some((e) => e.bloque === "gancho")) errores.push("youtube.gancho: el guion no tiene escena de gancho para reemplazar");
      }
      if (/coment[aá]\s+(s[ií]|no|\S+)\s+si\b/i.test(cierre)) errores.push('nada de "comenta X si…": las plataformas lo castigan como cebo de interacción');
      if (g.escenas.some((e) => /lecci[oó]n es esta/i.test(e.narracion))) errores.push('frase fija prohibida: "La lección es esta"');
      const orden = ["gancho", "contexto", "decision", "consecuencia", "aprendizaje", "cierre"];
      const bloques: string[] = [...new Set(g.escenas.map((e) => e.bloque as string))];
      if (bloques.join() !== orden.filter((b) => bloques.includes(b)).join() || !orden.every((b) => bloques.includes(b)))
        errores.push(`bloques fuera de orden o incompletos: ${bloques.join(" → ")}`);
      // Videos de clientes: sus precios, productos y condiciones salen de la empresa misma (una fuente basta).
      if (g.pilar !== "tecnologia" && g.fuentes.length < (g.marca ? 1 : 2)) errores.push("menos de 2 fuentes: cada dato sobre empresas o personas reales necesita fuente");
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
