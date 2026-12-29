/**
 * Comentarios de Instagram (@johnjrodriguez09) y de la Página de Facebook "John - Marcas de Colombia", con la API de Meta.
 * Lo usa la tarea programada "Responder comentarios · John" (TikTok y YouTube los maneja con Zernio directamente).
 *
 * Modos (variable MODO):
 *   leer       imprime los comentarios que todavía no tienen respuesta de la cuenta, uno por línea:
 *              COMENTARIO {"red":"ig"|"fb","post":…,"id":…,"guion":<id del guion o "">,"video":<primera línea del texto>,"texto":…,"fecha":…}
 *              y los SEGUIMIENTOS (John, 15-dic): hilos donde ya respondimos y la misma persona volvió a contestar después de
 *              nuestra última respuesta (máximo MAX_NUESTRAS respuestas de la cuenta por hilo):
 *              COMENTARIO {…,"seguimiento":true,"numero":<2, 3 o 4>,"id":<id del comentario de primer nivel>,"texto":<lo que contestó
 *                          ahora>,"original":<su primer comentario>,"nuestra":<nuestra última respuesta>,"conversacion":[…]}
 *              desde el 22-dic, también quien contesta debajo de un comentario de la cuenta ("en_pregunta") y otras personas que se
 *              meten en un hilo donde ya contestamos ("en_hilo"), con "hilo" = id del comentario que abre el hilo.
 *              Antes van las líneas de contexto: AGENDA, VIDEO y CUMPLIDO; y cada COMENTARIO puede traer "conocido" y "menciona"
 *              (qué es cada una: pipeline/contexto.mjs). Cómo se contesta: GUIA-COMENTARIOS.md.
 *              (sin nombres de usuario: el log de un repo público lo ve cualquiera)
 *   responder  publica las respuestas de RESPUESTAS (JSON: [{"red":"ig"|"fb","id":"<id del comentario>","texto":"…"}]).
 *              Antes de cada una vuelve a mirar que no tenga ya respuesta de la cuenta, para no contestar dos veces.
 *              En Facebook, además, la Página le da like al comentario. Con "seguimiento": true responde en el mismo hilo solo si
 *              la persona sigue teniendo la última palabra y la cuenta lleva menos de MAX_NUESTRAS respuestas ahí. Con "en_pregunta" o
 *              "en_hilo" (y "hilo"), a esa persona. Con "cumplido": true, avisa una vez que la marca que pidió ya salió.
 *   ocultar    oculta los comentarios de OCULTAR (JSON: [{"red":"ig"|"fb","id":"…","motivo":"spam|estafa|enlace|odio"}]): solo spam,
 *              estafas, enlaces y odio o amenazas; nunca críticas, quejas ni groserías (esas se responden con respeto).
 *              El comentario oculto lo sigue viendo su autor; nadie más.
 *   megusta    la Página le da like a los comentarios de Facebook que todavía no lo tienen, menos enlaces, spam o insultos.
 *              (Instagram no deja dar like a comentarios por la API: eso solo se puede en la app.)
 *   auditar    (22-dic) una línea HILO {...} por comentario de los últimos AUDITAR_DIAS (30) días: lo que contestamos y si la persona
 *              volvió a escribir. `p` es un número que solo sirve dentro de esa corrida (nunca el usuario).
 *   duplicados (22-dic) busca comentarios de la propia cuenta repetidos (mismo texto, misma publicación) y dice cuántos sobran. Con
 *              BORRAR=1 borra los sobrantes y deja uno: el que tenga respuestas o likes; si no, el primero. Solo toca comentarios de la
 *              cuenta que nadie contestó. Nació para limpiar los 101 anuncios repetidos que dejó anunciar.mjs en cada video de una serie.
 *              Corre cada día a las 4:10 (tarea "Limpieza de comentarios repetidos · John").
 * Ritmo (6-dic): máximo 20 respuestas por corrida, una cada 20-30 s; likes cada 8-12 s, máximo 60.
 * Sin dependencias: Node 20 + (opcional) rclone para saber el guion de los videos del archivo.
 */
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { YA_SALIO, contestable, contexto, indiceGuiones, salidosEn, sinUsuarios } from "./contexto.mjs";

const G = "https://graph.facebook.com/v24.0";
const PAGE_ID = "1410419578829120";
const IG_ID = "17841400545777008";
const IG_USUARIO = "johnjrodriguez09";
const TOKEN = process.env.META_TOKEN || "";
const MODO = process.env.MODO || "leer";
const MEDIOS = Number(process.env.MEDIOS || 150); // cuántas publicaciones recientes revisar en cada red (del 13 al 19-dic salían 13-15 al día: 150 cubre los 14 días que se contestan)
const MAX_RESPUESTAS = 20; // por corrida: más seguidas parecen un bot
const MAX_LIKES = 60;
const MAX_NUESTRAS = 4; // respuestas de la cuenta por hilo (15-dic: 2; 22-dic: 4, ver comentarios-zernio.mjs)
const MAX_OCULTAR = 20;
const MAX_BORRAR = Math.min(150, Number(process.env.MAX_BORRAR) || 60); // modo duplicados; John aprobó hasta 150 por noche (22-dic)
const DIAS_SEGUIMIENTO = 7; // seguimientos: solo de la última semana
const reciente = (f) => Date.now() - Date.parse(f || 0) <= DIAS_SEGUIMIENTO * 864e5;

// E9 (John, 15-dic): si una marca de temas/cuentas-marcas.json comenta en Instagram, nunca se le responde ni se oculta
// sola: una línea MARCA en el log y la tarea le avisa a John. (En Facebook la API no da el usuario: no se detecta.)
const MARCAS_IG = new Map();
try {
  const c = JSON.parse(await readFile("temas/cuentas-marcas.json", "utf8"));
  for (const [marca, x] of Object.entries(c)) if (x?.instagram) MARCAS_IG.set(String(x.instagram).toLowerCase().replace(/^@/, ""), marca);
} catch { /* sin archivo */ }
const marcaIG = (usuario) => MARCAS_IG.get(String(usuario || "").toLowerCase()) || "";
// Comentarios que Meta no deja contestar (el error se repite en cada corrida: uno solo dio 43 al día el 27 y el 28-dic). Ni se listan ni se intentan.
let NO_SE_PUEDE = new Set();
try { NO_SE_PUEDE = new Set(JSON.parse(await readFile("publicar/comentarios-no-se-puede.json", "utf8")).ids.map(String)); } catch { /* sin lista */ }
const pausa = (min, max) => new Promise((ok) => setTimeout(ok, (min + Math.random() * (max - min)) * 1000));
const NO_LIKE = /https?:\/\/|www\.|\.com\b|direct|dirесt|te ayudamos|cancelar tu servicio|ladr[oó]n|ladrones|ratas?\b|porquer[ií]a|\bkk\b|cafres?|hp\b|hijueputa|malparid|gonorrea|estafa|mierda/i;

async function api(method, ruta, params = {}, token = TOKEN) {
  const url = new URL(ruta.startsWith("http") ? ruta : `${G}/${ruta}`);
  const body = new URLSearchParams({ ...params, access_token: token });
  let res;
  if (method === "GET") { for (const [k, v] of body) url.searchParams.set(k, v); res = await fetch(url); }
  else res = await fetch(url, { method, body });
  llamadas++;
  // Meta solo manda estos encabezados cuando el uso ya cuenta para el límite: sin ellos, hay cupo de sobra.
  for (const h of ["x-app-usage", "x-page-usage", "x-business-use-case-usage"]) try {
    const u = JSON.parse(res.headers.get(h) || "null");
    if (u) for (const x of h.startsWith("x-b") ? Object.values(u).flat() : [u]) cupo[x.type || h.slice(2, -6)] = Math.max(x.call_count || 0, x.total_cputime || 0, x.total_time || 0);
  } catch {}
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error) throw new Error(`${method} ${ruta.split("?")[0]}: ${j.error?.message || res.status}`);
  return j;
}
// El cupo por hora de la app de Meta es uno solo y lo comparten el publicador, las métricas y los comentarios: hay que saber cuánto queda.
let llamadas = 0;
const cupo = {};
const verCupo = () => console.log(`== llamadas a Meta: ${llamadas}${Object.keys(cupo).length ? ` (cupo por hora gastado: ${Object.entries(cupo).map(([k, v]) => `${k} ${v} %`).join(", ")})` : ""}`);
const RESP_IG = "replies.limit(50){id,text,timestamp,username,like_count}", RESP_FB = "comments.limit(50){id,message,created_time,like_count,from{id}}";
/**
 * Las publicaciones más nuevas de una red, cada una con sus comentarios y las respuestas ya adentro (`comentarios`). Hasta el 22-dic era una
 * llamada por publicación: 60 videos de Facebook sin un solo comentario, cuatro veces por hora entre leer y dar likes, se comían el cupo por
 * hora de la app (#4), el mismo del publicador. Así son 15 publicaciones por llamada; si Meta pide menos datos, 5.
 */
async function publicaciones(red, campos, max) {
  const token = red === "ig" ? TOKEN : await tokenPagina();
  const ruta = red === "ig" ? `${IG_ID}/media` : `${PAGE_ID}/videos`;
  const cs = red === "ig" ? `comments.limit(50){id,text,timestamp,username,like_count,${RESP_IG}}`
    : `comments.filter(toplevel).limit(50){id,message,created_time,like_count,comment_count,user_likes,from{id},${RESP_FB}}`;
  const traer = async (porPagina) => {
    const out = [];
    let j = await api("GET", ruta, { fields: `${campos},${cs}`, limit: String(porPagina) }, token);
    for (;;) {
      for (const p of j.data || []) {
        const comentarios = [...(p.comments?.data || [])];
        for (let sig = p.comments?.paging?.next; sig && comentarios.length < 500;) {
          const k = await api("GET", sig, {}, token);
          comentarios.push(...(k.data || []));
          sig = k.paging?.next;
        }
        out.push({ ...p, comments: undefined, comentarios });
      }
      if (out.length >= max || !j.paging?.next) return out.slice(0, max);
      j = await api("GET", j.paging.next, {}, token);
    }
  };
  try { return await traer(15); }
  catch (e) { if (!/reduce the amount of data|unknown error|timeout/i.test(e.message)) throw e; return traer(5); }
}
let _pt = null;
async function tokenPagina() {
  if (!_pt) {
    _pt = (await api("GET", PAGE_ID, { fields: "access_token" })).access_token;
    if (process.env.GITHUB_ACTIONS && _pt) console.log(`::add-mask::${_pt}`);
  }
  return _pt;
}

/** id de publicación (IG o FB) → id del guion, con el estado del publicador y el archivo de ig-john. */
async function mapaGuiones() {
  const m = new Map();
  if (!existsSync("publicar/estado-john.json")) return m;
  const e = JSON.parse(await readFile("publicar/estado-john.json", "utf8"));
  let archivo = {};
  try {
    for (const n of execFileSync("rclone", ["lsf", "drive:ig-john/1-marcas-colombia/", "--files-only", "--include", "*.mp4"], { encoding: "utf8" }).split("\n"))
      if (/^\d{3}-/.test(n)) archivo[n.slice(0, 3)] = n.replace(/^\d{3}-/, "").replace(/-john-[a-z]+\.mp4$/, "");
  } catch {}
  for (const f of Object.values(e.franjas || {})) {
    const item = f.item || "";
    const id = item.startsWith("corto:") ? item.slice(6) : item.startsWith("archivo:") ? archivo[item.slice(8)] || "" : "";
    if (f.ig?.id) m.set(String(f.ig.id), id);
    if (f.fb?.id) m.set(String(f.fb.id), id);
  }
  return m;
}
const primera = (t = "") => t.split("\n")[0].slice(0, 120);
const porFecha = (a, b) => String(a.fecha).localeCompare(String(b.fecha));

/**
 * Hilo normalizado: { autor, texto, respuestas: [{nuestra, autor, texto, fecha}] } → la última respuesta de la persona si
 * volvió a contestar después de nuestra última respuesta y llevamos menos de MAX_NUESTRAS en el hilo; si no, null.
 */
function seguimientoDe(hilo) {
  const nuestras = hilo.respuestas.filter((r) => r.nuestra).sort(porFecha);
  if (!nuestras.length || nuestras.length >= MAX_NUESTRAS) return null;
  const ultima = String(nuestras.at(-1).fecha);
  const suyas = hilo.respuestas.filter((r) => !r.nuestra && String(r.fecha) > ultima && (!hilo.autor || !r.autor || r.autor === hilo.autor)).sort(porFecha);
  return suyas.length ? { suya: suyas.at(-1), nuestra: nuestras.at(-1) } : null;
}
const hiloIG = (c) => ({ autor: c.username, texto: c.text || "",
  respuestas: (c.replies?.data || []).map((r) => ({ id: r.id, nuestra: r.username === IG_USUARIO, autor: r.username, texto: r.text || "", fecha: r.timestamp })) });
const hiloFB = (c) => ({ autor: c.from?.id, texto: c.message || "",
  respuestas: (c.comments?.data || []).map((r) => ({ id: r.id, nuestra: r.from?.id === PAGE_ID, autor: r.from?.id, texto: r.message || "", fecha: r.created_time })) });
/** El hilo completo (últimos 8 mensajes), para que la respuesta siga la conversación y no la repita. */
const conversacion = (hilo) => [{ autor: hilo.autor, texto: hilo.texto }, ...hilo.respuestas.slice().sort(porFecha)].slice(-8)
  .map((r) => `${r.nuestra ? "nosotros" : r.autor === hilo.autor ? "la persona" : "otra persona"}: ${sinUsuarios(r.texto || "").replace(/\s+/g, " ").slice(0, 160)}`);
const dias = (f) => (Date.now() - Date.parse(f || 0)) / 864e5;
/**
 * Mensajes de un hilo a los que les falta respuesta y no son de quien lo abrió: otra persona que se metió después de nuestra última
 * respuesta (3 días), o quien contestó debajo de un comentario de la cuenta (7 días).
 */
function deOtros(hilo, propio) {
  const ultima = String(hilo.respuestas.filter((r) => r.nuestra).sort(porFecha).at(-1)?.fecha || "");
  if (!propio && !ultima) return [];
  return hilo.respuestas.filter((r) => !r.nuestra && (propio || r.autor !== hilo.autor) && String(r.fecha) > ultima && dias(r.fecha) <= (propio ? DIAS_SEGUIMIENTO : 3) && String(r.texto || "").trim().length > 2);
}

/** Clasifica un hilo de IG o FB: comentario nuevo, seguimiento, respuesta a nuestra pregunta u otra persona en el hilo. */
function pendientesDe(hilo, base, fecha, propio) {
  if (propio) return deOtros(hilo, true).map((r) => ({ ...base, id: r.id, hilo: base.id, en_pregunta: true, texto: r.texto, original: hilo.texto, fecha: r.fecha, _p: r.autor }));
  const nuestras = hilo.respuestas.filter((r) => r.nuestra);
  if (!nuestras.length) return [{ ...base, texto: hilo.texto, fecha, _p: hilo.autor }];
  const s = seguimientoDe(hilo);
  if (s && reciente(s.suya.fecha)) return [{ ...base, seguimiento: true, numero: nuestras.length + 1, texto: s.suya.texto, original: hilo.texto, nuestra: s.nuestra.texto, conversacion: conversacion(hilo), fecha: s.suya.fecha, _p: hilo.autor }];
  return deOtros(hilo, false).map((r) => ({ ...base, id: r.id, hilo: base.id, en_hilo: true, texto: r.texto, original: hilo.texto, conversacion: conversacion(hilo), fecha: r.fecha, _p: r.autor }));
}
const nuestrasDe = (hilo) => hilo.respuestas.filter((r) => r.nuestra).sort(porFecha).map((r) => ({ texto: r.texto, fecha: r.fecha }));

const porTexto = indiceGuiones();
async function sinResponderIG(guiones, cx, hilos) {
  const out = [];
  for (const md of await publicaciones("ig", "id,caption", MEDIOS)) {
    const guion = guiones.get(String(md.id)) || porTexto(md.caption);
    for (const c of md.comentarios) {
      const hilo = hiloIG(c), propio = c.username === IG_USUARIO;
      const base = { red: "ig", post: String(md.id), id: c.id, guion, video: primera(md.caption), likes: c.like_count || 0 };
      cx.anotar({ post: base.post, guion, persona: c.username, propio, texto: c.text || "", fecha: c.timestamp, likes: c.like_count || 0, nuestras: nuestrasDe(hilo) });
      if (propio) for (const r of hilo.respuestas) if (!r.nuestra) cx.anotar({ post: base.post, guion, persona: r.autor, texto: r.texto, fecha: r.fecha }); // votos debajo de nuestra pregunta
      for (const x of [...(propio ? [] : [{ autor: c.username, texto: c.text, fecha: c.timestamp }]), ...hilo.respuestas]) {
        const m = marcaIG(x.autor);
        if (m) console.log(`MARCA ${JSON.stringify({ red: "ig", marca: m, segura: true, id: c.id, guion, texto: sinUsuarios(x.texto || ""), fecha: x.fecha, respondido: hilo.respuestas.some((r) => r.nuestra) })}`);
      }
      if (marcaIG(c.username)) continue; // la contesta John
      if (!propio) hilos.push({ post: base.post, id: c.id, texto: c.text || "", fecha: c.timestamp, nuestras: nuestrasDe(hilo) });
      out.push(...pendientesDe(hilo, base, c.timestamp, propio).filter((x) => !marcaIG(x._p)));
    }
  }
  return out;
}

async function sinResponderFB(guiones, cx, hilos) {
  const out = [];
  for (const v of await publicaciones("fb", "id,description", MEDIOS)) {
    const guion = guiones.get(String(v.id)) || porTexto(v.description);
    for (const c of v.comentarios) {
      const hilo = hiloFB(c), propio = c.from?.id === PAGE_ID;
      const base = { red: "fb", post: String(v.id), id: c.id, guion, video: primera(v.description), likes: c.like_count || 0 };
      cx.anotar({ post: base.post, guion, persona: c.from?.id, propio, texto: c.message || "", fecha: c.created_time, likes: c.like_count || 0, nuestras: nuestrasDe(hilo) });
      if (!propio) hilos.push({ post: base.post, id: c.id, texto: c.message || "", fecha: c.created_time, nuestras: nuestrasDe(hilo) });
      out.push(...pendientesDe(hilo, base, c.created_time, propio));
    }
  }
  return out;
}

/** Hilo actual de un comentario de primer nivel (para no contestar dos veces lo mismo). */
async function hiloActual(red, id) {
  if (red === "ig") return hiloIG(await api("GET", id, { fields: "text,username,replies.limit(50){id,text,timestamp,username}" }));
  return hiloFB(await api("GET", id, { fields: "message,from{id},comments.limit(50){id,message,created_time,from{id}}" }, await tokenPagina()));
}

async function main() {
  if (!TOKEN) throw new Error("Falta META_TOKEN");
  if (MODO === "leer") {
    const guiones = await mapaGuiones();
    for (const [red, f] of [["ig", sinResponderIG], ["fb", sinResponderFB]]) {
      try {
        const hilos = [], cx = contexto(red, sinUsuarios, salidosEn(red)); // quién es la persona, qué dice el video, qué sigue (contexto.mjs)
        const lista = await f(guiones, cx, hilos);
        lista.splice(0, lista.length, ...lista.filter((c) => !NO_SE_PUEDE.has(String(c.id)) && contestable(c.texto, c.fecha)));
        const n = (g) => lista.filter(g).length;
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
    return;
  }
  if (MODO === "auditar") {
    const guiones = await mapaGuiones();
    const desde = Date.now() - Number(process.env.AUDITAR_DIAS || 30) * 864e5;
    const personas = new Map();
    const numero = (k) => { if (!k) return 0; if (!personas.has(k)) personas.set(k, personas.size + 1); return personas.get(k); };
    const txt = (t) => sinUsuarios(t || "").replace(/\s+/g, " ").slice(0, 220);
    const fila = (red, md, base, hilo) => {
      if (Date.parse(base.f) < desde) return 0;
      const rs = hilo.respuestas.slice().sort(porFecha), nuestras = rs.filter((r) => r.nuestra), n1 = nuestras[0];
      const vuelta = n1 ? rs.filter((r) => !r.nuestra && String(r.fecha) > String(n1.fecha) && (!hilo.autor || !r.autor || r.autor === hilo.autor)) : [];
      console.log(`HILO ${JSON.stringify({ red, post: String(md.id), guion: guiones.get(String(md.id)) || "", p: numero(hilo.autor), mia: base.mia, t: txt(hilo.texto), f: base.f, l: base.l, n: n1 ? txt(n1.texto) : "", fn: n1?.fecha || "",
        ln: n1?.likes || 0, nn: nuestras.length, n2: nuestras[1] ? txt(nuestras[1].texto) : "", v: vuelta.length, vt: vuelta[0] ? txt(vuelta[0].texto) : "", otros: rs.filter((r) => !r.nuestra).length })}`);
      return 1;
    };
    try {
      let n = 0;
      for (const md of await publicaciones("ig", "id", 400)) {
        for (const c of md.comentarios) {
          const hilo = { autor: c.username, texto: c.text || "", respuestas: (c.replies?.data || []).map((r) => ({ nuestra: r.username === IG_USUARIO, autor: r.username, texto: r.text || "", fecha: r.timestamp, likes: r.like_count || 0 })) };
          n += fila("ig", md, { f: c.timestamp, l: c.like_count || 0, mia: c.username === IG_USUARIO }, hilo);
        }
      }
      console.log(`== ig: ${n} hilos`);
    } catch (e) { console.log(`== ig: ✘ ${e.message}`); }
    try {
      let n = 0;
      for (const v of await publicaciones("fb", "id", 400))
        for (const c of v.comentarios) {
          const hilo = { autor: c.from?.id, texto: c.message || "", respuestas: (c.comments?.data || []).map((r) => ({ nuestra: r.from?.id === PAGE_ID, autor: r.from?.id, texto: r.message || "", fecha: r.created_time, likes: r.like_count || 0 })) };
          n += fila("fb", v, { f: c.created_time, l: c.like_count || 0, mia: c.from?.id === PAGE_ID }, hilo);
        }
      console.log(`== fb: ${n} hilos`);
    } catch (e) { console.log(`== fb: ✘ ${e.message}`); }
    return;
  }
  if (MODO === "duplicados") {
    const borrar = process.env.BORRAR === "1";
    const pt = await tokenPagina();
    const norm = (t) => String(t || "").toLowerCase().replace(/\s+/g, " ").trim();
    let sobran = 0, borrados = 0, fallas = 0, paro = false;
    const limpiar = async (red, post, mios, token) => {
      const grupos = new Map();
      for (const c of mios) if (norm(c.texto).length > 5) grupos.set(norm(c.texto), [...(grupos.get(norm(c.texto)) || []), c]);
      for (const g of grupos.values()) {
        if (g.length < 2) continue;
        g.sort((a, b) => b.resp - a.resp || b.likes - a.likes || String(a.fecha).localeCompare(String(b.fecha)));
        const extra = g.slice(1).filter((c) => !c.resp);
        sobran += extra.length;
        console.log(`DUPLICADO ${red} ${post}: ${g.length} veces "${g[0].texto.slice(0, 80)}" → sobran ${extra.length}`);
        if (!borrar) continue;
        for (const c of extra) {
          // Con tope por corrida y nunca más de la mitad del cupo por hora: el 22-dic 238 seguidos lo agotaron (#4), y es el mismo del publicador.
          if (borrados >= MAX_BORRAR || paro) return;
          if (Math.max(0, ...Object.values(cupo)) >= 50) { paro = true; console.log("· paro aquí para dejarle cupo al publicador: se retoma en otra corrida"); return; }
          try { await api("DELETE", c.id, {}, token); borrados++; }
          catch (e) { console.log(`✘ borrar ${red} ${c.id}: ${e.message}`); if (/request limit|\(#(4|17|32|613)\)/i.test(e.message) || ++fallas >= 5) { paro = true; console.log("✘ paro aquí: se retoma en otra corrida"); return; } }
          await pausa(4, 8);
        }
      }
    };
    for (const { comentarios: cs, ...md } of await publicaciones("ig", "id", 200)) {
      await limpiar("ig", md.id, cs.filter((c) => c.username === IG_USUARIO).map((c) => ({ id: c.id, texto: c.text || "", fecha: c.timestamp, likes: c.like_count || 0, resp: c.replies?.data?.length || 0 })), TOKEN);
    }
    for (const { comentarios: cs, ...v } of await publicaciones("fb", "id", 200)) {
      await limpiar("fb", v.id, cs.filter((c) => c.from?.id === PAGE_ID).map((c) => ({ id: c.id, texto: c.message || "", fecha: c.created_time, likes: c.like_count || 0, resp: c.comment_count || 0 })), pt);
    }
    console.log(`== duplicados: sobran ${sobran}, borrados ${borrados}`);
    return;
  }
  if (MODO === "responder") {
    let lista = [];
    try { lista = JSON.parse(process.env.RESPUESTAS || "[]"); } catch { throw new Error("RESPUESTAS no es JSON válido"); }
    if (lista.length > MAX_RESPUESTAS) { console.log(`== llegaron ${lista.length}; se publican ${MAX_RESPUESTAS} y el resto queda para la próxima corrida`); lista = lista.slice(0, MAX_RESPUESTAS); }
    for (const r of lista) {
      const texto = String(r.texto || "").trim();
      if (!["ig", "fb"].includes(r.red) || !r.id || !texto) { console.log(`✘ respuesta inválida: ${JSON.stringify(r).slice(0, 120)}`); continue; }
      if (NO_SE_PUEDE.has(String(r.id))) { console.log(`= ${r.red} ${r.id}: Meta no deja contestarlo; se salta`); continue; }
      if (texto.length > 500 || /https?:\/\//i.test(texto)) { console.log(`✘ ${r.red} ${r.id}: texto muy largo o con enlace; no se publica`); continue; }
      try {
        const seg = r.seguimiento === true, cumplido = r.cumplido === true;
        if ((r.en_pregunta === true || r.en_hilo === true) && r.hilo) {
          // Alguien contestó debajo de un comentario nuestro, u otra persona se metió en un hilo nuestro. Estas redes solo dejan
          // responder al comentario que abre el hilo: en Instagram se le menciona para que le llegue el aviso.
          const h = await hiloActual(r.red, r.hilo);
          const suya = deOtros(h, r.en_pregunta === true).find((x) => x.id === r.id);
          if (!suya) { console.log(`= ${r.red} ${r.id}: ya no está o ya le contestamos`); continue; }
          if (r.red === "ig" && marcaIG(suya.autor)) { console.log(`= ig ${r.id}: es de la marca ${marcaIG(suya.autor)}; la contesta John`); continue; }
          const j = r.red === "ig"
            ? await api("POST", `${r.hilo}/replies`, { message: `${/^[A-Za-z0-9._]{1,30}$/.test(suya.autor || "") ? `@${suya.autor} ` : ""}${texto}` })
            : await api("POST", `${r.hilo}/comments`, { message: texto }, await tokenPagina());
          console.log(`✔ ${r.red} ${r.id} (${r.en_pregunta ? "respuesta a nuestra pregunta" : "otra persona en el hilo"}) → ${j.id}`);
          await pausa(20, 30);
          continue;
        }
        const hilo = await hiloActual(r.red, r.id);
        if (cumplido) {
          // Pidió una marca y su video ya salió: se le avisa una sola vez, en su mismo comentario.
          if (!YA_SALIO.test(texto)) { console.log(`✘ ${r.red} ${r.id}: el aviso de un pedido cumplido tiene que decir "ya salió"; no se publica`); continue; }
          if (hilo.respuestas.some((x) => x.nuestra && YA_SALIO.test(x.texto))) { console.log(`= ${r.red} ${r.id}: ya le avisamos`); continue; }
        } else if (seg && !seguimientoDe(hilo)) { console.log(`= ${r.red} ${r.id}: el seguimiento ya no aplica (ya le contestamos o no hay respuesta nueva)`); continue; }
        if (!seg && !cumplido && hilo.respuestas.some((x) => x.nuestra)) { console.log(`= ${r.red} ${r.id}: ya tenía respuesta`); continue; }
        if (r.red === "ig" && marcaIG(hilo.autor)) { console.log(`= ig ${r.id}: es de la marca ${marcaIG(hilo.autor)}; la contesta John`); continue; }
        const j = r.red === "ig"
          ? await api("POST", `${r.id}/replies`, { message: texto })
          : await api("POST", `${r.id}/comments`, { message: texto }, await tokenPagina());
        console.log(`✔ ${r.red} ${r.id}${cumplido ? " (pedido cumplido)" : seg ? " (seguimiento)" : ""} → ${j.id}`);
        if (r.red === "fb" && !seg && !cumplido) await api("POST", `${r.id}/likes`, {}, await tokenPagina()).then(() => console.log(`♥ fb ${r.id}`)).catch((e) => console.log(`  (sin like: ${e.message})`));
      } catch (e) { console.log(`✘ ${r.red} ${r.id}: ${e.message}`); }
      await pausa(20, 30);
    }
    return;
  }
  if (MODO === "ocultar") {
    let lista = [];
    try { lista = JSON.parse(process.env.OCULTAR || "[]"); } catch { throw new Error("OCULTAR no es JSON válido"); }
    if (lista.length > MAX_OCULTAR) { console.log(`== llegaron ${lista.length}; se ocultan ${MAX_OCULTAR}`); lista = lista.slice(0, MAX_OCULTAR); }
    let n = 0;
    for (const o of lista) {
      const motivo = String(o.motivo || "");
      if (!["ig", "fb"].includes(o.red) || !o.id || !["spam", "estafa", "enlace", "odio"].includes(motivo)) { console.log(`✘ inválido: ${JSON.stringify({ red: o.red, id: o.id, motivo })}`); continue; }
      try {
        if (o.red === "ig") {
          const u = (await api("GET", o.id, { fields: "username" })).username;
          if (marcaIG(u)) { console.log(`= ig ${o.id}: es de la marca ${marcaIG(u)}; no se oculta`); continue; }
        }
        if (o.red === "ig") await api("POST", o.id, { hide: "true" });
        else await api("POST", o.id, { is_hidden: "true" }, await tokenPagina());
        n++; console.log(`⊘ ${o.red} ${o.id} (${motivo})`);
      } catch (e) { console.log(`✘ ocultar ${o.red} ${o.id}: ${e.message}`); }
      await pausa(3, 6);
    }
    console.log(`== ocultados: ${n}`);
    return;
  }
  if (MODO === "megusta") {
    const pt = await tokenPagina();
    let n = 0;
    for (const v of await publicaciones("fb", "id", MEDIOS)) {
      for (const c of v.comentarios) {
        if (n >= MAX_LIKES) break;
        if (c.from?.id === PAGE_ID || c.user_likes || NO_LIKE.test(c.message || "")) continue;
        try { await api("POST", `${c.id}/likes`, {}, pt); n++; console.log(`♥ fb ${c.id}`); }
        catch (e) { console.log(`✘ like fb ${c.id}: ${e.message}`); }
        await pausa(8, 12);
      }
    }
    console.log(`== likes dados en Facebook: ${n}`);
    return;
  }
  throw new Error(`MODO desconocido: ${MODO}`);
}

main().catch((e) => { console.error(`✘ ${e.message}`); process.exitCode = 1; }).finally(verCupo);
