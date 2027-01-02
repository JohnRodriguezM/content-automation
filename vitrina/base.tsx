import "@fontsource/anton/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/700.css";
import "@fontsource/inter/900.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/playfair-display/400.css";
import "@fontsource/playfair-display/400-italic.css";
import "@fontsource/playfair-display/700.css";
import React, { createContext, useContext, useEffect, useState } from "react";
import { AbsoluteFill, Easing, Img, continueRender, delayRender, interpolate, random, staticFile, useCurrentFrame } from "remotion";

/**
 * Vitrina (1-ene-2027): video y carrusel de muestra para negocios, hechos con sus propias fotos. El producto sale de la
 * foto y queda en un estudio con los colores de la marca; los espacios (cocinas, apartamentos, obras) arrancan como plano
 * y se vuelven reales. Nada de datos de clientes aquí: todo llega por props desde Drive.
 */
export type Sujeto = { w: number; h: number; caja: [number, number, number, number]; cortado: { izq: boolean; der: boolean; aba: boolean; arr: boolean } };
export type Foto = { w: number; h: number; modo: "objeto" | "espacio" | "foto"; sujeto?: Sujeto; prof?: boolean; plano?: boolean; foco?: number };
export type Marca = { nombre: string; acento: string; fondo: string; avatar: string; wa?: string; linea: string; usuario?: string };
export type Piel = "motor" | "hogar" | "espacio";
export type Escena = { t: string; ini: number; dur: number; foto?: number; voz?: [number, number] } & Record<string, any>;
export type Props = { piel: Piel; semilla: number; marca: Marca; base: string; fotos: Foto[]; escenas: Escena[]; voz: string | null; musica: string; musicaDesde: number; muestra: boolean; laminas: any[]; camara?: Record<number, { n: number }>; pulso?: number };

export const ANTON = "Anton, sans-serif", INTER = "Inter, sans-serif", MONO = "'IBM Plex Mono', monospace", SERIF = "'Playfair Display', serif";
export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const sale = Easing.bezier(0.16, 1, 0.3, 1), entraSale = Easing.bezier(0.76, 0, 0.24, 1), golpe = Easing.bezier(0.2, 1.4, 0.35, 1);
export const iv = (f: number, a: number, b: number, x: number, y: number, e: (t: number) => number = sale) => (b <= a ? (f >= b ? y : x) : interpolate(f, [a, b], [x, y], { ...clamp, easing: e }));

/* ---------- color ---------- */
export const rgb = (h: string) => { const x = h.replace("#", ""); return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16)) as [number, number, number]; };
export const mezcla = (a: string, b: string, t: number) => { const A = rgb(a), B = rgb(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join(""); };
export const alfa = (h: string, a: number) => { const [r, g, b] = rgb(h); return `rgba(${r},${g},${b},${a})`; };
export const luz = (h: string) => { const [r, g, b] = rgb(h).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const sobre = (fondo: string) => (luz(fondo) > 0.3 ? "#0E0D0C" : "#FFFFFF");

/* ---------- contexto ---------- */
const Ctx = createContext<Props>(null as any);
export const Proveedor: React.FC<{ p: Props; children: React.ReactNode }> = ({ p, children }) => <Ctx.Provider value={p}>{children}</Ctx.Provider>;
export const useP = () => useContext(Ctx);
export const url = (p: Props, n: string) => staticFile(`${p.base}/${n}`);

/* ---------- letra que llena el ancho ---------- */
let lienzo: CanvasRenderingContext2D | null = null;
export const medir = (t: string, familia: string, peso: number | string, estilo = "normal", espacio = 0) => {
  lienzo ??= document.createElement("canvas").getContext("2d")!;
  lienzo.font = `${estilo} ${peso} 200px ${familia}`;
  return lienzo.measureText(t).width / 200 + espacio * t.length;
};
export const useLetras = () => {
  const [listo, set] = useState(false); const [h] = useState(() => delayRender("letras"));
  useEffect(() => {
    Promise.all(["400 80px Anton", "500 40px Inter", "700 40px Inter", "900 40px Inter", "500 40px 'IBM Plex Mono'", "400 80px 'Playfair Display'", "italic 400 80px 'Playfair Display'", "700 80px 'Playfair Display'"].map((f) => document.fonts.load(f, "ÁÉÍÓÚÑ¿?$0123456789abcXYZ")))
      .then(() => { set(true); continueRender(h); }).catch(() => { set(true); continueRender(h); });
  }, [h]);
  return listo;
};
export const ajustar = (t: string, ancho: number, tope: number, familia = ANTON, peso: number | string = 400, estilo = "normal", espacio = 0) => Math.min(tope, ancho / Math.max(0.01, medir(t, familia, peso, estilo, espacio)));

const cajaLetra = (t: string, familia: string, peso: number | string, estilo: string) => {
  lienzo ??= document.createElement("canvas").getContext("2d")!; lienzo.font = `${estilo} ${peso} 200px ${familia}`; const m = lienzo.measureText(t);
  return { w: m.width / 200, a: m.actualBoundingBoxAscent / 200, d: Math.max(0, m.actualBoundingBoxDescent / 200) };
};
/** Renglones gigantes que llenan el ancho; `alto` estira la letra hacia arriba (Anton aguanta hasta 2,1 veces). Las tildes y la Ñ caben completas */
export const Gigante: React.FC<{ lineas: string[]; mide?: string[]; ancho: number; alto: number; color: string; f: number; desde?: number; familia?: string; estilo?: string; peso?: number; sombra?: string; aire?: number; alinea?: "abajo" | "arriba"; izq?: boolean }> =
  ({ lineas, mide, ancho, alto, color, f, desde = 0, familia = ANTON, estilo = "normal", peso = 400, sombra, aire = 0.05, alinea = "abajo", izq = false }) => {
    const anton = familia === ANTON; const n = lineas.length, hueco = alto * aire;
    // Cada renglón recibe un alto según lo que pide su letra (uno corto pide más que uno largo), sin montarse en el otro
    const cs = lineas.map((l, i) => cajaLetra(mide?.[i] ?? l, familia, peso, estilo)); const nat = cs.map((c) => (c.a + c.d) * Math.min(900, ancho / c.w)); const med = nat.reduce((a, b) => a + b, 0) / n;
    const pes = nat.map((h) => Math.min(med * 1.55, Math.max(med * 0.62, h))); const tot = pes.reduce((a, b) => a + b, 0); const altos = pes.map((q) => ((alto - hueco * (n - 1)) * q) / tot); const MINY = n > 1 ? 0.66 : 0.6;
    return (
      <div style={{ width: ancho, height: alto, position: "relative" }}>
        {lineas.map((l, i) => {
          const c = cs[i], porLinea = altos[i], arriba = altos.slice(0, i).reduce((a, b) => a + b + hueco, 0); const fs = anton ? Math.min(900, ancho / c.w, porLinea / (MINY * (c.a + c.d))) : Math.min(ancho / c.w, porLinea / (c.a + c.d)); const gh = (c.a + c.d) * fs; const y = anton ? Math.min(2.15, Math.max(MINY, porLinea / gh)) : 1;
          const e = iv(f, desde + i * 3, desde + i * 3 + 16, 1, 0); const base = alinea === "abajo" ? porLinea - c.d * fs * y : c.a * fs * y;
          return (
            <svg key={i} width={ancho} height={porLinea + 4} viewBox={`0 0 ${ancho} ${porLinea + 4}`} style={{ position: "absolute", left: 0, top: arriba, overflow: e > 0.001 ? "hidden" : "visible", filter: sombra && e <= 0.001 ? `drop-shadow(${sombra})` : undefined }}>
              <g transform={`translate(${izq ? 0 : ancho / 2} ${base + e * porLinea * 1.04}) scale(1 ${y})`}><text x={0} y={0} textAnchor={izq ? "start" : "middle"} fill={color} style={{ fontFamily: familia, fontWeight: peso, fontStyle: estilo, fontSize: fs }}>{l}</text></g>
            </svg>
          );
        })}
      </div>
    );
  };

/* ---------- producto recortado ---------- */
export type Pos = { x: number; base: number; ancho: number; giro?: number };
/** Centro horizontal x, piso en `base`, ancho en px. `barrido` 0..1 mezcla la versión con velocidad. */
export const Producto: React.FC<{ i: number; pos: Pos; barrido?: number; reflejo?: number; sombra?: number; filo?: string; filoOp?: number; brillo?: number; oscuro?: number }> =
  ({ i, pos, barrido = 0, reflejo = 0.22, sombra = 1, filo, filoOp = 0, brillo = -1, oscuro = 0 }) => {
    const p = useP(); const s = p.fotos[i].sujeto!; const w = pos.ancho, h = (w * s.h) / s.w; const x = pos.x - w / 2, y = pos.base - h;
    const im = (n: string, st: React.CSSProperties) => <Img src={url(p, `f${i}-${n}.webp`)} style={{ position: "absolute", ...st }} />;
    const mascara = { WebkitMaskImage: `url(${url(p, `f${i}-sujeto.webp`)})`, WebkitMaskSize: "100% 100%", maskImage: `url(${url(p, `f${i}-sujeto.webp`)})`, maskSize: "100% 100%" } as React.CSSProperties;
    return (
      <div style={{ position: "absolute", left: x, top: y, width: w, height: h, transform: pos.giro ? `rotate(${pos.giro}deg)` : undefined, transformOrigin: "50% 100%" }}>
        {sombra > 0 && im("sombra", { left: -w * 0.15, top: h - h * 0.34 * 0.45, width: w * 1.3, height: h * 0.34, opacity: sombra * (1 - barrido * 0.6) })}
        {reflejo > 0 && im("reflejo", { left: 0, top: h - 3, width: w, height: h * 0.42, opacity: reflejo * (1 - barrido) })}
        {barrido < 1 && im("sujeto", { left: 0, top: 0, width: w, height: h, opacity: barrido > 0.5 ? 1 - (barrido - 0.5) * 2 : 1, filter: oscuro ? `brightness(${1 - oscuro})` : undefined })}
        {barrido > 0 && im("barrido", { left: 0, top: 0, width: w, height: h, opacity: Math.min(1, barrido * 2) })}
        {filo && filoOp > 0 && <div style={{ position: "absolute", inset: 0, opacity: filoOp, background: filo, WebkitMaskImage: `url(${url(p, `f${i}-filo.webp`)})`, WebkitMaskSize: "100% 100%", maskImage: `url(${url(p, `f${i}-filo.webp`)})`, maskSize: "100% 100%", mixBlendMode: "screen" }} />}
        {brillo >= 0 && brillo <= 1 && <div style={{ position: "absolute", inset: 0, overflow: "hidden", mixBlendMode: "screen", ...mascara }}><div style={{ position: "absolute", top: -h * 0.3, left: interpolate(brillo, [0, 1], [-w * 0.5, w * 1.15]), width: w * 0.34, height: h * 1.6, transform: "rotate(18deg)", background: "linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.62) 50%,rgba(255,255,255,0))" }} /></div>}
      </div>
    );
  };

/* ---------- foto con cámara que se mueve por dentro ---------- */
/** Los cuadros los deja listos camara.py (uno por cuadro de la escena `k`); `quieta` usa la foto tal cual, para las láminas */
export const FotoViva: React.FC<{ i: number; f?: number; k?: number; foco?: number; oscuro?: number; ancho?: number; alto?: number; quieta?: boolean }> = ({ i, f = 0, k, foco, oscuro = 0, ancho = 1080, alto = 1920, quieta }) => {
  const p = useP(); const ft = p.fotos[i]; const cam = k !== undefined && !quieta ? p.camara?.[k] : undefined; let im: React.ReactNode;
  if (cam) im = <Img src={url(p, `cam-${k}/${String(Math.max(0, Math.min(cam.n - 1, Math.round(f)))).padStart(4, "0")}.jpg`)} style={{ position: "absolute", left: 0, top: 0, width: ancho, height: alto }} />;
  else { const q = Math.max(ancho / ft.w, alto / ft.h), W = ft.w * q, H = ft.h * q; im = <Img src={url(p, `f${i}.jpg`)} style={{ position: "absolute", left: -(W - ancho) * (foco ?? ft.foco ?? 0.5), top: -(H - alto) * 0.5, width: W, height: H }} />; }
  return <div style={{ position: "absolute", left: 0, top: 0, width: ancho, height: alto, overflow: "hidden", background: "#000" }}>{im}{oscuro > 0 && <AbsoluteFill style={{ background: `rgba(0,0,0,${oscuro})` }} />}</div>;
};

/* ---------- estudios ---------- */
export const EstudioMotor: React.FC<{ f: number; enciende?: number; variante: number; piso: number }> = ({ f, enciende = 0, variante, piso }) => {
  const { marca } = useP(); const on = iv(f, enciende, enciende + 3, 0, 1), latido = 1 + 0.03 * Math.sin(f / 9); const A = marca.acento; const pared = mezcla(marca.fondo, A, 0.16);
  const barra = (x: number, h: number, k: number, w = 16) => {
    const e = iv(f, enciende + k * 2, enciende + k * 2 + 4, 0, 1); const parpadeo = f < enciende + k * 2 + 5 && f >= enciende + k * 2 ? 0.5 + 0.5 * random(`b${k}${f}`) : 1;
    return <div key={k} style={{ position: "absolute", left: x - w / 2, top: piso - 250 - h, width: w, height: h, borderRadius: w, background: mezcla(A, "#FFFFFF", 0.72), opacity: e * parpadeo, boxShadow: `0 0 26px 6px ${alfa(A, 0.9)}, 0 0 120px 34px ${alfa(A, 0.42)}` }} />;
  };
  return (
    <AbsoluteFill style={{ background: "#050506", overflow: "hidden" }}>
      <AbsoluteFill style={{ opacity: on, background: `radial-gradient(1100px 1000px at 50% ${piso - 420}px, ${mezcla(pared, A, 0.25)} 0%, ${pared} 38%, ${marca.fondo} 72%, #050506 100%)` }} />
      {variante % 3 === 0 && [[110, 880, 2], [300, 1050, 1], [780, 1050, 1], [970, 880, 2]].map(([x, h, k], i) => barra(x, h, k + i * 0.3))}
      {variante % 3 === 1 && (() => { const e = iv(f, enciende, enciende + 14, 0, 1); const r = 455, c = 2 * Math.PI * r; return (
        <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}><defs><filter id="g1" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="34" /></filter></defs>
          <circle cx={540} cy={piso - 560} r={r} fill="none" stroke={A} strokeWidth={34} opacity={0.75 * latido} filter="url(#g1)" strokeDasharray={`${c * e} ${c}`} transform={`rotate(-90 540 ${piso - 560})`} />
          <circle cx={540} cy={piso - 560} r={r} fill="none" stroke={mezcla(A, "#FFFFFF", 0.75)} strokeWidth={9} strokeDasharray={`${c * e} ${c}`} transform={`rotate(-90 540 ${piso - 560})`} /></svg>); })()}
      {variante % 3 === 2 && (() => { const e = iv(f, enciende, enciende + 13, 0, 1); const x = 96, y = piso - 1130, w = 888, h = 960, L = 2 * h + w; const d = `M ${x} ${y + h} V ${y} H ${x + w} V ${y + h}`; return (
        <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}><defs><filter id="g2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="30" /></filter></defs>
          <path d={d} fill="none" stroke={A} strokeWidth={32} opacity={0.75 * latido} filter="url(#g2)" strokeDasharray={`${L * e} ${L}`} /><path d={d} fill="none" stroke={mezcla(A, "#FFFFFF", 0.75)} strokeWidth={9} strokeDasharray={`${L * e} ${L}`} /></svg>); })()}
      {/* piso mojado */}
      <div style={{ position: "absolute", left: 0, right: 0, top: piso - 170, bottom: 0, background: `linear-gradient(180deg, ${alfa(mezcla(pared, "#000000", 0.35), on)} 0%, #060607 62%)` }} />
      <div style={{ position: "absolute", left: -200, right: -200, top: piso - 300, height: 260, opacity: on * 0.85, background: `radial-gradient(50% 50% at 50% 50%, ${alfa(A, 0.5)} 0%, ${alfa(A, 0)} 100%)` }} />
      <div style={{ position: "absolute", left: 90, right: 90, top: piso - 40, height: 420, opacity: on * 0.5, background: `radial-gradient(50% 42% at 50% 20%, ${alfa(mezcla(A, "#FFFFFF", 0.35), 0.55)} 0%, rgba(0,0,0,0) 100%)` }} />
    </AbsoluteFill>
  );
};
export const EstudioHogar: React.FC<{ f: number; piso: number; tono?: string; ventana?: boolean }> = ({ f, piso, tono, ventana = true }) => {
  const { marca } = useP(); const P = tono ?? mezcla("#F1E9DE", marca.acento, 0.07); const osc = mezcla(P, "#6B5138", 0.2); const x = interpolate(f, [0, 300], [-60, 120]);
  return (
    <AbsoluteFill style={{ background: P, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: `radial-gradient(900px 900px at 30% ${piso - 760}px, rgba(255,255,255,.75) 0%, rgba(255,255,255,0) 70%), linear-gradient(180deg, ${mezcla(P, "#FFFFFF", 0.25)} 0%, ${P} 55%, ${osc} 100%)` }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: piso - 150, bottom: 0, background: `linear-gradient(180deg, ${mezcla(osc, "#3A2A1C", 0.1)} 0%, ${mezcla(P, "#FFFFFF", 0.1)} 26%, ${osc} 100%)` }} />
      {ventana && (
        <div style={{ position: "absolute", left: x, top: piso - 1260, width: 900, height: 1300, transform: "skewX(-17deg)", opacity: 0.55, filter: "blur(9px)" }}>
          {[0, 1, 2].map((c) => [0, 1, 2, 3].map((r) => <div key={`${c}${r}`} style={{ position: "absolute", left: c * 236, top: r * 300, width: 212, height: 276, background: "linear-gradient(135deg, rgba(255,250,236,.95), rgba(255,240,210,.55))" }} />))}
        </div>
      )}
      <AbsoluteFill style={{ background: "radial-gradient(1300px 1500px at 50% 48%, rgba(0,0,0,0) 55%, rgba(60,40,20,.28) 100%)" }} />
    </AbsoluteFill>
  );
};
export const Grano: React.FC<{ op?: number }> = ({ op = 0.1 }) => { const f = useCurrentFrame(); return <AbsoluteFill style={{ backgroundImage: `url(${staticFile("cine-grano.png")})`, backgroundPosition: `${Math.floor(random(`x${f >> 1}`) * 300)}px ${Math.floor(random(`y${f >> 1}`) * 300)}px`, opacity: op, mixBlendMode: "overlay" }} />; };
export const Avatar: React.FC<{ d: number; anillo?: string; grosor?: number }> = ({ d, anillo, grosor = 8 }) => { const p = useP(); return <div style={{ width: d, height: d, borderRadius: d, padding: grosor, background: anillo ?? p.marca.acento, boxSizing: "border-box" }}><Img src={url(p, p.marca.avatar)} style={{ width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover", display: "block", background: "#fff" }} /></div>; };
export const WA: React.FC<{ s: number; c?: string }> = ({ s, c = "#fff" }) => <svg width={s} height={s} viewBox="0 0 24 24" fill={c}><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.200Zm4.500-6.100c-.2-.1-1.500-.7-1.700-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.700 6.700 0 0 1-3.300-2.900c-.3-.4.3-.4.700-1.300.1-.2 0-.3 0-.4l-.8-1.800c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.7.3-.7.7-1 1.500-1 2.400.1 1 .5 2 1.100 2.800 1.200 1.700 2.700 3.100 4.700 3.900 1.700.7 2.400.7 3.200.6.5-.1 1.500-.6 1.700-1.200.2-.6.2-1.100.2-1.200-.1-.1-.3-.2-.5-.300Z" /></svg>;
