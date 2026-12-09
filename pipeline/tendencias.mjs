/**
 * Lo que la gente está buscando hoy en Colombia (Google Trends, búsquedas en tendencia, RSS público).
 * Salida: líneas "TENDENCIA {...}" con la búsqueda, el tráfico aproximado y los titulares de noticias que la explican.
 * Las lee el Radar: solo le sirven las que se pueden conectar con una marca o empresa que la gente usa en Colombia.
 */
const URLS = ["https://trends.google.com/trending/rss?geo=CO", "https://trends.google.com/trends/trendingsearches/daily/rss?geo=CO"];
const quitar = (s = "") => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
const tag = (xml, t) => [...xml.matchAll(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`, "g"))].map((m) => quitar(m[1]));

let xml = "";
for (const u of URLS) {
  try {
    const r = await fetch(u, { headers: { "user-agent": "Mozilla/5.0" } });
    if (r.ok) { xml = await r.text(); if (xml.includes("<item>")) { console.log(`Tendencias de ${new URL(u).pathname}`); break; } }
    else console.log(`${u}: HTTP ${r.status}`);
  } catch (e) { console.log(`${u}: ✘ ${e.message}`); }
}
const items = xml.split("<item>").slice(1).map((it) => ({
  busqueda: tag(it, "title")[0] || "",
  trafico: tag(it, "ht:approx_traffic")[0] || "",
  fecha: tag(it, "pubDate")[0] || "",
  noticias: tag(it, "ht:news_item_title").slice(0, 3),
}));
console.log(`== ${items.length} búsquedas en tendencia en Colombia`);
for (const x of items) console.log(`TENDENCIA ${JSON.stringify(x)}`);
