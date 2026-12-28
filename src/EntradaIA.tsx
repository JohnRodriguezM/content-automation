/**
 * La entrada de los videos de IA (28-dic, a pedido de John: "ver cómo cambiar un poquitico el formato").
 * Por qué: en TikTok, en el segundo 2 quedaba el 41-58 % de la gente; en los de marcas, el 65-75 %. Abrían casi en negro, con letra
 * mediana y una sola toma de 2 a 4 segundos. Aquí el gancho se ve como el de marcas (portada clara con la palabra gigante, un corte cada
 * ~0,75 s, subtítulos en bloque y el "?" del canal) y desde la escena 2 sigue el cine de siempre, sin tocarlo.
 */
import React from "react";
import { AbsoluteFill, Easing, interpolate, OffthreadVideo, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { Palabra } from "./schema";

const W = 1080, AMARILLO = "#FFD21F", ROJO = "#E5372B", TINTA = "#101014";
const GRANDE = "Anton, Oswald, sans-serif";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const sale = (p: number) => Easing.out(Easing.cubic)(Math.min(1, Math.max(0, p)));
/** Ancho de un texto en Anton mayúscula, en em (igual al de Cine.tsx). */
const ancho = (t: string) => [...t.toUpperCase()].reduce((n, x) => n + (/[.,:;'!¡|I1]/.test(x) ? 0.27 : /\s/.test(x) ? 0.23 : /[MW]/.test(x) ? 0.62 : 0.475), 0);

export const PORTADA_S = 1.15, GOLPE_S = 0.75;

/** Encuadre del gancho: en la portada, un golpe de cámara; después, un corte cada ~0,75 s. Con letras dentro de la toma casi no se acerca. */
export const encuadreGancho = (f: number, fps: number, corteToma: number, conLetras: boolean): React.CSSProperties => {
  const cubre = Math.round(PORTADA_S * fps);
  if (f < cubre) {
    const z = interpolate(sale(f / 24), [0, 1], [conLetras ? 1.16 : 1.3, conLetras ? 1.02 : 1.05]) + f * 0.0011, tb = f < 9 ? (1 - f / 9) * 11 : 0;
    return { transform: `scale(${z}) translate(${tb * (random(`ex${f}`) - 0.5) * 2}px, ${tb * (random(`ey${f}`) - 0.5) * 2}px)`, transformOrigin: "50% 40%", filter: "brightness(1.42) contrast(1.04) saturate(1.14)" };
  }
  const paso = Math.round(GOLPE_S * fps), desde = Math.max(cubre, corteToma), n = Math.floor((f - desde) / paso), g = f - desde - n * paso;
  const zs = conLetras ? [1.02, 1.1, 1.05, 1.13] : [1.04, 1.34, 1.14, 1.5], z = zs[Math.max(0, n) % 4] + (0.07 * (1 - sale(g / 7))) + g * 0.0009;
  return { transform: `scale(${z})`, transformOrigin: `50% ${conLetras ? 42 : 34}%`, filter: "brightness(1.3) contrast(1.03) saturate(1.1)" };
};

/** Cuadro 0: la pregunta gigante, con la palabra clave en el bloque amarillo de los videos de marcas. */
export type Abre = { id: string; desde?: number; zoom?: number; foco?: [number, number] };
export const PortadaIA: React.FC<{ texto: string; serie?: string; abre?: Abre | null }> = ({ texto, serie, abre }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), hasta = Math.round(PORTADA_S * fps);
  if (f >= hasta) return null;
  const golpe = interpolate(f, [0, 5, 9], [0.95, 1.025, 1], clamp);
  return (
    <AbsoluteFill>
      {abre ? <AbsoluteFill style={encuadreGancho(f, fps, 0, false)}><AbsoluteFill style={{ transform: `scale(${abre.zoom ?? 1})`, transformOrigin: `${(abre.foco?.[0] ?? 0.5) * 100}% ${(abre.foco?.[1] ?? 0.34) * 100}%` }}><OffthreadVideo src={staticFile(`cine/${abre.id}.mp4`)} startFrom={Math.round((abre.desde ?? 0) * fps)} muted style={{ position: "absolute", width: W, height: 1920, objectFit: "cover" }} /></AbsoluteFill></AbsoluteFill> : null}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(6,8,14,.30) 0%, rgba(6,8,14,0) 26%, rgba(6,8,14,.04) 42%, rgba(6,8,14,.80) 74%, rgba(6,8,14,.93) 100%)" }} />
      {serie ? <div style={{ position: "absolute", top: 246, right: 60, transform: "rotate(2deg)", background: AMARILLO, border: "6px solid #fff", color: TINTA, fontFamily: GRANDE, fontSize: 50, lineHeight: 1, padding: "10px 22px 14px", textTransform: "uppercase", boxShadow: "10px 12px 0 rgba(10,10,14,.55)" }}>{serie}</div> : null}
      <div style={{ position: "absolute", left: 60, right: 60, bottom: 440, transform: `scale(${golpe})`, transformOrigin: "0% 100%", fontFamily: GRANDE, textTransform: "uppercase", color: "#fff", textShadow: "0 8px 30px rgba(0,0,0,.65)" }}>
        {texto.split("\n").map((l, i) => {
          const tam = Math.min(214, (l.includes("[[") ? 900 : 950) / ancho(l.replace(/\[\[|\]\]/g, "")));
          return <div key={i} style={{ fontSize: tam, lineHeight: 1.17, whiteSpace: "nowrap" }}>{l.split(/(\[\[[^\]]+\]\])/).filter(Boolean).map((x, k) => x.startsWith("[[")
            ? <span key={k} style={{ color: TINTA, textShadow: "none", padding: "0 16px", backgroundImage: `linear-gradient(to bottom, transparent 0 12%, ${AMARILLO} 12% 97%, transparent 97%)` }}>{x.slice(2, -2)}</span> : <React.Fragment key={k}>{x}</React.Fragment>)}</div>;
        })}
      </div>
    </AbsoluteFill>
  );
};

/** Subtítulos del gancho: de a dos o tres palabras, en bloque, con la clave en rojo (los de marcas). Después siguen los del cine. */
export const SubtitulosGancho: React.FC<{ palabras: Palabra[]; destaca: (t: string) => boolean; hasta: number }> = ({ palabras, destaca, hasta }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), t = f / fps;
  const gs = React.useMemo(() => {
    const out: Palabra[][] = []; let g: Palabra[] = [], n = 0;
    for (const p of palabras) {
      if (g.length && (n + p.texto.length > 14 || g.length >= 3)) { out.push(g); g = []; n = 0; }
      g.push(p); n += p.texto.length + 1;
      if (/[.,;:?!…]$/.test(p.texto)) { out.push(g); g = []; n = 0; }
    }
    if (g.length) out.push(g);
    return out;
  }, [palabras]);
  if (t < PORTADA_S || t >= hasta) return null;
  const i = gs.findIndex((g, k) => t >= g[0].inicio - 0.05 && t < (gs[k + 1]?.[0].inicio ?? hasta + 1) - 0.05);
  if (i < 0) return null;
  const g = gs[i], q = sale((t - g[0].inicio + 0.05) / 0.13), txt = g.map((p) => p.texto.replace(/[.,;:…]+$/, "")).join(" "), tam = Math.min(132, 900 / ancho(txt));
  return (
    <div style={{ position: "absolute", left: 40, right: 40, top: 1250, textAlign: "center", fontFamily: GRANDE, fontSize: tam, lineHeight: 1.2, textTransform: "uppercase", whiteSpace: "nowrap", transform: `scale(${0.86 + 0.14 * q})` }}>
      {g.map((p, k) => {
        const s = p.texto.replace(/[.,;:…]+$/, ""), va = t >= p.inicio - 0.05, clave = va && destaca(p.texto);
        return <span key={k} style={{ display: "inline-block", margin: `0 ${tam * 0.07}px`, padding: `0 ${tam * 0.1}px`, color: "#fff", background: clave ? ROJO : "transparent", WebkitTextStroke: clave ? undefined : "14px #101014", paintOrder: "stroke fill" } as React.CSSProperties}>{s}</span>;
      })}
    </div>
  );
};

/** Remate del gancho: el "?" del canal sobre rayos amarillos. Después de esto entra el cine. */
export const PreguntaIA: React.FC = () => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), e = sale(f / (0.22 * fps)), rayos = Array.from({ length: 24 }, (_, i) => i);
  return (
    <AbsoluteFill style={{ background: AMARILLO, overflow: "hidden" }}>
      <svg width={W} height={1920} style={{ position: "absolute" }}><g transform={`translate(540 760) rotate(${f * 0.35})`}>{rayos.map((i) => <path key={i} d="M0 0 L-150 -2200 L150 -2200 Z" transform={`rotate(${i * 15})`} fill={i % 2 ? "rgba(255,255,255,.34)" : "transparent"} />)}</g></svg>
      <div style={{ position: "absolute", left: 0, right: 0, top: 270, height: 900, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ fontFamily: GRANDE, fontSize: 860, lineHeight: 1, color: ROJO, WebkitTextStroke: "26px #fff", paintOrder: "stroke fill", filter: "drop-shadow(18px 22px 0 rgba(10,10,14,.7))", transform: `scale(${0.4 + 0.6 * e}) rotate(${(1 - e) * -40 + Math.sin(f / 4) * 4}deg)` } as React.CSSProperties}>?</div>
      </div>
    </AbsoluteFill>
  );
};

/** Segundo en que entra el "?": donde empieza la última pregunta del gancho; si es larga, solo el último pedazo. */
export const entraPregunta = (palabras: Palabra[], fin: number): number | null => {
  const i = palabras.map((p) => p.texto.startsWith("¿")).lastIndexOf(true);
  if (i < 0) return null;
  const a = palabras[i].inicio - 0.04; return Math.max(a, fin - 1.35);
};
