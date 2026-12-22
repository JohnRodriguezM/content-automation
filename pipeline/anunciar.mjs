/**
 * Anuncia cada parte 2 en su parte 1: cuando la parte 2 ya salió, deja un comentario de la cuenta en la parte 1
 * ("La parte 2 ya salió: … Está en el perfil") en TikTok, YouTube, Instagram y Facebook, y en TikTok lo fija.
 * La gente que sigue llegando a la parte 1 (el hit) pasa al perfil, que es donde se sigue.
 * Lo lanza la tarea "Responder comentarios · John" cada 30 minutos (workflow anunciar.yml).
 *
 * Además (John, 15-dic), en cada video de TikTok publicado en las últimas HORAS_PREGUNTA (48) horas deja un comentario de la
 * cuenta y lo fija, para que la conversación arranque ahí: el campo `fijado` del guion (un dato que no cabía en el video o la
 * opinión de John, con una pregunta) o, si no viene, la pregunta del video. Desde el 22-dic también en los carruseles, que son lo
 * que más gente nueva ve, y ya no se fija "¿Quién es el dueño de X?" en un video que acaba de contestarla. Si el
 * video ya tiene un comentario fijado (por ejemplo, el anuncio de una parte 2 o uno que fijó John), no lo toca.
 *
 * Idempotente: antes de comentar mira si la cuenta ya dejó en ese video un comentario con esa misma parte (su número), o la pregunta.
 * Solo partes 2 publicadas en los últimos DIAS (3) días. ENSAYO=1 imprime lo que haría sin publicar.
 * Sin dependencias: Node 20 + rclone (para saber qué video del archivo salió en Instagram y Facebook).
 */
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { indiceGuiones } from "./contexto.mjs";

const API = "https://zernio.com/api/v1";
const KEY = process.env.ZERNIO_API_KEY || "";
const CUENTAS = { tiktok: "6b14a9272b679400eb148bc6", youtube: "6b14a9667892f7a2b48259aa" };
const G = "https://graph.facebook.com/v24.0";
const PAGE_ID = "1410419578829120";
const IG_USUARIO = "johnjrodriguez09";
const META = process.env.META_TOKEN || "";
const DIAS = Number(process.env.DIAS || 3);
const HORAS_PREGUNTA = Number(process.env.HORAS_PREGUNTA || 48);
const MAX_PREGUNTAS = Number(process.env.MAX_PREGUNTAS || 4); // por corrida (cada 30 min): muchos comentarios seguidos parecen spam
const ENSAYO = process.env.ENSAYO === "1";
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function z(method, ruta, body, intento = 0) {
  if (method === "GET") await espera(700);
  const res = await fetch(`${API}${ruta}`, {
    method,
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", ...(body?.__clave || body?.message ? { "Idempotency-Key": body.__clave || `anuncio-${ruta.split("?")[0].split("/")[3]}-${body.message.length}` } : {}) },
    body: body ? JSON.stringify(Object.fromEntries(Object.entries(body).filter(([k]) => k !== "__clave"))) : undefined,
  });
  const t = await res.text();
  let j = {};
  try { j = JSON.parse(t); } catch {}
  if (res.status === 429 && intento < 6) {
    await espera((Number((t.match(/after (\d+) second/) || [])[1] || 15) + 1) * 1000);
    return z(method, ruta, body, intento + 1);
  }
  if (!res.ok) throw new Error(`${method} ${ruta.split("?")[0]}: ${res.status} ${j.error || j.message || t.slice(0, 150)}`);
  return j;
}
async function meta(method, ruta, params = {}, token = META) {
  const u = new URL(`${G}/${ruta}`);
  const body = new URLSearchParams({ ...params, access_token: token });
  let res;
  if (method === "GET") { for (const [k, v] of body) u.searchParams.set(k, v); res = await fetch(u); }
  else res = await fetch(u, { method, body });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error) throw new Error(`${method} ${ruta}: ${j.error?.message || res.status}`);
  return j;
}

// ---------- guiones, historial y estado de los publicadores ----------
const h = JSON.parse(await readFile("temas/historial.json", "utf8"));
const guiones = new Map();
for (const f of await readdir("guiones")) if (f.endsWith(".json")) {
  try { guiones.set(f.slice(0, -5), JSON.parse(await readFile(`guiones/${f}`, "utf8"))); } catch {}
}
const leer = async (f) => (existsSync(f) ? JSON.parse(await readFile(f, "utf8")) : {});
const estTT = await leer("publicar/estado-tiktok.json");
const estMeta = await leer("publicar/estado-john.json");
const limpio = (s) => String(s || "").replace(/\[\[|\]\]/g, "").replace(/\[[a-z ]+\]\s*/g, "").replace(/\s+/g, " ").trim();
const norm = (s) => limpio(s).toLowerCase();
const videoId = (url = "") => (String(url).match(/\/video\/(\d+)/) || String(url).match(/[?&]v=([\w-]{6,})/) || String(url).match(/shorts\/([\w-]{6,})/) || [])[1] || "";

// Texto del post → guion (para lo que John subió a mano, que no está en el estado del publicador). El mismo índice de los comentarios:
// desde el 22-dic el texto publicado empieza por el gancho (`copy.gancho`), no por el título.
const guionPorTexto = indiceGuiones();

let archivo = null;
function archivoIg() {
  if (archivo) return archivo;
  archivo = {};
  try {
    for (const n of execFileSync("rclone", ["lsf", "drive:ig-john/1-marcas-colombia/", "--files-only", "--include", "*.mp4"], { encoding: "utf8" }).split("\n"))
      if (/^\d{3}-/.test(n)) archivo[n.slice(0, 3)] = n.replace(/^\d{3}-/, "").replace(/-john-[a-z]+\.mp4$/, "");
  } catch {}
  return archivo;
}
const idDeItem = (item = "") => (item.startsWith("corto:") ? item.slice(6) : item.startsWith("archivo:") ? archivoIg()[item.slice(8)] || "" : "");

/**
 * Lo recién publicado (22-dic). El estado guardado solo cambia cuando corre el publicador, hasta 2 horas después de que sale un video, y
 * mientras tanto el video no tenía su pregunta fijada: justo en las primeras horas, que son las que deciden. Aquí se le pregunta a Zernio
 * por cada post programado cuya hora ya pasó. Si Zernio todavía dice "publishing" (con DeTodito pasó: ya estaba en TikTok y no lo sabía),
 * se busca en la lista de la cuenta el post de ese guion que salió a esa hora. Solo cambia la copia en memoria: el estado lo guarda el publicador.
 */
const horaDe = (p) => Date.parse(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(p.cuando || "") ? `${p.cuando}:00-05:00` : p.en || "");
async function ponerAlDia() {
  let vivos = null;
  for (const red of ["tiktok", "youtube"]) for (const [id, p] of Object.entries(estTT.posts?.[red] || {})) {
    if (!p?.postId || ["published", "failed", "partial", "cancelled", "omitido"].includes(p.estado)) continue;
    const t = horaDe(p), hace = Date.now() - t;
    if (!(hace > 0 && hace < HORAS_PREGUNTA * 3600e3)) continue;
    try {
      const { post } = await z("GET", `/posts/${p.postId}`);
      let url = (post?.platforms?.find((x) => x.platform === red) || {}).platformPostUrl || "";
      if (post?.status !== "published" || !url) {
        if (red !== "tiktok" || hace < 4 * 60e3 || ["failed", "partial", "cancelled"].includes(post?.status)) continue;
        vivos ||= (await z("GET", `/inbox/comments?accountId=${CUENTAS.tiktok}&platform=tiktok&limit=20&sortBy=date&sortOrder=desc`)).data || [];
        const v = vivos.find((x) => guionPorTexto(x.content) === id.replace(/^carrusel:/, "") && Math.abs(Date.parse(x.createdTime) - t) < 20 * 60e3);
        if (!v) continue;
        url = v.permalink || `https://www.tiktok.com/@johnjrodriguez_/video/${v.id}`;
      }
      Object.assign(p, { estado: "published", url, en: new Date(t).toISOString() });
      console.log(`· ${red}: ${id} ya salió`);
    } catch (e) { console.log(`· ${red} ${id}: no se pudo revisar (${e.message})`); }
  }
}

/** ¿Ya salió la parte 2? Devuelve la fecha de publicación más temprana en cualquier red, o null. */
function salio(id) {
  const fechas = [];
  for (const red of ["tiktok", "youtube"]) {
    const p = estTT.posts?.[red]?.[id];
    if (p?.estado === "published" && p.url) fechas.push(p.en || p.cuando);
  }
  for (const f of Object.values(estMeta.franjas || {})) if (f.item === `corto:${id}` && (f.ig?.ok || f.fb?.ok)) fechas.push(f.ig?.en || f.fb?.en);
  return fechas.filter(Boolean).sort()[0] || null;
}

/** ¿Ya salió la parte 2 en esa red? (el anuncio dice "está en el perfil": tiene que estar en el perfil de esa red) */
function salioEn(id, red) {
  if (red === "tiktok" || red === "youtube") return estTT.posts?.[red]?.[id]?.estado === "published";
  return Object.values(estMeta.franjas || {}).some((f) => f.item === `corto:${id}` && f[red]?.ok);
}

/** Dónde está la parte 1 en cada red: [{red, post}] (post = id del video en TikTok/YouTube, del medio en IG/FB). */
let _zernio = null;
async function postsZernio() {
  if (_zernio) return _zernio;
  _zernio = [];
  const desde = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
  for (const [red, cuenta] of Object.entries(CUENTAS)) {
    for (let page = 1; page <= 8; page++) {
      const j = await z("GET", `/analytics?accountId=${cuenta}&fromDate=${desde}&sortBy=date&order=desc&limit=40&page=${page}&view=summary`);
      for (const p of j.posts || []) {
        const url = p.platformPostUrl || p.platforms?.[0]?.platformPostUrl || "";
        _zernio.push({ red, post: videoId(url), guion: guionPorTexto(p.content) });
      }
      if (!(j.posts || []).length || page >= (j.pagination?.pages || 1)) break;
    }
  }
  return _zernio;
}
async function dondeEsta(id) {
  const out = [];
  for (const red of ["tiktok", "youtube"]) {
    const v = videoId(estTT.posts?.[red]?.[id]?.url);
    if (v) out.push({ red, post: v });
  }
  for (const p of await postsZernio()) if (p.guion === id && p.post && !out.some((o) => o.red === p.red && o.post === p.post)) out.push({ red: p.red, post: p.post });
  for (const f of Object.values(estMeta.franjas || {})) {
    if (idDeItem(f.item) !== id) continue;
    if (f.ig?.ok && f.ig.id) out.push({ red: "ig", post: String(f.ig.id) });
    if (f.fb?.ok && f.fb.id) out.push({ red: "fb", post: String(f.fb.id) });
  }
  return out;
}

/**
 * ¿Ese comentario de la cuenta ya anuncia ESTA parte? Con el número de la parte, no con "parte 2 o 3" (así era hasta el 22-dic): las
 * partes 4 y 5 de Éxito contra Ara nunca daban por hecho su anuncio y cada corrida lo volvía a publicar, 102 veces en el mismo video.
 */
const anuncia = (num) => (t) => new RegExp(`\\bparte\\s*${num}\\b`, "i").test(t || "");
const MAX_PROPIOS = 3; // con más comentarios de la cuenta que estos, no se deja otro anuncio en ese video
// Segundo seguro: lo que ya se anunció queda guardado entre corridas (actions/cache en anunciar.yml), aunque la red no lo muestre.
const HECHOS = ".estado/anunciados.json";
let hechos = new Set();
try { hechos = new Set(JSON.parse(await readFile(HECHOS, "utf8"))); } catch {}
const guardarHechos = async () => { await mkdir(".estado", { recursive: true }); await writeFile(HECHOS, JSON.stringify([...hechos].slice(-2000))); };
let _pt = null;
const tokenPagina = async () => (_pt ||= (await meta("GET", PAGE_ID, { fields: "access_token" })).access_token);

/** Textos de los comentarios de primer nivel que la cuenta ya dejó en ese post (todas las páginas, no solo los 100 más nuevos). */
async function propios({ red, post }) {
  const out = [];
  if (red === "tiktok" || red === "youtube") {
    let cursor = "";
    for (let i = 0; i < 10; i++) {
      const j = await z("GET", `/inbox/comments/${post}?accountId=${CUENTAS[red]}&limit=100&view=summary${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
      out.push(...(j.comments || []).filter((c) => c.from?.isOwner).map((c) => c.message || ""));
      cursor = j.pagination?.cursor || j.pagination?.nextCursor || "";
      if (!j.pagination?.hasMore || !cursor) break;
    }
    return out;
  }
  const token = red === "ig" ? META : await tokenPagina();
  const campos = red === "ig" ? { fields: "username,text", limit: "100" } : { fields: "from{id},message", limit: "100", filter: "toplevel" };
  let after = "";
  for (let i = 0; i < 10; i++) {
    const j = await meta("GET", `${post}/comments`, { ...campos, ...(after ? { after } : {}) }, token);
    for (const c of j.data || []) if (red === "ig" ? c.username === IG_USUARIO : c.from?.id === PAGE_ID) out.push(c.text || c.message || "");
    after = j.paging?.next ? j.paging?.cursors?.after || "" : "";
    if (!after) break;
  }
  return out;
}

async function yaAnunciado(d, num, texto) {
  if (hechos.has(`${d.red}:${d.post}:${num}`)) return true;
  const mios = await propios(d);
  return mios.some(anuncia(num)) || mios.some((t) => norm(t) === norm(texto)) || mios.length > MAX_PROPIOS;
}

async function comentar({ red, post }, texto) {
  if (red === "tiktok" || red === "youtube") {
    const j = await z("POST", `/inbox/comments/${post}`, { accountId: CUENTAS[red], message: texto });
    const cid = j.data?.commentId;
    if (red === "tiktok" && cid) {
      await espera(15000); // recién publicado, TikTok a veces no deja fijarlo enseguida
      const fijar = (id) => z("POST", `/inbox/comments/${post}/${id}/pin`, { accountId: CUENTAS.tiktok });
      try { await fijar(cid); return `${cid} (fijado)`; }
      catch (e) {
        // TikTok solo deja uno fijado y ahí ya está nuestra pregunta. En un hit manda el aviso de la parte siguiente: lleva a la gente al
        // perfil; las preguntas fijadas (90 en 30 días) recibieron 3 respuestas. Solo se suelta un comentario de la cuenta.
        try {
          const f = ((await z("GET", `/inbox/comments/${post}?accountId=${CUENTAS.tiktok}&limit=100&view=summary`)).comments || []).find((c) => c.isPinned && c.from?.isOwner && c.id !== cid);
          if (!f) return `${cid} (sin fijar: ${e.message})`;
          await z("DELETE", `/inbox/comments/${post}/${f.id}/pin?accountId=${CUENTAS.tiktok}`);
          await espera(4000);
          try { await fijar(cid); return `${cid} (fijado, en lugar de la pregunta)`; }
          catch (e2) { await espera(4000); await fijar(f.id).catch(() => {}); return `${cid} (sin fijar: ${e2.message}; vuelve la pregunta)`; }
        } catch (e2) { return `${cid} (sin fijar: ${e2.message})`; }
      }
    }
    return cid || "ok";
  }
  if (red === "ig") return (await meta("POST", `${post}/comments`, { message: texto })).id;
  return (await meta("POST", `${post}/comments`, { message: texto }, await tokenPagina())).id;
}

/** Lo que se fija: `fijado` del guion; si no, la pregunta del video, salvo que el video ya la conteste. */
const textoFijado = (g) => {
  if (limpio(g?.fijado)) return limpio(g.fijado).slice(0, 150);
  const pregunta = limpio(g?.pregunta_principal);
  if (!pregunta) return "";
  if (!g.dia && /^(¿(qui[eé]n(es)?|de qui[eé]n(es)?|de d[oó]nde)\s+(es|son)\b|s[ií]gue(me|nos)\b)/i.test(pregunta)) return "¿Qué marca investigo después? La más pedida va primero 👇";
  return `${pregunta} 👇`.slice(0, 150);
};

/** Pregunta del video fijada en TikTok (John, 15-dic). */
async function preguntasTikTok() {
  const desde = new Date(Date.now() - HORAS_PREGUNTA * 3600e3).toISOString();
  let n = 0;
  const recientes = Object.entries(estTT.posts?.tiktok || {})
    .filter(([, p]) => p?.estado === "published" && p.url && String(p.en || "") >= desde)
    .sort((a, b) => String(b[1].en).localeCompare(String(a[1].en))); // del más nuevo al más viejo
  for (const [id, p] of recientes) {
    if (n >= MAX_PREGUNTAS) { console.log(`· tope de ${MAX_PREGUNTAS} preguntas por corrida: el resto en la próxima`); break; }
    const texto = textoFijado(guiones.get(id.replace(/^carrusel:/, "")));
    if (!texto) continue;
    const post = videoId(p.url);
    if (!post) continue;
    try {
      const j = await z("GET", `/inbox/comments/${post}?accountId=${CUENTAS.tiktok}&limit=100&view=summary`);
      const cs = j.comments || [];
      if (cs.some((c) => c.isPinned)) continue; // ya hay uno fijado (anuncio de parte 2 o de John): no se toca
      const mia = cs.find((c) => c.from?.isOwner && norm(c.message) === norm(texto));
      if (ENSAYO) { console.log(`(ensayo) tiktok ${post} ← ${mia ? "fijar la pregunta que ya está" : `"${texto}" y fijarla`} (${id})`); continue; }
      let cid = mia?.id;
      if (!cid) cid = (await z("POST", `/inbox/comments/${post}`, { accountId: CUENTAS.tiktok, message: texto, __clave: `pregunta-${post}` })).data?.commentId;
      if (!cid) { console.log(`✘ tiktok ${post}: no devolvió el id del comentario (${id})`); continue; }
      if (!mia) await espera(15000); // recién publicado, TikTok a veces no deja fijarlo enseguida (15-dic: 400 Failed to pin)
      try { await z("POST", `/inbox/comments/${post}/${cid}/pin`, { accountId: CUENTAS.tiktok }); }
      catch (e) { console.log(`· tiktok ${post}: la pregunta quedó comentada pero sin fijar (${e.message.split(": ").pop()}); se reintenta en la próxima corrida`); continue; }
      console.log(`📌 tiktok ${post} ← pregunta de ${id}`);
      n++;
      await espera(8000);
    } catch (e) { console.log(`✘ pregunta tiktok ${post} (${id}): ${e.message}`); }
  }
  console.log(`== preguntas fijadas en TikTok: ${n}`);
}

/**
 * Instagram (22-dic): el mismo comentario con la pregunta en cada reel nuevo de las últimas 24 horas, una sola vez. Antes el recordatorio
 * de la mañana le pedía a John dejarlo y fijarlo a mano, y en 30 días no hubo ninguno. La API no deja fijarlo: eso sigue siendo un toque
 * de John en la app, si quiere. Facebook no: tiene 22 seguidores y ninguna conversación desde el 5-dic.
 */
async function preguntasInstagram() {
  if (!META) return;
  let n = 0;
  const recientes = Object.values(estMeta.franjas || {}).filter((f) => String(f.item).startsWith("corto:") && f.ig?.ok && f.ig.id && Date.now() - Date.parse(f.ig.en || 0) <= 24 * 3600e3);
  for (const f of recientes) {
    const id = f.item.slice(6), post = String(f.ig.id), clave = `ig:${post}:pregunta`, texto = textoFijado(guiones.get(id));
    if (!texto || hechos.has(clave)) continue;
    if (n >= MAX_PREGUNTAS) break;
    try {
      if ((await propios({ red: "ig", post })).length) { hechos.add(clave); continue; } // ya hay un comentario de la cuenta (el nuestro o uno de John)
      if (ENSAYO) { console.log(`(ensayo) ig ${post} ← "${texto}" (${id})`); continue; }
      const cid = await comentar({ red: "ig", post }, texto);
      hechos.add(clave);
      console.log(`✔ ig ${post} ← pregunta de ${id}: ${cid}`);
      n++;
      await espera(8000);
    } catch (e) { console.log(`✘ pregunta ig ${post} (${id}): ${e.message}`); }
  }
  await guardarHechos();
  console.log(`== preguntas comentadas en Instagram: ${n}`);
}

async function main() {
  if (!KEY) throw new Error("Falta ZERNIO_API_KEY");
  await ponerAlDia();
  await preguntasTikTok();
  await preguntasInstagram();
  const limite = new Date(Date.now() - DIAS * 864e5).toISOString();
  const partes = h.filter((x) => x.parte_de && guiones.has(x.id));
  let n = 0;
  for (const p of partes) {
    const fecha = salio(p.id);
    if (!fecha && !ENSAYO) { console.log(`· ${p.id}: todavía no sale`); continue; }
    if (fecha && fecha < limite) continue;
    const num = (p.id.match(/parte-(\d+)$/) || [])[1] || "2";
    const tema = limpio(guiones.get(p.id).portada?.texto) || "otra capa de esta historia";
    const texto = `La parte ${num} ya salió: ${tema} 👀 Está en el perfil.`.slice(0, 150);
    const destinos = await dondeEsta(p.parte_de);
    if (!destinos.length) { console.log(`· ${p.id}: no encontré la parte 1 (${p.parte_de}) en ninguna red`); continue; }
    for (const d of destinos) {
      if (d.red === "fb" && !META) continue;
      if (d.red === "ig" && !META) continue;
      if (!ENSAYO && !salioEn(p.id, d.red)) { console.log(`· ${d.red}: la parte 2 todavía no sale en esta red`); continue; }
      try {
        if (await yaAnunciado(d, num, texto)) { console.log(`= ${d.red} ${d.post}: ya tiene el anuncio de ${p.id}`); continue; }
        if (ENSAYO) { console.log(`(ensayo) ${d.red} ${d.post} ← "${texto}"`); continue; }
        console.log(`✔ ${d.red} ${d.post} ← ${p.id}: ${await comentar(d, texto)}`);
        hechos.add(`${d.red}:${d.post}:${num}`);
        await guardarHechos();
        n++;
        await espera(8000);
      } catch (e) { console.log(`✘ ${d.red} ${d.post}: ${e.message}`); }
    }
  }
  console.log(`== anuncios publicados: ${n}`);
}

main().catch((e) => { console.error(`✘ ${e.message}`); process.exitCode = 1; });
