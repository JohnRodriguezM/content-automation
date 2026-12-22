/**
 * Buscador visual de fotos (22-dic): para escoger las imágenes de un guion viéndolas, no a ciegas. Una búsqueda como
 * "warning sign yellow" trajo una señal de ciclovía y "sealed cardboard box" unos regalos: el nombre no alcanza.
 *
 *   npx tsx pipeline/fotos.ts "Tienda D1 Colombia; pixabay:potato chips; deepcat:\"TransMilenio\""
 *
 * Cada búsqueda (separadas por ";" o salto de línea) va a Wikimedia Commons, o a Pixabay con el prefijo "pixabay:". Deja una
 * hoja numerada por búsqueda en out/fotos/<NN>-<búsqueda>.jpg y en el log el título exacto de cada una: ese título, tal
 * cual, es el que va en `busqueda` (con "fuente": "commons"). En Pixabay, el número: `busqueda` "chicharrón de paquete #4756831" con
 * "fuente": "pixabay" trae esa foto exacta. Solo licencias libres y de 900 px o más, como imagenes.ts.
 */
import { execFileSync } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const UA = "content-automation/0.1 (video pipeline; contact via GitHub JohnRodriguezM)";
const LIBRE = /^(public domain|pd|cc0|cc[- ]by(-sa)?( \d\.\d)?)/i;
const RAIZ = path.resolve(__dirname, "..");
const OUT = path.join(RAIZ, "out/fotos");
const TMP = path.join(OUT, "tmp");
const POR_HOJA = 15;
const limpio = (s = "") => s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Foto = { titulo: string; mini: string; datos: string };

async function pedir(u: URL | string): Promise<Response> {
  for (let i = 0; ; i++) {
    const r = await fetch(u, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30_000) });
    if ((r.status === 429 || r.status >= 500) && i < 6) { await esperar(Math.min(20_000, 2500 * 2 ** i)); continue; }
    return r;
  }
}

async function commons(q: string): Promise<Foto[]> {
  // La API entrega imageinfo por partes cuando se piden los metadatos: hay que seguir su `continue` o casi todo llega vacío
  const todas = new Map<number, any>();
  let sigue: Record<string, string> = {};
  let ocupado = 0;
  for (let i = 0; i < 6; i++) {
    const u = new URL("https://commons.wikimedia.org/w/api.php");
    Object.entries({ action: "query", format: "json", generator: "search", gsrnamespace: "6", gsrsearch: `${q} filetype:bitmap`, gsrlimit: "30", prop: "imageinfo", iiprop: "url|extmetadata|mime|size", iiextmetadatafilter: "LicenseShortName|DateTimeOriginal", iiurlwidth: "330", ...sigue })
      .forEach(([k, v]) => u.searchParams.set(k, v));
    const r = await pedir(u);
    if (!r.ok) throw new Error(`Commons ${r.status}`);
    const j = await r.json();
    // "Search is currently too busy" llega con código 200 en casi la mitad de las consultas: se espera y se reintenta
    if (j.error) {
      if (!/busy|ratelimit|maxlag|timeout/i.test(`${j.error.code} ${j.error.info}`) || ++ocupado > 9) throw new Error(`Commons: ${j.error.code} ${String(j.error.info).slice(0, 120)}`);
      await esperar(Math.min(15_000, 1500 * 1.6 ** ocupado) + Math.random() * 1000);
      i--;
      continue;
    }
    for (const p of Object.values(j.query?.pages ?? {}) as any[]) todas.set(p.pageid, { ...todas.get(p.pageid), ...p, imageinfo: todas.get(p.pageid)?.imageinfo ?? p.imageinfo });
    if (!j.continue || j.continue.iistart) break;
    sigue = j.continue;
  }
  const paginas = [...todas.values()].sort((a, b) => a.index - b.index);
  const out = paginas.flatMap((p) => {
    const ii = p.imageinfo?.[0];
    const lic = limpio(ii?.extmetadata?.LicenseShortName?.value);
    if (!ii || !/jpeg|png/.test(ii.mime) || ii.width < 900 || !LIBRE.test(lic) || !ii.thumburl) return [];
    const fecha = limpio(ii.extmetadata?.DateTimeOriginal?.value).slice(0, 10);
    return [{ titulo: String(p.title).replace(/^File:/, ""), mini: ii.thumburl, datos: `${ii.width}x${ii.height} · ${lic} · ${fecha}` }];
  });
  if (!out.length) console.log(`  (${paginas.length} resultados, ninguno sirve: ${paginas.slice(0, 4).map((p) => `${p.title}${p.imageinfo ? ` ${p.imageinfo[0].mime} ${p.imageinfo[0].width}` : " sin datos"}`).join(" | ")})`);
  return out;
}

async function pixabay(q: string): Promise<Foto[]> {
  const key = process.env.PIXABAY_API_KEY;
  if (!key) throw new Error("falta PIXABAY_API_KEY");
  const u = new URL("https://pixabay.com/api/");
  Object.entries({ key, q: q.slice(0, 100), safesearch: "true", per_page: "30", image_type: "photo", min_width: "960" }).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await pedir(u);
  if (!r.ok) throw new Error(`Pixabay ${r.status}`);
  return ((await r.json()).hits ?? []).map((h: any) => ({ titulo: `${String(h.tags).split(",").slice(0, 5).join(",")} #${h.id}`, mini: h.webformatURL, datos: `${h.imageWidth}x${h.imageHeight}` }));
}

async function hoja(n: number, q: string) {
  const px = q.match(/^pixabay:\s*(.+)$/i);
  const fotos = (px ? await pixabay(px[1]) : await commons(q)).slice(0, POR_HOJA);
  console.log(`\n== ${n}. ${q}: ${fotos.length} fotos`);
  if (!fotos.length) return;
  await rm(TMP, { recursive: true, force: true });
  await mkdir(TMP, { recursive: true });
  let k = 0;
  for (const f of fotos) {
    const r = await pedir(f.mini).catch(() => null);
    if (!r?.ok) { console.log(`  (no bajó: ${f.titulo})`); continue; }
    const crudo = path.join(TMP, "crudo"), salida = path.join(TMP, `${String(k).padStart(2, "0")}.jpg`);
    await writeFile(crudo, Buffer.from(await r.arrayBuffer()));
    try {
      execFileSync("ffmpeg", ["-v", "error", "-y", "-i", crudo, "-frames:v", "1", "-vf",
        `scale=320:320:force_original_aspect_ratio=decrease,pad=330:330:(ow-iw)/2:(oh-ih)/2:white,format=yuvj420p,drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:text='${k + 1}':x=6:y=6:fontsize=40:fontcolor=white:box=1:boxcolor=red@0.95:boxborderw=8`, "-q:v", "3", salida]);
    } catch { console.log(`  (no se pudo leer: ${f.titulo})`); continue; }
    k++;
    console.log(`  ${k}. ${f.titulo}  [${f.datos}]`);
    await esperar(150);
  }
  if (!k) return;
  const slug = q.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-framerate", "1", "-i", path.join(TMP, "%02d.jpg"), "-vf", `tile=5x${Math.ceil(k / 5)}`, "-frames:v", "1", "-q:v", "4", path.join(OUT, `${String(n).padStart(2, "0")}-${slug}.jpg`)]);
}

async function main() {
  const busquedas = (process.env.BUSQUEDAS || process.argv.slice(2).join(";")).split(/;|\n/).map((s) => s.trim()).filter(Boolean).slice(0, 40);
  if (!busquedas.length) throw new Error('Uso: fotos.ts "búsqueda 1; pixabay:búsqueda 2"');
  await mkdir(OUT, { recursive: true });
  let n = 0;
  for (const q of busquedas) {
    n++;
    await hoja(n, q).catch((e) => console.log(`  ⚠ ${q}: ${(e as Error).message}`));
    await esperar(600);
  }
  await rm(TMP, { recursive: true, force: true });
}
main().catch((e) => { console.error(e); process.exit(1); });
