/**
 * Comentarios de TikTok (@johnjrodriguez_) y YouTube (johnrodriguez1433) con Zernio.
 * Lo usa la tarea programada "Responder comentarios · John" (Instagram y Facebook: pipeline/comentarios-meta.mjs).
 *
 * Modos (variable MODO):
 *   leer       imprime los comentarios de primer nivel que todavía no tienen respuesta de la cuenta, del más nuevo al más viejo:
 *              COMENTARIO {"red":"tiktok"|"youtube","post":<id del video>,"id":<id del comentario>,"guion":<id del guion o "">,
 *                          "video":<inicio del texto del video>,"texto":…,"fecha":…,"likes":…}
 *              y los SEGUIMIENTOS (John, 15-dic): hilos donde ya respondimos y la misma persona volvió a contestar después de
 *              nuestra última respuesta (máximo MAX_NUESTRAS respuestas de la cuenta por hilo):
 *              COMENTARIO {…,"seguimiento":true,"numero":<2, 3 o 4: cuál sería la nuestra>,"id":<id del comentario de primer nivel>,
 *                          "texto":<lo que contestó ahora>,"original":<su primer comentario>,"nuestra":<nuestra última respuesta>,
 *                          "conversacion":[<el hilo completo, en orden>]}
 *              las respuestas que la gente deja debajo de un comentario de la cuenta (la pregunta que se fija en TikTok):
 *              COMENTARIO {…,"en_pregunta":true,"hilo":<id de nuestro comentario>,"id":<id de su respuesta>,"original":<nuestra pregunta>}
 *              y otras personas que se meten en un hilo donde ya contestamos (22-dic):
 *              COMENTARIO {…,"en_hilo":true,"hilo":<id del comentario de primer nivel>,"id":<id de su mensaje>,"conversacion":[…]}
 *              Antes van las líneas de contexto: AGENDA, VIDEO y CUMPLIDO; y cada COMENTARIO puede traer "conocido" y "menciona"
 *              (qué es cada una: pipeline/contexto.mjs). Cómo se contesta: GUIA-COMENTARIOS.md.
 *              (sin nombres de usuario: el log de un repo público lo ve cualquiera)
 *   responder  publica RESPUESTAS (JSON: [{"red":"tiktok"|"youtube","post":"…","id":"<id del comentario>","texto":"…"}]).
 *              Antes de cada una vuelve a mirar que el comentario no tenga ya respuesta de la cuenta. En TikTok, además, le da like.
 *              Con "seguimiento": true, responde en el mismo hilo solo si la persona sigue teniendo la última palabra y la cuenta
 *              lleva menos de MAX_NUESTRAS respuestas ahí. Con "en_pregunta" o "en_hilo" (y "hilo"), a esa respuesta. Con
 *              "cumplido": true, avisa una sola vez que la marca que pidió ya salió (el texto tiene que decir "ya salió").
 *   ocultar    oculta los comentarios de OCULTAR (JSON: [{"red":"tiktok","post":"…","id":"…","motivo":"spam|estafa|enlace|odio"}]):
 *              solo spam, estafas, enlaces y odio o amenazas; nunca críticas, quejas ni groserías (esas se responden con respeto).
 *              Ocultar en TikTok: lo sigue viendo su autor, nadie más. YouTube no deja ocultar por la API: se salta.
 *   megusta    le da like a los comentarios de TikTok que todavía no lo tienen (YouTube no deja dar like a comentarios por
 *              la API), menos los que tienen enlaces, spam o insultos. Máximo MAX_LIKES (20) por corrida, uno cada 15-30 s.
 *   auditar    (22-dic) para medir qué respuestas traen a la gente de vuelta: una línea HILO {...} por comentario de los últimos
 *              AUDITAR_DIAS (30) días, con lo que contestamos y si la persona volvió a escribir. `p` es un número que solo sirve dentro
 *              de esa corrida para saber si es la misma persona (nunca su usuario).
 *   duplicados (22-dic) comentarios de la propia cuenta repetidos (mismo texto, mismo video): cuántos sobran. Con BORRAR=1 borra los
 *              sobrantes que nadie contestó y deja uno (el fijado, el que tenga respuestas o likes; si no, el primero).
 * Sin dependencias: Node 20.
 */
import { createHmac } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { entrada, norm } from "./agenda.mjs";
import { YA_SALIO, contestable, contexto, indiceGuiones, salidosEn, sinUsuarios } from "./contexto.mjs";

const API = "https://zernio.com/api/v1";
const KEY = process.env.ZERNIO_API_KEY || "";
const CUENTAS = { tiktok: "6b14a9272b679400eb148bc6", youtube: "6b14a9667892f7a2b48259aa" };
const MODO = process.env.MODO || "leer";
const MAX_RESPUESTAS = 20; // por corrida: más seguidas parecen un bot (6-dic, TikTok ocultó una respuesta)
const MAX_TEXTO = 150; // TikTok no deja respuestas más largas
const MAX_LIKES = Number(process.env.MAX_LIKES || 20); // 7-dic: 60 por corrida daba ráfagas de 90 likes en una hora
// Respuestas de la cuenta por hilo. 15-dic: 2 (John: contestar una vez más si la persona responde). 22-dic: 4, porque en 30 días 27
// personas volvieron 2 o más veces al mismo hilo y se quedaron hablando solas: son las que más quieren conversar.
const MAX_NUESTRAS = 4;
const MAX_OCULTAR = 20;
const DIAS_SEGUIMIENTO = 7; // seguimientos y respuestas a nuestra pregunta: solo de la última semana
const reciente = (f) => Date.now() - Date.parse(f || 0) <= DIAS_SEGUIMIENTO * 864e5;

// E9 (John, 15-dic: "Día N hasta que una marca colombiana me dé una entrevista"). Las cuentas oficiales de las marcas están en
// temas/cuentas-marcas.json. Si una comenta, es el primer escalón de la serie: nunca se le responde ni se oculta sola.
// El log la marca con una línea MARCA para que la tarea le avise a John, y él contesta en persona.
const MARCAS = new Map();
try {
  const c = JSON.parse(await readFile("temas/cuentas-marcas.json", "utf8"));
  for (const [marca, x] of Object.entries(c)) for (const red of ["tiktok", "youtube", "instagram"]) if (x?.[red]) MARCAS.set(String(x[red]).toLowerCase().replace(/^@/, ""), marca);
} catch { /* sin archivo: no hay marcas que vigilar */ }
const NOMBRES_MARCA = new Map([...new Set(MARCAS.values())].map((m) => [m.toLowerCase(), m]));
/** { marca, segura }: segura si coincide el usuario; si solo coincide el nombre visible, puede ser cualquiera. */
function coincide(from) {
  if (!from) return null;
  if ("marca" in from) return from.marca; // comentario guardado entre corridas (ver "caché")
  for (const k of [from.username, from.handle, from.userName, from.uniqueId]) {
    const m = MARCAS.get(String(k || "").toLowerCase().replace(/^@/, ""));
    if (m) return { marca: m, segura: true };
  }
  const n = NOMBRES_MARCA.get(String(from.name || from.displayName || "").toLowerCase().trim());
  return n ? { marca: n, segura: false } : null;
}
const TODAS = Symbol("también las dudosas");
/**
 * La marca que comentó, o null. Con el usuario exacto, siempre. Si solo coincide el nombre visible, cuenta únicamente en un video de esa marca:
 * del 24 al 29-dic una persona de nombre "Ramo" dio 33 avisos falsos al día en el video de Vanti y se quedó sin respuesta.
 */
function marcaDe(from, guion) {
  const m = coincide(from);
  if (!m || m.segura || guion === TODAS) return m;
  return guion && [...(entrada(guion)?.protagonistas || [])].some((p) => norm(p) === norm(m.marca)) ? m : null;
}

// Comentarios que ya respondimos aunque TikTok ya no muestre la respuesta (la oculta su filtro de spam).
// Sin esto, la tarea los vuelve a ver "sin respuesta" cada 30 minutos (7-dic: 10 comentarios, 96 intentos con 422).
// Se guarda entre corridas con actions/cache (ver comentarios-zernio.yml).
const RESPONDIDOS = ".estado/respondidos-zernio.json";
let respondidos = new Set();
try { respondidos = new Set(JSON.parse(await readFile(RESPONDIDOS, "utf8"))); } catch {}
async function guardarRespondidos() {
  await mkdir(".estado", { recursive: true });
  await writeFile(RESPONDIDOS, JSON.stringify([...respondidos].slice(-3000)));
}
// No se les da like a enlaces, spam ni insultos (un like se ve como que la cuenta está de acuerdo).
const NO_LIKE = /https?:\/\/|www\.|\.com\b|direct|dirесt|te ayudamos|cancelar tu servicio|ladr[oó]n|ladrones|ratas?\b|porquer[ií]a|\bkk\b|cafres?|hp\b|hijueputa|malparid|gonorrea|estafa|mierda/i;

const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
const pausa = (min, max) => espera((min + Math.random() * (max - min)) * 1000); // intervalos irregulares, como una persona
async function z(method, ruta, body, intento = 0) {
  if (method === "GET") await espera(700); // Zernio limita las lecturas seguidas
  const res = await fetch(`${API}${ruta}`, {
    method,
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", ...(body?.__clave || body?.commentId ? { "Idempotency-Key": body.__clave || `resp-${body.commentId}` } : {}) },
    body: body ? JSON.stringify(Object.fromEntries(Object.entries(body).filter(([k]) => k !== "__clave"))) : undefined,
  });
  const t = await res.text();
  let j = {};
  try { j = JSON.parse(t); } catch {}
  if (res.status === 429 && intento < 6) {
    const seg = Number((t.match(/after (\d+) second/) || [])[1] || 15);
    await espera((seg + 1) * 1000);
    return z(method, ruta, body, intento + 1);
  }
  if (!res.ok) throw new Error(`${method} ${ruta.split("?")[0]}: ${res.status} ${j.error || j.message || t.slice(0, 200)}`);
  return j;
}

async function postsConComentarios(cuenta) {
  const out = [];
  let cursor = "";
  for (let i = 0; i < 10; i++) {
    const j = await z("GET", `/inbox/comments?accountId=${cuenta}&minComments=1&limit=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
    out.push(...(j.data || []).filter((p) => p.commentCount > 0));
    if (!j.pagination?.hasMore || !j.pagination?.nextCursor) break;
    cursor = j.pagination.nextCursor;
  }
  return out;
}

async function comentarios(post, cuenta) {
  const out = [];
  let cursor = "";
  for (let i = 0; i < 10; i++) {
    const j = await z("GET", `/inbox/comments/${post}?accountId=${cuenta}&limit=100&view=full${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
    out.push(...(j.comments || []));
    if (!j.pagination?.hasMore || !(j.pagination?.cursor || j.pagination?.nextCursor)) break;
    cursor = j.pagination.cursor || j.pagination.nextCursor;
  }
  return out;
}
/**
 * Lo mismo, pero un video que falla no tumba a los demás. El 21-dic se borró a mano un video de TikTok y su 400 cortaba la
 * lectura de toda la red: desde las 4:19 p. m. casi ninguna corrida contestó comentarios de TikTok.
 */
let fallos = 0, fallo = false; // fallo: si el último video no se pudo leer
async function comentariosDe(p, cuenta) {
  try { const c = await comentarios(p.id, cuenta); fallos = 0; fallo = false; return c; }
  catch (e) {
    fallo = true;
    if (/: (401|403|429)\b/.test(e.message) || ++fallos >= 5) throw e; // esto sí es de toda la cuenta
    console.log(`· video ${p.id}: sus comentarios no se pudieron leer (${e.message.split(": ").slice(-1)[0]}); sigo con los demás`);
    return [];
  }
}
const respondido = (c) => (c.replies || []).some((r) => r.from?.isOwner);

// ---------- caché ----------
// Leer los comentarios de los ~250 videos tomaba 7 minutos en cada corrida (y más de 20 si Zernio frena), y contestar rápido es lo que hace
// volver a la gente (25 % en los primeros 30 minutos, 15 % después de 12 horas). Desde el 22-dic se piden primero los videos de los últimos
// 3 días, luego los que cambiaron de número de comentarios (en TikTok y YouTube ese número incluye las respuestas) y, con el tiempo que
// quede, los que nunca se han leído y unos pocos viejos para repasar. Lo demás sale de lo guardado entre corridas (actions/cache). Se guarda
// sin usuarios: cada persona es un código que solo sirve para comparar.
const CACHE = ".estado/comentarios-zernio.json";
const PRESUPUESTO = { tiktok: 240e3, youtube: 60e3 }; // cuánto tiempo se lee en cada red por corrida; lo que falte sigue en la próxima
const REPASO = 8; // videos viejos que se releen por corrida, aunque no hayan cambiado
let guardado = { v: 3, posts: {} };
try { const c = JSON.parse(await readFile(CACHE, "utf8")); if (c.v === 3) guardado = c; } catch {}
const persona = (f) => { const k = String(f?.id || f?.username || f?.name || ""); return k ? createHmac("sha256", KEY || "x").update(k).digest("hex").slice(0, 16) : ""; };
const quien = (f) => ({ id: persona(f), isOwner: !!f?.isOwner, marca: f?.isOwner ? null : marcaDe(f, TODAS) });
const ligero = (c) => ({ id: c.id, from: quien(c.from), message: sinUsuarios(c.message || ""), createdTime: c.createdTime, likeCount: c.likeCount || 0, ...(c.isHidden ? { isHidden: true } : {}), ...(c.isPinned ? { isPinned: true } : {}),
  ...(c.replyCount ? { replyCount: c.replyCount } : {}), ...(c.replies?.length ? { replies: c.replies.map(ligero) } : {}) });
let pedidosApi = 0;
/** Pone al día lo guardado de esos videos, en orden de importancia, sin pasarse del tiempo. Devuelve cuántos quedaron para la próxima. */
async function ponerAlDia(red, posts, cuenta) {
  const g = (p) => guardado.posts[`${red}:${p.id}`], nuevo = (p) => Date.now() - Date.parse(p.createdTime || 0) < 3 * 864e5;
  const viejos = posts.filter((p) => !nuevo(p));
  const orden = [...posts.filter(nuevo), ...viejos.filter((p) => g(p) && g(p).n !== p.commentCount), ...viejos.filter((p) => !g(p)),
    ...viejos.filter((p) => g(p) && g(p).n === p.commentCount && Date.now() - g(p).t > 20 * 3600e3).sort((a, b) => g(a).t - g(b).t).slice(0, REPASO)];
  const fin = Date.now() + PRESUPUESTO[red];
  let faltan = 0;
  for (const p of orden) {
    if (Date.now() > fin) { faltan++; continue; }
    pedidosApi++;
    const c = (await comentariosDe(p, cuenta)).map(ligero);
    if (!fallo) guardado.posts[`${red}:${p.id}`] = { n: p.commentCount, t: Date.now(), c }; // si falló, queda lo que había
    if (pedidosApi % 20 === 0) await guardarCache();
  }
  return faltan;
}
async function respuestasGuardadas(post, cuenta, c) {
  if (c.completo || (c.replyCount || 0) <= (c.replies || []).length) return c.replies || [];
  pedidosApi++;
  c.replies = (await respuestas(post, cuenta, c)).map((r) => ("marca" in (r.from || {}) ? r : ligero(r)));
  c.completo = true;
  return c.replies;
}
async function guardarCache() {
  await mkdir(".estado", { recursive: true });
  await writeFile(CACHE, JSON.stringify(guardado));
}
const porHora = (a, b) => String(a.createdTime).localeCompare(String(b.createdTime));
/** El hilo completo (últimos 8 mensajes), para que la respuesta siga la conversación y no la repita. */
const conversacion = (c, reps) => [c, ...reps.slice().sort(porHora)].slice(-8)
  .map((r) => `${r.from?.isOwner ? "nosotros" : r === c || (c.from?.id && r.from?.id === c.from.id) ? "la persona" : "otra persona"}: ${sinUsuarios(r.message || "").replace(/\s+/g, " ").slice(0, 160)}`);
/** Otras personas (ni la cuenta ni quien abrió el hilo) que escribieron después de nuestra última respuesta, en los últimos 3 días. */
function tercerosDe(c, reps) {
  const ultima = reps.filter((r) => r.from?.isOwner).map((r) => String(r.createdTime || "")).sort().pop();
  if (!ultima || !c.from?.id) return [];
  return reps.filter((r) => !r.from?.isOwner && !r.isHidden && r.from?.id && r.from.id !== c.from.id && String(r.createdTime || "") > ultima
    && Date.now() - Date.parse(r.createdTime || 0) <= 3 * 864e5 && String(r.message || "").trim().length > 2);
}

/** Todas las respuestas de un comentario (la lista trae hasta 3; si hay más, se piden). */
async function respuestas(post, cuenta, c) {
  const r = c.replies || [];
  if ((c.replyCount || 0) <= r.length) return r;
  try {
    const j = await z("GET", `/inbox/comments/${post}?accountId=${cuenta}&commentId=${c.id}&limit=50&view=full`);
    return j.comments?.length ? j.comments : r;
  } catch { return r; }
}
/**
 * ¿La persona volvió a contestar después de nuestra respuesta? Devuelve su última respuesta (del mismo autor del comentario,
 * posterior a nuestra última) si la cuenta lleva menos de MAX_NUESTRAS respuestas en el hilo; si no, null.
 */
function seguimientoDe(c, reps) {
  const nuestras = reps.filter((r) => r.from?.isOwner);
  if (!nuestras.length || nuestras.length >= MAX_NUESTRAS) return null;
  const ultima = nuestras.map((r) => String(r.createdTime || "")).sort().pop();
  const suyas = reps.filter((r) => !r.from?.isOwner && !r.isHidden && String(r.createdTime || "") > ultima
    && (!c.from?.id || !r.from?.id || r.from.id === c.from.id));
  return suyas.sort((a, b) => String(a.createdTime).localeCompare(String(b.createdTime))).pop() || null;
}

async function main() {
  if (!KEY) throw new Error("Falta ZERNIO_API_KEY");
  if (MODO === "leer") {
    const guionDe = indiceGuiones();
    for (const [red, cuenta] of Object.entries(CUENTAS)) {
      try {
        const lista = [], hilos = [];
        const cx = contexto(red, sinUsuarios, salidosEn(red)); // quién es la persona, qué dice el video, qué sigue (contexto.mjs)
        const posts = await postsConComentarios(cuenta), faltan = await ponerAlDia(red, posts, cuenta);
        if (faltan) console.log(`· ${red}: ${faltan} videos viejos quedan para la próxima corrida`);
        for (const p of posts) {
          const guion = guionDe(p.content);
          for (const c of guardado.posts[`${red}:${p.id}`]?.c || []) {
            cx.anotar({ post: p.id, guion, persona: c.from?.id || c.from?.username, propio: !!c.from?.isOwner, texto: c.message || "", fecha: c.createdTime, likes: c.likeCount || 0,
              nuestras: (c.replies || []).filter((r) => r.from?.isOwner).sort(porHora).map((r) => ({ texto: r.message || "", fecha: r.createdTime })) });
            if (c.isHidden) continue;
            if (c.from?.isOwner) {
              // Respuestas a nuestro propio comentario (la pregunta fijada): cada una se contesta una vez.
              if (!c.replyCount) continue;
              for (const r of await respuestasGuardadas(p.id, cuenta, c)) {
                if (r.from?.isOwner || r.isHidden) continue;
                cx.anotar({ post: p.id, guion, persona: r.from?.id || r.from?.username, texto: r.message || "", fecha: r.createdTime, likes: r.likeCount || 0 }); // cuenta como voto y como visita
                if (respondidos.has(r.id)) continue;
                if (!reciente(r.createdTime)) continue;
                const mr = marcaDe(r.from, guion);
                if (mr) { console.log(`MARCA ${JSON.stringify({ red, marca: mr.marca, segura: mr.segura, post: p.id, id: r.id, hilo: c.id, guion, texto: sinUsuarios(r.message || ""), fecha: r.createdTime })}`); continue; }
                lista.push({ red, post: p.id, id: r.id, en_pregunta: true, hilo: c.id, guion, video: String(p.content || "").slice(0, 120),
                  texto: r.message || "", original: c.message || "", fecha: r.createdTime, likes: r.likeCount || 0, _p: r.from?.id || r.from?.username });
              }
              continue;
            }
            const mc = marcaDe(c.from, guion);
            if (mc) console.log(`MARCA ${JSON.stringify({ red, marca: mc.marca, segura: mc.segura, post: p.id, id: c.id, guion, texto: sinUsuarios(c.message || ""), fecha: c.createdTime, respondido: respondido(c) })}`);
            const _p = c.from?.id || c.from?.username;
            if (!respondido(c)) {
              if (respondidos.has(c.id)) continue;
              lista.push({ red, post: p.id, id: c.id, guion, video: String(p.content || "").slice(0, 120), texto: c.message || "", fecha: c.createdTime, likes: c.likeCount || 0, ...(mc ? { marca: mc.marca, no_responder: true } : {}), _p });
              continue;
            }
            const reps = await respuestasGuardadas(p.id, cuenta, c);
            const nuestras = reps.filter((r) => r.from?.isOwner).sort(porHora);
            hilos.push({ post: p.id, id: c.id, texto: c.message || "", fecha: c.createdTime, nuestras: nuestras.map((r) => ({ texto: r.message || "", fecha: r.createdTime })) });
            const s = seguimientoDe(c, reps);
            if (s && reciente(s.createdTime) && !respondidos.has(`${c.id}#${nuestras.length + 1}`)) {
              lista.push({ red, post: p.id, id: c.id, seguimiento: true, numero: nuestras.length + 1, guion, video: String(p.content || "").slice(0, 120), texto: s.message || "",
                original: c.message || "", nuestra: nuestras.at(-1)?.message || "", conversacion: conversacion(c, reps), fecha: s.createdTime, likes: s.likeCount || 0, _p });
              continue;
            }
            // Otra persona se metió en un hilo donde ya contestamos (22-dic: 189 en 30 días y nadie les respondía).
            for (const t of tercerosDe(c, reps)) {
              if (respondidos.has(t.id) || marcaDe(t.from, guion)) continue;
              lista.push({ red, post: p.id, id: t.id, en_hilo: true, hilo: c.id, guion, video: String(p.content || "").slice(0, 120), texto: t.message || "", original: c.message || "",
                conversacion: conversacion(c, reps), fecha: t.createdTime, likes: t.likeCount || 0, _p: t.from?.id || t.from?.username });
            }
          }
        }
        lista.splice(0, lista.length, ...lista.filter((c) => c.marca || contestable(c.texto, c.fecha)));
        const n = (f) => lista.filter(f).length;
        console.log(`== ${red}: ${n((x) => !x.seguimiento && !x.en_pregunta && !x.en_hilo)} comentario(s) sin respuesta, ${n((x) => x.seguimiento)} seguimiento(s), ${n((x) => x.en_pregunta)} respuesta(s) a nuestra pregunta y ${n((x) => x.en_hilo)} de otras personas en hilos nuestros`);
        const cumplidos = cx.cumplidos(hilos);
        if (lista.length || cumplidos.length) console.log(`AGENDA ${JSON.stringify(cx.agenda())}`);
        for (const post of new Set([...lista, ...cumplidos].map((c) => c.post))) {
          const v = cx.video(post, lista.filter((c) => c.post === post).map((c) => c.texto));
          if (v) console.log(`VIDEO ${JSON.stringify(v)}`);
        }
        for (const c of cumplidos) console.log(`CUMPLIDO ${JSON.stringify(c)}`);
        for (const { _p, ...c } of lista.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))) {
          Object.assign(c, cx.deComentario({ post: c.post, guion: c.guion, persona: _p, texto: c.texto }));
          for (const k of ["texto", "original", "nuestra", "video"]) if (c[k]) c[k] = sinUsuarios(c[k]);
          console.log(`COMENTARIO ${JSON.stringify(c)}`);
        }
      } catch (e) { console.log(`== ${red}: ✘ ${e.message}`); }
    }
    await guardarCache();
    console.log(`== lecturas a Zernio: ${pedidosApi} (guardados: ${Object.keys(guardado.posts).length} videos)`);
    return;
  }
  if (MODO === "auditar") {
    const guionDe = indiceGuiones();
    const desde = new Date(Date.now() - Number(process.env.AUDITAR_DIAS || 30) * 864e5).toISOString();
    const personas = new Map();
    const numero = (f) => { const k = String(f?.id || f?.username || f?.name || ""); if (!k) return 0; if (!personas.has(k)) personas.set(k, personas.size + 1); return personas.get(k); };
    const txt = (t) => sinUsuarios(t || "").replace(/\s+/g, " ").slice(0, 220);
    for (const [red, cuenta] of Object.entries(CUENTAS)) {
      try {
        let n = 0;
        for (const p of await postsConComentarios(cuenta)) {
          if (String(p.createdTime || "") && String(p.createdTime) < new Date(Date.now() - 60 * 864e5).toISOString()) continue;
          const guion = guionDe(p.content);
          for (const c of await comentariosDe(p, cuenta)) {
            if (String(c.createdTime || "") < desde) continue;
            const reps = (c.replyCount || 0) ? await respuestas(p.id, cuenta, c) : c.replies || [];
            const nuestras = reps.filter((r) => r.from?.isOwner).sort(porHora);
            const n1 = nuestras[0];
            const vuelta = n1 ? reps.filter((r) => !r.from?.isOwner && String(r.createdTime) > String(n1.createdTime) && (!c.from?.id || !r.from?.id || r.from.id === c.from.id)).sort(porHora) : [];
            console.log(`HILO ${JSON.stringify({ red, post: p.id, guion, p: numero(c.from), mia: !!c.from?.isOwner, fijado: !!c.isPinned, t: txt(c.message), f: c.createdTime, l: c.likeCount || 0,
              n: n1 ? txt(n1.message) : "", fn: n1?.createdTime || "", ln: n1?.likeCount || 0, nn: nuestras.length, n2: nuestras[1] ? txt(nuestras[1].message) : "",
              v: vuelta.length, vt: vuelta[0] ? txt(vuelta[0].message) : "", otros: reps.filter((r) => !r.from?.isOwner).length })}`);
            n++;
          }
        }
        console.log(`== ${red}: ${n} hilos`);
      } catch (e) { console.log(`== ${red}: ✘ ${e.message}`); }
    }
    return;
  }
  if (MODO === "duplicados") {
    const borrar = process.env.BORRAR === "1";
    const norm = (t) => String(t || "").toLowerCase().replace(/\s+/g, " ").trim();
    let sobran = 0, borrados = 0, fallas = 0;
    for (const [red, cuenta] of Object.entries(CUENTAS)) {
      for (const p of await postsConComentarios(cuenta)) {
        const grupos = new Map();
        for (const c of await comentariosDe(p, cuenta)) if (c.from?.isOwner && norm(c.message).length > 5) grupos.set(norm(c.message), [...(grupos.get(norm(c.message)) || []), c]);
        for (const g of grupos.values()) {
          if (g.length < 2) continue;
          g.sort((a, b) => Number(!!b.isPinned) - Number(!!a.isPinned) || (b.replyCount || 0) - (a.replyCount || 0) || (b.likeCount || 0) - (a.likeCount || 0) || String(a.createdTime).localeCompare(String(b.createdTime)));
          const extra = g.slice(1).filter((c) => !c.replyCount && !c.isPinned);
          sobran += extra.length;
          console.log(`DUPLICADO ${red} ${p.id}: ${g.length} veces "${String(g[0].message).slice(0, 80)}" → sobran ${extra.length}`);
          if (!borrar) continue;
          for (const c of extra) {
            if (fallas >= 10) { console.log("✘ demasiados errores seguidos: paro"); process.exitCode = 1; return; }
            try { await z("DELETE", `/inbox/comments/${p.id}?accountId=${cuenta}&commentId=${encodeURIComponent(c.id)}`); borrados++; fallas = 0; }
            catch (e) { fallas++; console.log(`✘ borrar ${red} ${c.id}: ${e.message}`); }
            await pausa(2, 4);
          }
        }
      }
    }
    console.log(`== duplicados: sobran ${sobran}, borrados ${borrados}`);
    return;
  }
  if (MODO === "responder") {
    let lista = [];
    try { lista = JSON.parse(process.env.RESPUESTAS || "[]"); } catch { throw new Error("RESPUESTAS no es JSON válido"); }
    if (lista.length > MAX_RESPUESTAS) { console.log(`== llegaron ${lista.length}; se publican ${MAX_RESPUESTAS} y el resto queda para la próxima corrida`); lista = lista.slice(0, MAX_RESPUESTAS); }
    const cache = new Map(); // comentarios de cada video, leídos una vez por corrida
    for (const r of lista) {
      const texto = String(r.texto || "").trim();
      const cuenta = CUENTAS[r.red];
      if (!cuenta || !r.post || !r.id || !texto) { console.log(`✘ respuesta inválida: ${JSON.stringify(r).slice(0, 120)}`); continue; }
      if (texto.length > MAX_TEXTO || /https?:\/\//i.test(texto)) { console.log(`✘ ${r.red} ${r.id}: más de ${MAX_TEXTO} caracteres o con enlace; no se publica`); continue; }
      try {
        if (!cache.has(r.post)) cache.set(r.post, await comentarios(r.post, cuenta));
        if (r.en_pregunta === true) {
          const hilo = cache.get(r.post).find((c) => c.id === r.hilo && c.from?.isOwner);
          const suya = hilo && (await respuestas(r.post, cuenta, hilo)).find((x) => x.id === r.id && !x.from?.isOwner);
          if (!suya) { console.log(`= ${r.red} ${r.id}: la respuesta a nuestra pregunta ya no está`); continue; }
          if (respondidos.has(r.id)) { console.log(`= ${r.red} ${r.id}: ya le contestamos`); continue; }
          if (marcaDe(suya.from)) { console.log(`= ${r.red} ${r.id}: es de la marca ${marcaDe(suya.from).marca}; la contesta John`); continue; }
          let j;
          try { j = await z("POST", `/inbox/comments/${r.post}`, { accountId: cuenta, commentId: r.id, message: texto }); }
          catch (e) {
            if (/Idempotency-Key was already used/i.test(e.message)) { respondidos.add(r.id); console.log(`= ${r.red} ${r.id}: ya le habíamos respondido`); continue; }
            // Si la red no deja responder a una respuesta, se contesta en el hilo de nuestro comentario.
            j = await z("POST", `/inbox/comments/${r.post}`, { accountId: cuenta, commentId: r.hilo, message: texto, __clave: `resp-${r.id}-hilo` });
          }
          respondidos.add(r.id);
          console.log(`✔ ${r.red} ${r.id} (respuesta a nuestra pregunta) → ${j.data?.commentId || "ok"}`);
          if (r.red === "tiktok" && !suya.isLiked && !NO_LIKE.test(suya.message || "")) {
            try { await z("POST", `/inbox/comments/${r.post}/${r.id}/like`, { accountId: cuenta }); console.log(`♥ ${r.red} ${r.id}`); }
            catch (e) { console.log(`  (sin like: ${e.message})`); }
          }
          await pausa(20, 30);
          continue;
        }
        if (r.en_hilo === true) {
          // Otra persona dentro de un hilo donde ya contestamos: se le responde a ella, una vez.
          const abre = cache.get(r.post).find((c) => c.id === r.hilo);
          const reps = abre ? await respuestas(r.post, cuenta, abre) : [];
          const suya = reps.find((x) => x.id === r.id && !x.from?.isOwner);
          if (!suya || respondidos.has(r.id)) { console.log(`= ${r.red} ${r.id}: ya no está o ya le contestamos`); continue; }
          if (marcaDe(suya.from)) { console.log(`= ${r.red} ${r.id}: es de la marca ${marcaDe(suya.from).marca}; la contesta John`); continue; }
          let j;
          try { j = await z("POST", `/inbox/comments/${r.post}`, { accountId: cuenta, commentId: r.id, message: texto }); }
          catch (e) {
            if (!/Idempotency-Key was already used/i.test(e.message)) throw e;
            respondidos.add(r.id); console.log(`= ${r.red} ${r.id}: ya le habíamos respondido`); continue;
          }
          respondidos.add(r.id);
          console.log(`✔ ${r.red} ${r.id} (otra persona en el hilo) → ${j.data?.commentId || "ok"}`);
          await pausa(20, 30);
          continue;
        }
        const actual = cache.get(r.post).find((c) => c.id === r.id);
        if (!actual) { console.log(`= ${r.red} ${r.id}: el comentario ya no está`); continue; }
        if (marcaDe(actual.from)) { console.log(`= ${r.red} ${r.id}: es de la marca ${marcaDe(actual.from).marca}; la contesta John`); continue; }
        const seg = r.seguimiento === true, cumplido = r.cumplido === true;
        const reps = seg || cumplido ? await respuestas(r.post, cuenta, actual) : [];
        const num = reps.filter((x) => x.from?.isOwner).length + 1; // 2.ª, 3.ª o 4.ª respuesta nuestra en el hilo
        const clave = cumplido ? `${r.id}#cumplido` : seg ? `${r.id}#${num}` : r.id;
        if (cumplido) {
          // Pidió una marca y su video ya salió: se le avisa una sola vez, en su mismo comentario.
          if (!YA_SALIO.test(texto)) { console.log(`✘ ${r.red} ${r.id}: el aviso de un pedido cumplido tiene que decir "ya salió"; no se publica`); continue; }
          if (respondidos.has(clave) || reps.some((x) => x.from?.isOwner && YA_SALIO.test(x.message || ""))) { console.log(`= ${r.red} ${r.id}: ya le avisamos`); continue; }
        } else if (seg) {
          if (respondidos.has(clave) || !seguimientoDe(actual, reps)) { console.log(`= ${r.red} ${r.id}: el seguimiento ya no aplica (ya le contestamos o no hay respuesta nueva)`); continue; }
        } else if (respondido(actual) || respondidos.has(r.id)) { console.log(`= ${r.red} ${r.id}: ya tenía respuesta`); continue; }
        let j;
        try { j = await z("POST", `/inbox/comments/${r.post}`, { accountId: cuenta, commentId: r.id, message: texto, ...(cumplido ? { __clave: `resp-${r.id}-cumplido` } : seg ? { __clave: `resp-${r.id}-${num}` } : {}) }); }
        catch (e) {
          if (!/Idempotency-Key was already used/i.test(e.message)) throw e;
          respondidos.add(clave);
          console.log(`= ${r.red} ${r.id}: ya le habíamos respondido (la respuesta no se ve: oculta)`);
          continue;
        }
        respondidos.add(clave);
        (actual.replies ||= []).push({ from: { isOwner: true }, createdTime: new Date().toISOString() });
        console.log(`✔ ${r.red} ${r.id}${cumplido ? " (pedido cumplido)" : seg ? ` (seguimiento, ${num}.ª nuestra)` : ""} → ${j.data?.commentId || "ok"}`);
        if (!seg && !cumplido && r.red === "tiktok" && !actual.isLiked && !NO_LIKE.test(actual.message || "")) {
          try { await z("POST", `/inbox/comments/${r.post}/${r.id}/like`, { accountId: cuenta }); actual.isLiked = true; console.log(`♥ ${r.red} ${r.id}`); }
          catch (e) { console.log(`  (sin like: ${e.message})`); }
        }
      } catch (e) { console.log(`✘ ${r.red} ${r.id}: ${e.message}`); }
      await pausa(20, 30); // despacio: muchas respuestas seguidas parecen spam
    }
    await guardarRespondidos();
    return;
  }
  if (MODO === "ocultar") {
    let lista = [];
    try { lista = JSON.parse(process.env.OCULTAR || "[]"); } catch { throw new Error("OCULTAR no es JSON válido"); }
    if (lista.length > MAX_OCULTAR) { console.log(`== llegaron ${lista.length}; se ocultan ${MAX_OCULTAR}`); lista = lista.slice(0, MAX_OCULTAR); }
    let n = 0;
    for (const o of lista) {
      const motivo = String(o.motivo || "");
      if (o.red !== "tiktok") { console.log(`· ${o.red} ${o.id}: esta red no deja ocultar por la API; se deja`); continue; }
      if (!o.post || !o.id || !["spam", "estafa", "enlace", "odio"].includes(motivo)) { console.log(`✘ inválido: ${JSON.stringify({ red: o.red, id: o.id, motivo })}`); continue; }
      try {
        const c = (await comentarios(o.post, CUENTAS.tiktok)).find((x) => x.id === o.id);
        if (c && marcaDe(c.from, TODAS)) { console.log(`= tiktok ${o.id}: es de la marca ${marcaDe(c.from, TODAS).marca}; no se oculta`); continue; }
        await z("POST", `/inbox/comments/${o.post}/${o.id}/hide`, { accountId: CUENTAS.tiktok }); n++; console.log(`⊘ tiktok ${o.id} (${motivo})`);
      }
      catch (e) { console.log(`✘ ocultar tiktok ${o.id}: ${e.message}`); }
      await pausa(5, 10);
    }
    console.log(`== ocultados: ${n}`);
    return;
  }
  if (MODO === "megusta") {
    let n = 0, fallas = 0;
    const cuenta = CUENTAS.tiktok;
    // Solo los videos de los últimos 10 días y los que tuvieron movimiento: antes releía los ~250 cada media hora
    const movidos = (await postsConComentarios(cuenta)).filter((p) => Date.now() - Date.parse(p.createdTime || 0) < 10 * 864e5 || (guardado.posts[`tiktok:${p.id}`] && guardado.posts[`tiktok:${p.id}`].n !== p.commentCount));
    for (const p of movidos) {
      if (n >= MAX_LIKES || fallas >= 5) break;
      for (const c of await comentariosDe(p, cuenta)) {
        if (n >= MAX_LIKES || fallas >= 5) break;
        if (c.from?.isOwner || c.isLiked || c.isHidden || NO_LIKE.test(c.message || "")) continue;
        try { await z("POST", `/inbox/comments/${p.id}/${c.id}/like`, { accountId: cuenta }); n++; console.log(`♥ tiktok ${c.id}`); }
        catch (e) { fallas++; console.log(`✘ like tiktok ${c.id}: ${e.message}`); }
        await pausa(15, 30);
      }
    }
    console.log(`== likes dados: ${n}${n >= MAX_LIKES ? " (tope de la corrida; quedan más)" : ""}`);
    return;
  }
  throw new Error(`MODO desconocido: ${MODO}`);
}

main().catch((e) => { console.error(`✘ ${e.message}`); process.exitCode = 1; });
