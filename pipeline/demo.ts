/**
 * Clips de muestra de 10 s para escribirle a negocios (src/Demo.tsx).
 *
 * Entrada (variable DEMOS o primer argumento): un negocio por línea o separados por ";",
 * cada uno "Nombre | Categoría | Ciudad | Oferta" (todo opcional menos el nombre). Oferta: "planes" (negocios, por
 * defecto) o "historia" (marcas: cierra con el video documental de la marca).
 * MUESTRA: ruta dentro de public/ del video del canal (por defecto demo/muestra.mp4).
 * INICIO: segundo del video del canal donde empieza el pedazo (por defecto 0).
 * Salida: out/demos/<nombre-en-minusculas>.mp4
 */
import { mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import type { DemoProps } from "../src/Demo";

const RAIZ = path.resolve(__dirname, "..");
const PUBLIC = path.join(RAIZ, "public");
const SALIDA = path.join(RAIZ, "out", "demos");

const slug = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

function negocios(texto: string): Omit<DemoProps, "muestra" | "inicio">[] {
  return texto
    .split(/[;\n]/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [negocio, categoria, ciudad, oferta] = l.split("|").map((x) => x.trim());
      return {
        negocio,
        // Cadena vacía y no undefined: Remotion completa los campos que faltan con los defaultProps de Root.tsx
        categoria: categoria || "",
        ciudad: ciudad || "",
        oferta: oferta?.toLowerCase().startsWith("hist") || oferta?.toLowerCase().startsWith("marca") ? ("historia" as const) : ("planes" as const),
      };
    })
    .filter((n) => n.negocio);
}

async function main() {
  const lista = negocios(process.env.DEMOS || process.argv[2] || "");
  if (!lista.length) throw new Error('Falta la lista: DEMOS="Nombre | Categoría | Ciudad; ..."');
  const muestra = process.env.MUESTRA || "demo/muestra.mp4";
  if (!existsSync(path.join(PUBLIC, muestra))) throw new Error(`No está el video de muestra en public/${muestra}`);
  const inicio = Number(process.env.INICIO || 0);

  await mkdir(SALIDA, { recursive: true });
  const serveUrl = await bundle({ entryPoint: path.join(RAIZ, "src/Root.tsx"), publicDir: PUBLIC });
  const browserExecutable = process.env.REMOTION_BROWSER || null;

  for (const n of lista) {
    const inputProps: DemoProps = { ...n, muestra, inicio };
    const salida = path.join(SALIDA, `${slug(n.negocio)}.mp4`);
    const composition = await selectComposition({ serveUrl, id: "Demo", inputProps, browserExecutable });
    await renderMedia({ composition, serveUrl, codec: "h264", crf: 23, outputLocation: salida, inputProps, browserExecutable, audioBitrate: "160k" });
    console.log(`✔ ${n.negocio} → out/demos/${path.basename(salida)}`);
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
