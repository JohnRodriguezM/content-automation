/**
 * Contexto para contestar comentarios como alguien que estuvo ahí (22-dic; John: "deben tener contexto, deben empujar a la persona a
 * volver y mantener la interacción"). Lo usan comentarios-zernio.mjs y comentarios-meta.mjs en el modo leer. Imprime:
 *
 *   AGENDA {"red","proximos":[{"cuando":"hoy a las 7:30 p. m.","titulo":"Olímpica contra Éxito","marcas":[…]}]}   lo que sale en esa red en 3 días
 *   VIDEO {"red","post","guion","titulo","tipo","respuesta":[…],"pregunta","datos":[…],"dicho":[…],"otros":[…],"votos":{"D1":14,"Ara":9}}
 *          una vez por video con pendientes: qué cuenta, sus datos verificados (fuentes del guion), lo que ya contestamos ahí
 *          (para no repetirlo), qué más dice la gente y, en las rivalidades, cómo va la votación de los comentarios.
 *   y en cada COMENTARIO: "conocido" (esa persona ya comentó en otros videos: cuándo, qué dijo y qué le contestamos) y
 *          "menciona" (marcas que nombra: si ya tienen video en el perfil, si están programadas y cuánta gente las ha pedido).
 *   CUMPLIDO {"red","post","id","marca","titulo","salio","texto","nuestra"}: alguien pidió una marca y su video ya salió. Se le avisa
 *          en su mismo hilo, una sola vez: es la razón más fuerte para volver.
 *
 * Nada de nombres de usuario: el log es público. Sin dependencias: Node 20.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { agenda, bandos, cuandoEnPalabras, entrada, esIA, esRivalidad, guion, historial, limpio, norm, titulo } from "./agenda.mjs";

const json = (f, si) => { try { return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : si; } catch { return si; } };
const corto = (t, n) => { const s = String(t || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s; };
const diasDesde = (f, ahora) => Math.max(0, Math.floor((ahora - new Date(f)) / 864e5));

// Nombres de protagonistas que son personas, ciudades o palabras comunes: no sirven para reconocer una marca en un comentario.
const COMUNES = new Set(["exito rotundo", "colombia", "bogota", "medellin", "cali", "barranquilla", "gobierno", "congreso", "one", "bar", "rey", "sol", "dia", "gol", "metro", "claro que", "nu", "mora", "ley", "banco", "arroz", "leche", "cafe", "oro", "luna", "salud", "empresa", "familia", "colombiana", "colombiano", "gaseosa", "cerveza", "mercado", "tienda", "supermercado", "aerolinea"]);
// Marcas cuyo nombre también es una palabra: solo cuentan escritas con mayúscula, o si el comentario es casi solo eso.
const AMBIGUAS = new Set(["claro", "exito", "ara", "nu", "rica", "movil", "uno", "mora", "americana", "presto", "bary", "colonial", "ramo", "brisa", "aguila", "poker", "diana", "roa", "jet", "gol", "metro", "nosotras", "yupi", "satena", "wow", "libre", "sura", "dersa"]);

let _indice = null;
/** Marca normalizada → { nombre, ids: guiones de John donde es protagonista (en los dos primeros puestos) }. */
function indice() {
  if (_indice) return _indice;
  _indice = new Map();
  const sumar = (nombre, id) => {
    const k = norm(nombre);
    if (k.length < 2 || COMUNES.has(k) || k.split(" ").length > 4) return;
    if (!_indice.has(k)) _indice.set(k, { nombre: limpio(nombre), ids: [] });
    if (id) _indice.get(k).ids.push(id);
  };
  for (const x of historial()) if (x.narrador === "john" && x.categoria === "marcas-colombia") (x.protagonistas || []).slice(0, 2).forEach((p) => sumar(p, x.id));
  for (const m of Object.values(json("temas/marcas-primera-fila.json", {}).categorias || {}).flat()) if (typeof m === "string") sumar(m);
  return _indice;
}

/** Marcas que nombra un texto (máx. 3), sin las del video donde está. */
export function marcasEn(texto, excepto = []) {
  const t = ` ${norm(texto)} `, crudo = String(texto || ""), fuera = new Set(excepto.map(norm)), out = [];
  const palabras = t.trim().split(" ").length;
  for (const [k, v] of [...indice()].sort((a, b) => b[0].length - a[0].length)) {
    if (fuera.has(k) || !t.includes(` ${k} `) || out.some((o) => ` ${o.k} `.includes(` ${k} `))) continue;
    if (AMBIGUAS.has(k) && palabras > 3 && !new RegExp(`(^|[^\\p{L}])${v.nombre[0].toUpperCase()}${v.nombre.slice(1)}(?![\\p{L}])`, "u").test(crudo)) continue;
    out.push({ k, ...v });
    if (out.length === 3) break;
  }
  return out;
}

let _pedidos = null;
const pedidos = () => (_pedidos ||= json("temas/pedidos.json", []));

/** Qué sabemos de una marca en esa red: video publicado, video programado (sin decir la del Día) y cuántas veces la han pedido. */
function estadoMarca(m, red, salidos, ahora) {
  const pub = m.ids.filter((id) => salidos.has(id)).sort().pop();
  const prox = agenda(red, ahora, 7).find((x) => !x.dia && m.ids.includes(x.id));
  const veces = pedidos().filter((p) => norm(p.marca) === m.k).length;
  return { marca: m.nombre,
    ...(pub ? { en_el_perfil: titulo(pub), hace_dias: diasDesde(salidos.get(pub) || `${pub.slice(0, 10)}T12:00:00-05:00`, ahora) } : { sin_video: true }),
    ...(prox ? { programado: cuandoEnPalabras(prox.cuando, ahora) } : {}), ...(veces ? { pedida_antes: veces } : {}) };
}

const NEGATIVO = /\b(mal[oa]s?|peor|pesim[oa]s?|nunca|no me gusta|no compro|no voy|odio|asco|basura|porqueria|roban?|ladrones|car[oa]s?|carisim[oa]|explotan?|nada que ver|ni regalad[oa]|maluc[oa]s?|enganos[oa]|no provoca|desmejor\w+|deja mucho que desear|estafa\w*|desastre|pesadilla)\b/;
/**
 * Votos de una rivalidad según los comentarios: uno por persona (el último). Vale el nombre de un solo bando, o "1" / "2" (el
 * comentario fijado las numera). No cuentan los que nombran los dos ni los que hablan mal: no se adivina.
 * comentarios: [{ persona, texto, fecha }] → { "D1": 14, "Ara": 9 } o null si no es rivalidad.
 */
export function votos(id, comentarios) {
  const b = bandos(id);
  if (b.length !== 2 || norm(b[0]) === norm(b[1])) return null;
  const voto = new Map();
  for (const c of [...comentarios].sort((x, y) => String(x.fecha).localeCompare(String(y.fecha)))) {
    const crudo = String(c.texto || "").replace(/@\S+/g, " "), t = ` ${norm(crudo.replace(/1\uFE0F?\u20E3/g, " 1 ").replace(/2\uFE0F?\u20E3/g, " 2 "))} `;
    const a = t.includes(` ${norm(b[0])} `), z = t.includes(` ${norm(b[1])} `);
    let v = null;
    const tecla = crudo.trim().match(/^([12])\uFE0F?\u20E3/u); // empieza con 1️⃣ o 2️⃣: es un voto, diga lo que diga después
    if (tecla) v = tecla[1] === "1" ? 0 : 1;
    else if (a !== z && !NEGATIVO.test(t)) v = a ? 0 : 1;
    else if (!a && !z && /^ (el |la |voto (por )?(el )?)?(1|2)( .*)?$/.test(t) && t.trim().split(" ").length <= 4) v = / 1( |$)/.test(t) ? 0 : 1;
    if (v !== null) voto.set(c.persona || `${c.fecha}${crudo}`, v);
  }
  const n = [...voto.values()];
  return { [b[0]]: n.filter((v) => v === 0).length, [b[1]]: n.filter((v) => v === 1).length };
}

const tipoDe = (id) => {
  const g = guion(id), x = entrada(id);
  if (g?.dia || x?.serie === "dia") return "dia";
  if (g?.plantilla === "ia" || esIA(x)) return "ia";
  if (/-parte-\d+$/.test(id)) return "parte";
  return esRivalidad(id) ? "rivalidad" : "dueño";
};

/** Lo que el video cuenta y sus datos verificados: de ahí sale cualquier cifra de una respuesta. */
function fichaVideo(id) {
  const g = guion(id);
  if (!g) return {};
  return { titulo: titulo(id), tipo: tipoDe(id), respuesta: g.respuesta || [], pregunta: limpio(g.pregunta_principal),
    cuenta: corto((g.escenas || []).map((e) => limpio(e.narracion)).join(" "), 700),
    datos: (g.fuentes || []).map((f) => corto(f.afirmacion, 170)).slice(0, 8) };
}

/**
 * Junta todo lo leído en una corrida y arma las líneas de contexto.
 * Uso: const cx = contexto(red, sinUsuarios, salidos); cx.anotar({...}) por cada comentario; y al final cx.video(post, …) y cx.deComentario(…).
 */
export function contexto(red, sinUsuarios, salidos = new Map(), ahora = new Date()) {
  const personas = new Map(), posts = new Map();
  const tx = (t, n = 160) => corto(sinUsuarios(t || ""), n);
  return {
    /** persona: id interno (no se imprime). nuestras: [{ texto, fecha }] en orden. */
    anotar({ post, guion: g, persona, propio, texto, fecha, likes = 0, nuestras = [] }) {
      if (g && !salidos.has(g)) salidos.set(g, fecha);
      if (!posts.has(post)) posts.set(post, { guion: g, comentarios: [], dicho: [] });
      const p = posts.get(post);
      if (!propio) p.comentarios.push({ persona, texto, fecha, likes });
      p.dicho.push(...nuestras.map((n) => ({ ...n })));
      if (persona && !propio) personas.set(persona, [...(personas.get(persona) || []), { post, guion: g, texto, fecha, nuestra: nuestras.at(-1)?.texto || "" }]);
    },
    agenda: () => ({ red, proximos: agenda(red, ahora, 3).slice(0, 8).map((x) => ({ cuando: cuandoEnPalabras(x.cuando, ahora), titulo: x.titulo, marcas: x.dia ? [] : x.marcas.slice(0, 2), ...(x.ia ? { ia: true } : {}) })) }),
    /** Contexto del video (una vez por post con pendientes). `pendientes`: ids o textos que se van a contestar, para no repetirlos en "otros". */
    video(post, pendientes = []) {
      const p = posts.get(post);
      if (!p) return null;
      const v = p.guion ? votos(p.guion, p.comentarios) : null;
      const total = v ? Object.values(v).reduce((a, b) => a + b, 0) : 0;
      return { red, post, guion: p.guion || "", ...fichaVideo(p.guion),
        ...(v && total >= 5 ? { votos: v } : v ? { votos: "van muy pocos: no des el marcador" } : {}),
        dicho: p.dicho.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))).slice(0, 8).map((n) => tx(n.texto, 150)),
        otros: p.comentarios.filter((c) => !pendientes.includes(c.texto) && String(c.texto || "").trim().length > 3).sort((a, b) => (b.likes || 0) - (a.likes || 0) || String(b.fecha).localeCompare(String(a.fecha))).slice(0, 6).map((c) => tx(c.texto, 110)),
        comentarios: p.comentarios.length };
    },
    /** Lo que se le agrega a un COMENTARIO: si la persona ya había comentado en otros videos y qué marcas nombra. */
    deComentario({ post, guion: g, persona, texto }) {
      const otros = (personas.get(persona) || []).filter((x) => x.post !== post).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
      const u = otros[0];
      const excepto = [...(entrada(g)?.protagonistas || []), ...bandos(g)];
      const ms = marcasEn(texto, excepto).map((m) => estadoMarca(m, red, salidos, ahora));
      return {
        ...(u ? { conocido: { otros_videos: new Set(otros.map((x) => x.post)).size, hace_dias: diasDesde(u.fecha, ahora), en: titulo(u.guion) || "un video del canal", dijo: tx(u.texto, 110), ...(u.nuestra ? { le_dijimos: tx(u.nuestra, 110) } : {}) } } : {}),
        ...(ms.length ? { menciona: ms } : {}),
      };
    },
    /**
     * Pedidos cumplidos: la marca que alguien pidió ya tiene video en esta red y todavía no se le ha avisado.
     * hilos: [{ post, id, texto, fecha, nuestras: [{texto, fecha}], persona }] (comentarios de primer nivel).
     */
    cumplidos(hilos, max = 3) {
      const out = [];
      for (const p of pedidos()) {
        if (p.red !== red || out.length >= max) continue;
        // El video de esa marca: por protagonistas o, si la marca no está ahí ("Uva Postobón" va como Postobón), por la portada o el id
        const k = norm(p.marca), ids = indice().get(k)?.ids.length ? indice().get(k).ids : [...salidos.keys()].filter((i) => k.length > 3 && (` ${norm(guion(i)?.portada?.texto)} `.includes(` ${k} `) || i.includes(k.replace(/ /g, "-"))));
        const m = { nombre: limpio(p.marca), ids };
        const id = m.ids.filter((i) => salidos.has(i) && String(salidos.get(i)) > `${p.fecha}T00` && i !== p.video && tipoDe(i) !== "dia").sort((a, b) => String(salidos.get(a)).localeCompare(String(salidos.get(b))))[0];
        if (!id || diasDesde(salidos.get(id), ahora) > 21) continue;
        const h = (p.id && hilos.find((x) => x.id === p.id)) || hilos.find((x) => norm(x.texto) === norm(p.comentario) && Math.abs(new Date(x.fecha) - new Date(`${p.fecha}T12:00:00-05:00`)) < 2 * 864e5);
        if (!h || !h.nuestras.length || out.some((o) => o.id === h.id)) continue;
        if (h.nuestras.some((n) => YA_SALIO.test(n.texto) || String(n.fecha) > String(salidos.get(id)))) continue;
        out.push({ red, post: h.post, id: h.id, marca: m.nombre, titulo: titulo(id), salio: `hace ${diasDesde(salidos.get(id), ahora)} días`, texto: tx(h.texto), nuestra: tx(h.nuestras.at(-1)?.texto) });
      }
      return out;
    },
  };
}
/**
 * ¿Hay algo que contestar? Se saltan los vacíos, los que solo etiquetan a alguien y los de puro emoji o signos (nunca se responden y
 * salían en todas las corridas), y todo lo que tenga más de 14 días.
 */
export const contestable = (texto, fecha) => /[\p{L}\p{N}]/u.test(String(texto || "").replace(/@[\w.]+/g, "")) && Date.now() - Date.parse(fecha || 0) <= 14 * 864e5;

/** Texto de una publicación → id de su guion (para lo que John subió a mano o salió del archivo, que no está en los estados). */
export function indiceGuiones() {
  const plano = (s) => limpio(s).toLowerCase(), claves = [];
  for (const f of readdirSync("guiones")) {
    if (!f.endsWith(".json")) continue;
    const g = json(`guiones/${f}`, null);
    if (g?.narrador !== "john") continue;
    for (const c of [g.copy?.gancho, g.portada?.texto, g.escenas?.[0]?.narracion, (g.caption || "").slice(0, 80)]) {
      const k = plano(c).slice(0, 50);
      if (k.length >= 20) claves.push([k, f.slice(0, -5)]);
    }
  }
  return (texto) => {
    const t = plano(texto);
    let mejor = "";
    for (const [k, id] of claves) if (t.includes(k) && id > mejor) mejor = id; // si hay varias, la versión más nueva
    return mejor;
  };
}

/**
 * El log de un repo público lo ve cualquiera: sin usuarios, correos, teléfonos ni enlaces completos (de un enlace queda solo a qué sitio va,
 * que es lo que hace falta para saber si es spam). La cuenta de John queda como "@cuenta" y cualquier otra como "@otra_persona".
 */
export const sinUsuarios = (t = "") => String(t)
  .replace(/https?:\/\/(?:www\.)?([\w-]+(?:\.[\w-]+)+)\S*/gi, "[enlace a $1]")
  .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[correo]").replace(/\+?\d[\d\s().-]{7,}\d/g, "[número]")
  .replace(/@johnjrodriguez[_0-9a-z.]*/gi, "@cuenta").replace(/(^|[^\w.])@(?!cuenta\b)[A-Za-z0-9_.]{2,}/g, "$1@otra_persona");

/** Toda respuesta de pedido cumplido lleva "ya salió" (así se sabe que ya se avisó, aunque la red no guarde nada más). */
export const YA_SALIO = /ya sali[oó]/i;

/** Guiones publicados en una red según los estados de los publicadores: Map(id → fecha ISO). */
export function salidosEn(red) {
  const m = new Map();
  if (red === "tiktok" || red === "youtube") {
    for (const [id, p] of Object.entries(json("publicar/estado-tiktok.json", {}).posts?.[red] || {})) if (p?.estado === "published" && p.url && !id.startsWith("carrusel:")) m.set(id, p.en || "");
    // `en` es la hora en que se programó: la publicación es la de `cuando`.
    for (const [id, p] of Object.entries(json("publicar/estado-tiktok.json", {}).posts?.[red] || {})) if (m.has(id) && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(p.cuando || "")) m.set(id, new Date(`${p.cuando}:00-05:00`).toISOString());
    return m;
  }
  for (const f of Object.values(json("publicar/estado-john.json", {}).franjas || {})) if (String(f.item).startsWith("corto:") && f[red]?.ok) { const id = f.item.slice(6); if (!m.has(id)) m.set(id, f[red].en || ""); }
  return m;
}
