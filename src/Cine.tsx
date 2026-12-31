/**
 * Plantilla "cine" (John, 23-dic): escenas realistas hechas en Blender (blender/cine) a pantalla completa, a 24 cuadros por
 * segundo. La historia manda: cada toma entra con la palabra que la nombra y lo que cambia en pantalla es lo que se está contando.
 *
 * Lo vivo se pega sobre la escena con la perspectiva exacta (esquinas exportadas por Blender en public/cine/<id>.json):
 *   chat en el celular · la IA escogiendo palabras en el muro · la foto REAL de la marca en una valla (los logos nunca se recrean)
 *
 * De dónde sale el orden (234 videos con curva de retención, 23-dic): la mitad se va en los primeros 3 s y otra cuarta parte antes
 * del 12, así que el cuadro 0 ya es la escena más fuerte con el título encima; el cierre pierde 5 % por segundo, así que no hay
 * tarjeta final ni "sígueme": termina en la pregunta y empalma con el comienzo.
 */
import "@fontsource/anton/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/inter/800.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/600.css";
import React from "react";
import { AbsoluteFill, Audio, Easing, Img, OffthreadVideo, Sequence, continueRender, delayRender, interpolate, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { volumenMusica } from "./Efectos";
import { ANTES, COLA_CINE, FPS_CINE, cuando, llave, momento, palabrasDe, segmentos, type Seg } from "./cineTiempos";
import type { Guion, Palabra, Timing, VideoProps, Vivo } from "./schema";

import { encuadreGancho, entraPregunta, PORTADA_S, PortadaIA, PreguntaIA, SubtitulosGancho } from "./EntradaIA";
export { COLA_CINE, FPS_CINE };
const W = 1080, H = 1920;
const ORO = "#FFC247", ROJO = "#FF5B47";
const GRANDE = "Anton, Oswald, sans-serif", TEXTO = "Inter, sans-serif", MONO = "'IBM Plex Mono', monospace";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
/** Música: desde qué segundo suena (se salta la entrada, que casi no se oye) y con qué ganancia queda unos 13 dB por debajo de la voz. */
const MUSICA: Record<string, [number, number]> = { "sonidos/musica-cine.mp3": [3, 0.17], "sonidos/musica-tension.mp3": [9, 0.36], "sonidos/musica-juego.mp3": [0, 0.20], "sonidos/musica-energia.mp3": [0, 0.15], "sonidos/musica-lujo.mp3": [0, 0.13] };
const lim = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sale = (p: number) => Easing.out(Easing.cubic)(lim(p));
const suave = (p: number) => Easing.inOut(Easing.cubic)(lim(p));

/* ───────────────────────────── Línea de tiempo ───────────────────────────── */

type Punto = [number, number];
type Cuadro = { e?: Punto[]; e2?: Punto[]; p?: [number, number, number][] };
export type Datos = { dur: Record<string, number>; pts: Record<string, Record<string, Cuadro>> };

export const useDatos = (ids: string[]) => {
  const [d, pon] = React.useState<Datos | null>(ids.length ? null : { dur: {}, pts: {} });
  const [h] = React.useState(() => (ids.length ? delayRender("tomas de cine") : null));
  React.useEffect(() => {
    if (h === null) return; // un video sin escenas de cine no espera nada
    const trae = async (f: string) => { try { const r = await fetch(staticFile(f)); return r.ok ? await r.json() : null; } catch { return null; } };
    (async () => {
      const dur = (await trae("cine/indice.json")) ?? {};
      const pts: Datos["pts"] = {};
      await Promise.all([...new Set(ids)].map(async (id) => { const j = await trae(`cine/${id}.json`); if (j) pts[id] = j; }));
      pon({ dur, pts });
      continueRender(h);
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return d;
};

/* ───────────────────────────── Pegar contenido en perspectiva ───────────────────────────── */

/** matrix3d que lleva un rectángulo w×h a cuatro puntos (arriba-izq., arriba-der., abajo-der., abajo-izq.) en píxeles. */
const matriz = (w: number, h: number, [[x0, y0], [x1, y1], [x2, y2], [x3, y3]]: Punto[]) => {
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const det = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (dx3 * dy2 - dx2 * dy3) / det, k = (dx1 * dy3 - dx3 * dy1) / det;
  const m = [(x1 - x0 + g * x1) / w, (y1 - y0 + g * y1) / w, 0, g / w, (x3 - x0 + k * x3) / h, (y3 - y0 + k * y3) / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1];
  return `matrix3d(${m.map((x) => x.toFixed(10)).join(",")})`;
};
/** Cuadro exportado por Blender en el segundo `t` de la toma, interpolado (la toma puede ir más lenta). */
const enCuadro = (pts: Record<string, Cuadro> | undefined, t: number): Cuadro | null => {
  if (!pts) return null;
  const n = Object.keys(pts).length, q = lim(t * FPS_CINE + 1, 1, n), a = Math.floor(q), b = Math.min(n, a + 1), k = q - a;
  const A = pts[String(a)], B = pts[String(b)] ?? A;
  if (!A) return null;
  const mix = <T extends number[]>(x?: T[], y?: T[]) => x?.map((p, i) => p.map((v, j) => v + ((y?.[i]?.[j] ?? v) - v) * k) as T);
  return { e: mix(A.e, B.e), e2: mix(A.e2, B.e2), p: mix(A.p, B.p) };
};
const Pegado: React.FC<{ e: Punto[]; w: number; h: number; modo?: "multiply" | "screen"; radio?: number; brillo?: boolean; children: React.ReactNode }> = ({ e, w, h, modo, radio, brillo, children }) => {
  const est: React.CSSProperties = { position: "absolute", left: 0, top: 0, width: w, height: h, transformOrigin: "0 0", transform: matriz(w, h, e.map(([x, y]) => [x * W, y * H] as Punto)), overflow: "hidden", borderRadius: radio };
  return (
    <>
      <div style={{ ...est, mixBlendMode: modo }}>{children}</div>
      {brillo ? <div style={{ ...est, mixBlendMode: "screen", filter: "blur(16px)", opacity: 0.55, overflow: "visible" }}>{children}</div> : null}
    </>
  );
};

/* ───────────────────────────── Lo vivo ───────────────────────────── */

const Ojitos: React.FC<{ t: number }> = ({ t }) => {
  const abre = Math.abs((t % 2.7) - 1.3) < 0.07 ? 0.15 : 1;
  return (
    <div style={{ width: 74, height: 62, borderRadius: 20, background: "#05070A", border: "6px solid #1D6F94", display: "flex", alignItems: "center", justifyContent: "center", gap: 11 }}>
      {[0, 1].map((i) => <div key={i} style={{ width: 11, height: 19 * abre, borderRadius: 6, background: "#7FEBFF", boxShadow: "0 0 12px #39C9F0" }} />)}
    </div>
  );
};
/** Chat genérico (nunca la interfaz de una marca). La pregunta es dorada: es lo que el video va siguiendo. */
const Chat: React.FC<{ v: Extract<Vivo, { tipo: "chat" }>; t: number; salePulso: number | null; responde: number | null }> = ({ v, t, salePulso, responde }) => {
  const listo = Boolean(v.respuesta), escrito = listo ? v.pregunta.length : Math.floor(interpolate(t, [0.25, 1.35], [0, v.pregunta.length], clamp)), env = listo ? -1 : 1.5;
  const sube = listo ? 1 : sale((t - env) / 0.28), glow = salePulso === null ? 0 : lim((t - salePulso) / 0.35);
  const resp = v.respuesta ? v.respuesta.slice(0, Math.floor(interpolate(t, [responde ?? 0.45, (responde ?? 0.45) + 0.55], [0, v.respuesta.length], clamp))) : "";
  return (
    <AbsoluteFill style={{ background: "linear-gradient(180deg,#12161D 0%,#0A0C11 100%)", fontFamily: TEXTO, color: "#fff" }}>
      <div style={{ display: "flex", justifyContent: "space-between", padding: "26px 44px 0", fontSize: 25, fontWeight: 600, opacity: 0.85 }}><span>12:07</span><span style={{ width: 46, height: 22, borderRadius: 6, border: "3px solid #fff", display: "inline-block", position: "relative" }}><span style={{ position: "absolute", inset: 3, right: 12, background: "#fff", borderRadius: 2 }} /></span></div>
      <div style={{ display: "flex", alignItems: "center", gap: 20, padding: "18px 36px 16px", borderBottom: "2px solid rgba(255,255,255,.08)" }}>
        {v.quien ? <div style={{ width: 66, height: 66, borderRadius: 33, background: "#3B4C66", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 38, fontWeight: 800 }}>{v.quien[0].toUpperCase()}</div> : <Ojitos t={t} />}
        <div><div style={{ fontSize: 36, fontWeight: 700, letterSpacing: -0.6 }}>{v.quien ?? "Asistente de IA"}</div><div style={{ fontSize: 24, color: "#6EE7A8", fontWeight: 500 }}>{v.estado ?? "en línea"}</div></div>
      </div>
      <div style={{ padding: "26px 32px", display: "flex", flexDirection: "column", gap: 20 }}>
        {t > env && v.pregunta ? (
          <div style={{ alignSelf: "flex-end", maxWidth: 500, background: glow > 0.3 ? "linear-gradient(180deg,#FFF0CC,#FFD98A)" : `linear-gradient(180deg,#FFD27A,${ORO})`, color: "#1A1205", padding: "26px 32px", borderRadius: "38px 38px 10px 38px", fontSize: 48, lineHeight: 1.16, fontWeight: 700, letterSpacing: -1, transform: `translateY(${(1 - sube) * 560}px) scale(${1 + 0.05 * glow})`, boxShadow: `0 0 ${20 + 90 * glow}px rgba(255,190,70,${0.25 + 0.75 * glow})` }}>{v.pregunta}</div>
        ) : null}
        {(listo ? responde !== null && t > Math.min(responde - 1.1, 1.1) && t < responde : t > env + 0.4) ? (
          <div style={{ alignSelf: "flex-start", background: "#1E2632", padding: "30px 34px", borderRadius: "38px 38px 38px 10px", display: "flex", gap: 14 }}>
            {[0, 1, 2].map((i) => <span key={i} style={{ width: 17, height: 17, borderRadius: 9, background: "#9FB0C3", opacity: 0.35 + 0.65 * Math.max(0, Math.sin(t * 9 - i * 0.9)) }} />)}
          </div>
        ) : null}
        {resp ? (
          <div style={{ alignSelf: "flex-start", maxWidth: 520, background: "#1E2632", padding: "28px 34px", borderRadius: "38px 38px 38px 10px", fontSize: 52, lineHeight: 1.18, fontWeight: 700, letterSpacing: -1 }}>{resp}</div>
        ) : null}
      </div>
      <div style={{ position: "absolute", left: 28, right: 28, bottom: 46, height: 104, borderRadius: 52, background: "#1A202A", border: "2px solid rgba(255,255,255,.08)", display: "flex", alignItems: "center", padding: "0 16px 0 38px", justifyContent: "space-between" }}>
        <span style={{ fontSize: 35, fontWeight: 500, letterSpacing: -0.6, color: t < env && escrito ? "#fff" : "#7C8796", whiteSpace: "nowrap", overflow: "hidden", maxWidth: 420, direction: "ltr" }}>{t < env ? (escrito ? v.pregunta.slice(Math.max(0, escrito - 22), escrito) : "Escribe aquí") + (Math.floor(t * 3) % 2 ? "|" : "") : "Escribe aquí"}</span>
        <span style={{ width: 74, height: 74, borderRadius: 37, background: ORO, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${1 - 0.16 * Math.max(0, 1 - Math.abs(t - env) / 0.10)})` }}><svg width={34} height={34} viewBox="0 0 24 24"><path d="M12 20V5M5 12l7-7 7 7" stroke="#1A1205" strokeWidth={3.4} fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
      </div>
    </AbsoluteFill>
  );
};
/** La IA calculando qué palabra sigue: candidatas con su probabilidad; la ganadora sube a la frase. */
const Palabras: React.FC<{ v: Extract<Vivo, { tipo: "palabras" }>; t: number; tiempos: number[] }> = ({ v, t, tiempos }) => {
  const paso = tiempos.findIndex((x) => t < x + 0.16), k = paso < 0 ? v.pasos.length - 1 : paso, ini = k === 0 ? 0.15 : tiempos[k - 1] + 0.16, fin = tiempos[k], q = lim((t - ini) / Math.max(0.3, Math.min(1.3, (fin - ini) * 0.75)));
  const hechas = v.pasos.slice(0, paso < 0 ? v.pasos.length : k).map((p) => p.op[0][0]), gana = t >= fin - 0.02, acabo = paso < 0;
  return (
    <AbsoluteFill style={{ color: "#fff", fontFamily: TEXTO, padding: "58px 60px" }}>
      <div style={{ fontFamily: MONO, fontWeight: 600, fontSize: 34, color: ORO, letterSpacing: 1 }}>LA RESPUESTA, PALABRA POR PALABRA</div>
      <div style={{ fontSize: 90, fontWeight: 800, letterSpacing: -3, lineHeight: 1.1, marginTop: 24, minHeight: 300 }}>
        {v.inicio} {hechas.map((w, i) => { const p = sale((t - tiempos[i] - 0.16) / 0.2); return <span key={i} style={{ color: ORO, display: "inline-block", marginRight: 22, transform: `translateY(${(1 - p) * 90}px)`, opacity: p }}>{w}</span>; })}
        {!acabo ? <span style={{ display: "inline-block", width: 190, height: 12, background: ORO, opacity: Math.floor(t * 4) % 2 ? 1 : 0.35, verticalAlign: "baseline" }} /> : null}
      </div>
      {!acabo ? (
        <div style={{ marginTop: 26, display: "flex", flexDirection: "column", gap: 24 }}>
          {v.pasos[k].op.map(([w, pr], i) => {
            const ruido = (1 - q) * (random(`${k}-${i}-${Math.floor(t * 12)}`) - 0.5) * 46, val = lim(pr * sale(q * 1.15) + ruido, 1, 99), on = gana && i === 0;
            return (
              <div key={`${k}-${i}`} style={{ display: "flex", alignItems: "center", gap: 26, opacity: gana && i > 0 ? 0.22 : lim((t - ini) * 7 - i * 0.5), transform: `scale(${on ? 1.035 : 1})`, transformOrigin: "0 50%" }}>
                <span style={{ width: 335, fontSize: 66, fontWeight: 800, letterSpacing: -2, color: on ? ORO : "#fff" }}>{w}</span>
                <span style={{ flex: 1, height: 30, borderRadius: 15, background: "rgba(255,255,255,.13)", overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: `${val}%`, borderRadius: 15, background: on || i === 0 ? ORO : "#B98A3A" }} /></span>
                <span style={{ width: 150, textAlign: "right", fontFamily: MONO, fontWeight: 600, fontSize: 56, color: on ? ORO : "#fff" }}>{Math.round(val)}%</span>
              </div>
            );
          })}
        </div>
      ) : null}
      {v.nota ? <div style={{ position: "absolute", left: 60, top: 800, fontSize: 28, fontWeight: 500, opacity: 0.55 }}>{v.nota}</div> : null}
    </AbsoluteFill>
  );
};
/** Mensajes de relleno para una conversación larga (los impares son de la persona). */
const CHARLA = ["¿Y para la cena?", "Algo liviano", "¿Cuánto le echo de sal?", "Una cucharadita", "Hazme una lista", "Listo, ¿la ordeno?", "Ahora el correo", "¿Más formal?", "No, más corto", "Así quedó", "Cámbiale el final", "Hecho", "¿Y en inglés?", "Aquí lo tienes"];
/** La conversación completa en una pantalla: se arma, una luz la relee desde el primer mensaje, se le cae el principio o se borra. */
const Hilo: React.FC<{ v: Extract<Vivo, { tipo: "hilo" }>; t: number; m: Record<"llega" | "lee" | "borra" | "cae", number | null> }> = ({ v, t, m }) => {
  const n = v.mensajes.length, pocos = n < 4, total = v.total ?? n, ve = Math.min(n, 8), paso = pocos ? 230 : Math.min(150, (total > n ? 930 : 940) / n), arriba = pocos ? (980 - n * paso) / 2 : total > n ? 12 : 46;
  const tam = lim(820 / (0.53 * Math.max(...[...v.mensajes, ...(total > n ? CHARLA : [])].map((x) => x.length))), 38, pocos ? 78 : 62);
  // con `total`, la pantalla muestra el final de la charla; en `lee` se devuelve al primer mensaje y la recorre toda
  const q = m.lee === null ? -1 : t - m.lee, mano = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2), tope = total - ve;
  const pos = total === n ? 0 : q < 0 ? tope : q < 0.26 ? tope * (1 - sale(q / 0.26)) : tope * mano(lim((q - 0.26) / 1.1));
  const barre = m.lee === null || q < 0 ? null : total > n ? pos + (ve - 1) * (q < 0.26 ? 0 : mano(lim((q - 0.26) / 1.1))) : ((q % 1.7) / 1.25) * (n + 0.6) - 0.3; // sin `total`, la luz vuelve a empezar cada 1,7 s
  const filas = Array.from({ length: Math.min(total, ve + 2) }, (_, j) => Math.max(0, Math.floor(pos)) + j).filter((k) => k < total);
  return (
    <AbsoluteFill style={{ overflow: "hidden", fontFamily: TEXTO, fontWeight: 700, color: "#fff", opacity: m.borra === null ? 1 : 1 - lim((t - m.borra) / 0.22) }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: total > n ? 128 : 0, height: total > n ? arriba + ve * paso + 6 : 1100, overflow: "hidden" }}>
      {filas.map((k) => {
        const i = k - pos, x = k < n ? v.mensajes[k] : CHARLA[(k - n) % CHARLA.length], mia = k % 2 === 0, ini = m.llega === null ? 0.15 + k * 0.55 : m.llega + Math.max(0, i) * 0.09, p = q >= 0 && total > n ? 1 : sale((t - ini) / 0.22);
        const cerca = barre === null ? null : Math.max(0, 1 - Math.abs(barre - k) / (total > n ? 1.6 : 0.75)), brillo = cerca === null ? 1 : 0.42 + 0.58 * cerca;
        const c = k === 0 && m.cae !== null ? lim((t - m.cae) / 0.7) : 0;
        return (
          <div key={k} style={{ position: "absolute", left: 50, right: 50, top: arriba + i * paso, display: "flex", justifyContent: mia ? "flex-end" : "flex-start", opacity: p * brillo * (1 - c), transform: `translate(${(1 - p) * (mia ? 60 : -60)}px, ${c * c * 520}px) rotate(${c * 16}deg)` }}>
            <span style={{ fontSize: tam, letterSpacing: -1, padding: `${Math.min(24, paso * 0.13)}px 34px ${Math.min(28, paso * 0.15)}px`, borderRadius: 34, whiteSpace: "nowrap", background: mia ? `rgba(255,190,80,${0.16 + 0.34 * (cerca ?? 0)})` : `rgba(255,255,255,${0.09 + 0.24 * (cerca ?? 0)})`, border: `3px solid ${mia ? ORO : "rgba(255,255,255,.55)"}`, color: mia ? ORO : "#fff" }}>{x}</span>
          </div>
        );
      })}
      </div>
      {total > n ? <div style={{ position: "absolute", left: 54, top: 30, fontFamily: MONO, fontWeight: 600, fontSize: 70, letterSpacing: -1 }}>{q < 0 ? <>Mensaje <span style={{ color: ORO }}>{total}</span></> : <>Leyendo <span style={{ color: ORO }}>{lim(Math.round((barre ?? 0) + 1), 1, total)}</span> de {total}</>}</div> : null}
    </AbsoluteFill>
  );
};
/** Dos o más resultados que crecen a la vez, con su cifra. Antes de que se diga, ni la cifra ni el color cuentan quién ganó. */
const Barras: React.FC<{ v: Extract<Vivo, { tipo: "barras" }>; t: number; desde: number }> = ({ v, t, desde }) => {
  const FUERTE = v.rojo ? ROJO : ORO, dec = v.filas.every((f) => Number.isInteger(f[1])) ? 0 : 1;
  const q = sale((t - desde) / 0.9), vs = v.filas.map((f) => f[1]), alto = Math.max(...vs), empate = alto - Math.min(...vs) < 1, k = v.filas.length < 3 ? 1.3 : 1, ya = lim((t - desde - 0.55) / 0.2);
  return (
    <AbsoluteFill style={{ color: "#fff", fontFamily: TEXTO, padding: "56px 56px" }}>
      <div style={{ fontFamily: MONO, fontWeight: 600, fontSize: 48, color: ORO, letterSpacing: 0.5 }}>{v.titulo}</div>
      <div style={{ marginTop: 52 * k, display: "flex", flexDirection: "column", gap: 62 * k }}>
        {v.filas.map(([w, x], i) => {
          const gana = empate || x === alto, val = x * q, c = gana && ya > 0.5 ? FUERTE : "#fff";
          return (
            <div key={i} style={{ opacity: lim(t * 5 - i * 0.6) }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}><span style={{ fontSize: 80 * k, fontWeight: 800, letterSpacing: -3 * k, color: c, whiteSpace: "nowrap" }}>{w}</span><span style={{ fontFamily: MONO, fontWeight: 600, fontSize: 88 * k, letterSpacing: -4 * k, color: c, transform: gana ? `scale(${1 + 0.16 * Math.sin(Math.PI * ya)})` : undefined, transformOrigin: "100% 60%" }}>{t < desde ? "?" : val.toFixed(dec).replace(".", ",")}</span></div>
              <div style={{ height: 42 * k, marginTop: 16, borderRadius: 30, background: "rgba(255,255,255,.13)", overflow: "hidden" }}><div style={{ height: "100%", width: `${val}%`, borderRadius: 30, background: gana && ya > 0.5 ? FUERTE : v.rojo ? "#8A8F98" : "#B98A3A" }} /></div>
            </div>
          );
        })}
      </div>
      {v.nota ? <div style={{ marginTop: 48 * k, fontSize: 42, fontWeight: 600, opacity: 0.7 }}>{v.nota}</div> : null}
    </AbsoluteFill>
  );
};
/** Texto que se escribe en una pantalla: reglas, código, una lista. Entre más corto, más grande. */
const Lineas: React.FC<{ v: Extract<Vivo, { tipo: "lineas" }>; t: number; borra: number | null; al: (number | null)[] }> = ({ v, t, borra, al }) => {
  const tam = lim(1070 / (0.605 * Math.max(...v.lineas.map((l) => l.length))), 50, 128), alto = Math.min(1.5 * tam, 760 / v.lineas.length);
  return (
    <AbsoluteFill style={{ padding: "56px 64px", fontFamily: MONO, color: "#fff", fontWeight: 600 }}>
      {v.titulo ? <div style={{ fontSize: Math.min(60, tam * 0.85), color: ORO, marginBottom: 30 }}>{v.titulo}</div> : null}
      {v.lineas.map((l, i) => { const j = v.borra?.n.indexOf(i + 1) ?? -1, d = j < 0 || borra === null ? -1 : t - borra - j * (v.borra?.queda ? 0.13 : 0.4), n = Math.floor(Math.min(lim((t - (al[i] ?? 0.2 + i * 0.5)) / (al[i] === undefined ? 0.45 : 0.3)), v.borra?.queda ? 1 : 1 - lim((d - 0.28) / 0.3)) * l.length); return <div key={i} style={{ fontSize: tam, lineHeight: `${alto}px`, minHeight: alto, whiteSpace: "pre", ...(d > 0 ? { color: ROJO, textDecoration: "line-through", textDecorationThickness: 7 } : {}) }}>{l.slice(0, n)}{n > 0 && n < l.length ? "▌" : ""}</div>; })}
    </AbsoluteFill>
  );
};
/** Hoja de respuestas de un examen: la que quedó en blanco parpadea, se rellena una cualquiera y, a veces, se pega. */
const Examen: React.FC<{ v: Extract<Vivo, { tipo: "examen" }>; t: number; llena: number | null; pega: number | null }> = ({ v, t, llena, pega }) => {
  const MARCAS = [2, 0, 3, 1, 0], AZAR = 2;
  return (
    <AbsoluteFill style={{ padding: "50px 60px", fontFamily: MONO, fontWeight: 600, color: "#fff" }}>
      <div style={{ fontSize: 50, color: ORO, marginBottom: 26 }}>{v.titulo}</div>
      {MARCAS.map((ok, i) => {
        const vacia = i === v.blanco - 1, q = vacia ? (llena === null ? 0 : lim((t - llena) / 0.28)) : lim((t - 0.1 - i * 0.12) / 0.12), brilla = vacia && (llena === null || t < llena) ? 0.55 + 0.45 * Math.sin(t * 7) : 0, bien = vacia && pega !== null ? sale((t - pega) / 0.2) : 0;
        return (
          <div key={i} style={{ display: "flex", alignItems: "center", height: 172, borderRadius: 40, padding: "0 26px", background: vacia ? `rgba(255,190,80,${0.05 + 0.13 * brilla})` : undefined }}>
            <span style={{ width: 114, fontSize: 72, letterSpacing: -2, color: vacia ? ORO : "#fff" }}>{21 + i}</span>
            {["A", "B", "C", "D"].map((l, j) => { const on = j === (vacia ? AZAR : ok) ? q : 0; return <span key={l} style={{ width: 118, height: 118, marginRight: 27, borderRadius: 60, border: `7px solid ${vacia ? ORO : "rgba(255,255,255,.8)"}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 58, color: on > 0.6 ? "#1A1205" : "rgba(255,255,255,.8)", background: `radial-gradient(circle, ${vacia ? ORO : "#fff"} ${on * 100}%, transparent ${on * 100 + 1}%)` }}>{l}</span>; })}
            {bien > 0 ? <svg width={120} height={120} viewBox="0 0 24 24" style={{ marginLeft: 2, transform: `scale(${1.7 - 0.7 * bien})`, opacity: bien }}><path d="M4 13l5 5L20 6" fill="none" stroke="#5BE38B" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" /></svg> : null}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
const Precio: React.FC<{ v: Extract<Vivo, { tipo: "precio" }> }> = ({ v }) => (
  <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", color: "#16130E" }}>
    <div style={{ fontFamily: GRANDE, fontSize: 190, lineHeight: 1 }}>{v.valor}</div>
    {v.detalle ? <div style={{ fontFamily: TEXTO, fontWeight: 700, fontSize: 48 }}>{v.detalle}</div> : null}
  </AbsoluteFill>
);

/** La foto que pide la toma: de su escena, o de otra (`esc`). */
const fotoDe = (g: Guion, esc: number, v?: Vivo) => (v?.tipo === "foto" ? g.escenas[v.esc ? v.esc - 1 : esc]?.imagenes[v.n - 1] : undefined);
/** Crédito de las fotos pegadas en una toma. */
export const creditoVivo = (g: Guion, esc: number, t: Seg["toma"]) => [...new Set([t.vivo, t.vivo2].flatMap((v) => fotoDe(g, esc, v)?.credito ?? []))].join(" · ") || undefined;
/** Foto real impresa (la valla, la foto que cae en la mesa, el tablón): `x`, `y` y `zoom` encuadran para que se lea el logo. */
const Foto: React.FC<{ v: Extract<Vivo, { tipo: "foto" }>; src: string }> = ({ v, src }) => <Img src={staticFile(src)} style={{ width: 1200, height: 900, objectFit: "cover", objectPosition: `${v.x * 100}% ${v.y * 100}%`, transform: `scale(${v.zoom})`, transformOrigin: `${v.x * 100}% ${v.y * 100}%`, filter: "brightness(1.10) contrast(1.05) saturate(1.10)" }} />;
/** Hoja con un nombre o una cifra impresos: para lo que no tiene foto (una persona, una familia, un año). Nunca imita el logo de nadie. */
const Nota: React.FC<{ v: Extract<Vivo, { tipo: "nota" }> }> = ({ v }) => {
  const ls = v.texto.split("\n"), tam = Math.min(300, (v.detalle ? 620 : 760) / (1.12 * ls.length), ...ls.map((l) => 1060 / anchoAnton(l)));
  return (
    <AbsoluteFill style={{ background: "#F6F1E4", alignItems: "center", justifyContent: "center", color: "#1A1712", textAlign: "center" }}>
      {ls.map((l, i) => <div key={i} style={{ fontFamily: GRANDE, fontSize: tam, lineHeight: 1.12, textTransform: "uppercase", whiteSpace: "nowrap", letterSpacing: 1 }}>{l}</div>)}
      {v.detalle ? <div style={{ fontFamily: TEXTO, fontWeight: 700, fontSize: 62, letterSpacing: -1.5, marginTop: 26, color: "#8E1B14" }}>{v.detalle}</div> : null}
    </AbsoluteFill>
  );
};

/** Sello grande arriba ("INVENTADO"), que cae cuando se dice la palabra. */
const Sello: React.FC<{ texto: string; q: number }> = ({ texto, q }) => (
  <div style={{ position: "absolute", left: 0, right: 0, top: 232, textAlign: "center", transform: `rotate(-6deg) scale(${1.9 - 0.9 * sale(q)})`, opacity: lim(q * 1.6) }}>
    <span style={{ fontFamily: GRANDE, fontSize: 150, lineHeight: 1.15, color: ROJO, border: `13px solid ${ROJO}`, borderRadius: 22, padding: "6px 44px 14px", letterSpacing: 3, background: "rgba(8,9,12,.62)", boxShadow: "0 10px 60px rgba(0,0,0,.5)", display: "inline-block" }}>{texto}</span>
  </div>
);

/** Red neuronal: desde la palabra `numeros` de la toma, cada esfera muestra el suyo (menos donde van los subtítulos). */
const Numeros: React.FC<{ pts: [number, number, number][]; t: number; desde: number }> = ({ pts, t, desde }) => (
  <>
    {pts.map(([x, y, z], i) => {
      if (z < 0.45 || z > 2.3 || x < -0.1 || x > 1.1 || y < -0.05 || y > 1.05) return null;
      const q = t - desde - random(`n${i}`) * 0.4;
      if (q < 0 || (y * H + 80 / z > 1240 && y * H + 80 / z < 1500)) return null;
      const fijo = q > 0.35, r = random(`v${i}-${fijo ? 0 : Math.floor(t * 16)}`) * 3.2 - 1.6, tam = lim(50 / z, 24, 72);
      return <div key={i} style={{ position: "absolute", left: x * W - 200, width: 400, top: y * H + 80 / z, textAlign: "center", fontFamily: MONO, fontWeight: 600, fontSize: tam, color: "#FFE9BF", opacity: lim(q / 0.08) * lim((2.4 - z) / 0.8, 0.40), textShadow: `0 0 ${14 / z}px rgba(255,170,50,.95), 0 0 ${40 / z}px rgba(255,150,40,.7), 0 2px 6px rgba(0,0,0,.9)`, letterSpacing: -1 }}>{(r < 0 ? "−" : "") + Math.abs(r).toFixed(4).replace(".", ",")}</div>;
    })}
  </>
);

/* ───────────────────────────── Una toma ───────────────────────────── */

const NEGRO = 8, EMP = 6, FUN = 9; // cuadros
/** Segundo de la toma en que arranca cada segmento y su velocidad: un acercamiento continúa donde iba la toma. */
const ritmo = (segs: Seg[], k: number, largo: number, fps: number): { off: number; vel: number; antes: number } => {
  let a = k; while (a > 0 && segs[a].sigue) a--;
  let b = k; while (segs[b + 1]?.sigue) b++;
  const off = segs[a].toma.desde ?? 0, falta = (segs[b].from + segs[b].dur - segs[a].from) / fps, antes = (segs[k].from - segs[a].from) / fps;
  const vel = Math.min(segs[a].toma.vel ?? 1, Math.max(0.4, (largo - off - 0.06) / falta)); // si la toma quedó corta para la frase, va un poco más lenta
  return { off: off + antes * vel, vel, antes };
};
export const Plano: React.FC<{ s: Seg; k: number; segs: Seg[]; sig?: Seg; d: Datos; g: Guion; timing: Timing }> = ({ s, k, segs, sig, d, g, timing }) => {
  const f = useCurrentFrame() - (s.toma.entra === "fundido" ? FUN : 0);
  const { fps } = useVideoConfig();
  const { toma } = s, pre = toma.entra === "fundido" ? FUN : 0, falta = s.dur / fps, { off, vel, antes } = ritmo(segs, k, d.dur[toma.id] ?? 99, fps);
  const tc = off + (Math.max(0, f) / fps) * vel, t = f / fps + antes;
  if (sig?.toma.entra === "negro" && f >= s.dur - NEGRO) return null;
  const c = enCuadro(d.pts[toma.id], tc), e = g.escenas[s.esc], v = toma.vivo;
  const ini = s.from / fps - antes; // los tiempos de lo vivo se cuentan desde que empezó la toma, no desde el acercamiento
  let fin = k; while (segs[fin + 1]?.sigue) fin++;
  const ws = timing.palabras.filter((p) => p.inicio >= ini - 0.2 && p.inicio < (segs[fin].from + segs[fin].dur) / fps);
  const rel = (al: string) => { const x = cuando(ws, al); return x === null ? null : x - ini; };
  let est: React.CSSProperties = {}, flash = 0;
  if (toma.entra === "empuje" && f < EMP) { const p = sale(f / EMP); est = { transform: `scale(${1.24 - 0.24 * p})`, filter: `blur(${(1 - p) * 12}px)` }; flash = 1 - p; }
  if (sig?.toma.entra === "empuje" && f >= s.dur - EMP) { const p = lim((f - (s.dur - EMP) + 1) / EMP) ** 2; est = { transform: `scale(${1 + 0.42 * p})`, filter: `blur(${p * 14}px)` }; flash = p; }
  if (toma.entra === "fundido") est = { ...est, opacity: lim((f + FUN) / FUN) };
  if (toma.entra === "negro") est = { ...est, opacity: lim((f + 1) / 5) };
  const dichoSello = toma.sello ? rel(toma.sello.al) : null, sello = dichoSello === null ? null : dichoSello + (toma.sello?.tras ?? 0);
  const num = toma.numeros ? rel(toma.numeros) : null;
  const z = toma.zoom ? toma.zoom * (1 + 0.035 * lim(f / s.dur)) : 1, [fx, fy] = toma.foco ?? [0.5, 0.42];
  return (
    <AbsoluteFill style={est}>
      <AbsoluteFill style={z > 1 ? { transform: `scale(${z})`, transformOrigin: `${fx * 100}% ${fy * 100}%` } : undefined}>
      <OffthreadVideo src={staticFile(`cine/${toma.id}.mp4`)} startFrom={Math.max(0, Math.round(off * fps) - pre)} playbackRate={vel} muted style={{ position: "absolute", width: W, height: H, objectFit: "cover" }} />
      {c?.e && v?.tipo === "chat" ? <Pegado e={c.e} w={600} h={1200} radio={82}><Chat v={v} t={t} salePulso={rel("sale")} responde={v.responde ? rel(v.responde) ?? 99 : null} /><AbsoluteFill style={{ background: "linear-gradient(118deg, rgba(255,255,255,.10) 0%, rgba(255,255,255,.02) 32%, rgba(255,255,255,0) 60%)" }} /></Pegado> : null}
      {c?.e && v?.tipo === "palabras" ? <Pegado e={c.e} w={1000} h={1100} modo="screen" brillo><Palabras v={v} t={t} tiempos={v.pasos.map((p, i) => (p.al ? rel(p.al) : null) ?? falta * ((i + 1) / (v.pasos.length + 0.4)))} /></Pegado> : null}
      {c?.e && v?.tipo === "hilo" ? <Pegado e={c.e} w={1000} h={1100} modo="screen" brillo><Hilo v={v} t={t} m={{ llega: v.llega ? rel(v.llega) : null, lee: v.lee ? rel(v.lee) : null, borra: v.borra ? rel(v.borra) : null, cae: v.cae ? rel(v.cae) : null }} /></Pegado> : null}
      {c?.e && v?.tipo === "barras" ? <Pegado e={c.e} w={1000} h={1100} modo="screen" brillo><Barras v={v} t={t} desde={(v.al ? rel(v.al) : null) ?? 0.35} /></Pegado> : null}
      {c?.e && v?.tipo === "lineas" ? <Pegado e={c.e} w={1200} h={1000} modo="screen" brillo><Lineas v={v} t={t} borra={v.borra ? rel(v.borra.al) : null} al={(v.al ?? []).map((x) => rel(x) ?? 99)} /></Pegado> : null}
      {c?.e && v?.tipo === "examen" ? <Pegado e={c.e} w={1000} h={1060} modo="screen" brillo><Examen v={v} t={t} llena={v.al ? rel(v.al) : null} pega={v.pega ? rel(v.pega) : null} /></Pegado> : null}
      {c?.e && v?.tipo === "precio" ? <Pegado e={c.e} w={900} h={640} modo="multiply"><Precio v={v} /></Pegado> : null}
      {([[v, c?.e], [toma.vivo2, c?.e2]] as const).map(([x, q], i) =>
        !x || !q || (x.tipo === "foto" && tc < (x.desde ?? 0)) ? null : x.tipo === "foto" && fotoDe(g, s.esc, x)?.archivo ? <Pegado key={i} e={q} w={1200} h={900} modo="multiply"><Foto v={x} src={fotoDe(g, s.esc, x)!.archivo!} /></Pegado> : x.tipo === "nota" ? <Pegado key={i} e={q} w={1200} h={900} modo="multiply"><Nota v={x} /></Pegado> : null)}
      </AbsoluteFill>
      {toma.sello && sello !== null && t >= sello ? <Sello texto={toma.sello.texto} q={(t - sello) / 0.13} /> : null}
      {num !== null && c?.p ? <Numeros pts={c.p} t={t} desde={num} /> : null}
      {flash > 0 && (toma.entra === "empuje" || sig?.toma.entra === "empuje") ? <AbsoluteFill style={{ mixBlendMode: "screen", background: `radial-gradient(circle at 50% 46%, rgba(255,214,130,${0.85 * flash}) 0%, rgba(255,160,40,${0.42 * flash}) 38%, rgba(255,140,30,0) 78%)` }} /> : null}
    </AbsoluteFill>
  );
};

/* ───────────────────────────── Texto en pantalla ───────────────────────────── */

const SOMBRA = "0 2px 5px rgba(0,0,0,.75), 0 6px 34px rgba(0,0,0,.65)";
const Marcado: React.FC<{ t: string }> = ({ t }) => <>{t.split(/(\[\[[^\]]+\]\])/).filter(Boolean).map((x, i) => (x.startsWith("[[") ? <span key={i} style={{ color: ORO }}>{x.slice(2, -2)}</span> : <React.Fragment key={i}>{x}</React.Fragment>))}</>;

/** Ancho aproximado de un texto en Anton mayúscula, en em. */
const anchoAnton = (t: string) => [...t.toUpperCase()].reduce((n, x) => n + (/[.,:;'!¡|I1]/.test(x) ? 0.27 : /\s/.test(x) ? 0.23 : /[MW]/.test(x) ? 0.62 : 0.475), 0);
/** El cuadro 0 es la portada: el título va sobre la escena más fuerte y se va antes del primer cambio de toma. Cada línea (\n) llena el ancho.
 *  Va debajo de y=240 porque el perfil de Instagram y el de TikTok recortan a 3:4 (de y=240 a y=1680). */
const Titulo: React.FC<{ texto: string; hasta: number; dia?: number; arriba?: number }> = ({ texto, hasta, dia, arriba = 254 }) => {
  const f = useCurrentFrame();
  if (f >= hasta) return null;
  const p = interpolate(f, [hasta - 6, hasta], [0, 1], clamp);
  return (
    <div style={{ position: "absolute", left: 60, right: 60, top: arriba, textAlign: "center", fontFamily: GRANDE, textTransform: "uppercase", color: "#fff", textShadow: SOMBRA, letterSpacing: 0.5, opacity: 1 - p, transform: `translateY(${-24 * p}px)` }}>
      {dia ? <div style={{ marginBottom: 14 }}><span style={{ display: "inline-block", background: ORO, color: "#15100A", textShadow: "none", fontSize: 66, lineHeight: 1, padding: "12px 28px 14px", borderRadius: 12, letterSpacing: 1 }}>DÍA {dia}</span></div> : null}
      {texto.split("\n").map((l, i) => <div key={i} style={{ fontSize: Math.min(168, 930 / anchoAnton(l.replace(/\[\[|\]\]/g, ""))), lineHeight: 1.13, whiteSpace: "nowrap" }}><Marcado t={l} /></div>)}
    </div>
  );
};

const cuenta = (valor: string, p: number) => {
  const m = valor.match(/^([^\d]*)([\d.]+)(,\d+)?(.*)$/);
  if (!m || p >= 1 || /^(1|2)\d{3}$/.test(m[2])) return valor;
  const n = Math.round(Number(m[2].replace(/\./g, "")) * p);
  return m[1] + n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (m[3] ?? "") + m[4];
};
const Dato: React.FC<{ valor: string; etiqueta?: string; dur: number }> = ({ valor, etiqueta, dur }) => {
  const f = useCurrentFrame(), p = sale(f / 6), q = lim(f / 17), fuera = interpolate(f, [dur - 4, dur], [1, 0], clamp), neg = /^[−-]/.test(valor);
  const n = [...valor].reduce((a, x) => a + (/[.,\s]/.test(x) ? 0.26 : 0.5), 0), tam = Math.min(188, 930 / n);
  return (
    <div style={{ position: "absolute", left: 50, right: 50, top: 226, textAlign: "center", opacity: p * fuera, transform: `translateY(${(1 - p) * 30}px)` }}>
      <div style={{ fontFamily: GRANDE, fontSize: tam, lineHeight: 1.06, color: neg ? ROJO : "#fff", textShadow: SOMBRA, letterSpacing: 0.5, whiteSpace: "nowrap" }}>{cuenta(valor, 1 - (1 - q) ** 3).toUpperCase()}</div>
      <div style={{ height: 5, width: 300 * sale((f - 3) / 12), background: neg ? ROJO : ORO, margin: "12px auto 14px", borderRadius: 3 }} />
      {etiqueta ? <div style={{ fontFamily: TEXTO, fontWeight: 700, fontSize: 38, lineHeight: 1.2, letterSpacing: -0.8, color: "#fff", textShadow: SOMBRA, opacity: lim((f - 5) / 6) }}>{etiqueta}</div> : null}
    </div>
  );
};

/** Lo que NO hay: cada cosa aparece cuando se dice y queda tachada. */
const Tachados: React.FC<{ xs: { texto: string; f: number }[]; hasta: number }> = ({ xs, hasta }) => {
  const f = useCurrentFrame(), fuera = interpolate(f, [hasta - 5, hasta], [1, 0], clamp);
  if (f >= hasta) return null;
  return (
    <div style={{ position: "absolute", left: 60, right: 60, top: 210, display: "flex", flexDirection: "column", alignItems: "center", gap: 6, opacity: fuera }}>
      {xs.map((x, i) => {
        const p = sale((f - x.f) / 5), q = suave((f - x.f - 6) / 6);
        return f < x.f ? null : (
          <div key={i} style={{ position: "relative", fontFamily: GRANDE, fontSize: 124, lineHeight: 1.16, textTransform: "uppercase", color: `rgba(255,255,255,${1 - 0.42 * q})`, textShadow: SOMBRA, opacity: p, transform: `translateY(${(1 - p) * 26}px)` }}>
            {x.texto}<span style={{ position: "absolute", left: -18, top: "52%", height: 13, borderRadius: 7, width: `calc(${100 * q}% + ${36 * q}px)`, background: ROJO, boxShadow: "0 2px 14px rgba(0,0,0,.55)" }} />
          </div>
        );
      })}
    </div>
  );
};

const agrupa = (ws: Palabra[]) => {
  const out: Palabra[][] = []; let g: Palabra[] = [], n = 0;
  for (const p of ws) {
    if (g.length && (n + p.texto.length > 19 || g.length >= 4)) { out.push(g); g = []; n = 0; }
    g.push(p); n += p.texto.length + 1;
    if (/[.,;:?!…]$/.test(p.texto)) { out.push(g); g = []; n = 0; }
  }
  if (g.length) out.push(g);
  // una palabrita suelta ("Y", "a") se pega al grupo siguiente
  return out.reduce<Palabra[][]>((a, x, i) => { const u = a[a.length - 1]; if (u && u.length === 1 && u[0].texto.length <= 2 && !/[.?!]$/.test(u[0].texto)) { a[a.length - 1] = [...u, ...x]; return a; } a.push(x); return a; }, []);
};
/** Subtítulo limpio: aparece palabra por palabra con la voz; las clave, en dorado. */
const Subtitulos: React.FC<{ palabras: Palabra[]; destacar: Set<string>; negros: number[] }> = ({ palabras, destacar, negros }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), t = f / fps, gs = React.useMemo(() => agrupa(palabras), [palabras]);
  const i = gs.findIndex((g, k) => t >= g[0].inicio - 0.05 && t < Math.min(g[g.length - 1].fin + 0.5, (gs[k + 1]?.[0].inicio ?? 1e9) - 0.05));
  if (i < 0 || (negros.some((x) => f >= x - NEGRO && f < x) && t > gs[i][gs[i].length - 1].fin)) return null; // el negro va limpio
  const g = gs[i], n = g.reduce((a, p) => a + p.texto.length + 1, 0), tam = n <= 12 ? 100 : n <= 18 ? 90 : 80;
  return (
    <div style={{ position: "absolute", left: 80, right: 80, top: 1290, height: 230, display: "flex", flexWrap: "wrap", justifyContent: "center", alignContent: "center", columnGap: tam * 0.25, fontFamily: TEXTO, fontWeight: 800, fontSize: tam, lineHeight: 1.12, letterSpacing: -tam * 0.028, color: "#fff", textShadow: "0 2px 4px rgba(0,0,0,.85), 0 4px 26px rgba(0,0,0,.8), 0 0 60px rgba(0,0,0,.45)" }}>
      {g.map((p, k) => { const q = lim((t - p.inicio + 0.05) / 0.09); return <span key={k} style={{ opacity: q, transform: `translateY(${(1 - q) * 14}px)`, color: destacar.has(llave(p.texto)) ? ORO : "#fff" }}>{p.texto.replace(/[.,;:]$/, "")}</span>; })}
    </div>
  );
};

/* ───────────────────────────── Montaje ───────────────────────────── */

export const Grano: React.FC = () => {
  const f = useCurrentFrame();
  return <AbsoluteFill style={{ backgroundImage: `url(${staticFile("cine-grano.png")})`, backgroundPosition: `${Math.floor(random(`x${f}`) * 512)}px ${Math.floor(random(`y${f}`) * 512)}px`, mixBlendMode: "overlay", opacity: 0.20 }} />;
};
/** Cuadro en que se acaba una toma, contando los cortes a un encuadre más cerrado de la misma. */
const finDe = <S extends { from: number; dur: number; sigue?: boolean }>(segs: S[], s: S) => { let b = segs.indexOf(s); while (segs[b + 1]?.sigue) b++; return segs[b] ? segs[b].from + segs[b].dur : s.from + s.dur; };
// Los ambientes largos (tren, bus, lluvia…) bajan a la mitad mientras John habla; los golpes cortos suenan completos.
const AMBIENTE = /^cine-(tren|bus|lluvia|espacio|oficina|servidores|costura|servir|carrito|datos|mezcla|alarma|persianas?|chicharras|mar|bote|viento)$/;
// El sonido de un lugar se va con su toma: las chicharras no siguen sonando en el espacio.
const LUGAR = /^cine-(chicharras|mar|bote|viento)$/;
export const bajoVoz = (palabras: Palabra[], fps: number) => (f: number) => {
  const t = f / fps; let d = 1;
  for (const p of palabras) { if (t >= p.inicio && t <= p.fin) { d = 0; break; } d = Math.min(d, t < p.inicio ? p.inicio - t : t - p.fin); }
  return interpolate(d, [0.08, 0.35], [0.5, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
};
export const Son: React.FC<{ n: string; v?: number; en: number; baja: (f: number) => number; cuida?: boolean; hasta?: number }> = ({ n, v = 0.35, en, baja, cuida, hasta }) => {
  const de = Math.max(0, Math.round(en)), corta = hasta !== undefined && LUGAR.test(n) && hasta > de;
  const vol = (f: number) => v * baja(de + f) * (corta ? interpolate(de + f, [de, de + 5, hasta! - 3, hasta! + 9], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1);
  return <Sequence from={de} durationInFrames={corta ? hasta! - de + 10 : undefined} layout="none"><Audio src={staticFile(`sonidos/${n}.mp3`)} volume={AMBIENTE.test(n) ? vol : cuida && baja(de + 4) < 0.8 ? v * 0.55 : v} /></Sequence>;
}; // `cuida`: un golpe encima de una palabra suena más bajo

/** John habla abajo y arriba va una escena del video con el título (el Día, E9). Al cerrar: a quién hay que etiquetar. */
const PARTE = 960;
const Partida: React.FC<{ src: string; texto: string; dur: number; toma: string; desde: number; largo: number; children?: React.ReactNode }> = ({ src, texto, dur, toma, desde, largo, children }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), o = interpolate(f, [0, 4, dur - 4, dur], [0, 1, 1, 0], clamp);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: PARTE, overflow: "hidden" }}>
        <OffthreadVideo src={staticFile(`cine/${toma}.mp4`)} startFrom={Math.round(desde * fps)} playbackRate={Math.min(1, Math.max(0.4, (largo - desde - 0.1) / (dur / fps)))} muted style={{ position: "absolute", left: 0, top: -(H * 0.5 - PARTE / 2), width: W, height: H, objectFit: "cover" }} />
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,.42) 0%, rgba(0,0,0,.10) 55%, rgba(0,0,0,.55) 100%)" }} />
        {children}
      </div>
      <div style={{ position: "absolute", left: 0, top: PARTE, width: W, height: H - PARTE, overflow: "hidden", borderTop: `6px solid ${ORO}` }}>
        <OffthreadVideo src={staticFile(src)} style={{ position: "absolute", left: 0, top: -640, width: W, height: H }} />
      </div>
      <div style={{ position: "absolute", left: 60, right: 60, top: PARTE - 150, height: 130, display: "flex", alignItems: "flex-end", justifyContent: "center", textAlign: "center", opacity: o, fontFamily: TEXTO, fontWeight: 800, fontSize: texto.length > 60 ? 46 : 56, lineHeight: 1.12, letterSpacing: -1.4, color: "#fff", textShadow: SOMBRA, textWrap: "balance" } as React.CSSProperties}>{texto}</div>
    </AbsoluteFill>
  );
};
export const CineVideo: React.FC<VideoProps> = (x) => {
  const { fps, durationInFrames: total } = useVideoConfig(), { guion: g, apertura: a, cierre: c } = x;
  const nA = a ? Math.round(a.duracion * fps) : 0, nC = c ? Math.round(c.duracion * fps) : 0, ids = React.useMemo(() => g.escenas.flatMap((e) => e.cine?.tomas.map((t) => t.id) ?? []), [g]);
  const d = useDatos(a || c ? ids : []);
  if (!a && !c) return <CuerpoCine {...x} />;
  if (!d) return <AbsoluteFill style={{ background: "#000" }} />;
  const otra = ids.find((id) => id !== ids[0]) ?? ids[0], fin = ids[0]; // al cerrar vuelve la escena del gancho: la última suele traer el nombre en letras y chocaba con el título
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {a ? <Sequence durationInFrames={nA}><Partida src={a.src} texto={a.texto} dur={nA} toma={otra} desde={0} largo={d.dur[otra] ?? 3}>{g.portada?.texto ? <Titulo texto={g.portada.texto} hasta={nA + 20} dia={g.dia?.n} arriba={150} /> : null}</Partida></Sequence> : null}
      <Sequence from={nA} durationInFrames={total - nA - nC}><CuerpoCine {...x} sinTitulo={nA > 0} /></Sequence>
      {c ? <Sequence from={total - nC} durationInFrames={nC}><Partida src={c.src} texto={c.texto} dur={nC} toma={fin} desde={0} largo={d.dur[fin] ?? 3}>{g.dia ? <Titulo texto={`[[Etiqueta]] a\n${g.dia.marca}`} hasta={nC + 20} arriba={270} /> : null}</Partida></Sequence> : null}
    </AbsoluteFill>
  );
};
/** Las tomas del gancho, más claras y con un corte cada ~0,75 s (EntradaIA.tsx). */
const Gancho: React.FC<{ desde: number; letras: boolean; children: React.ReactNode }> = ({ desde, letras, children }) => { const f = useCurrentFrame() + desde, { fps } = useVideoConfig(); return <AbsoluteFill style={encuadreGancho(f, fps, desde, letras)}>{children}</AbsoluteFill>; };
const CuerpoCine: React.FC<VideoProps & { sinTitulo?: boolean }> = ({ guion: g, timing, audio, musica, efectos, sinTitulo }) => {
  const { fps, durationInFrames: total } = useVideoConfig();
  const segs = React.useMemo(() => segmentos(g, timing, fps, total), [g, timing, fps, total]);
  const d = useDatos(segs.map((s) => s.toma.id));
  const destacar = React.useMemo(() => new Set(g.escenas.flatMap((e) => e.destacar.map(llave))), [g]);
  const baja = React.useMemo(() => bajoVoz(timing.palabras, fps), [timing, fps]);
  const volumen = React.useMemo(() => volumenMusica(timing.palabras, fps, total, MUSICA[musica ?? ""]?.[1] ?? 0.2), [timing, fps, total, musica]);
  const clara = g.plantilla === "cine" && g.pilar === "tecnologia" && !g.dia && !!g.portada?.texto && !sinTitulo && g.cine?.entrada === "clara"; // la entrada como la de marcas (EntradaIA.tsx) se probó del 28 al 30-dic y no sirvió: solo si el guion la pide
  const titulo = g.portada?.texto, corte = segs.find((s) => s.from >= 1.9 * fps)?.from ?? Math.round(2.4 * fps); // si el primer corte es muy rápido, el título aguanta hasta el siguiente para que se alcance a leer
  // la portada nunca va sobre una toma que ya trae letras: sale de `cine.abre` o de la primera toma limpia del video
  const limpia = segs.find((q) => !q.toma.vivo && !q.toma.vivo2)?.toma, abre = !clara ? null : g.cine?.abre ?? (segs[0]?.toma.vivo && limpia ? { id: limpia.id, desde: limpia.desde, zoom: limpia.zoom, foco: limpia.foco as [number, number] | undefined } : null);
  if (!d) return <AbsoluteFill style={{ background: "#000" }} />;
  const nGancho = clara ? Math.round((timing.escenas[1]?.inicio ?? timing.escenas[0].fin) * fps) : 0, wsG = palabrasDe(timing, 0), preg = clara ? entraPregunta(wsG, nGancho / fps) : null;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {segs.map((s, i) => { const pre = s.toma.entra === "fundido" ? FUN : 0, plano = <Plano s={s} k={i} segs={segs} sig={segs[i + 1]} d={d} g={g} timing={timing} />; return <Sequence key={i} from={s.from - pre} durationInFrames={s.dur + pre}>{clara && s.esc === 0 ? <Gancho desde={s.from - pre} letras={!!s.toma.vivo}>{plano}</Gancho> : plano}</Sequence>; })}
      <Sequence from={nGancho}><AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,.34) 0%, rgba(0,0,0,0) 24%, rgba(0,0,0,0) 56%, rgba(0,0,0,.42) 74%, rgba(0,0,0,.50) 100%)" }} /></Sequence>
      <Grano />
      {clara && preg !== null ? <Sequence from={Math.round(preg * fps)} durationInFrames={Math.max(1, nGancho - Math.round(preg * fps))}><PreguntaIA /></Sequence> : null}
      {clara ? <PortadaIA texto={titulo!} serie={g.portada?.serie} abre={abre} /> : titulo && !sinTitulo ? <Titulo texto={titulo} dia={g.dia?.n} hasta={Math.min(corte, Math.round(2.9 * fps))} /> : null}
      {g.escenas.map((e, i) => {
        const x = e.cine; if (!x) return null;
        const ws = palabrasDe(timing, i), ini = timing.escenas[i].inicio, fin = i + 1 < g.escenas.length ? timing.escenas[i + 1].inicio : total / fps;
        const a = x.dato ? Math.round(((x.dato.al ? cuando(ws, x.dato.al) : null) ?? ini) * fps) - 2 : 0, zf = x.dato ? Math.round(((x.dato.hasta ? cuando(ws, x.dato.hasta) : null) ?? fin) * fps) - 3 : 0;
        const suyas = segs.filter((q) => q.esc === i), ult = suyas[suyas.length - 1], sig = segs[segs.indexOf(ult) + 1], tope = sig?.toma.entra === "negro" ? sig.from - NEGRO : 1e9, fa = i === 0 ? corte : Math.max(Math.round(ini * fps), ult?.from ?? 0), pie = (de: number, dur: number, t: string, tam: number) => (
          <Sequence key={t} from={de} durationInFrames={Math.max(1, dur)}><div style={{ position: "absolute", left: 70, right: 70, top: 156, textAlign: "center", fontFamily: TEXTO, fontWeight: 600, fontSize: tam, lineHeight: 1.35, color: "rgba(255,255,255,.90)", textShadow: SOMBRA }}><span style={{ background: "rgba(6,8,12,.44)", borderRadius: 12, padding: "5px 16px", boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" }}>{t}</span></div></Sequence>
        );
        const z = Math.min(zf, tope);
        return (
          <React.Fragment key={i}>
            {x.dato && z > a + 6 ? <Sequence from={a} durationInFrames={z - a}><Dato valor={x.dato.valor} etiqueta={x.dato.etiqueta} dur={z - a} /></Sequence> : null}
            {x.tacha?.length ? <Tachados xs={x.tacha.map((q) => ({ texto: q.texto, f: Math.round(((cuando(ws, q.al) ?? ini) - ANTES) * fps) }))} hasta={Math.round((x.tomas.find((q) => q.numeros)?.numeros ? cuando(ws, x.tomas.find((q) => q.numeros)!.numeros!) ?? fin : fin) * fps)} /> : null}
            {x.fuente ? pie(fa, Math.min(Math.round(fin * fps) - 2, tope) - fa, x.fuente, 27) : null}
            {suyas.map((q) => { const c = [...new Set([q.toma.vivo, q.toma.vivo2].flatMap((v) => fotoDe(g, i, v)?.credito ?? []))].join(" · "); return c ? <React.Fragment key={q.from}><Sequence from={q.from} durationInFrames={q.dur}><div style={{ position: "absolute", left: 70, right: 70, top: x.fuente && q === ult ? 196 : 156, textAlign: "center", fontFamily: TEXTO, fontWeight: 500, fontSize: 22, color: "rgba(255,255,255,.66)", textShadow: SOMBRA }}>{c}</div></Sequence></React.Fragment> : null; })}
          </React.Fragment>
        );
      })}
      {clara ? <SubtitulosGancho palabras={wsG} destaca={(t) => destacar.has(llave(t))} hasta={nGancho / fps} /> : null}
      <Subtitulos palabras={clara ? timing.palabras.filter((p) => p.inicio >= nGancho / fps - 0.02) : timing.palabras} destacar={destacar} negros={segs.filter((q) => q.toma.entra === "negro").map((q) => q.from)} />
      {audio ? <Audio src={staticFile(audio)} /> : null}
      {musica ? <Audio loop src={staticFile(musica)} startFrom={Math.round((MUSICA[musica]?.[0] ?? 0) * fps)} volume={volumen} /> : null}
      {efectos && clara ? <><Son n="impacto" v={0.3} baja={baja} cuida en={0} /><Son n="whoosh" v={0.2} baja={baja} cuida en={Math.round(PORTADA_S * fps) - 5} />{preg !== null ? <Son n="revelar" v={0.24} baja={baja} cuida en={Math.round(preg * fps)} /> : null}</> : null}
      {efectos ? segs.map((s, i) => (
        <React.Fragment key={i}>
          {s.toma.entra === "empuje" ? <Son n="whoosh" v={0.22} baja={baja} en={s.from - 7} /> : null}
          {(s.toma.sonidos ?? []).map((x, k) => <Son key={k} n={x.n} v={x.v} baja={baja} hasta={finDe(segs, s)} en={s.from + momento(x.en, timing.palabras.filter((p) => p.inicio >= s.from / fps - 0.2 && p.inicio < (s.from + s.dur) / fps), s.from / fps) * fps} />)}
        </React.Fragment>
      )) : null}
    </AbsoluteFill>
  );
};
