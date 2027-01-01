/**
 * Guarda en el repo lo que escriben las tareas programadas, sin que ellas hagan git push (desde la tarea el push no
 * funciona; lanzar un workflow sí). Lo usa el workflow guardar.yml, que después valida, hace commit y lanza el render.
 *
 * TIPO=guion   DATOS (JSON):
 *   { "items": [ { "id": "AAAA-MM-DD-slug", "guion": {…}, "historial": {…}, "reemplazar": false } ],
 *     "mover": [ { "id": "<id en el historial>", "franja": "14:30" } ],   (opcional: solo cambia la franja)
 *     "mensaje": "Radar 2026-12-08",                                        (opcional: mensaje del commit)
 *     "cuentas": { "Frisby": { "colombiana": true, "instagram": "frisbylohace", "tiktok": "elpollofrisby",
 *                  "fuente": "https://www.frisby.com.co/", "verificado": "AAAA-MM-DD" } } }   (opcional, E9)
 *   - `cuentas` (E9, serie del Día): cuentas oficiales de marcas colombianas, verificadas en la web oficial de la marca
 *     (`fuente`). Se mezclan en temas/cuentas-marcas.json antes de validar: de ahí salen los @ del texto, el collab de
 *     Instagram y el aviso cuando una marca comenta.
 *   - `guion` es el contenido completo de guiones/<id>.json. Sin `reemplazar`, un id que ya existe es un error.
 *   - `historial` es la entrada de temas/historial.json (sin id: se pone solo). Obligatoria para un guion nuevo; con
 *     `reemplazar` es opcional (si viene, se mezcla con la entrada que ya existe).
 * TIPO=revision   DATOS: { "fecha": "AAAA-MM-DD", "texto": "<markdown>" } → revisiones/<fecha>.md
 * TIPO=estrategia DATOS: { "fecha": "AAAA-MM-DD", "estrategia": "<markdown>", "bitacora": "<markdown>" }   (cualquiera de los dos)
 *                 → estrategia.md (la estrategia vigente, la reescribe completa la tarea "Aprendizaje diario")
 *                   y aprendizajes/<fecha>.md (lo que se aprendió ese día). Sin nombres de usuario.
 * TIPO=pedidos    DATOS: { "pedidos": [ { "marca": "Frisby", "fecha": "AAAA-MM-DD", "comentario": "<texto>", "video": "<id del guion o url>", "red": "tiktok", "id": "<id del comentario>" } ] }
 *                 → se agregan a temas/pedidos.json (sin nombres de usuario; un mismo comentario no se repite).
 * TIPO=senales    DATOS: { "senales": [ { "id": "<id del comentario>", "fecha": "AAAA-MM-DD", "red": "tiktok",
 *                   "tipo": "negocio|problema|pregunta|marca", "tema": "<2-4 palabras: ventas, crédito, comisiones…>",
 *                   "resumen": "<el problema en palabras propias, máx. 200>", "video": "<id del guion>" } ] }
 *                 → temas/senales.json: lo que la audiencia dice que le cuesta o necesita (de ahí sale el producto
 *                   que se le puede vender). Sin nombres, @, teléfonos, correos ni enlaces: se borran. Un mismo
 *                   comentario (id) no se repite. Tipo "marca" (E9): una marca colombiana respondió (comentario oficial,
 *                   collab aceptado, mensaje, entrevista, patrocinio); en `tema`, la marca y el escalón.
 *
 * TIPO=lista     DATOS: { "listas": [ { "id": "AAAA-MM-DD-lista-slug", "lista": {…} } ], "mensaje": "…" }
 *                 → listas/<id>.json (carrusel guardable, experimento IG2; formato en pipeline/lista.ts). Un id que ya
 *                   existe es un error. Después el workflow valida con pipeline/lista.ts y lanza producir-lista.yml.
 *
 * Escribe en GITHUB_OUTPUT: archivos=<guiones escritos, separados por espacio> y mensaje=<mensaje del commit>.
 */
import { readFile, writeFile, mkdir, appendFile } from "node:fs/promises";
import { existsSync } from "node:fs";

const TIPO = process.env.TIPO || "guion";
const ID = /^\d{4}-\d{2}-\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const FRANJA = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const salida = async (k, v) => process.env.GITHUB_OUTPUT && appendFile(process.env.GITHUB_OUTPUT, `${k}=${String(v).replace(/\n/g, " ")}\n`);

let datos;
try { datos = JSON.parse(process.env.DATOS || ""); } catch { throw new Error("DATOS no es JSON válido"); }

if (TIPO === "revision") {
  const { fecha, texto } = datos || {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha || "")) throw new Error("revision: falta fecha AAAA-MM-DD");
  if (typeof texto !== "string" || !texto.trim() || texto.length > 30000) throw new Error("revision: texto vacío o de más de 30.000 caracteres");
  await mkdir("revisiones", { recursive: true });
  await writeFile(`revisiones/${fecha}.md`, texto.trim() + "\n");
  console.log(`GUARDADO revisiones/${fecha}.md`);
  await salida("archivos", "");
  await salida("mensaje", `Revisión semanal ${fecha} [skip ci]`);
} else if (TIPO === "estrategia") {
  const { fecha, estrategia, bitacora } = datos || {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha || "")) throw new Error("estrategia: falta fecha AAAA-MM-DD");
  if (!estrategia && !bitacora) throw new Error("estrategia: manda estrategia, bitacora o las dos");
  const sinUsuarios = (t) => t.replace(/@(?!johnjrodriguez)[\w.]{2,}/gi, "@…").trim() + "\n";
  if (estrategia !== undefined) {
    if (typeof estrategia !== "string" || !/^# Estrategia/.test(estrategia.trim()) || estrategia.length > 40000)
      throw new Error('estrategia: tiene que empezar con "# Estrategia" y tener menos de 35.000 caracteres');
    await writeFile("estrategia.md", sinUsuarios(estrategia));
    console.log("GUARDADO estrategia.md");
  }
  if (bitacora !== undefined) {
    if (typeof bitacora !== "string" || !bitacora.trim() || bitacora.length > 20000) throw new Error("estrategia: bitacora vacía o de más de 20.000 caracteres");
    await mkdir("aprendizajes", { recursive: true });
    await writeFile(`aprendizajes/${fecha}.md`, sinUsuarios(bitacora));
    console.log(`GUARDADO aprendizajes/${fecha}.md`);
  }
  await salida("archivos", "");
  await salida("mensaje", `Aprendizaje diario ${fecha} [skip ci]`);
} else if (TIPO === "lista") {
  const listas = datos?.listas || [];
  if (!listas.length || listas.length > 7) throw new Error("lista: entre 1 y 7 listas por llamada");
  await mkdir("listas", { recursive: true });
  const escritos = [];
  for (const { id, lista } of listas) {
    if (!/^\d{4}-\d{2}-\d{2}-lista-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id || "")) throw new Error(`lista: id inválido (${id}); usa AAAA-MM-DD-lista-slug`);
    if (!lista || typeof lista !== "object" || lista.id !== id) throw new Error(`lista ${id}: falta la lista o su id no coincide`);
    const ruta = `listas/${id}.json`;
    if (existsSync(ruta)) throw new Error(`lista ${id}: ya existe`);
    await writeFile(ruta, JSON.stringify(lista, null, 2) + "\n");
    console.log(`GUARDADO ${ruta}`);
    escritos.push(ruta);
  }
  await salida("archivos", escritos.join(" "));
  await salida("mensaje", datos?.mensaje || `Listas ${escritos.map((r) => r.slice(7, 17)).join(", ")}`);
} else if (TIPO === "senales") {
  const nuevos = Array.isArray(datos) ? datos : datos?.senales || [];
  if (!nuevos.length || nuevos.length > 60) throw new Error("senales: entre 1 y 60 por llamada");
  const ruta = "temas/senales.json";
  const lista = existsSync(ruta) ? JSON.parse(await readFile(ruta, "utf8")) : [];
  const ya = new Set(lista.map((x) => `${x.red}|${x.id}`));
  const limpio = (t, max) => String(t || "")
    .replace(/https?:\/\/\S+|www\.\S+/gi, "[enlace]")
    .replace(/\S+@\S+\.\S+/g, "[correo]")
    .replace(/@\S+/g, "@…")
    .replace(/\+?\d[\d\s().-]{6,}\d/g, "[número]")
    .replace(/\s+/g, " ").trim().slice(0, max);
  let n = 0;
  for (const x of nuevos) {
    const tipo = String(x?.tipo || "");
    const e = {
      id: String(x?.id || "").slice(0, 80),
      fecha: /^\d{4}-\d{2}-\d{2}$/.test(x?.fecha || "") ? x.fecha : new Date().toISOString().slice(0, 10),
      red: String(x?.red || "").slice(0, 10),
      tipo,
      tema: limpio(x?.tema, 40).toLowerCase(),
      resumen: limpio(x?.resumen, 200),
      video: String(x?.video || "").slice(0, 120),
    };
    if (!e.id || !["negocio", "problema", "pregunta", "marca"].includes(tipo) || !e.resumen || !e.tema) {
      console.log(`✘ señal inválida: ${JSON.stringify(x).slice(0, 100)}`); continue;
    }
    if (ya.has(`${e.red}|${e.id}`)) continue;
    ya.add(`${e.red}|${e.id}`); lista.push(e); n++;
    console.log(`SENAL ${e.tipo} · ${e.tema} (${e.red})`);
  }
  await writeFile(ruta, JSON.stringify(lista, null, 2) + "\n");
  console.log(`== señales nuevas: ${n} (total ${lista.length})`);
  await salida("archivos", "");
  await salida("mensaje", `Señales de producto: ${n} nueva(s) [skip ci]`);
} else if (TIPO === "pedidos") {
  const nuevos = Array.isArray(datos) ? datos : datos?.pedidos || [];
  if (!nuevos.length || nuevos.length > 50) throw new Error("pedidos: entre 1 y 50 por llamada");
  const ruta = "temas/pedidos.json";
  const lista = existsSync(ruta) ? JSON.parse(await readFile(ruta, "utf8")) : [];
  const clave = (p) => `${String(p.marca).toLowerCase().trim()}|${String(p.comentario || "").toLowerCase().trim()}`;
  const ya = new Set(lista.map(clave));
  let n = 0;
  for (const p of nuevos) {
    const marca = String(p?.marca || "").trim();
    if (!marca || marca.length > 60) { console.log(`✘ pedido sin marca o con marca muy larga: ${JSON.stringify(p).slice(0, 100)}`); continue; }
    const e = {
      marca,
      fecha: /^\d{4}-\d{2}-\d{2}$/.test(p.fecha || "") ? p.fecha : new Date().toISOString().slice(0, 10),
      comentario: String(p.comentario || "").replace(/@\S+/g, "@…").slice(0, 300),
      video: String(p.video || "").slice(0, 120),
      red: String(p.red || "").slice(0, 10),
      // Para avisarle en su mismo comentario cuando salga el video de esa marca (contexto.mjs, CUMPLIDO). Es el id público del comentario, no de la persona.
      ...(/^[\w.-]{5,90}$/.test(String(p.id || "")) ? { id: String(p.id) } : {}),
    };
    if (ya.has(clave(e))) continue;
    ya.add(clave(e)); lista.push(e); n++;
    console.log(`PEDIDO ${e.marca} (${e.red})`);
  }
  await writeFile(ruta, JSON.stringify(lista, null, 2) + "\n");
  console.log(`== pedidos nuevos: ${n} (total ${lista.length})`);
  await salida("archivos", "");
  await salida("mensaje", `Pedidos de marcas: ${n} nuevo(s) [skip ci]`);
} else if (TIPO === "guion") {
  const items = Array.isArray(datos) ? datos : datos?.items || [];
  const mover = Array.isArray(datos) ? [] : datos?.mover || [];
  if (!items.length && !mover.length) throw new Error("guion: no hay items ni cambios de franja");
  if (items.length > 8) throw new Error("guion: máximo 8 guiones por llamada");
  // E9: cuentas oficiales de marcas, antes de los guiones (el validador del workflow las necesita).
  const cuentas = Array.isArray(datos) ? null : datos?.cuentas;
  if (cuentas && typeof cuentas === "object") {
    const ruta = "temas/cuentas-marcas.json";
    const todas = existsSync(ruta) ? JSON.parse(await readFile(ruta, "utf8")) : {};
    const USUARIO = /^[A-Za-z0-9._]{1,30}$/;
    for (const [marca, c] of Object.entries(cuentas)) {
      if (!marca || marca.length > 40 || !c || typeof c !== "object") throw new Error(`cuentas: entrada inválida "${marca}"`);
      const e = {};
      for (const red of ["instagram", "tiktok", "facebook", "youtube"]) {
        if (c[red] == null || c[red] === "") continue;
        const u = String(c[red]).trim().replace(/^@/, "");
        if (!USUARIO.test(u)) throw new Error(`cuentas: ${marca} ${red} "${c[red]}" no es un usuario válido`);
        e[red] = u;
      }
      if (c.colombiana !== true) throw new Error(`cuentas: ${marca} tiene que ser colombiana ("colombiana": true)`);
      if (!/^https:\/\/\S+$/.test(String(c.fuente || ""))) throw new Error(`cuentas: ${marca} necesita "fuente" (la web oficial donde se verificó)`);
      if (!e.instagram && !e.tiktok) throw new Error(`cuentas: ${marca} necesita al menos instagram o tiktok`);
      todas[marca] = { colombiana: true, ...e, fuente: String(c.fuente), verificado: /^\d{4}-\d{2}-\d{2}$/.test(c.verificado || "") ? c.verificado : new Date().toISOString().slice(0, 10) };
      console.log(`CUENTA ${marca}: ${Object.entries(e).map(([r, u]) => `${r} @${u}`).join(", ")}`);
    }
    await writeFile(ruta, JSON.stringify(todas, null, 2) + "\n");
  }
  const h = JSON.parse(await readFile("temas/historial.json", "utf8"));
  const escritos = [];
  for (const it of items) {
    const id = String(it?.id || "");
    if (!ID.test(id) || id.length > 90) throw new Error(`id inválido: "${id}" (AAAA-MM-DD-slug, minúsculas y guiones)`);
    const g = it.guion;
    if (!g || typeof g !== "object" || Array.isArray(g) || !Array.isArray(g.escenas) || !g.escenas.length || !g.narrador)
      throw new Error(`${id}: el guion tiene que ser un objeto con narrador y escenas`);
    const ruta = `guiones/${id}.json`;
    const existe = existsSync(ruta);
    if (existe && !it.reemplazar) throw new Error(`${id}: ya existe (manda "reemplazar": true para cambiarlo)`);
    const i = h.findIndex((x) => x.id === id);
    if (it.historial) {
      const e = it.historial;
      if (typeof e !== "object" || Array.isArray(e)) throw new Error(`${id}: historial tiene que ser un objeto`);
      const nueva = { ...(i >= 0 ? h[i] : {}), ...e, id };
      if (!nueva.narrador || !nueva.categoria || !(FRANJA.test(nueva.franja || "") || nueva.franja === "pausado"))
        throw new Error(`${id}: el historial necesita narrador, categoria y franja (HH:MM o "pausado")`);
      if (i >= 0 && !it.reemplazar) throw new Error(`${id}: ya está en el historial`);
      // Menos volumen (John, 19-dic): desde el 20-dic el canal de John produce 6 guiones de calendario por día
      // (07:30, 10:30, 12:30, 16:30, 19:30 y 21:00) más las partes 2 (14:30 y 21:45). Lo demás no se publica.
      if (nueva.narrador === "john" && nueva.categoria === "marcas-colombia" && id.slice(0, 10) >= "2026-12-20" &&
          !["07:30", "10:30", "12:30", "14:30", "16:30", "19:30", "21:00", "21:45", "pausado"].includes(nueva.franja))
        throw new Error(`${id}: la franja ${nueva.franja} no se publica desde el 20-dic (John, 19-dic: 6 guiones de calendario por día: 07:30, 10:30, 12:30, 16:30, 19:30 y 21:00). No escribas guiones para esa franja.`);
      // Prueba de IA (John, 21-dic): desde el 22-dic las 16:30 y 21:00 son de los videos de IA
      if (nueva.narrador === "john" && nueva.categoria === "marcas-colombia" && id.slice(0, 10) >= "2026-12-22" && ["16:30", "21:00"].includes(nueva.franja))
        throw new Error(`${id}: desde el 22-dic las 16:30 y 21:00 son de los videos de IA (prueba de John, Límite 12): el calendario de marcas va en 07:30, 10:30, 12:30 y 19:30.`);
      // Solo marcas de primera fila (John, 19-dic): todos los hits del canal salieron de marcas que la gente usa a diario.
      // Aplica a los guiones nuevos de calendario y noticias de John (no al Día ni a las partes 2 de un hit).
      if (nueva.narrador === "john" && nueva.categoria === "marcas-colombia" && i < 0 && nueva.serie !== "dia" && nueva.tipo !== "parte2") {
        const norm = (t) => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9&' ]+/g, " ").trim();
        const lista = Object.values(JSON.parse(await readFile("temas/marcas-primera-fila.json", "utf8")).categorias).flat().map(norm);
        const prot = (nueva.protagonistas || []).map(norm);
        const esta = (p) => lista.some((m) => (" " + p + " ").includes(" " + m + " "));
        if (!prot.some(esta))
          throw new Error(`${id}: ninguna marca de "protagonistas" (${(nueva.protagonistas || []).join(", ") || "vacío"}) está en temas/marcas-primera-fila.json. Desde el 19-dic (John) el calendario y las noticias van solo con marcas de primera fila: escoge otra marca de esa lista (o una rivalidad entre dos de ellas) y pon su nombre tal cual en protagonistas.`);
      }
      // Una franja, un guion: el día de una entrada es publicarEl si lo tiene (el 26-dic dos partes 2 quedaron a la misma hora porque una se había
      // movido de día y la otra tarea solo miró la fecha del id). Las de 14:30 y 21:45 las escriben tres tareas distintas.
      if (["14:30", "21:45"].includes(nueva.franja) && nueva.narrador === "john") {
        const dia = nueva.publicarEl || id.slice(0, 10);
        const otra = h.find((x) => x.id !== id && x.narrador === "john" && x.franja === nueva.franja && (x.publicarEl || x.id.slice(0, 10)) === dia);
        if (otra) throw new Error(`${id}: la franja ${nueva.franja} del ${dia} ya es de ${otra.id}. Usa la otra (14:30 o 21:45) o el día siguiente.`);
      }
      // Lo mismo en el calendario (1-ene): la sesión de mejora a veces deja escrita una rivalidad antes de que pase el Radar. Cuentan solo los
      // que salen en todas las redes y todavía no han salido.
      if (["07:30", "10:30", "12:30", "16:30", "19:30", "21:00"].includes(nueva.franja) && nueva.narrador === "john" && !nueva.soloEn) {
        const dia = nueva.publicarEl || id.slice(0, 10);
        const otra = h.find((x) => x.id !== id && x.narrador === "john" && x.franja === nueva.franja && !x.soloEn && x.publicado !== true && (x.publicarEl || x.id.slice(0, 10)) === dia);
        if (otra) throw new Error(`${id}: la franja ${nueva.franja} del ${dia} ya tiene guion (${otra.id}): escribe solo las que falten. Para cambiar ese, manda su id con "reemplazar": true.`);
      }
      // el id primero, como en el resto del archivo
      const ordenada = { id, ...Object.fromEntries(Object.entries(nueva).filter(([k]) => k !== "id")) };
      if (i >= 0) h[i] = ordenada; else h.push(ordenada);
    } else if (!existe || i < 0) throw new Error(`${id}: falta la entrada del historial`);
    g.id = id; // el validador exige que coincida con el nombre del archivo
    await writeFile(ruta, JSON.stringify(g, null, 2) + "\n");
    escritos.push(ruta);
    console.log(`GUARDADO ${ruta}${existe ? " (reemplazado)" : ""}`);
  }
  for (const m of mover) {
    const i = h.findIndex((x) => x.id === m?.id);
    if (i < 0) throw new Error(`mover: "${m?.id}" no está en el historial`);
    if (!FRANJA.test(m.franja || "") && m.franja !== "pausado") throw new Error(`mover: franja inválida "${m.franja}"`);
    console.log(`FRANJA ${m.id}: ${h[i].franja || "—"} → ${m.franja}`);
    h[i].franja = m.franja;
  }
  await writeFile("temas/historial.json", JSON.stringify(h, null, 2) + "\n");
  await salida("archivos", escritos.join(" "));
  const def = escritos.length ? `Guiones: ${escritos.map((r) => r.slice(8, -5)).join(", ")}` : "Calendario: cambio de franjas [skip ci]";
  const msg = String(datos?.mensaje || def).replace(/[\r\n]+/g, " ").slice(0, 200);
  await salida("mensaje", msg);
} else {
  throw new Error(`TIPO desconocido: ${TIPO}`);
}
