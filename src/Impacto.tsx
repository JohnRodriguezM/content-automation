/**
 * Plantilla "impacto" (22-dic): el rediseño de los videos de marcas de John. Reemplaza al documental oscuro en sus videos
 * (los de Sebas y los de clientes siguen con src/Documental.tsx).
 *
 * De dónde sale cada decisión (datos de TikTok del 9-nov al 21-dic):
 *  - Los hits retienen 67-73 % de la gente en el segundo 2; los que mueren, 43-60 %. Los del 16 al 21-dic abrían con 3 s
 *    genéricos (la misma frase de la cara o un clip de stock) y no decían la marca. El mismo tema con la portada "¿Quién es
 *    el dueño de VIVE 100?" hizo 113.000 vistas como carrusel y 482 como video. Por eso el cuadro 0 ES la portada: foto real,
 *    marca gigante y el dato.
 *  - El video se cuenta como un juego: PISTA 1, 2, 3… y LA RESPUESTA, con una barra que muestra cuánto falta.
 *  - 80-90 % de quienes nos ven ya nos habían visto: cada video cambia de paleta, de música y de forma de abrir.
 *  - Sin los 3 s de logo sobre negro al final (bajaban el % que lo termina): la llamada va encima de la última pregunta.
 *
 * Usa los mismos campos del guion (portada, respuesta, imagenes, motion, fecha, segun…): no hay que escribir nada nuevo.
 */
import "@fontsource/anton/400.css";
import "@fontsource/oswald/500.css";
import "@fontsource/oswald/700.css";
import "@fontsource/inter/800.css";
import React from "react";
import { AbsoluteFill, Audio, Easing, Freeze, Img, OffthreadVideo, Sequence, interpolate, random, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { geoGraticule10, geoInterpolate, geoMercator, geoOrthographic, geoPath, geoDistance, geoCentroid } from "d3-geo";
import { feature } from "topojson-client";
import type { Feature, FeatureCollection } from "geojson";
import mundo110 from "world-atlas/countries-110m.json";
import mundo50 from "world-atlas/countries-50m.json";
import { LUGARES } from "./lugares";
import { Credito, norm } from "./Video";
import { Recorte, leerNumero } from "./Documental";
import { volumenMusica } from "./Efectos";
import { esGuerra, GANANCIA } from "./plantillas";
import { Grano, Plano, Son, bajoVoz, creditoVivo, useDatos } from "./Cine";
import { momento, palabrasDe, type Seg } from "./cineTiempos";
import { destape, finPortada, iniDe, primera, rafagaGancho, revelaciones, segmentosImpacto, ventanasCine } from "./impactoTiempos";
import type { Escena, Guion, Imagen, Motion, Palabra, Timing, VideoProps, CaraPortada } from "./schema";

const W = 1080;
const H = 1920;
const GRANDE = "Anton, Oswald, sans-serif";
const MEDIA = "Oswald, sans-serif";
const TEXTO = "Inter, sans-serif";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const salida = (p: number) => Easing.out(Easing.cubic)(Math.min(1, Math.max(0, p)));
const suave = (p: number) => Easing.inOut(Easing.cubic)(Math.min(1, Math.max(0, p)));
const src = (s: string) => (s.startsWith("http") ? s : staticFile(s));
export const limpio = (t: string) => t.replace(/\[\[|\]\]/g, "");
/** Primera palabra con peso de un nombre ("Santo Domingo" → "santo", "La Lechera" → "lechera"). */
const TR = 7; // cuadros de transición entre tomas


/* ───────────────────────────── Colores ───────────────────────────── */

export type Color = { fondo: string; tinta: string; acento: string; sobre: string };
const AMARILLO: Color = { fondo: "#FFD21F", tinta: "#101014", acento: "#E5372B", sobre: "#FFFFFF" };
const AZUL: Color = { fondo: "#1A3BE0", tinta: "#FFFFFF", acento: "#FFD21F", sobre: "#101014" };
const ROJO: Color = { fondo: "#E5372B", tinta: "#FFFFFF", acento: "#FFD21F", sobre: "#101014" };
const CREMA: Color = { fondo: "#F6EDDC", tinta: "#101014", acento: "#E5372B", sobre: "#FFFFFF" };
/** Cada video usa una paleta (sale del id): los tres fondos rotan entre las tomas. */
const PALETAS: Color[][] = [
  [AMARILLO, CREMA, AZUL],
  [AZUL, AMARILLO, CREMA],
  [CREMA, ROJO, AMARILLO],
  [ROJO, CREMA, AZUL],
];
const paletaDe = (g: Guion) => PALETAS[Math.floor(random(`paleta-${g.id}`) * PALETAS.length)];

/* ───────────────────────────── Texto que cabe ───────────────────────────── */

/** Tamaño de letra más grande con el que `texto` cabe en una caja (Anton en mayúsculas: ~0,46 em por letra). */
export const ajusta = (texto: string, ancho: number, alto: number, max: number, em = 0.475, interlinea = 1.06) => {
  const palabras = limpio(texto).toUpperCase().split(/\s+/).filter(Boolean);
  for (let t = max; t > 40; t -= 4) {
    let lineas = 1, x = 0, ok = true;
    for (const p of palabras) {
      const w = p.length * em * t;
      if (w > ancho) { ok = false; break; }
      if (x > 0 && x + 0.24 * t + w > ancho) { lineas++; x = w; } else x += (x > 0 ? 0.24 * t : 0) + w;
    }
    if (ok && lineas * t * interlinea <= alto) return t;
  }
  return 40;
};

/** "GPT-Ada" o "Coca-Cola" no se parten en el guion: cada palabra va entera en su línea (ajusta() ya las mide así). */
export const Entero: React.FC<{ t: string }> = ({ t }) => (
  <>{t.split(/(\s+)/).map((w, i) => (/\S-\S/.test(w) ? <span key={i} style={{ whiteSpace: "nowrap" }}>{w}</span> : <React.Fragment key={i}>{w}</React.Fragment>))}</>
);

/** "#1", "N.º 2" o "Puesto 31" es un puesto, no una cantidad: ni cuenta desde cero ni se compara por tamaño (el #1 saldría con la barra más corta). */
export const esPuesto = (t: string) => /^\s*(#|n\s?[.º°]|puesto\b)/i.test(t);
const cantidad = (t: string) => (esPuesto(t) ? null : leerNumero(t));

/** Ancho aproximado, en em de Anton, de una cifra o etiqueta corta en mayúsculas ("86,84 %", "AGO→MAR"). */
export const anchoCifra = (t: string) => [...t].reduce((n, x) => n + (/\d/.test(x) ? 0.5 : x === "%" ? 1.06 : /[mw]/i.test(x) ? 0.75 : /[.,\s]/.test(x) ? 0.26 : /[→←]/.test(x) ? 1.15 : 0.54), 0); // medidas de Anton (1-ene: con 0,78 el "%" de "20 %" salía cortado)

const Partes: React.FC<{ texto: string; marcado: (t: string, i: number) => React.ReactNode }> = ({ texto, marcado }) => (
  <>{texto.split(/(\[\[[^\]]+\]\])/).filter(Boolean).map((t, i) => (t.startsWith("[[") ? marcado(t.slice(2, -2), i) : <Entero key={i} t={t} />))}</>
);

/* ───────────────────────────── Piezas básicas ───────────────────────────── */

export const Sfx: React.FC<{ n: string; v?: number; on?: boolean; desde?: number }> = ({ n, v = 0.35, on, desde = 0 }) =>
  on ? <Sequence from={Math.max(0, desde)} layout="none"><Audio src={staticFile(`sonidos/${n}.mp3`)} volume={v} /></Sequence> : null;

export const useResorte = (desde = 0, fuerza = 190, freno = 13) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return f < desde ? 0 : spring({ frame: f - desde, fps, config: { stiffness: fuerza, damping: freno, mass: 0.6 } });
};

/** Fondo de color plano con trama y una palabra enorme que pasa por detrás. */
export const Fondo: React.FC<{ c: Color; seed: string; palabra?: string; rayos?: boolean }> = ({ c, seed, palabra, rayos }) => {
  const f = useCurrentFrame();
  const tipo = rayos ? "rayos" : ["puntos", "rayas", "puntos", "cuadros"][Math.floor(random(seed + "trama") * 4)];
  const linea = c.tinta === "#FFFFFF" ? "rgba(255,255,255,0.13)" : "rgba(16,16,20,0.09)";
  const trama: React.CSSProperties =
    tipo === "rayos" ? { background: `repeating-conic-gradient(from ${f * 0.5}deg at 50% 44%, ${linea} 0deg 9deg, transparent 9deg 18deg)` }
      : tipo === "puntos" ? { backgroundImage: `radial-gradient(${linea} 7px, transparent 8px)`, backgroundSize: "44px 44px", backgroundPosition: `${f * 0.7}px ${f * 0.4}px` }
        : tipo === "cuadros" ? { backgroundImage: `linear-gradient(${linea} 3px, transparent 3px), linear-gradient(90deg, ${linea} 3px, transparent 3px)`, backgroundSize: "120px 120px", backgroundPosition: `0px ${f * 0.8}px` }
          : { backgroundImage: `repeating-linear-gradient(-45deg, ${linea} 0 26px, transparent 26px 74px)`, backgroundPosition: `${f * 1.2}px 0px` };
  const p = (palabra ?? "").toUpperCase();
  return (
    <AbsoluteFill style={{ background: c.fondo, overflow: "hidden" }}>
      <AbsoluteFill style={trama} />
      {p.length > 2 && [0, 1, 2, 3].map((k) => (
        <div key={k} style={{
          position: "absolute", top: 40 + k * 480, left: 0, whiteSpace: "nowrap", fontFamily: GRANDE, fontSize: 400, lineHeight: 1.1, color: "transparent",
          WebkitTextStroke: `4px ${c.tinta}`, opacity: 0.09, transform: `translateX(${(k % 2 ? -900 : -200) + (k % 2 ? 1 : -1) * f * 5}px)`,
        }}>
          {`${p} `.repeat(6)}
        </div>
      ))}
    </AbsoluteFill>
  );
};

/** Foto o clip que llena una caja w×h: las horizontales se recorren de lado a lado, las demás con zoom. */
const Relleno: React.FC<{ img?: Imagen; w: number; h: number; dur: number; seed: string; fuerza?: number; foco?: string }> = ({ img, w, h, dur, seed, fuerza = 1, foco }) => {
  const f = useCurrentFrame();
  const p = Math.min(1, f / Math.max(1, dur));
  if (!img || (!img.archivo && !img.url && !img.clip)) return <div style={{ position: "absolute", inset: 0, background: "#2a2a33" }} />;
  const filtro = img.filtro === "bn" ? "grayscale(1) contrast(1.15)" : img.filtro === "sepia" ? "sepia(0.5) contrast(1.05)" : "saturate(1.14) contrast(1.06)";
  const acerca = random(seed + "z") > 0.35;
  const z = (acerca ? interpolate(p, [0, 1], [1.02, 1.02 + 0.13 * fuerza]) : interpolate(p, [0, 1], [1.02 + 0.13 * fuerza, 1.02]));
  if (img.clip) {
    return <OffthreadVideo src={src(img.clip)} muted startFrom={15} style={{ position: "absolute", width: w, height: h, objectFit: "cover", transform: `scale(${z})`, filter: filtro }} />;
  }
  const s = src(img.archivo ?? img.url!);
  const prop = img.ancho && img.alto ? img.ancho / img.alto : 0;
  if (prop > (w / h) * 1.15) {
    const ancho = h * prop;
    const sobra = ancho - w;
    const der = random(seed + "p") > 0.5, x = parseFloat(foco ?? img.foco ?? ""); // con foco, el paneo es corto y alrededor de ese punto
    const [i, d] = Number.isFinite(x) ? [Math.max(0, x - 6) / 100, Math.min(100, x + 6) / 100] : [0.32, 0.68];
    const a = der ? i : d, b = der ? d : i;
    return <Img src={s} style={{ position: "absolute", top: 0, left: 0, height: h, width: ancho, maxWidth: "none", transform: `translateX(${-sobra * interpolate(salida(p), [0, 1], [a, b])}px) scale(${1 + 0.05 * p})`, filter: filtro }} />;
  }
  return <Img src={s} style={{ position: "absolute", width: w, height: h, objectFit: "cover", objectPosition: foco ?? img.foco ?? "50% 50%", transform: `scale(${z})`, filter: filtro }} />;
};

/** Etiqueta pegada con borde blanco y sombra dura; entra con rebote. */
export const Pegatina: React.FC<{ children: React.ReactNode; fondo: string; tinta: string; rot?: number; desde?: number; tam?: number; quieta?: boolean }> = ({ children, fondo, tinta, rot = -2, desde = 0, tam = 60, quieta }) => {
  const r = useResorte(desde, 260, 13);
  const e = quieta ? 1 : r;
  return (
    <div style={{
      display: "inline-block", background: fondo, color: tinta, fontFamily: GRANDE, fontSize: tam, lineHeight: 1.12, textTransform: "uppercase", letterSpacing: 0.5,
      padding: `${tam * 0.12}px ${tam * 0.36}px ${tam * 0.16}px`, border: `${Math.max(5, tam * 0.1)}px solid #fff`, boxShadow: "10px 12px 0 rgba(10,10,14,0.55)",
      transform: `rotate(${rot}deg) scale(${e})`, opacity: e > 0.02 ? 1 : 0,
    }}>
      {children}
    </div>
  );
};

/* ───────────────────────────── Tomas de foto ───────────────────────────── */

const Completa: React.FC<{ img?: Imagen; dur: number; seed: string }> = ({ img, dur, seed }) => (
  <AbsoluteFill style={{ overflow: "hidden", background: "#000" }}>
    <Relleno img={img} w={W} h={H} dur={dur} seed={seed} />
    {/* solo se oscurece la franja de los subtítulos y la del encabezado */}
    <AbsoluteFill style={{ background: "linear-gradient(to bottom, rgba(8,8,12,0.55) 0%, rgba(8,8,12,0) 22%, rgba(8,8,12,0) 52%, rgba(8,8,12,0.62) 72%, rgba(8,8,12,0.78) 100%)" }} />
  </AbsoluteFill>
);

/** La foto como tarjeta grande sobre un color: entra girando en 3D y se queda flotando. */
const Tarjeta: React.FC<{ img?: Imagen; dur: number; seed: string; c: Color; palabra?: string }> = ({ img, dur, seed, c, palabra }) => {
  const f = useCurrentFrame();
  const e = useResorte(0, 150, 14);
  const lado = random(seed + "l") > 0.5 ? 1 : -1;
  const prop = img?.ancho && img?.alto ? img.ancho / img.alto : 1;
  const w = 900, h = prop > 1.15 ? 760 : 880;
  const flota = Math.sin(f / 17) * 1.1;
  return (
    <AbsoluteFill>
      <Fondo c={c} seed={seed} palabra={palabra} />
      <div style={{ position: "absolute", left: (W - w) / 2, top: 330 + (880 - h) / 2, width: w, height: h, perspective: 1700 }}>
        <div style={{
          width: "100%", height: "100%", overflow: "hidden", position: "relative", border: "16px solid #fff", background: "#fff",
          boxShadow: `${22 * lado}px 26px 0 rgba(10,10,14,0.85)`,
          transform: `translateY(${(1 - e) * 460}px) rotateY(${(1 - e) * 46 * lado + flota * 1.6}deg) rotateX(${(1 - e) * 14}deg) rotate(${-2.2 * lado + flota * 0.35}deg)`,
        }}>
          <Relleno img={img} w={w - 32} h={h - 32} dur={dur} seed={seed} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Foto arriba y color abajo, con corte diagonal: los subtítulos quedan sobre el color. */
const Mitad: React.FC<{ img?: Imagen; dur: number; seed: string; c: Color }> = ({ img, dur, seed, c }) => {
  const e = salida(useCurrentFrame() / 9);
  const sube = random(seed + "d") > 0.5;
  const alto = 1190;
  return (
    <AbsoluteFill>
      <Fondo c={c} seed={seed} />
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: alto, overflow: "hidden", clipPath: sube ? "polygon(0 0,100% 0,100% 90%,0 100%)" : "polygon(0 0,100% 0,100% 100%,0 90%)", transform: `translateY(${(1 - e) * -260}px)` }}>
        <Relleno img={img} w={W} h={alto} dur={dur} seed={seed} />
        <AbsoluteFill style={{ background: "linear-gradient(to bottom, rgba(8,8,12,0.5) 0%, rgba(8,8,12,0) 30%)" }} />
      </div>
    </AbsoluteFill>
  );
};

/* ───────────────────────────── Tomas de datos ───────────────────────────── */

/** Foto chica pegada en la esquina de una toma de datos: el número nunca queda huérfano de imagen. */
const Recuerdo: React.FC<{ img?: Imagen; dur: number; seed: string; top?: number }> = ({ img, dur, seed, top = 316 }) => {
  const e = useResorte(2, 170, 14);
  if (!img) return null;
  const lado = random(seed + "r") > 0.5 ? 1 : -1;
  return (
    <div style={{ position: "absolute", left: (W - 560) / 2, top, width: 560, height: 370, overflow: "hidden", border: "12px solid #fff", background: "#fff", boxShadow: "14px 16px 0 rgba(10,10,14,0.8)", transform: `translateX(${(1 - e) * 700 * lado}px) rotate(${3 * lado}deg)` }}>
      <Relleno img={img} w={536} h={346} dur={dur} seed={seed} />
    </div>
  );
};

/** Cifra enorme que cuenta. */
const Cifra: React.FC<{ v: Extract<Motion, { tipo: "dato" }>; img?: Imagen; dur: number; seed: string; c: Color }> = ({ v, img, dur, seed, c }) => {
  const f = useCurrentFrame();
  const num = cantidad(v.valor);
  const p = salida((f - 2) / Math.min(24, dur * 0.55));
  // Hasta 12 no cuenta desde cero, y una fecha tampoco: pasaban por "1 años" y "0 JUL" (1-ene)
  const quieta = !num || num.anio || (Number.isInteger(num.n) && Math.abs(num.n) <= 12) || /^\s*\d{1,2}\s+(de\s+)?(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)/i.test(v.valor);
  const texto = quieta ? v.valor : num.escribir(num.n * p);
  const tam = Math.min(430, 900 / anchoCifra(v.valor));
  const e = useResorte(0, 240, 12);
  const golpe = f > Math.min(24, dur * 0.55) ? 1 + 0.05 * Math.max(0, 1 - (f - Math.min(24, dur * 0.55)) / 6) : 1;
  return (
    <AbsoluteFill>
      <Fondo c={c} seed={seed} />
      <Recuerdo img={img} dur={dur} seed={seed} />
      <div style={{ position: "absolute", left: 40, right: 40, top: 700, height: 400, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ fontFamily: GRANDE, fontSize: Math.min(tam, 360), lineHeight: 1, color: c.tinta, whiteSpace: "nowrap", letterSpacing: -2, transform: `scale(${(0.6 + 0.4 * e) * golpe})`, textShadow: c.tinta === "#FFFFFF" ? "0 10px 0 rgba(10,10,14,0.35)" : "0 8px 0 rgba(255,255,255,0.6)" }}>{texto}</div>
      </div>
      <div style={{ position: "absolute", left: 60, right: 60, top: 1088, textAlign: "center" }}>
        <Pegatina fondo={c.acento} tinta={c.sobre} tam={v.etiqueta.length > 30 ? 42 : 50} rot={-1.2} desde={8}>{v.etiqueta}</Pegatina>
      </div>
    </AbsoluteFill>
  );
};

/** Dos bloques que crecen a su proporción (o dos fechas, si los valores son años). */
const Contraste: React.FC<{ v: Extract<Motion, { tipo: "contraste" }>; seed: string; c: Color }> = ({ v, seed, c }) => {
  const f = useCurrentFrame();
  const a = cantidad(v.antes.valor), b = cantidad(v.despues.valor);
  const compara = a && b && !a.anio && !b.anio && a.n >= 0 && b.n >= 0;
  const max = compara ? Math.max(a.n, b.n) || 1 : 1;
  const fila = (lado: typeof v.antes, num: typeof a, k: number) => {
    const p = salida((f - 2 - k * 9) / 18);
    const frac = compara ? Math.max(0.4, num!.n / max) : 1;
    const fondo = k ? c.acento : c.tinta, tinta = k ? c.sobre : c.fondo;
    return (
      <div key={k} style={{ height: 380, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
        <div style={{ fontFamily: MEDIA, fontWeight: 700, fontSize: 46, color: c.tinta, textTransform: "uppercase", marginBottom: 12, opacity: p }}>{lado.texto}</div>
        <div style={{ width: `${frac * 100 * p}%`, minWidth: 40, height: 270, background: fondo, display: "flex", alignItems: "center", overflow: "hidden", boxShadow: "12px 14px 0 rgba(10,10,14,0.35)" }}>
          <div style={{ fontFamily: GRANDE, fontSize: Math.min(210, (920 * frac - 62) / anchoCifra(lado.valor.toUpperCase())), color: tinta, whiteSpace: "nowrap", paddingLeft: 34, textTransform: "uppercase" }}>
            {num && !num.anio ? num.escribir(num.n * p) : lado.valor}
          </div>
        </div>
      </div>
    );
  };
  return (
    <AbsoluteFill>
      <Fondo c={c} seed={seed} />
      <div style={{ position: "absolute", left: 80, right: 80, top: 330, display: "flex", flexDirection: "column", gap: 40 }}>
        {fila(v.antes, a, 0)}
        {fila(v.despues, b, 1)}
      </div>
    </AbsoluteFill>
  );
};

/** Tabla de posiciones: 2-4 barras gruesas; la más larga lleva la corona de color. */
const Barras: React.FC<{ v: Extract<Motion, { tipo: "barras3d" }>; seed: string; c: Color }> = ({ v, seed, c }) => {
  const f = useCurrentFrame();
  const max = Math.max(...v.items.map((x) => x.valor), 1);
  // Con cuatro filas y título no cabía: el título se montaba en la etiqueta y la última barra en los subtítulos (27-dic)
  const cuatro = v.items.length > 3, lleno = cuatro && !!v.titulo, alto = lleno ? 84 : cuatro ? 120 : 160;
  return (
    <AbsoluteFill>
      <Fondo c={c} seed={seed} />
      <div style={{ position: "absolute", left: 80, right: 80, top: 330, height: 860, display: "flex", flexDirection: "column", justifyContent: "center", gap: lleno ? 18 : cuatro ? 26 : 40 }}>
        {v.titulo && <div style={{ marginBottom: 10 }}><Pegatina fondo={c.tinta} tinta={c.fondo} tam={52} rot={-1.5}>{v.titulo}</Pegatina></div>}
        {v.items.map((x, i) => {
          const p = salida((f - 4 - i * 6) / 20);
          const gana = x.valor === max;
          return (
            <div key={i} style={{ opacity: Math.min(1, p * 4) }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontFamily: GRANDE, fontSize: lleno ? 56 : 66, lineHeight: 1.2, color: c.tinta, textTransform: "uppercase" }}>
                <span>{x.texto}</span><span>{x.etiqueta}</span>
              </div>
              <div style={{ width: `${Math.max(5, (x.valor / max) * 100) * p}%`, height: alto, background: gana ? c.acento : c.tinta, boxShadow: "12px 14px 0 rgba(10,10,14,0.35)" }} />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/** Frase gigante: las palabras caen una por una y lo marcado con [[ ]] va en bloque de color. */
const Frase: React.FC<{ texto: string; dur: number; seed: string; c: Color }> = ({ texto, dur, seed, c }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const trozos = texto.split(/(\[\[[^\]]+\]\])/).filter((t) => t.trim()).flatMap((t) => (t.startsWith("[[") ? [{ w: t.slice(2, -2), on: true }] : t.trim().split(/\s+/).map((w) => ({ w, on: false }))));
  const tam = ajusta(texto, 860, 780, 220, 0.5, 1.2);
  const paso = Math.max(2, Math.min(5, (dur * 0.4) / trozos.length));
  return (
    <AbsoluteFill>
      <Fondo c={c} seed={seed} />
      <div style={{ position: "absolute", left: 70, right: 70, top: 330, height: 840, display: "flex", flexWrap: "wrap", alignContent: "center", justifyContent: "center", columnGap: tam * 0.22, rowGap: tam * 0.12 }}>
        {trozos.map((t, i) => {
          const e = f < i * paso ? 0 : spring({ frame: f - i * paso, fps, config: { stiffness: 260, damping: 14, mass: 0.6 } });
          return (
            <span key={i} style={{
              fontFamily: GRANDE, fontSize: tam, lineHeight: 1.08, textTransform: "uppercase", color: t.on ? c.sobre : c.tinta, background: t.on ? c.acento : undefined,
              padding: t.on ? `0 ${tam * 0.14}px ${tam * 0.04}px` : 0, transform: `translateY(${(1 - e) * -90}px) rotate(${t.on ? -2 : 0}deg) scale(${0.7 + 0.3 * e})`, opacity: e > 0.05 ? 1 : 0,
              boxShadow: t.on ? "10px 12px 0 rgba(10,10,14,0.45)" : undefined, textAlign: "center",
            }}>{t.w}</span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/** 1-3 fichas que entran una tras otra. */
const Fichas: React.FC<{ items: { texto: string }[]; img?: Imagen; dur: number; seed: string; c: Color }> = ({ items, dur, seed, c }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const paso = Math.max(5, Math.floor((dur * 0.65) / items.length));
  return (
    <AbsoluteFill>
      <Fondo c={c} seed={seed} />
      <div style={{ position: "absolute", left: 70, right: 70, top: 330, height: 850, display: "flex", flexDirection: "column", justifyContent: "center", gap: 44 }}>
        {items.map((it, i) => {
          const e = f < i * paso ? 0 : spring({ frame: f - i * paso, fps, config: { stiffness: 200, damping: 15, mass: 0.6 } });
          return (
            <div key={i} style={{ display: "flex", alignItems: "stretch", background: "#fff", boxShadow: "14px 16px 0 rgba(10,10,14,0.8)", transform: `translateX(${(1 - e) * (i % 2 ? 1100 : -1100)}px) rotate(${i % 2 ? 1.2 : -1.2}deg)` }}>
              <div style={{ width: 150, background: c.acento, color: c.sobre, fontFamily: GRANDE, fontSize: 110, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{i + 1}</div>
              <div style={{ flex: 1, padding: "34px 34px 38px", fontFamily: GRANDE, fontSize: ajusta(it.texto, 690, 180, 84, 0.5, 1.12), lineHeight: 1.12, color: "#101014", textTransform: "uppercase", display: "flex", alignItems: "center" }}>{it.texto}</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const Cita: React.FC<{ v: Extract<Motion, { tipo: "cita" }>; seed: string; c: Color }> = ({ v, seed, c }) => {
  const e = useResorte(0, 170, 15);
  return (
    <AbsoluteFill>
      <Fondo c={c} seed={seed} />
      <div style={{ position: "absolute", left: 80, right: 80, top: 360, background: "#fff", padding: "50px 56px 60px", boxShadow: "16px 18px 0 rgba(10,10,14,0.85)", transform: `translateY(${(1 - e) * 300}px) rotate(-1.4deg)` }}>
        <div style={{ fontFamily: GRANDE, fontSize: 220, lineHeight: 0.7, height: 110, color: c.acento === "#FFD21F" ? "#E5372B" : c.acento }}>“</div>
        <div style={{ fontFamily: GRANDE, fontSize: ajusta(v.texto, 800, 520, 110, 0.48, 1.14), lineHeight: 1.12, color: "#101014", textTransform: "uppercase" }}>{v.texto}</div>
        <div style={{ marginTop: 30, fontFamily: TEXTO, fontWeight: 800, fontSize: 32, color: "#55555f" }}>{v.autor}</div>
      </div>
    </AbsoluteFill>
  );
};

/* ───────────────────────────── Mapas en 2D ───────────────────────────── */

type Geo = { objects: { countries: never } };
const paisesDe = (m: unknown) => (feature(m as never, (m as Geo).objects.countries) as unknown as FeatureCollection).features as Feature[];
const P110 = paisesDe(mundo110);
const P50 = paisesDe(mundo50);

/** Mapa plano a color: los países de la historia se encienden y la ruta se dibuja entre los puntos. */
const Mapa: React.FC<{ v: Extract<Motion, { tipo: "mapa" }>; dur: number; efectos?: boolean }> = ({ v, dur, efectos }) => {
  const f = useCurrentFrame();
  const puntos = React.useMemo(() => v.puntos.filter((p) => LUGARES[p.lugar]).map((p) => ({ ...p, c: LUGARES[p.lugar] })), [v]);
  const d = React.useMemo(() => {
    const coords = puntos.map((p) => [p.c[1], p.c[0]] as [number, number]);
    if (!coords.length) return null;
    const proj = geoMercator();
    if (coords.length === 1) proj.center(coords[0]).scale(2700).translate([W / 2, 780]);
    else {
      proj.fitExtent([[200, 470], [880, 1080]], { type: "MultiPoint", coordinates: coords });
      if (proj.scale() > 5600) proj.scale(5600).center(geoCentroid({ type: "MultiPoint", coordinates: coords })).translate([W / 2, 780]);
    }
    const camino = geoPath(proj);
    const on = new Set(puntos.map((p) => String(p.c[2])));
    return {
      paises: P50.map((ft) => ({ d: camino(ft) ?? "", on: on.has(String(ft.id)) })),
      xy: coords.map((c) => proj(c)!),
      tramos: coords.slice(1).map((b, i) => {
        const g = geoInterpolate(coords[i], b);
        const pts = Array.from({ length: 61 }, (_, k) => proj(g(k / 60))!);
        let largo = 0;
        for (let k = 1; k < pts.length; k++) largo += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
        return { largo, d: "M" + pts.map((q) => q.map((n) => n.toFixed(1)).join(",")).join("L") };
      }),
    };
  }, [puntos]);
  if (!d) return <Fondo c={AZUL} seed="mapa" />;
  const nT = d.tramos.length;
  const durT = nT ? Math.max(6, (dur * 0.58 - 4) / nT) : 0;
  const llegada = (i: number) => (i === 0 ? 2 : 4 + durT * i);
  const zoom = interpolate(f, [0, dur], [1.14, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <AbsoluteFill style={{ background: "#7FC8F8", overflow: "hidden" }}>
      <svg width={W} height={H} style={{ position: "absolute", transform: `scale(${zoom})`, transformOrigin: "540px 780px" }}>
        {d.paises.map((p, i) => <path key={i} d={p.d} fill={p.on ? "#FFD21F" : "#F6EDDC"} stroke="#101014" strokeWidth={p.on ? 6 : 2} strokeLinejoin="round" />)}
        {v.ruta !== false && d.tramos.map((t, i) => {
          const p = suave((f - 4 - durT * i) / durT);
          return p > 0 ? <path key={i} d={t.d} fill="none" stroke="#E5372B" strokeWidth={14} strokeLinecap="round" strokeDasharray={t.largo} strokeDashoffset={t.largo * (1 - p)} /> : null;
        })}
        {d.xy.map(([x, y], i) => {
          const a = salida((f - llegada(i)) / 7);
          if (a <= 0) return null;
          const pulso = ((f - llegada(i)) % 26) / 26;
          return <g key={i}><circle cx={x} cy={y} r={20 + pulso * 46} fill="none" stroke="#E5372B" strokeWidth={6} opacity={1 - pulso} /><circle cx={x} cy={y} r={22 * a} fill="#E5372B" stroke="#fff" strokeWidth={8} /></g>;
        })}
      </svg>
      {d.xy.map(([x, y], i) => {
        const sx = 540 + (x - 540) * zoom, sy = 780 + (y - 780) * zoom;
        const izq = sx > 560;
        const caja = (k: number) => {
          const [kx, ky] = d.xy[k], largo = puntos[k].etiqueta.length * 21 + 44, der = kx > 560;
          const x0 = der ? Math.min(W - 40, kx + 30) - largo : Math.max(40, kx - 30);
          return { x0, x1: x0 + largo, y: ky - 112 };
        };
        const yo = caja(i);
        const choca = d.xy.slice(0, i).some((_, k) => { const o = caja(k); return Math.abs(o.y - yo.y) < 74 && o.x0 < yo.x1 && yo.x0 < o.x1; });
        return f < llegada(i) ? null : (
          <div key={i} style={{ position: "absolute", top: choca ? sy + 40 : sy - 112, ...(izq ? { right: Math.max(40, W - sx - 30) } : { left: Math.max(40, sx - 30) }) }}>
            <Pegatina fondo="#101014" tinta="#fff" tam={44} rot={izq ? 1.5 : -1.5} desde={llegada(i)}>{puntos[i].etiqueta}</Pegatina>
          </div>
        );
      })}
      <AbsoluteFill style={{ background: "linear-gradient(to bottom, rgba(8,8,12,0.35) 0%, rgba(8,8,12,0) 20%, rgba(8,8,12,0) 62%, rgba(8,8,12,0.4) 82%)" }} />
      {d.xy.map((_, i) => <Sfx key={i} n="ping" v={0.4} on={efectos} desde={Math.round(llegada(i))} />)}
    </AbsoluteFill>
  );
};

/** Globo plano a color que gira desde el país del dueño hasta Colombia. */
const Globo: React.FC<{ v: Extract<Motion, { tipo: "globo" }>; dur: number; seed: string; c: Color }> = ({ v, dur, seed, c }) => {
  const f = useCurrentFrame();
  const a = LUGARES[v.desde], b = LUGARES[v.hasta ?? "bogota"];
  if (!a || !b) return <Fondo c={c} seed={seed} />;
  const A: [number, number] = [a[1], a[0]], B: [number, number] = [b[1], b[0]];
  const viaje = geoInterpolate(A, B);
  const giro = suave((f - 3) / (dur * 0.62));
  const centro = viaje(0.08 + 0.5 * giro);
  const R = 405;
  const proj = geoOrthographic().scale(R).translate([W / 2, 760]).clipAngle(90).rotate([-centro[0], -centro[1] * 0.85]);
  const camino = geoPath(proj);
  const n = Math.round(60 * suave((f - 5) / (dur * 0.55)));
  const arco = n > 1 ? camino({ type: "LineString", coordinates: Array.from({ length: n + 1 }, (_, k) => viaje(k / 60)) }) : null;
  const on = new Set([String(a[2]), String(b[2])]);
  const visible = (p: [number, number]) => geoDistance(p, centro as [number, number]) < 1.45;
  const e = useResorte(0, 140, 14);
  const punta = viaje(n / 60) as [number, number];
  return (
    <AbsoluteFill>
      <Fondo c={c} seed={seed} rayos />
      <svg width={W} height={H} style={{ position: "absolute", transform: `scale(${0.55 + 0.45 * e})`, transformOrigin: "540px 760px" }}>
        <circle cx={W / 2 + 16} cy={778} r={R} fill="rgba(10,10,14,0.75)" />
        <circle cx={W / 2} cy={760} r={R} fill="#58B7F5" stroke="#fff" strokeWidth={16} />
        <path d={camino(geoGraticule10()) ?? ""} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={2} />
        {P110.map((ft, i) => { const q = camino(ft); return q ? <path key={i} d={q} fill={on.has(String(ft.id)) ? "#FFD21F" : "#F6EDDC"} stroke="#101014" strokeWidth={on.has(String(ft.id)) ? 5 : 1.6} strokeLinejoin="round" /> : null; })}
        {arco && <path d={arco} fill="none" stroke="#E5372B" strokeWidth={13} strokeLinecap="round" strokeDasharray="26 20" />}
        {[A, B].map((p, i) => (visible(p) && (i === 0 || n > 55) ? <circle key={i} cx={proj(p)![0]} cy={proj(p)![1]} r={20} fill="#E5372B" stroke="#fff" strokeWidth={7} /> : null))}
        {n > 1 && n < 59 && visible(punta) && <circle cx={proj(punta)![0]} cy={proj(punta)![1]} r={17} fill="#fff" stroke="#101014" strokeWidth={6} />}
      </svg>
      <div style={{ position: "absolute", left: 0, right: 0, top: 1096, textAlign: "center" }}>
        <Pegatina fondo={c.acento} tinta={c.sobre} tam={60} desde={5}>{v.etiqueta}</Pegatina>
      </div>
    </AbsoluteFill>
  );
};

/* ───────────────────────────── Arranque (el cuadro 0 es la portada) ───────────────────────────── */

/** Las dos marcas de una rivalidad, sacadas de lo que ya trae el guion ("X contra Y", "¿… en X o en Y?"). */
export const rivales = (g: Guion): [string, string] | null => {
  const textos = [g.portada?.texto, g.escenas[0]?.titulo, g.portada?.dato, g.pregunta_principal, g.tema].filter(Boolean).map((t) => limpio(t!));
  const N = "([\\p{Lu}\\d][\\p{L}\\d&'.\\-]*(?: [\\p{Lu}\\d][\\p{L}\\d&'.\\-]*){0,2})";
  // Texto por texto, con la portada primero ("¿[[D1]] u [[Olímpica]]?"), y solo nombres con letras: hasta el 28-dic se buscaba "contra" en todos antes
  // que "o", y un gancho "2.745 contra 412" dejaba la portada y los botones de D1 contra Olímpica con los números en vez de las marcas.
  const formas = [`${N}\\s+(?:contra|vs\\.?)\\s+(?:el |la |los |las )?${N}`, `${N},?\\s+[ou]\\s+(?:en |con |de |por )?(?:el |la |los |las )?${N}\\s*\\?`];
  for (const t of textos) for (const f of formas) {
    const m = t.match(new RegExp(f, "u"));
    if (m && /\p{L}/u.test(m[1]) && /\p{L}/u.test(m[2])) return [m[1], m[2]];
  }
  return null;
};
const esRivalidad = (g: Guion) => (esGuerra(g) ? rivales(g) : null);

/** Foto real de una marca dentro del guion: la primera imagen cuya búsqueda la nombra. Si ninguna la nombra (hay archivos de
 *  Commons que se llaman "The Super Market 1"), la del gancho que no es de la otra marca. */
const fotoDeMarca = (g: Guion, marca: string, otra?: string): Imagen | undefined => {
  const clave = primera(marca);
  const lista = g.escenas.flatMap((e) => e.imagenes).filter((i) => i.archivo || i.url);
  const nombra = (i: Imagen, k: string) => norm(i.busqueda).includes(k);
  return lista.find((i) => (i.fuente ?? "commons") === "commons" && nombra(i, clave))
    ?? lista.find((i) => nombra(i, clave))
    ?? g.escenas[0].imagenes.find((i) => (i.archivo || i.url) && !(otra && nombra(i, primera(otra))));
};
/** Foto de la portada: la que pide el guion, si no la primera foto real (Commons) y si no la primera que haya. */
const fotoPortada = (g: Guion): Imagen | undefined => {
  const [e, i] = (g.portada?.foto ?? "").split(".").map((n) => Number(n) - 1);
  const pedida = g.escenas[e]?.imagenes[i];
  const lista = g.escenas.slice(0, 5).flatMap((x) => x.imagenes);
  return pedida ?? lista.find((x) => (x.fuente ?? "commons") === "commons") ?? lista[0];
};

const EtiquetaSerie: React.FC<{ g: Guion }> = ({ g }) => {
  const t = g.portada?.serie ?? (g.dia ? `Día ${g.dia.n}` : "¿De quién es?");
  return (
    <div style={{ position: "absolute", top: g.portada?.serieY ?? 216, right: 60 }}>
      <Pegatina fondo="#FFD21F" tinta="#101014" tam={50} rot={2} quieta>{t}</Pegatina>
    </div>
  );
};

/** Cuadro 0: foto real, la pregunta con la marca gigante y el dato. Es la portada del carrusel que más vistas dio. */
const Arranque: React.FC<{ g: Guion; dur: number; caja?: number }> = ({ g, dur, caja = H }) => {
  const f = useCurrentFrame();
  const texto = g.portada?.texto ?? g.escenas[0].titulo ?? g.pregunta_principal;
  const dato = g.portada?.dato ?? (g.portada?.texto ? limpio(g.escenas[0].titulo ?? "") : "");
  const img = fotoPortada(g);
  const partida = caja < H;
  const tam = ajusta(texto, 925, partida ? 430 : 680, partida ? 170 : 220, 0.48, 1.17);
  const z = interpolate(salida(f / 26), [0, 1], [1.34, 1.04]) + f * 0.0012;
  const golpe = interpolate(f, [0, 5, 9], [0.95, 1.025, 1], clamp); // en el cuadro 0 ya cabe entera
  const temblor = f < 9 ? (1 - f / 9) * 12 : 0;
  return (
    <AbsoluteFill style={{ height: caja, overflow: "hidden", background: "#121217" }}>
      <div style={{ position: "absolute", inset: 0, transform: `scale(${z}) translate(${temblor * (random(`tx${f}`) - 0.5) * 2}px, ${temblor * (random(`ty${f}`) - 0.5) * 2}px)` }}>
        <Relleno img={img} w={W} h={caja} dur={dur * 2} seed={`arr-${g.id}`} fuerza={0.4} foco={g.portada?.foco} />
      </div>
      <AbsoluteFill style={{ background: "linear-gradient(to bottom, rgba(8,8,12,0.35) 0%, rgba(8,8,12,0) 25%, rgba(8,8,12,0.05) 40%, rgba(8,8,12,0.82) 74%, rgba(8,8,12,0.94) 100%)" }} />
      <EtiquetaSerie g={g} />
      {g.logo?.archivo && !partida && (
        <div style={{ position: "absolute", top: 212, left: 60, background: "#fff", padding: "16px 26px", boxShadow: "10px 12px 0 rgba(10,10,14,0.55)" }}>
          <Img src={src(g.logo.archivo)} style={{ maxHeight: 96, maxWidth: 320, objectFit: "contain", display: "block" }} />
        </div>
      )}
      <div style={{ position: "absolute", left: 66, right: 66, bottom: partida ? 78 : 440, transform: `scale(${golpe})`, transformOrigin: "0% 100%" }}>
        <div style={{ fontFamily: GRANDE, fontSize: tam, lineHeight: 1.17, color: "#fff", textTransform: "uppercase", textShadow: "0 8px 30px rgba(0,0,0,0.6)" }}>
          <Partes texto={texto} marcado={(t, i) => (
            <span key={i} style={{ color: "#101014", textShadow: "none", backgroundImage: "linear-gradient(to bottom, transparent 0 12%, #FFD21F 12% 97%, transparent 97%)", padding: "0 18px", boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" }}><Entero t={t} /></span>
          )} />
        </div>
        {dato && <div style={{ marginTop: partida ? 22 : 34, transform: `scale(${1 + 0.13 * Math.max(0, 1 - Math.abs(f - 9) / 5)})`, transformOrigin: "0% 50%" }}><Pegatina fondo="#E5372B" tinta="#fff" tam={partida ? 52 : 64} rot={-2} quieta>{dato}</Pegatina></div>}
      </div>
    </AbsoluteFill>
  );
};

/** Cuadro 0 de una rivalidad: las dos tiendas, los dos nombres y el choque. */
const ArranqueVersus: React.FC<{ g: Guion; dur: number; r: [string, string] }> = ({ g, dur, r }) => {
  const f = useCurrentFrame();
  const texto = limpio(g.portada?.texto ?? "");
  // "¿D1 o Oxxo?" repite los nombres: ahí va el dato; si la portada hace otra pregunta, esa es la franja del medio
  const repite = norm(texto).includes(norm(r[0])) && norm(texto).includes(norm(r[1])) && texto.length < 30;
  const franja = repite ? g.portada?.dato ?? limpio(g.escenas[0].titulo ?? "") : texto;
  // "Avengers: ¿te faltó el final?" → el tema del que todo el mundo habla va solo y grande, y la pregunta debajo
  const cab = franja.match(/^([^:]{3,14}):\s*(.{6,})$/);
  const e = salida(f / 8); // en el cuadro 0 ya se ven las dos marcas completas: solo se acomodan
  const lado = (k: 0 | 1) => {
    const img = fotoDeMarca(g, r[k], r[1 - k]);
    const c = k ? ROJO : AMARILLO;
    const x = (1 - e) * (k ? 46 : -46);
    return (
      <div key={k} style={{ position: "absolute", left: 0, top: k ? 900 : 0, width: W, height: k ? 1020 : 1000, overflow: "hidden", clipPath: k ? "polygon(0 10%,100% 0,100% 100%,0 100%)" : "polygon(0 0,100% 0,100% 88%,0 100%)", transform: `translateX(${x}px) scale(${1.12 - 0.1 * e})` }}>
        {img ? <Relleno img={img} w={W} h={k ? 1020 : 1000} dur={dur * 2} seed={`vs${k}${g.id}`} /> : <Fondo c={c} seed={`vs${k}`} palabra={r[k]} />}
        <AbsoluteFill style={{ background: k ? "linear-gradient(to bottom, rgba(8,8,12,0.25) 0%, rgba(8,8,12,0.1) 30%, rgba(8,8,12,0.75) 75%)" : "linear-gradient(to bottom, rgba(8,8,12,0.55) 0%, rgba(8,8,12,0.1) 45%, rgba(8,8,12,0.4) 100%)" }} />
      </div>
    );
  };
  const nombre = (k: 0 | 1): React.CSSProperties => ({
    position: "absolute", ...(k ? { right: 60, top: 1235 } : { left: 60, top: 460 }), fontFamily: GRANDE, fontSize: ajusta(r[k], 880, 250, 250, 0.5), lineHeight: 1.05, textTransform: "uppercase",
    background: k ? "#E5372B" : "#FFD21F", color: k ? "#fff" : "#101014", padding: "4px 34px 14px", boxShadow: "14px 16px 0 rgba(10,10,14,0.7)", whiteSpace: "nowrap",
    transform: `translateX(${(1 - e) * (k ? 40 : -40)}px) rotate(${(k ? 2 : -2) * (2.4 - 1.4 * e)}deg) scale(${1.16 - 0.16 * e})`, transformOrigin: k ? "100% 50%" : "0% 50%",
  });
  const vs = salida(f / 9);
  return (
    <AbsoluteFill style={{ background: "#121217" }}>
      {lado(0)}{lado(1)}
      <EtiquetaSerie g={g} />
      <div style={nombre(0)}>{r[0]}</div>
      <div style={nombre(1)}>{r[1]}</div>
      {franja && (
        <div style={{ position: "absolute", left: -20, right: -20, top: cab ? 826 : 858, height: cab ? 254 : 190, background: "#fff", transform: "rotate(-5.2deg)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", boxShadow: "0 14px 0 rgba(10,10,14,0.55)", padding: "0 50px 0 300px" }}>
          {cab ? (<>
            <div style={{ fontFamily: GRANDE, fontSize: ajusta(cab[1], 720, 150, 146, 0.5, 1), lineHeight: 1.06, color: "#E5372B", textTransform: "uppercase", whiteSpace: "nowrap" }}>{cab[1]}</div>
            <div style={{ fontFamily: GRANDE, fontSize: ajusta(cab[2], 720, 72, 70, 0.48, 1), lineHeight: 1.06, color: "#101014", textTransform: "uppercase", whiteSpace: "nowrap" }}>{cab[2]}</div>
          </>) : <div style={{ maxWidth: 720, fontFamily: GRANDE, fontSize: ajusta(franja, 700, 165, 96, 0.49, 1.08), lineHeight: 1.06, color: "#101014", textTransform: "uppercase", textAlign: "center", textWrap: "balance" }}>{franja}</div>}
        </div>
      )}
      <div style={{ position: "absolute", left: 46, top: 880, width: 214, height: 214, borderRadius: 120, background: "#101014", border: "14px solid #fff", display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${1.5 - 0.5 * vs}) rotate(${(1 - vs) * -28 - 8}deg)`, boxShadow: "10px 12px 0 rgba(10,10,14,0.5)" }}>
        <div style={{ fontFamily: GRANDE, fontSize: 116, color: "#FFD21F", lineHeight: 1, marginTop: -4 }}>VS</div>
      </div>
    </AbsoluteFill>
  );
};

/** Remate del gancho: el "?" del canal, gigante, con la pregunta en corto. Cierra la ráfaga y abre las pistas. */
const Interrogante: React.FC<{ g: Guion; seed: string; c: Color; versus: [string, string] | null }> = ({ g, seed, c, versus }) => {
  const f = useCurrentFrame();
  const e = useResorte(0, 260, 11);
  const marcas = [...(g.portada?.texto ?? "").matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1]);
  const corto = versus ? `${versus[0]} vs ${versus[1]}` : !g.portada?.encabezado && marcas.length === 1 && marcas[0].length <= 18 ? marcas[0] : limpio(g.escenas[0].titulo ?? "");
  return (
    <AbsoluteFill>
      <Fondo c={c} seed={seed} rayos />
      <div style={{ position: "absolute", left: 0, right: 0, top: 250, height: 860, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ fontFamily: GRANDE, fontSize: 860, lineHeight: 1, color: c.acento, WebkitTextStroke: "26px #fff", paintOrder: "stroke fill", filter: "drop-shadow(18px 22px 0 rgba(10,10,14,0.7))", transform: `scale(${0.4 + 0.6 * e}) rotate(${(1 - e) * -40 + Math.sin(f / 4) * 4}deg)` } as React.CSSProperties}>?</div>
      </div>
      {corto && <div style={{ position: "absolute", left: 0, right: 0, top: 1040, textAlign: "center" }}><Pegatina fondo="#101014" tinta="#fff" tam={corto.length > 16 ? 64 : 88} rot={-3} desde={3}>{corto}</Pegatina></div>}
    </AbsoluteFill>
  );
};

/* ───────────────────────────── La respuesta ───────────────────────────── */

export const COLORES_FIESTA = ["#FFD21F", "#1A3BE0", "#E5372B", "#FFFFFF"];
const Confeti: React.FC<{ seed: string }> = ({ seed }) => {
  const f = useCurrentFrame();
  return (
    <>
      {Array.from({ length: 46 }, (_, i) => {
        const a = random(`${seed}a${i}`) * Math.PI * 2, v = 16 + random(`${seed}v${i}`) * 34;
        const x = 540 + Math.cos(a) * v * f * 0.9, y = 760 + Math.sin(a) * v * f * 0.8 + 0.55 * f * f;
        return <div key={i} style={{ position: "absolute", left: x, top: y, width: 26, height: 40 * (0.4 + random(`${seed}h${i}`)), background: COLORES_FIESTA[i % 4], transform: `rotate(${f * (6 + random(`${seed}g${i}`) * 20)}deg) scaleX(${Math.cos(f * 0.3 + i)})` }} />;
      })}
    </>
  );
};

const Respuesta: React.FC<{ texto: string; etiqueta: string; seed: string; img?: Imagen; dur: number; efectos?: boolean }> = ({ texto, etiqueta, seed, img, dur, efectos }) => {
  const f = useCurrentFrame();
  const e = useResorte(0, 320, 12);
  const flash = interpolate(f, [0, 5], [0.9, 0], clamp);
  return (
    <AbsoluteFill>
      <Fondo c={ROJO} seed={seed} rayos />
      <Recuerdo img={img} dur={dur} seed={seed} top={350} />
      <div style={{ position: "absolute", left: 40, right: 40, top: 760, textAlign: "center" }}>
        <div style={{ marginBottom: 20 }}><Pegatina fondo="#101014" tinta="#fff" tam={54} rot={-2} desde={3}>{etiqueta}</Pegatina></div>
        <div style={{ display: "inline-block", background: "#FFD21F", color: "#101014", fontFamily: GRANDE, fontSize: ajusta(texto, 880, 330, 250, 0.5, 1.1), lineHeight: 1.08, textTransform: "uppercase", textWrap: "balance", padding: "10px 46px 24px", boxShadow: "18px 20px 0 rgba(10,10,14,0.85)", transform: `scale(${0.3 + 0.7 * e}) rotate(${-2 + (1 - e) * 10}deg)` }}>{texto}</div>
      </div>
      <Confeti seed={seed} />
      <AbsoluteFill style={{ background: "#fff", opacity: flash }} />
      <Sfx n="impacto" v={0.6} on={efectos} /><Sfx n="revelar" v={0.5} on={efectos} />
    </AbsoluteFill>
  );
};

/** Sombra arriba y abajo para que el encabezado y el subtítulo se lean sobre la escena real, y el mismo grano de la plantilla cine. */
const VeloCine: React.FC = () => <><AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,.40) 0%, rgba(0,0,0,0) 26%, rgba(0,0,0,0) 55%, rgba(0,0,0,.42) 74%, rgba(0,0,0,.55) 100%)" }} /><Grano /></>;
/** El título del gancho encima de la escena real: quien llega sin sonido entiende de qué va. */
const TituloGancho: React.FC<{ texto: string; desde: number }> = ({ texto, desde }) => {
  const e = useResorte(desde, 260, 14);
  return (
    <div style={{ position: "absolute", left: 60, right: 60, top: 236, textAlign: "center", fontFamily: GRANDE, fontSize: ajusta(texto, 940, 330, 150, 0.48, 1.16), lineHeight: 1.16, color: "#fff", textTransform: "uppercase", textWrap: "balance", textShadow: "0 6px 26px rgba(0,0,0,.75)", transform: `scale(${0.8 + 0.2 * e})`, transformOrigin: "50% 0%", opacity: Math.min(1, e * 1.4) }}>
      <Partes texto={texto} marcado={(t, i) => <span key={i} style={{ color: "#101014", textShadow: "none", backgroundImage: "linear-gradient(to bottom, transparent 0 12%, #FFD21F 12% 97%, transparent 97%)", padding: "0 18px", boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" }}><Entero t={t} /></span>} />
    </div>
  );
};
/** La respuesta sobre la escena real (punto medio): el mismo cartel amarillo, sin rayos ni confeti. `desde` = cuadro en que se destapa. */
const RespuestaCine: React.FC<{ texto: string; etiqueta: string; desde: number; top?: number }> = ({ texto, etiqueta, desde, top = 880 }) => {
  const f = useCurrentFrame() - desde;
  const e = useResorte(desde, 320, 12);
  if (f < 0) return null;
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 40, right: 40, top, textAlign: "center" }}>
        <div style={{ marginBottom: 18 }}><Pegatina fondo="#E5372B" tinta="#fff" tam={50} rot={-2} desde={desde + 3}>{etiqueta}</Pegatina></div>
        {texto ? <div style={{ display: "inline-block", background: "#FFD21F", color: "#101014", fontFamily: GRANDE, fontSize: ajusta(texto, 880, 250, 210, 0.5, 1.1), lineHeight: 1.08, textTransform: "uppercase", textWrap: "balance", padding: "8px 42px 20px", boxShadow: "16px 18px 0 rgba(10,10,14,0.85)", transform: `scale(${0.3 + 0.7 * e}) rotate(${-2 + (1 - e) * 10}deg)` }}>{texto}</div> : null}
      </div>
      <AbsoluteFill style={{ background: "#fff", opacity: interpolate(f, [0, 5], [0.7, 0], clamp) }} />
    </AbsoluteFill>
  );
};

/* ───────────────────────────── Cierre ───────────────────────────── */

export const BotonSeguir: React.FC<{ usuario: string; desde: number; efectos?: boolean; toque?: number }> = ({ usuario, desde, efectos, toque = desde + 14 }) => {
  const f = useCurrentFrame();
  const e = useResorte(desde, 220, 14);
  const ya = f >= toque;
  const pop = ya ? 1 + 0.14 * Math.max(0, 1 - (f - toque) / 7) : 1;
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 24, transform: `translateY(${(1 - e) * 260}px)`, opacity: e > 0.02 ? 1 : 0 }}>
      <div style={{ width: 104, height: 104, borderRadius: 60, background: "#FFD21F", border: "8px solid #fff", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: GRANDE, fontSize: 70, color: "#101014", boxShadow: "8px 10px 0 rgba(10,10,14,0.5)" }}>?</div>
      <div style={{ fontFamily: MEDIA, fontWeight: 700, fontSize: 50, color: "#fff", textShadow: "0 4px 0 rgba(10,10,14,0.6)" }}>{usuario}</div>
      <div style={{ background: ya ? "#101014" : "#E5372B", color: "#fff", fontFamily: GRANDE, fontSize: 50, padding: "12px 30px 16px", border: "7px solid #fff", transform: `scale(${pop})`, boxShadow: "8px 10px 0 rgba(10,10,14,0.5)", textTransform: "uppercase" }}>{ya ? "✓ Siguiendo" : "+ Seguir"}</div>
      <Sfx n="tic" v={0.6} on={efectos} desde={toque} />
    </div>
  );
};

/**
 * Franja de seguir (29-dic, prueba E13): la razón para seguir la cuenta y el botón, en el encabezado, desde que se da la respuesta. Ahí
 * todavía está la gente (al final llega el 9-15 %) y la pregunta de arriba ya se contestó, así que su lugar queda libre y nada más se mueve.
 * Por qué: hasta el 9-dic los videos cerraban 3 s con "Quién es el dueño de las marcas que usas" y el botón, y del 10 al 21 con el sello y "Una
 * marca nueva cada día"; el rediseño del 22-dic dejó un botón de ~1 s sin razón, y los seguidores por cada 1.000 vistas en TikTok pasaron de
 * 1,3-1,5 a 0,8. Quién la lleva: franjaSeguir() en pipeline/agenda.mjs.
 */
export const RAZON = { chica: "Cada día te cuento", grande: "de quién es lo que compras" };
/** Cuadro en que el botón pasa a "Siguiendo": la mayor parte del tiempo dice "+ Seguir", que es lo que se pide. */
const toqueDe = (desde: number, fin: number) => desde + Math.max(24, Math.round((fin - desde) * 0.62));
const FranjaSeguir: React.FC<{ desde: number; fin: number }> = ({ desde, fin }) => {
  const f = useCurrentFrame();
  const e = useResorte(desde, 230, 16);
  const toque = toqueDe(desde, fin), ya = f >= toque;
  const pop = ya ? 1 + 0.14 * Math.max(0, 1 - (f - toque) / 8) : 1 + 0.035 * Math.sin((f - desde) / 2.6);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 18, marginTop: 12, height: 112, boxSizing: "border-box", background: "#101014", border: "5px solid #fff", boxShadow: "8px 10px 0 rgba(10,10,14,0.45)", padding: "0 14px 0 16px", transform: `translateX(${(1 - e) * -1120}px)` }}>
      <div style={{ flex: "none", width: 74, height: 74, borderRadius: 40, background: "#FFD21F", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: GRANDE, fontSize: 54, color: "#101014" }}>?</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: MEDIA, fontWeight: 500, fontSize: 32, lineHeight: 1.1, color: "#FFD21F", whiteSpace: "nowrap" }}>{RAZON.chica}</div>
        <div style={{ fontFamily: GRANDE, fontSize: 45, lineHeight: 1.16, color: "#fff", textTransform: "uppercase", whiteSpace: "nowrap" }}>{RAZON.grande}</div>
      </div>
      <div style={{ flex: "none", width: 254, boxSizing: "border-box", textAlign: "center", background: ya ? "#2A2D35" : "#E5372B", color: "#fff", fontFamily: GRANDE, fontSize: 43, lineHeight: 1.1, padding: "11px 0 15px", textTransform: "uppercase", whiteSpace: "nowrap", transform: `scale(${pop})` }}>{ya ? "✓ Siguiendo" : <><span style={{ fontFamily: MEDIA, fontWeight: 700, fontSize: 60, lineHeight: 0.6, marginRight: 10, position: "relative", top: 4 }}>+</span>Seguir</>}</div>
    </div>
  );
};

/** Última toma: la pregunta es la protagonista. Rivalidad → dos botones para votar; promesa → el reto; Día → etiquétalos. */
const Cierre: React.FC<{ g: Guion; dur: number; img?: Imagen; usuario: string | null; efectos?: boolean; seguir?: boolean }> = ({ g, dur, img, usuario, efectos, seguir }) => {
  const f = useCurrentFrame();
  // Botones para votar sin ser rivalidad: solo si la pregunta tiene dos opciones ("¿Arepa o pan?"). Con tres opciones, o si el video cierra con
  // una promesa ("el Día 15"), no: hasta el 27-dic una pregunta como "¿de Movistar, de Tigo o de Claro?" tapaba la promesa que se oye.
  const q = g.pregunta_principal, dos = !g.promesa && !q.includes(",") && (q.match(/ o /g) ?? []).length === 1;
  const r = esRivalidad(g) ?? (dos && / o (?:en|con|de|por|el|la)?\s?/.test(q) ? rivales({ ...g, portada: undefined, tema: "", escenas: [{ ...g.escenas[0], titulo: undefined }] }) : null);
  const e0 = useResorte(2, 200, 13), e1 = useResorte(8, 200, 13);
  const promesa = g.promesa && !g.dia;
  const voz = limpio(g.escenas[g.escenas.length - 1].narracion.replace(/\[[^\]]*\]/g, "")).trim();
  const boton = (k: 0 | 1, e: number) => (
    <div style={{ background: k ? "#E5372B" : "#FFD21F", color: k ? "#fff" : "#101014", border: "12px solid #fff", boxShadow: "16px 18px 0 rgba(10,10,14,0.8)", padding: "20px 40px 32px", textAlign: "center", transform: `translateX(${(1 - e) * (k ? 1100 : -1100)}px) rotate(${k ? 1.6 : -1.6}deg) scale(${1 + 0.025 * Math.sin(f / 5 + k * 3)})` }}>
      <div style={{ fontFamily: GRANDE, fontSize: ajusta(r![k], 780, 230, 210, 0.5), lineHeight: 1.1, textTransform: "uppercase", whiteSpace: "nowrap" }}>{r![k]}</div>
    </div>
  );
  const centro = r ? (
    <div style={{ position: "absolute", left: 90, right: 90, top: 350, display: "flex", flexDirection: "column", gap: 40 }}>
      {boton(0, e0)}
      <div style={{ textAlign: "center", marginTop: -10, marginBottom: -10 }}><Pegatina fondo="#101014" tinta="#fff" tam={64} rot={-4} desde={12}>¿Tú de cuál eres?</Pegatina></div>
      {boton(1, e1)}
    </div>
  ) : promesa ? (
    <div style={{ position: "absolute", left: 60, right: 60, top: 380, textAlign: "center" }}>
      <Pegatina fondo="#101014" tinta="#fff" tam={64} rot={-2} desde={1}>Lo que sigue</Pegatina>
      <div style={{ marginTop: 30, fontFamily: GRANDE, fontSize: ajusta(g.promesa!, 900, 330, 330, 0.5), lineHeight: 1.05, color: "#FFD21F", textTransform: "uppercase", textShadow: "0 14px 0 rgba(10,10,14,0.7)", transform: `scale(${0.6 + 0.4 * e0})` }}>{g.promesa}</div>
      {/^d[ií]a/i.test(g.promesa!) && <div style={{ marginTop: 24, fontFamily: GRANDE, fontSize: 76, lineHeight: 1.14, color: "#fff", textTransform: "uppercase", textShadow: "0 6px 0 rgba(10,10,14,0.7)", transform: `translateY(${(1 - e1) * 60}px)`, opacity: Math.min(1, e1 * 1.5) }}>hasta que una marca colombiana me dé una entrevista</div>}
    </div>
  ) : (
    <div style={{ position: "absolute", left: 60, right: 60, top: 350, height: 760, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ fontFamily: GRANDE, fontSize: ajusta(voz, 900, 720, 190, 0.48, 1.12), lineHeight: 1.1, color: "#fff", textTransform: "uppercase", textAlign: "center", textWrap: "balance", textShadow: "0 10px 0 rgba(10,10,14,0.7)", transform: `scale(${0.7 + 0.3 * e0}) rotate(-1.5deg)` }}><Entero t={voz} /></div>
    </div>
  );
  return (
    <AbsoluteFill>
      {g.despedida && img ? (
        <><Relleno img={img} w={W} h={H} dur={dur} seed={`cierre-${g.id}`} /><AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(10,8,24,.30) 0%, rgba(10,8,24,.52) 40%, rgba(10,8,24,.62) 100%)" }} /></>
      ) : <Fondo c={AZUL} seed={`cierre-${g.id}`} rayos />}
      {img && !r && !g.despedida && (
        <div style={{ position: "absolute", inset: 0, opacity: 0.28, mixBlendMode: "luminosity" }}><Relleno img={img} w={W} h={H} dur={dur} seed={`cierre-${g.id}`} /></div>
      )}
      {centro}
      {g.despedida && <Confeti seed={`fin-${g.id}`} />}
      {usuario && <div style={{ position: "absolute", left: 0, right: 0, top: r || promesa ? (seguir ? 1140 : 1120) : 1130 }}><BotonSeguir usuario={usuario} desde={seguir ? 10 : Math.max(12, Math.round(dur * 0.4))} toque={seguir ? Math.max(28, Math.round(dur * 0.6)) : undefined} efectos={efectos} /></div>}
      {usuario && seguir && <div style={{ position: "absolute", left: 40, right: 40, top: 1276, textAlign: "center", fontFamily: MEDIA, fontWeight: 700, fontSize: 44, color: "#FFD21F", textShadow: "0 4px 0 rgba(10,10,14,0.6)", opacity: Math.min(1, Math.max(0, (f - 14) / 6)) }}>{RAZON.chica} {RAZON.grande}</div>}
      <Sfx n="swish" v={0.35} on={efectos} />{r && <Sfx n="impacto" v={0.35} on={efectos} desde={7} />}
    </AbsoluteFill>
  );
};

/* ───────────────────────────── Encabezado: el juego de las pistas ───────────────────────────── */

type Capitulo = { from: number; hasta: number; texto: string; clase: "pista" | "respuesta" | "extra" };

const Encabezado: React.FC<{ g: Guion; caps: Capitulo[]; inicio: number; fin: number; seguir?: number }> = ({ g, caps, inicio, fin, seguir }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (f < inicio || f >= fin || !caps.length) return null;
  const k = Math.max(0, caps.findIndex((c) => f < c.hasta));
  const cap = caps[k];
  const e = spring({ frame: f - Math.max(inicio, cap.from), fps, config: { stiffness: 280, damping: 14, mass: 0.6 } });
  const entra = salida((f - inicio) / 8);
  const pregunta = limpio(g.portada?.encabezado ?? g.portada?.texto ?? g.pregunta_principal);
  const color = cap.clase === "respuesta" ? "#E5372B" : cap.clase === "extra" ? "#1A3BE0" : "#FFD21F";
  const tinta = cap.clase === "pista" ? "#101014" : "#fff";
  return (
    <div style={{ position: "absolute", left: 60, right: 60, top: 196, transform: `translateY(${(1 - entra) * -180}px)` }}>
      <div style={{ display: "flex", gap: 10 }}>
        {caps.map((c, i) => {
          const p = interpolate(f, [c.from, c.hasta], [0, 1], clamp);
          return (
            <div key={i} style={{ flex: Math.max(1, c.hasta - c.from), height: 18, background: "rgba(255,255,255,0.45)", border: "3px solid #101014", overflow: "hidden" }}>
              <div style={{ width: `${p * 100}%`, height: "100%", background: c.clase === "respuesta" ? "#E5372B" : c.clase === "extra" ? "#1A3BE0" : "#FFD21F" }} />
            </div>
          );
        })}
      </div>
      {seguir !== undefined && f >= seguir ? <FranjaSeguir desde={seguir} fin={fin} /> : <div style={{ display: "flex", alignItems: "center", gap: 0, marginTop: 14 }}>
        {cap.texto && <div style={{ background: color, color: tinta, fontFamily: GRANDE, fontSize: 46, lineHeight: 1.1, padding: "5px 20px 9px", textTransform: "uppercase", border: "4px solid #101014", transform: `scale(${0.8 + 0.2 * e})`, transformOrigin: "0% 50%", whiteSpace: "nowrap" }}>{cap.texto}</div>}
        <div style={{ background: "#101014", color: "#fff", fontFamily: MEDIA, fontWeight: 700, fontSize: pregunta.length > 44 ? 27 : pregunta.length > 34 ? 30 : 38, lineHeight: 1.1, padding: pregunta.length > 44 ? "3px 18px" : "14px 18px", whiteSpace: pregunta.length > 44 ? "normal" : "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: cap.texto ? 640 : 940 }}>{pregunta}</div>
      </div>}
    </div>
  );
};

/** Fecha y fuente de la escena, como sellos chicos. */
const Sellos: React.FC<{ e: Escena; dur: number }> = ({ e, dur }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [dur - 6, dur], [1, 0], clamp);
  const p = salida(f / 8);
  if (!e.fecha && !e.segun && !e.rotulo) return null;
  return (
    <div style={{ position: "absolute", left: 60, top: 1436, display: "flex", gap: 14, opacity: o * p, transform: `translateX(${(1 - p) * -60}px)` }}>
      {e.fecha && <div style={{ background: "#E5372B", color: "#fff", fontFamily: GRANDE, fontSize: 38, padding: "4px 16px 8px", border: "4px solid #fff", textTransform: "uppercase" }}>{e.fecha}</div>}
      {(e.segun || e.rotulo) && <div style={{ background: "#101014", color: "#fff", fontFamily: MEDIA, fontWeight: 500, fontSize: 32, padding: "9px 16px" }}>{e.segun ?? e.rotulo}</div>}
    </div>
  );
};

/* ───────────────────────────── Subtítulos ───────────────────────────── */

const CIFRA = /\d|^(mil|millón|millones|billón|billones|ciento|dólares|pesos|%)$/i;
const agrupar = (palabras: Palabra[]) => {
  const out: Palabra[][] = [];
  let g: Palabra[] = [], largo = 0;
  for (const p of palabras) {
    const pegada = /^%/.test(p.texto) || /^A\.[,;:]?$/.test(p.texto); // "86,84 %" y "S. A." son una sola cosa
    if (pegada && !g.length && out.length) { out[out.length - 1].push(p); continue; }
    if (!pegada && g.length && (largo + p.texto.length > 17 || g.length >= 3)) { out.push(g); g = []; largo = 0; }
    g.push(p); largo += p.texto.length + 1;
    if (/[.,;:?!…]$/.test(p.texto) && !/^S\.$/.test(p.texto)) { out.push(g); g = []; largo = 0; }
  }
  if (g.length) out.push(g);
  return out;
};

const TRAZO = "0 0 0 #101014";
/** Subtítulo grande de 1-3 palabras: la que se dice va en bloque de color; las cifras, en amarillo. */
export const Subtitulos: React.FC<{ palabras: Palabra[]; destacar: Set<string>; mudo: [number, number][]; top?: number; colorClave?: string; colorCifra?: string }> = ({ palabras, destacar, mudo, top = 1236, colorClave = "#E5372B", colorCifra = "#FFD21F" }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps;
  const grupos = React.useMemo(() => agrupar(palabras), [palabras]);
  if (mudo.some(([a, b]) => f >= a && f < b)) return null;
  const i = grupos.findIndex((g, k) => t >= g[0].inicio - 0.04 && t < (grupos[k + 1]?.[0].inicio ?? g[g.length - 1].fin + 0.35) - 0.04);
  if (i < 0) return null;
  const g = grupos[i];
  if (t > g[g.length - 1].fin + 0.45) return null;
  const letras = g.reduce((n, p) => n + p.texto.length, 0) + g.length - 1;
  const tam = letras <= 9 ? 128 : letras <= 13 ? 112 : letras <= 17 ? 98 : 84;
  const pop = interpolate(t - g[0].inicio, [-0.04, 0.09], [0.86, 1], { ...clamp, easing: Easing.out(Easing.back(1.8)) });
  return (
    <div style={{ position: "absolute", left: 50, right: 50, top, display: "flex", flexWrap: "wrap", justifyContent: "center", columnGap: tam * 0.2, transform: `scale(${pop})` }}>
      {g.map((p, k) => {
        const activa = t >= p.inicio - 0.03 && (k === g.length - 1 || t < g[k + 1].inicio - 0.03);
        const texto = /^\p{Lu}\.[,;:]?$/u.test(p.texto) ? p.texto.slice(0, 2) : p.texto.replace(/[.,;:]$/, ""); // "S. A." conserva sus puntos
        const cifra = CIFRA.test(norm(p.texto)) || /\d/.test(p.texto);
        const clave = destacar.has(norm(p.texto));
        return (
          <span key={k} style={{
            fontFamily: GRANDE, fontSize: tam, lineHeight: 1.2, textTransform: "uppercase", letterSpacing: 0.5, padding: `0 ${tam * 0.1}px`, position: "relative",
            color: activa && clave ? "#fff" : cifra ? colorCifra : "#fff", background: activa && clave ? colorClave : undefined, boxShadow: activa && clave ? "0 0 0 6px #101014" : undefined, // el borde la separa de los fondos rojos (31-dic)
            WebkitTextStroke: activa && clave ? "0px" : `${tam * 0.17}px #101014`, paintOrder: "stroke fill", textShadow: TRAZO,
            transform: `scale(${activa ? 1.06 : 1}) rotate(${activa && clave ? -1.5 : 0}deg)`,
          } as React.CSSProperties}>{texto}</span>
        );
      })}
    </div>
  );
};

/* ───────────────────────────── Montaje ───────────────────────────── */

type Entra = "corte" | "empuje" | "cortina" | "zoom";
type Toma = { from: number; dur: number; esc: number; entra: Entra; propia?: boolean; fija?: boolean; el: (dur: number) => React.ReactNode; sonido?: [string, number]; credito?: string };

const Paso: React.FC<{ entra: Entra; sale: Entra | null; dur: number; color: string; children: React.ReactNode }> = ({ entra, sale, dur, color, children }) => {
  const f = useCurrentFrame();
  const p = f / TR, q = (f - dur) / TR;
  let est: React.CSSProperties = {};
  let extra: React.ReactNode = null;
  if (p < 1 && entra === "empuje") est = { transform: `translateX(${(1 - suave(p)) * W}px)` };
  else if (p < 1 && entra === "zoom") est = { transform: `scale(${1.35 - 0.35 * salida(p)})`, opacity: Math.min(1, p * 3 + 0.1) };
  else if (p < 1 && entra === "cortina") {
    const x = -30 + 160 * suave(p);
    est = { clipPath: `polygon(0 0, ${x}% 0, ${x - 24}% 100%, 0 100%)` };
    extra = <AbsoluteFill style={{ background: color, clipPath: `polygon(${x - 14}% 0, ${x}% 0, ${x - 24}% 100%, ${x - 38}% 100%)` }} />;
  }
  if (q > 0 && sale === "empuje") est = { transform: `translateX(${-suave(q) * W}px)` };
  return <AbsoluteFill style={est}>{children}{extra}</AbsoluteFill>;
};

const VACIAS = new Set("de del la las el los lo en y e o u a al un una unos unas por con que se su sus es le mi tu no más menos".split(" "));

const ordenDe = (e: Escena): ("f" | "p")[] => {
  const nf = e.imagenes.length, np = e.motion?.length ?? 0;
  const base = (e.orden ?? Array.from({ length: Math.max(nf, np) }, () => "fp").join("")).split("") as ("f" | "p")[];
  const out: ("f" | "p")[] = [];
  let a = 0, b = 0;
  for (const c of base) { if (c === "f" && a < nf) { out.push("f"); a++; } else if (c === "p" && b < np) { out.push("p"); b++; } }
  while (a++ < nf) out.push("f");
  while (b++ < np) out.push("p");
  return out;
};

export const ImpactoVideo: React.FC<VideoProps> = ({ guion: g, timing, audio, musica, efectos, usuario, apertura, cierre, cine, seguir, caraPortada }) => {
  const { fps, durationInFrames: total } = useVideoConfig();
  const nA = apertura ? Math.round(apertura.duracion * fps) : 0;
  const nC = cierre ? Math.round(cierre.duracion * fps) : 0;
  const cuerpo = total - nA - nC;
  // Día desde el 21 (John, 1-ene: "abrir con la marca y luego mostrar mi cara"): el clip parte el video cuando termina la primera escena
  const corte = apertura?.tras && timing.escenas.length > 1 ? iniDe(timing, fps, 1) : 0;
  const historia = (conMusica: boolean) => <Cuerpo g={g} timing={timing} audio={audio} musica={conMusica ? musica : null} efectos={efectos} usuario={usuario ?? null} total={cuerpo} conCara={nA > 0 && !corte} cine={cine} seguir={seguir} caraPortada={caraPortada} partido={corte > 0} />;
  return (
    <AbsoluteFill style={{ background: "#121217" }}>
      {apertura && (
        <Sequence from={corte} durationInFrames={nA}>
          <CaraPartida src={apertura.src} texto={apertura.texto} dur={nA}><Arranque g={g} dur={nA} caja={PANEL} /></CaraPartida>
          <Sfx n="impacto" v={0.35} on={efectos} />
        </Sequence>
      )}
      {corte ? (<>
        <Sequence durationInFrames={corte}>{historia(false)}</Sequence>
        <Sequence from={corte + nA} durationInFrames={cuerpo - corte}><Sequence from={-corte} durationInFrames={cuerpo}>{historia(false)}</Sequence></Sequence>
        {musica && <Sequence durationInFrames={cuerpo + nA}><MusicaPartida musica={musica} timing={timing} cuerpo={cuerpo} corte={corte} nA={nA} /></Sequence>}
      </>) : <Sequence from={nA} durationInFrames={cuerpo}>{historia(true)}</Sequence>}
      {cierre && (
        <Sequence from={total - nC} durationInFrames={nC}>
          <CaraPartida src={cierre.src} texto={cierre.texto} dur={nC}>
            <AbsoluteFill style={{ height: PANEL, overflow: "hidden" }}>
              <Fondo c={AMARILLO} seed="fin" palabra={g.dia ? `Día ${g.dia.n}` : undefined} />
              <div style={{ position: "absolute", left: 60, right: 60, top: g.despedida ? 214 : 330, textAlign: "center", fontFamily: GRANDE, fontSize: g.despedida ? ajusta(g.despedida, 940, 530, 250, 0.5, 1.1) : 120, lineHeight: 1.1, color: "#101014", textTransform: "uppercase" }}>{g.despedida ?? (g.dia ? <>¿Me ayudas a<br />conseguirla?</> : "¿Tú qué opinas?")}</div>
              <div style={{ position: "absolute", left: 0, right: 0, top: g.despedida ? 766 : 660, textAlign: "center" }}><Pegatina fondo="#E5372B" tinta="#fff" tam={64} desde={4}>{g.dia ? `Etiqueta a ${g.dia.marca}` : usuario ?? ""}</Pegatina></div>
              {g.despedida && <Confeti seed={`adios-${g.id}`} />}
            </AbsoluteFill>
          </CaraPartida>
        </Sequence>
      )}
    </AbsoluteFill>
  );
};

/** La música del video partido: sigue de largo por debajo del clip de John, sin cortarse ni devolverse. */
const MusicaPartida: React.FC<{ musica: string; timing: Timing; cuerpo: number; corte: number; nA: number }> = ({ musica, timing, cuerpo, corte, nA }) => {
  const { fps } = useVideoConfig();
  const volumen = React.useMemo(() => volumenMusica(timing.palabras, fps, cuerpo, 0.18), [timing.palabras, fps, cuerpo]);
  const bajo = React.useMemo(() => Math.min(...timing.palabras.slice(0, 8).map((p) => volumen(Math.round(((p.inicio + p.fin) / 2) * fps))), 0.18), [volumen, timing.palabras, fps]);
  return <Audio src={src(musica)} loop volume={(f) => (f < corte ? volumen(f) : f < corte + nA ? bajo : volumen(f - nA)) * (GANANCIA[musica] ?? 1)} />;
};

/** Portada del Día desde el 21 (John, 1-ene: "que salga yo en la portada"): la marca arriba, grande, y John debajo. Su foto es un cuadro de sus clips, sin retoques. */
const PortadaConCara: React.FC<{ g: Guion; dur: number; foto: CaraPortada }> = ({ g, dur, foto }) => {
  const { fps } = useVideoConfig();
  return (
  <AbsoluteFill style={{ background: "#121217" }}>
    <Arranque g={g} dur={dur} caja={PANEL} />
    {/* el crédito es de la foto de la marca: va en su mitad, no encima de John */}
    {fotoPortada(g)?.credito && <div style={{ position: "absolute", left: 66, top: PANEL - 42, fontSize: 24, fontFamily: "Inter, sans-serif", color: "rgba(255,255,255,0.75)" }}>{fotoPortada(g)!.credito}</div>}
    <div style={{ position: "absolute", left: 0, top: PANEL, width: W, height: H - PANEL, overflow: "hidden", borderTop: `14px solid ${AMARILLO_CARA}` }}>
      {/* un poco más arriba que en los clips: la cuadrícula de Instagram corta por debajo de 1680 */}
      <Freeze frame={Math.round(foto.segundo * fps)}>
        <OffthreadVideo muted src={staticFile(foto.src)} style={{ position: "absolute", left: 0, top: -710, width: W, height: H }} />
      </Freeze>
    </div>
  </AbsoluteFill>
  );
};

const AMARILLO_CARA = "#FFD21F";
export const PANEL = 950; // alto del tema en la pantalla partida
/** Pantalla partida: el tema arriba (marca y pregunta desde el cuadro 0) y John hablando abajo; su frase va en la costura. */
export const CaraPartida: React.FC<{ src: string; texto: string; dur: number; children: React.ReactNode; color?: string }> = ({ src: archivo, texto, dur, children, color = AMARILLO_CARA }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [dur - 3, dur], [1, 0], clamp);
  return (
    <AbsoluteFill style={{ background: "#121217" }}>
      {children}
      <div style={{ position: "absolute", left: 0, top: PANEL, width: W, height: H - PANEL, overflow: "hidden", borderTop: `14px solid ${color}` }}>
        <OffthreadVideo src={staticFile(archivo)} style={{ position: "absolute", left: 0, top: -640, width: W, height: H }} />
      </div>
      <div style={{ position: "absolute", left: 50, right: 50, top: PANEL - 34, textAlign: "center", opacity: o }}>
        <span style={{ display: "inline-block", background: "#101014", color: "#fff", fontFamily: GRANDE, fontSize: texto.length > 70 ? 40 : 48, lineHeight: 1.2, padding: "10px 24px 14px", textTransform: "uppercase", border: "6px solid #fff", maxWidth: 940 }}>{texto}</span>
      </div>
    </AbsoluteFill>
  );
};

const Cuerpo: React.FC<{ g: Guion; timing: Timing; audio: string | null; musica: string | null; efectos?: boolean; usuario: string | null; total: number; conCara: boolean; cine?: boolean; seguir?: boolean; caraPortada?: CaraPortada | null; partido?: boolean }> = ({ g, timing, audio, musica, efectos, usuario, total, conCara, cine, seguir, caraPortada, partido }) => {
  const { fps } = useVideoConfig();
  const paleta = React.useMemo(() => paletaDe(g), [g]);
  const versus = React.useMemo(() => esRivalidad(g), [g]);
  const n = g.escenas.length;
  const rev = React.useMemo(() => revelaciones(g, timing, fps), [g, timing, fps]);
  const destacar = React.useMemo(() => new Set(g.escenas.flatMap((e) => e.destacar.flatMap((d) => d.split(/\s+/).map(norm))).filter((w) => /[\p{L}\d]/u.test(w) && !VACIAS.has(w))), [g]);

  // Punto medio: escenas de cine en el gancho y la respuesta. Una escena va en cine solo si están todas sus tomas; si no, sus fotos de siempre
  const segsCine = React.useMemo(() => (cine ? segmentosImpacto(g, timing, fps, total, conCara) : []), [cine, g, timing, fps, total, conCara]);
  const dCine = useDatos(segsCine.map((s) => s.toma.id));
  const cines = React.useMemo(() => (dCine ? segsCine.filter((s) => segsCine.every((q) => q.esc !== s.esc || dCine.dur[q.toma.id])) : []), [segsCine, dCine]);
  const baja = React.useMemo(() => bajoVoz(timing.palabras, fps), [timing, fps]);

  const { tomas, caps, portadaFin } = React.useMemo(() => {
    const ini = (i: number) => iniDe(timing, fps, i);
    const ventanas = cines.length ? ventanasCine(g, timing, fps, total, conCara) : [];
    const fin = (i: number) => (i < n - 1 ? ini(i + 1) : total);
    const out: Toma[] = [];
    let color = 0;
    const sig = () => paleta[color++ % paleta.length];
    const foto = (img: Imagen, seed: string, palabra?: string, forma?: "completa" | "tarjeta" | "mitad"): Pick<Toma, "el" | "sonido" | "credito" | "propia"> => {
      const horizontal = img.ancho && img.alto ? img.ancho / img.alto > 1.15 : false;
      const r = random(seed + "forma");
      const f = img.forma ?? forma ?? (img.clip ? (r < 0.75 ? "completa" : "mitad") : horizontal ? (r < 0.3 ? "completa" : r < 0.72 ? "tarjeta" : "mitad") : r < 0.55 ? "completa" : r < 0.85 ? "tarjeta" : "mitad");
      const c = f === "completa" ? paleta[0] : sig();
      return {
        el: (d) => (f === "completa" ? <Completa img={img} dur={d} seed={seed} /> : f === "tarjeta" ? <Tarjeta img={img} dur={d} seed={seed} c={c} palabra={palabra} /> : <Mitad img={img} dur={d} seed={seed} c={c} />),
        sonido: ["swish", 0.28], credito: img.credito, propia: f === "tarjeta",
      };
    };
    const pieza = (v: Motion, img: Imagen | undefined, seed: string): Pick<Toma, "el" | "sonido" | "credito" | "propia"> => {
      const c = sig();
      const r = ((): Pick<Toma, "el" | "sonido" | "credito"> => { switch (v.tipo) {
        case "dato": return { el: (d) => <Cifra v={v} img={img} dur={d} seed={seed} c={c} />, sonido: ["impacto", 0.4], credito: img?.credito };
        case "contraste": return { el: () => <Contraste v={v} seed={seed} c={c} />, sonido: ["impacto", 0.35] };
        case "barras3d": return { el: () => <Barras v={v} seed={seed} c={c} />, sonido: ["impacto", 0.35] };
        case "mapa": return { el: (d) => <Mapa v={v} dur={d} efectos={efectos} />, sonido: ["whoosh", 0.22] };
        case "globo": return { el: (d) => <Globo v={v} dur={d} seed={seed} c={c} />, sonido: ["whoosh", 0.25] };
        case "iconos": return { el: (d) => <Fichas items={v.items} dur={d} seed={seed} c={c} />, sonido: ["swish", 0.35] };
        case "cita": return { el: () => <Cita v={v} seed={seed} c={c} />, sonido: ["papel", 0.5] };
        case "recorte": return { el: (d) => <AbsoluteFill><Fondo c={c} seed={seed} /><Recorte v={v} dur={d} seed={seed} /></AbsoluteFill>, sonido: ["papel", 0.55] };
        case "titulo": return { el: (d) => <Frase texto={v.texto} dur={d} seed={seed} c={c} />, sonido: ["swish", 0.35] };
      } })();
      return { ...r, propia: true };
    };
    /** Reparte `piezas` entre a y b: las que necesitan leerse pesan más; ninguna baja de 0,55 s (sobran las últimas fotos). */
    const repartir = (esc: number, a: number, b: number, items: { t: Pick<Toma, "el" | "sonido" | "credito" | "propia">; peso: number }[]) => {
      const min = Math.round(0.55 * fps);
      let lista = items;
      while (lista.length > 1 && (b - a) / lista.reduce((s, x) => s + x.peso, 0) < min) {
        const k = lista.map((x, i) => [x.peso, i] as const).reverse().find(([p]) => p === 1)?.[1] ?? lista.length - 1;
        lista = lista.filter((_, i) => i !== k);
      }
      const suma = lista.reduce((s, x) => s + x.peso, 0);
      let x = a;
      lista.forEach((it, i) => {
        const hasta = i === lista.length - 1 ? b : Math.round(x + ((b - a) * it.peso) / suma);
        out.push({ from: x, dur: hasta - x, esc, entra: "corte", ...it.t });
        x = hasta;
      });
    };

    /** Pone las tomas de cine de una escena y dice en qué cuadro terminan (null = esta escena no va en cine). */
    const enCine = (i: number, r?: { f: number; texto: string }, etiqueta = ""): number | null => {
      const suyas = cines.filter((s) => s.esc === i), v = ventanas.find((x) => x.esc === i);
      if (!suyas.length || !v || !dCine) return null;
      suyas.forEach((s, k) => out.push({
        from: s.from, dur: s.dur, esc: i, entra: "corte", fija: true, propia: true, credito: creditoVivo(g, i, s.toma),
        el: () => (
          <AbsoluteFill style={{ background: "#000" }}>
            <Plano s={s} k={k} segs={suyas} sig={suyas[k + 1]} d={dCine} g={g} timing={timing} />
            <VeloCine />
            {i === 0 && g.escenas[0].titulo ? <TituloGancho texto={g.escenas[0].titulo} desde={v.a - s.from + 2} /> : null}
            {r && v.f0 !== undefined ? <RespuestaCine texto={g.escenas[i].cine?.cartel?.texto ?? r.texto} etiqueta={g.escenas[i].cine?.cartel?.etiqueta ?? etiqueta} desde={v.f0 - s.from} top={g.escenas[i].cine?.cartel?.top} /> : null}
          </AbsoluteFill>
        ),
      }));
      return v.b;
    };

    type Pieza = { t: Pick<Toma, "el" | "sonido" | "credito" | "propia">; peso: number };
    /** Una escena con cine: lo que va antes de su palabra (`cine.al`), el cine y después sus datos. */
    const conCine = (i: number, a: number, b: number, datos: Pieza[], fotos: Pieza[], r?: { f: number; texto: string }, etiqueta = "") => {
      const v = ventanas.find((x) => x.esc === i), al = g.escenas[i].cine?.al;
      if (!v || !cines.some((s) => s.esc === i)) return false;
      if (v.a > a) repartir(i, a, v.a, al && datos.length ? datos.slice(0, 1) : fotos.slice(0, 1));
      const f = enCine(i, r, etiqueta)!, resto = [...datos.slice(al ? 1 : 0), ...fotos.slice(1)];
      if (f < b && resto.length) repartir(i, f, b, resto);
      return true;
    };

    const portadaFin = finPortada(fin(0), fps, conCara);
    g.escenas.forEach((e, i) => {
      const a = ini(i), b = fin(i);
      const palabra = e.destacar.find((d) => d.length > 2 && d.length < 14) ?? undefined;
      if (i === n - 1) {
        out.push({ from: a, dur: b - a, esc: i, entra: "cortina", el: (d) => <Cierre g={g} dur={d} img={e.imagenes[0] ?? fotoPortada(g)} usuario={usuario} efectos={efectos} seguir={seguir} />, credito: e.imagenes[0]?.credito });
        return;
      }
      const piezas = e.motion ?? [];
      let nf = 0, np = 0;
      const todas = ordenDe(e).map((t, j) => {
        const seed = `${g.id}-${i}-${j}`;
        if (t === "f") { const img = e.imagenes[nf++]; return { t: foto(img, seed, palabra), peso: 1, f: true, img }; }
        const v = piezas[np++];
        return { t: pieza(v, e.imagenes[Math.max(0, nf - 1)] ?? e.imagenes[0], seed), peso: v.tipo === "mapa" || v.tipo === "globo" ? 1.9 : v.tipo === "iconos" ? 1.6 : 1.35, f: false, img: undefined };
      });
      if (i === 0) {
        if (portadaFin > 0) out.push({ from: 0, dur: portadaFin, esc: 0, entra: "corte", el: (d) => (versus ? <ArranqueVersus g={g} dur={d} r={versus} /> : caraPortada ? <PortadaConCara g={g} dur={d} foto={caraPortada} /> : <Arranque g={g} dur={d} />), credito: caraPortada && !versus ? undefined : fotoPortada(g)?.credito });
        const finCine = enCine(0);
        if (finCine !== null) {
          const cq = sig();
          out.push({ from: finCine, dur: b - finCine, esc: 0, entra: "corte", el: () => <Interrogante g={g} seed={`${g.id}q`} c={cq} versus={versus} />, sonido: ["impacto", 0.35] });
          return;
        }
        // Ráfaga del gancho: un corte cada ~0,75 s (lo que se decide en los primeros 3 s). Primero lo suyo y después un
        // adelanto de las pistas (nunca de la escena de la respuesta en adelante); cierra con el "?" mientras se hace la pregunta.
        // Una foto con `al` entra justo cuando se dice esa palabra (rafagaGancho).
        const p = versus ? undefined : fotoPortada(g);
        const vistas = new Set([p?.busqueda, ...(versus ?? []).map((m, k) => fotoDeMarca(g, m, versus![1 - k])?.busqueda)]);
        const hastaPista = rev[0]?.esc ?? Math.ceil(n / 2);
        const propias = e.imagenes.filter((x) => !vistas.has(x.busqueda));
        const adelanto = g.portada?.encabezado ? [] : g.escenas.slice(1, hastaPista).flatMap((x) => x.imagenes.slice(0, 1)).filter((x) => !vistas.has(x.busqueda) && !propias.some((y) => y.busqueda === x.busqueda));
        const formas = ["completa", "tarjeta", "mitad"] as const;
        const tramos = rafagaGancho(propias, adelanto, palabrasDe(timing, 0), portadaFin, b, fps);
        let j = 0;
        tramos.forEach((t, k) => {
          const rafaga = t.fotos.map((img) => { const h = j++; return { t: { ...foto(img, `${g.id}-r${h}`, undefined, img.clip ? "completa" : formas[(h + 1) % 3]), sonido: ["swish", 0.3] as [string, number] }, peso: 1 }; });
          if (k === tramos.length - 1) {
            const cq = sig();
            rafaga.push({ t: { el: () => <Interrogante g={g} seed={`${g.id}q`} c={cq} versus={versus} />, sonido: ["impacto", 0.35], credito: undefined }, peso: 1.35 });
          }
          repartir(0, t.a, t.b, rafaga);
        });
        return;
      }
      const r = rev.find((x) => x.esc === i);
      if (r) {
        const d0 = destape(r.f, a, b, fps), pegada = d0.f0 - a <= Math.round(0.4 * fps);
        // Si la respuesta se dice apenas arranca la frase, el cartel entra con la escena: antes quedaban hasta 5 cuadros en negro (30-dic)
        const f0 = pegada ? a : d0.f0, largo = pegada ? d0.largo + d0.f0 - a : d0.largo;
        const fotos = todas.filter((x) => x.f), datos = todas.filter((x) => !x.f);
        const etiqueta = e.cap ?? (rev.length === 1 ? "La respuesta" : rev[0] === r ? "Primero" : "Y el otro");
        if (conCine(i, a, b, datos, fotos, r, etiqueta)) return;
        const primero = g.escenas[i].cine?.al ? datos.splice(0, 1) : []; // punto medio con `al`, sin las escenas de cine: antes del nombre va el primer dato, no la foto que lo delata
        if (!pegada) repartir(i, a, f0, primero.length ? primero : fotos.slice(0, 1).length ? fotos.slice(0, 1) : todas.slice(0, 1));
        const quedan = [...fotos.slice(1), ...datos];
        const sigue = f0 + largo < b - Math.round(0.6 * fps) && quedan.length > 0;
        out.push({ from: f0, dur: (sigue ? f0 + largo : b) - f0, esc: i, entra: "corte", el: (d) => <Respuesta texto={r.texto} etiqueta={etiqueta} seed={`${g.id}r${i}`} img={fotos[0]?.img ?? fotoPortada(g)} dur={d} efectos={efectos} />, credito: fotos[0]?.img?.credito });
        if (sigue) repartir(i, f0 + largo, b, datos.length ? [...datos, ...fotos.slice(1)] : quedan);
        return;
      }
      if (conCine(i, a, b, todas.filter((x) => !x.f), todas.filter((x) => x.f))) return;
      repartir(i, a, b, todas);
    });
    // Transiciones: cambio de escena con cortina o empuje; dentro de la escena, corte seco o zoom
    out.forEach((t, k) => {
      if (k === 0 || t.entra === "cortina" || t.fija) return;
      if (partido && t.esc === 1 && out[k - 1].esc === 0) return; // viene del clip de John: entra en seco, sin que asome otra vez el gancho
      const r = random(`${g.id}tr${k}`);
      t.entra = t.esc !== out[k - 1].esc ? (r < 0.5 ? "empuje" : "cortina") : !t.propia && r < 0.6 ? "zoom" : "corte";
    });
    // Capítulos del encabezado: pistas hasta la primera respuesta, la respuesta y lo que venga después
    const caps: Capitulo[] = [];
    const recap = g.dia && [7, 15, 30].includes(g.dia.n);
    const primera = rev[0]?.esc ?? -1;
    for (let i = 1; i < n - 1; i++) {
      const esR = rev.some((r) => r.esc === i);
      caps.push({ from: ini(i), hasta: fin(i), clase: esR ? "respuesta" : primera >= 0 && i > primera ? "extra" : "pista", texto: g.escenas[i].cap ?? (recap ? `Día ${g.dia!.n}` : primera < 0 ? "" : esR ? (rev.length > 1 ? "¡Aquí está!" : "Respuesta") : i > primera ? "Y ojo" : `Pista ${i}`) });
    }
    return { tomas: out, caps, portadaFin };
  }, [g, timing, fps, total, paleta, rev, versus, efectos, usuario, conCara, n, cines, dCine, seguir, caraPortada, partido]);

  const ventanaDe = (esc: number) => ventanasCine(g, timing, fps, total, conCara).find((x) => x.esc === esc);
  const finHistoria = tomas[tomas.length - 1].from;
  // Franja de seguir: apenas termina el cartel de la (última) respuesta, y por lo menos 2,4 s antes del cierre
  const desdeSeguir = React.useMemo(() => {
    const r = rev[rev.length - 1];
    if (!seguir || !r) return undefined;
    const { f0, largo } = destape(r.f, iniDe(timing, fps, r.esc), iniDe(timing, fps, r.esc + 1), fps);
    return Math.max(f0 + Math.round(0.8 * fps), Math.min(f0 + largo, finHistoria - Math.round(2.4 * fps)));
  }, [seguir, rev, timing, fps, finHistoria]);
  const volumen = React.useMemo(() => volumenMusica(timing.palabras, fps, total, 0.18), [timing.palabras, fps, total]);
  const ganancia = GANANCIA[musica ?? ""] ?? 1;
  const subida = rev[0] ? rev[0].f - Math.round(2 * fps) : -1;
  // Mientras está la portada o la respuesta en pantalla no hay subtítulo encima (el texto grande ya lo dice)
  const mudo: [number, number][] = [[0, portadaFin]];
  if (partido) mudo.push([iniDe(timing, fps, 1), iniDe(timing, fps, 1) + 3]); // la última palabra del gancho no vuelve a salir después del clip
  if (!dCine) return <AbsoluteFill style={{ background: "#121217" }} />;
  return (
    <AbsoluteFill style={{ background: "#121217" }}>
      {audio && <Audio src={src(audio)} />}
      {musica && <Audio src={src(musica)} loop volume={(f) => volumen(f) * ganancia} />}
      {efectos && <Sfx n="impacto" v={0.45} on />}
      {subida > 0 && <Sfx n="subida" v={0.14} on={efectos} desde={subida} />}
      {tomas.map((t, k) => (
        <Sequence key={k} from={t.from} durationInFrames={t.dur + (k < tomas.length - 1 ? TR : 0)}>
          <Paso entra={t.entra} sale={tomas[k + 1]?.entra ?? null} dur={t.dur} color={paleta[k % 3].acento}>
            {t.el(t.dur + TR)}
            {t.credito && <Credito texto={t.credito} />}
          </Paso>
          {k > 0 && t.sonido && <Sfx n={t.entra === "empuje" && t.sonido[0] === "swish" ? "whoosh" : t.sonido[0]} v={t.entra === "empuje" && t.sonido[0] === "swish" ? 0.14 : t.sonido[1]} on={efectos} />}
        </Sequence>
      ))}
      {efectos ? cines.map((s, i) => (
        <React.Fragment key={`cine${i}`}>
          {(s.toma.sonidos ?? []).map((x, k) => <Son key={k} n={x.n} v={x.v} baja={baja} cuida en={s.from + momento(x.en, timing.palabras.filter((p) => p.inicio >= s.from / fps - 0.2 && p.inicio < (s.from + s.dur) / fps), s.from / fps) * fps} />)}
          {(() => { const r = rev.find((x) => x.esc === s.esc), v = r ? ventanaDe(s.esc) : undefined; return v?.f0 !== undefined && v.f0 >= s.from && v.f0 < s.from + s.dur ? <><Sfx n="impacto" v={0.6} on desde={v.f0} /><Sfx n="revelar" v={0.5} on desde={v.f0} /></> : null; })()}
        </React.Fragment>
      )) : null}
      {g.escenas.map((e, i) => {
        const cap = caps.find((_, k) => k === i - 1);
        return cap && (e.fecha || e.segun || e.rotulo) ? <Sequence key={i} from={cap.from + 4} durationInFrames={Math.max(1, cap.hasta - cap.from - 4)}><Sellos e={e} dur={cap.hasta - cap.from - 4} /></Sequence> : null;
      })}
      {caps.map((c, k) => (c.clase === "pista" && c.texto && k > 0 ? <Sfx key={k} n="tic" v={0.35} on={efectos} desde={c.from + 2} /> : null))}
      <Encabezado g={g} caps={caps} inicio={Math.max(portadaFin, caps[0]?.from ?? 0)} fin={finHistoria} seguir={desdeSeguir} />
      {desdeSeguir !== undefined && <><Sfx n="swish" v={0.3} on={efectos} desde={desdeSeguir} /><Sfx n="tic" v={0.6} on={efectos} desde={toqueDe(desdeSeguir, finHistoria)} /></>}
      <Subtitulos palabras={timing.palabras} destacar={destacar} mudo={[...mudo, [finHistoria, total]]} />
    </AbsoluteFill>
  );
};
