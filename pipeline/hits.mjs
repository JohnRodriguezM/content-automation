/**
 * Radar de hits: lo que está pegando AHORA y qué tan cerca está de lo que a este canal le funciona. Corre en la nube, sin el Mac.
 *
 * 1. Lo que pega: últimas publicaciones de las cuentas de drive:nicho/cuentas-hits.txt por la API oficial de Instagram
 *    (business_discovery; view_count sí viene para los reels de otras cuentas). Por cada reel de HORAS horas o menos:
 *      ritmo = vistas ÷ lo que esa cuenta lleva normalmente a esa edad (mediana de sus reels de 3 días o más × curva de crecimiento)
 *    TikTok no tiene una vía oficial para leer videos ajenos y pone una verificación cuando se busca seguido: lo que pega allá se
 *    ve por las mismas personas en Instagram, por las búsquedas en tendencia (Google Trends) y por las noticias de "se volvió viral".
 * 2. Qué tan cerca está de lo nuestro: probabilidad de hit (10.000 vistas en TikTok o 5.000 en Instagram) de cada marca y categoría,
 *    sacada de nuestros propios videos (nicho/rendimiento.json, que se acumula). Con pocos videos, una marca se acerca a su
 *    categoría y una categoría al promedio del canal. Con los datos del 26-dic ordena bien 63 de cada 100 pares (al azar serían 50):
 *    sirve para escoger entre temas, no para prometer un resultado.
 * 3. puntaje = probabilidad × fuerza de la ola. La tarea "Radar de hits" escoge el tema con esto.
 *
 * El resultado va a Drive (nicho/hits.json), no al log: el repo y sus corridas son públicos. En el log quedan solo conteos.
 * De aquí sale el TEMA; nunca el guion, el gancho, las imágenes ni el video de otro, y nunca se nombra a la otra cuenta.
 *
 * MODO=probar: revisa cuentas candidatas (drive:nicho/candidatos-hits.txt) antes de sumarlas → nicho/prueba-cuentas.json.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const G = "https://graph.facebook.com/v24.0/17841400545777008";
const TOKEN = process.env.META_TOKEN || "";
const HORAS = Number(process.env.HORAS || 96);
if (!TOKEN) throw new Error("Falta META_TOKEN");

const mediana = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const deDrive = (ruta) => execFileSync("rclone", ["cat", `drive:${ruta}`], { encoding: "utf8" })
  .split("\n").map((c) => c.trim().replace(/^@/, "")).filter((c) => /^[A-Za-z0-9._]{1,30}$/.test(c));
const aDrive = (nombre, datos) => { writeFileSync(`/tmp/${nombre}`, JSON.stringify(datos, null, 1)); execFileSync("rclone", ["copyto", `/tmp/${nombre}`, `drive:nicho/${nombre}`]); };
// El cupo por hora de la API (#4) es uno solo para toda la app: el publicador de Instagram y la tarea de comentarios usan el mismo. Meta dice en
// cada respuesta cuánto va gastado (x-app-usage, en %): al llegar a TOPE se para y el radar trabaja con lo que alcanzó a leer.
const TOPE = Number(process.env.TOPE || 60); let uso = 0;
async function cuenta(c, campos) {
  if (uso >= TOPE) return { error: { message: `cupo: paré en ${uso} %` } };
  const url = new URL(G);
  url.searchParams.set("fields", `business_discovery.username(${c}){${campos}}`);
  url.searchParams.set("access_token", TOKEN);
  const r = await fetch(url), j = await r.json().catch(() => ({}));
  try { uso = Math.max(...Object.values(JSON.parse(r.headers.get("x-app-usage") || "{}")).map(Number), 0); } catch {}
  if (j.error?.code === 4) uso = 100;
  return j;
}

if (process.env.MODO === "probar") {
  const cand = [...new Set(deDrive("nicho/candidatos-hits.txt"))], hay = []; let no = 0;
  for (const c of cand) {
    const j = await cuenta(c, "name,biography,followers_count,media_count,media.limit(30){caption,view_count,media_product_type,timestamp}");
    const bd = j.business_discovery;
    if (!bd) { no++; if (/limit|too many/i.test(j.error?.message || "")) { console.log(`tope de la API: ${j.error.message}`); break; } continue; }
    const reels = (bd.media?.data || []).filter((m) => m.media_product_type === "REELS" && m.view_count > 0).sort((a, b) => b.view_count - a.view_count);
    hay.push({ cuenta: c, nombre: bd.name || "", bio: (bd.biography || "").replace(/\s+/g, " ").slice(0, 140), seguidores: bd.followers_count,
      publicaciones: bd.media_count, reels: reels.length, mediana: mediana(reels.map((m) => m.view_count)),
      ultimo: (bd.media?.data || [])[0]?.timestamp?.slice(0, 10) || "", mejores: reels.slice(0, 3).map((m) => `${m.view_count} · ${(m.caption || "").replace(/\s+/g, " ").slice(0, 90)}`) });
  }
  aDrive("prueba-cuentas.json", hay);
  console.log(`${cand.length} candidatas: ${hay.length} existen, ${no} no → Drive nicho/prueba-cuentas.json`);
  process.exit(0);
}

// ---------- Nuestra historia: probabilidad de hit por marca y categoría ----------
const norm = (t) => String(t).replace(/\(.*?\)/g, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9& ]+/g, " ").replace(/\s+/g, " ").trim();
const listas = JSON.parse(readFileSync("temas/marcas-primera-fila.json", "utf8")).categorias;
// "aerolíneas y transporte" junta en la lista cosas que le van muy distinto al canal: aquí van aparte.
const APARTE = { temu: "tiendas de internet", shein: "tiendas de internet", amazon: "tiendas de internet", "mercado libre": "tiendas de internet",
  uber: "apps de transporte y domicilios", didi: "apps de transporte y domicilios", rappi: "apps de transporte y domicilios", indrive: "apps de transporte y domicilios",
  transmilenio: "transporte público", avianca: "aerolíneas", latam: "aerolíneas", jetsmart: "aerolíneas", wingo: "aerolíneas", satena: "aerolíneas", clic: "aerolíneas" };
const MARCAS = Object.entries(listas).flatMap(([k, v]) => v.map((m) => ({ nombre: m.replace(/\s*\(.*?\)/, ""), clave: norm(m), cat: APARTE[norm(m)] || k })));
const CAT = Object.fromEntries(MARCAS.map((m) => [m.clave, m.cat]));
const historial = Object.fromEntries(JSON.parse(readFileSync("temas/historial.json", "utf8")).map((e) => [e.id, e]));
// Las vistas de nuestros videos se van acumulando en drive:nicho/rendimiento.json {guion: {tiktok, ig}}: cada corrida suma lo que traiga METRICAS
// (la última salida de metricas.yml modo semana, que ya corre cada noche).
let vistasDe = {}; try { vistasDe = JSON.parse(execFileSync("rclone", ["cat", "drive:nicho/rendimiento.json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })); } catch {}
if (existsSync(process.env.METRICAS || "")) for (const l of readFileSync(process.env.METRICAS, "utf8").split("\n")) {
  const i = l.indexOf("VIDEO {"); if (i < 0) continue;
  let v; try { v = JSON.parse(l.slice(i + 6)); } catch { continue; }
  if (!v.guion || !(v.horas >= 20) || v.vistas == null || !["tiktok", "ig"].includes(v.red)) continue;
  const f = (vistasDe[v.guion] ||= {}); f[v.red] = Math.max(f[v.red] || 0, v.vistas);
}
aDrive("rendimiento.json", vistasDe);
const nuestros = new Map();
for (const [id, red] of Object.entries(vistasDe)) {
  const e = historial[id]; if (!e || e.narrador !== "john" || e.categoria === "ia" || e.serie === "dia") continue;
  nuestros.set(id, { hit: (red.tiktok || 0) >= 10000 || (red.ig || 0) >= 5000, marcas: [...new Set((e.protagonistas || []).map(norm).flatMap((p) => MARCAS.filter((m) => ` ${p} `.includes(` ${m.clave} `)).map((m) => m.clave)))] });
}
const N = [...nuestros.values()], tasa = (L, antes, k) => (L.filter((v) => v.hit).length + k * antes) / (L.length + k);
const base = N.length ? N.filter((v) => v.hit).length / N.length : 0.14;
const enCat = (c) => N.filter((v) => v.marcas.some((m) => CAT[m] === c));
const probCat = Object.fromEntries([...new Set(MARCAS.map((m) => m.cat))].map((c) => [c, { videos: enCat(c).length, hits: enCat(c).filter((v) => v.hit).length, prob: +tasa(enCat(c), base, 6).toFixed(3) }]));
const probMarca = (clave) => { const L = N.filter((v) => v.marcas.includes(clave)); return { videos: L.length, hits: L.filter((v) => v.hit).length, prob: +tasa(L, probCat[CAT[clave]].prob, 4).toFixed(3) }; };
const sinMarca = tasa(N.filter((v) => !v.marcas.length), base, 4);

// ---------- Marcas en un texto ----------
// Muchas marcas son también palabras corrientes: esas solo cuentan si el texto habla de lo suyo.
const EXIGE = { exito: /(?:\b(?:el|del|al|Grupo|almacenes|tiendas)\s+Éxito|ÉXITO|#(?:almacenes|grupo)?[eé]xito\b(?=.*(?:tienda|supermercado|D1|Ara)))/, ara: /(?:\b(?:el|del|al|en|de|tiendas|las)\s+(?:Ara|ARA)\b|#(?:tiendas)?ara\b)/,
  claro: /(?:\b(?:a|de|en|con|contra|y|que)\s+Claro\b|Claro (?:contra|y|Colombia)|operador|telefon[ií]a|Movistar|Tigo|SIC\b)/, metro: /cencosud|supermercado/i, easy: /homecenter|cencosud/i, olimpica: /supermercado|tienda|s[uú]per|SAO/i, latam: /aerol[ií]nea|vuelo|avi[oó]n|pasaje|tiquete/i, clic: /aerol[ií]nea|vuelo/i,
  nu: /banco|tarjeta|cuenta|CDT|cajita/i, hit: /jugo|postob/i, jet: /chocolatina/i, corona: /cerveza|cer[aá]mica|chocolate/i, andina: /cerveza/i, colombiana: /gaseosa|postob/i, cristal: /agua|postob/i, brisa: /agua|coca/i, aguila: /cerveza|bavaria/i, gol: /galleta|chocolat/i, festival: /galleta/i, hero: /moto/i, familia: /papel|essity|grupo familia/i,
  diana: /arroz/i, roa: /arroz/i, ramo: /chocoramo|ponqu/i, margarita: /papas/i, tennis: /ropa|tienda/i, natura: /cosm[eé]tic|avon|cat[aá]logo/i, presto: /hamburg|nutresa/i, vanti: /\bgas\b/i, ela: /ropa|tienda/i, velez: /cuero|zapato|bolso/i, kia: /carro|veh[ií]culo/i, fab: /detergente/i, familiar: /./, noel: /galleta|nutresa/i, suzuki: /moto|carro/i, caracol: /(?!)/, rcn: /(?!)/, pse: /pago|transfer/i, doria: /pasta/i, scott: /papel/i, dove: /jab[oó]n|unilever/i, bosi: /zapato|cuero/i, millonarios: /(?!)/, "atletico nacional": /(?!)/ };
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const PATRON = MARCAS.map((m) => ({ ...m, re: new RegExp(`(?<![\\p{L}\\d])(?:${esc(m.nombre)}|${esc(m.nombre.toUpperCase())}${EXIGE[m.clave] ? "" : `|${esc(m.clave)}|${esc(m.clave.replace(/ /g, ""))}`})(?![\\p{L}\\d])`, "u") }));
const marcasEn = (t) => [...new Set(PATRON.filter((m) => m.re.test(t) && (!EXIGE[m.clave] || EXIGE[m.clave].test(t))).map((m) => m.clave))];

// ---------- Lo que está pegando ----------
const curva = (h) => Math.min(1, Math.sqrt(Math.max(1, h) / 72)); // un reel de 18 h lleva más o menos la mitad de lo que tendrá a los 3 días
let cuentas; try { cuentas = deDrive("nicho/cuentas-hits.txt"); } catch { cuentas = deDrive("nicho/cuentas.txt"); }
const filas = [], fallas = [];
for (const c of cuentas) {
  const j = await cuenta(c, "followers_count,media.limit(50){caption,like_count,comments_count,view_count,media_product_type,permalink,timestamp}");
  const bd = j.business_discovery;
  if (!bd) { fallas.push({ cuenta: c, error: j.error?.message || "sin respuesta" }); continue; }
  const reels = (bd.media?.data || []).filter((m) => m.media_product_type === "REELS" && m.view_count > 0).map((m) => ({ ...m, horas: (Date.now() - new Date(m.timestamp).getTime()) / 36e5 }));
  const viejos = reels.filter((m) => m.horas >= 72), normal = mediana((viejos.length >= 5 ? viejos : reels).map((m) => m.view_count));
  for (const m of reels) {
    if (m.horas > HORAS || !normal) continue;
    const texto = (m.caption || "").replace(/\s+/g, " ").trim();
    filas.push({ cuenta: c, seguidores: bd.followers_count, horas: +m.horas.toFixed(1), vistas: m.view_count, normal, ritmo: +(m.view_count / (normal * curva(m.horas))).toFixed(1),
      comentarios: m.comments_count ?? null, likes: m.like_count ?? null, marcas: marcasEn(texto), texto: texto.slice(0, 420), url: m.permalink });
  }
}
// Olas: la misma marca en varias cuentas a la vez
const olas = {};
for (const f of filas) for (const m of f.marcas) { const o = (olas[m] ||= { cuentas: new Set(), vistas: 0, reels: 0 }); o.cuentas.add(f.cuenta); o.vistas += f.vistas; o.reels++; }
for (const f of filas) {
  const p = f.marcas.map((m) => ({ marca: m, ...probMarca(m), categoria: CAT[m] })).sort((a, b) => b.prob - a.prob)[0];
  const varias = Math.max(1, ...f.marcas.map((m) => olas[m].cuentas.size));
  f.prob = +(p ? p.prob : sinMarca).toFixed(3); f.porque = p ? `${p.marca}: ${p.hits} hits de ${p.videos} videos nuestros; ${p.categoria}: ${probCat[p.categoria].hits} de ${probCat[p.categoria].videos}` : "sin marca de la lista";
  f.fuerza = +(1 + Math.log2(Math.max(1, f.ritmo)) / 2 + 0.15 * (varias - 1)).toFixed(2); f.puntaje = +(100 * f.prob * f.fuerza).toFixed(1);
}
const hits = filas.filter((f) => f.vistas >= 20000 && (f.ritmo >= 2 || f.vistas >= 300000));
const quitar = (s = "") => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
const rss = async (u) => { try { const r = await fetch(u, { headers: { "user-agent": "Mozilla/5.0" } }); return r.ok ? (await r.text()).split("<item>").slice(1) : []; } catch { return []; } };
const de = (it, t) => quitar((it.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)) || [])[1]);
const tendencias = (await rss("https://trends.google.com/trending/rss?geo=CO")).map((it) => ({ busqueda: de(it, "title"), trafico: de(it, "ht:approx_traffic"), noticia: de(it, "ht:news_item_title") }));
const virales = [];
for (const q of ["viral TikTok Colombia", "se volvió viral supermercado OR aerolínea OR operador OR banco Colombia"])
  for (const it of (await rss(`https://news.google.com/rss/search?q=${encodeURIComponent(q + " when:2d")}&hl=es-419&gl=CO&ceid=CO:es-419`)).slice(0, 25)) virales.push({ titulo: de(it, "title"), fecha: de(it, "pubDate") });

const orden = (a, b) => b.puntaje - a.puntaje;
aDrive("hits.json", {
  al: new Date().toISOString(), horas: HORAS, nuestros: { videos: N.length, hits: N.filter((v) => v.hit).length, base: +base.toFixed(3), categorias: probCat, sin_marca: +sinMarca.toFixed(3) },
  con_marca: hits.filter((f) => f.marcas.length).sort(orden).slice(0, 40), sin_marca: hits.filter((f) => !f.marcas.length).sort((a, b) => b.ritmo - a.ritmo).slice(0, 40),
  olas: Object.entries(olas).map(([m, o]) => ({ marca: m, cuentas: o.cuentas.size, reels: o.reels, vistas: o.vistas, ...probMarca(m) })).filter((o) => o.cuentas > 1).sort((a, b) => b.cuentas - a.cuentas || b.vistas - a.vistas).slice(0, 25),
  tendencias, virales, fallas,
});
console.log(`${cuentas.length} cuentas (${fallas.length} no respondieron) · ${filas.length} reels de ${HORAS} h o menos · ${hits.length} por encima de lo normal, ${hits.filter((f) => f.marcas.length).length} con una marca de la lista · cupo de la API gastado: ${uso} %`);
console.log(`Nuestra historia: ${N.length} videos, ${(100 * base).toFixed(0)} % de hits · ${tendencias.length} tendencias, ${virales.length} noticias de virales → Drive nicho/hits.json`);
