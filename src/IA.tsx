/**
 * Plantilla "ia" (John, 21-dic): videos de IA y tecnología en motion 3D, sin fotos. Cada escena es una pieza hecha
 * con código (Three.js vía @remotion/three): agentes como esferas de luz que se mandan mensajes, un contador, una
 * "boda", un modelo que nace, una caja de arena que se abre a internet, una alarma, un apagado. Encima, textos en
 * HTML (chip, título, etiqueta, terminal). Los subtítulos y el audio los pone Documental.tsx, que llama a EscenaIA
 * cuando la escena trae `ia`.
 *
 * Todo depende del cuadro (useCurrentFrame) y de random(semilla): el render es determinista. Sin post-procesado
 * (bloom) para que el WebGL por software del runner no se arrastre: el brillo son sprites aditivos.
 */
import "@fontsource/inter/800.css";
import "@fontsource/inter/900.css";
import "@fontsource/ibm-plex-mono/500.css";
import React from "react";
import { AbsoluteFill, Easing, interpolate, random, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import * as THREE from "three";
import type { IAVisual } from "./schema";

const W = 1080;
const H = 1920;
const INTER = "Inter, sans-serif";
const MONO = "'IBM Plex Mono', monospace";
export const CIAN = "#4fd8ff";
export const ORO = "#ffcf5a";
const ROSA = "#ff6b9a";
const ROJO = "#ff4040";
const BLANCO = "#f4f7ff";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const salida = (p: number) => Easing.out(Easing.cubic)(Math.min(1, Math.max(0, p)));
type V3 = [number, number, number];

/* ───────────── piezas básicas ───────────── */

let texturaBrillo: THREE.Texture | null = null;
const brillo = () => {
  if (!texturaBrillo) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.22, "rgba(255,255,255,0.5)");
    r.addColorStop(0.55, "rgba(255,255,255,0.12)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
    texturaBrillo = new THREE.CanvasTexture(c);
  }
  return texturaBrillo;
};

/** Esfera de luz: núcleo + halo aditivo. `luz` 0-1 la apaga. */
const Orbe: React.FC<{ p: V3; color: string; r?: number; luz?: number; escala?: number }> = ({ p, color, r = 0.12, luz = 1, escala = 1 }) => {
  const s = Math.max(0.0001, escala);
  return (
    <group position={p} scale={[s, s, s]}>
      <mesh>
        <sphereGeometry args={[r, 28, 28]} />
        <meshBasicMaterial color={luz > 0.3 ? "#ffffff" : color} transparent opacity={0.15 + 0.85 * luz} />
      </mesh>
      <mesh>
        <sphereGeometry args={[r * 1.35, 28, 28]} />
        <meshBasicMaterial color={color} transparent opacity={0.35 * luz} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      <sprite scale={[r * 10 * (0.2 + luz), r * 10 * (0.2 + luz), 1]}>
        <spriteMaterial map={brillo()} color={color} transparent opacity={0.9 * luz} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
    </group>
  );
};

/** Segmento recto entre dos puntos. */
const Linea: React.FC<{ a: V3; b: V3; color: string; opacidad?: number }> = ({ a, b, color, opacidad = 0.35 }) => {
  const obj = React.useMemo(() => {
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a), new THREE.Vector3(...b)]);
    const m = new THREE.LineBasicMaterial({ color, transparent: true, opacity: opacidad, blending: THREE.AdditiveBlending, depthWrite: false });
    return new THREE.Line(g, m);
  }, [a.join(), b.join(), color, opacidad]);
  return <primitive object={obj} />;
};

const lerp = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Puntos repartidos en una esfera (espiral de Fibonacci). */
const esfera = (n: number, R: number): V3[] =>
  Array.from({ length: n }, (_, i) => {
    const y = 1 - ((i + 0.5) / n) * 2;
    const rr = Math.sqrt(1 - y * y);
    const t = i * 2.399963;
    return [Math.cos(t) * rr * R, y * R * 0.9, Math.sin(t) * rr * R];
  });

/** Cada punto con sus k vecinos más cercanos, sin aristas repetidas. */
const aristas = (P: V3[], k = 2): [number, number][] => {
  const out = new Map<string, [number, number]>();
  P.forEach((p, i) => {
    P.map((q, j) => [j, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2] as const)
      .filter(([j]) => j !== i)
      .sort((x, y) => x[1] - y[1])
      .slice(0, k)
      .forEach(([j]) => out.set(i < j ? `${i}-${j}` : `${j}-${i}`, i < j ? [i, j] : [j, i]));
  });
  return [...out.values()];
};

/* ───────────── escenas 3D ───────────── */

/** Enjambre de agentes que se mandan mensajes. `luz(i)` apaga uno por uno; `vel` acelera los mensajes. */
const Enjambre: React.FC<{ n?: number; R?: number; vel?: number; luz?: (i: number) => number; color?: string; lider?: boolean; opacidad?: number }> = ({
  n = 16, R = 1.55, vel = 1, luz = () => 1, color = CIAN, lider = true, opacidad = 1,
}) => {
  const f = useCurrentFrame();
  const P = React.useMemo(() => esfera(n, R), [n, R]);
  const E = React.useMemo(() => aristas(P, 2), [P]);
  return (
    <group rotation={[0.25, f * 0.012, 0]}>
      {E.map(([i, j], k) => {
        const l = Math.min(luz(i), luz(j)) * opacidad;
        const t = (f * 0.022 * vel + random(`m${k}`)) % 1;
        return (
          <group key={k}>
            <Linea a={P[i]} b={P[j]} color={color} opacidad={0.28 * l} />
            {l > 0.2 && <Orbe p={lerp(P[i], P[j], t)} color={BLANCO} r={0.028} luz={0.9 * l} />}
          </group>
        );
      })}
      {P.map((p, i) => <Orbe key={i} p={p} color={lider && i === 0 ? ORO : color} r={lider && i === 0 ? 0.17 : 0.11} luz={luz(i) * opacidad} />)}
    </group>
  );
};

/** Dos agentes que giran uno alrededor del otro dentro de un anillo, con pétalos que caen. */
const Boda: React.FC = () => {
  const f = useCurrentFrame();
  const a = f * 0.035;
  const A: V3 = [Math.cos(a) * 0.62, Math.sin(a * 0.7) * 0.12, Math.sin(a) * 0.62];
  const B: V3 = [-A[0], -A[1], -A[2]];
  const petalos = React.useMemo(
    () => Array.from({ length: 70 }, (_, i) => ({
      x: (random(`px${i}`) - 0.5) * 4.2, z: (random(`pz${i}`) - 0.5) * 2.5, v: 0.012 + random(`pv${i}`) * 0.02,
      o: random(`po${i}`) * 7, giro: random(`pg${i}`) * 6, c: random(`pc${i}`) < 0.6 ? ROSA : "#ff2d55",
    })),
    [],
  );
  return (
    <group>
      <group rotation={[0.15, f * 0.006, 0]}>
        <mesh rotation={[0, 0, 0]}>
          <torusGeometry args={[1.55, 0.03, 16, 160]} />
          <meshBasicMaterial color={ORO} />
        </mesh>
        <mesh>
          <torusGeometry args={[1.55, 0.11, 16, 160]} />
          <meshBasicMaterial color={ORO} transparent opacity={0.18} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, f * 0.01]}>
          <torusGeometry args={[1.25, 0.012, 8, 160]} />
          <meshBasicMaterial color={ORO} transparent opacity={0.55} />
        </mesh>
      </group>
      <Linea a={A} b={B} color={ORO} opacidad={0.55} />
      <Orbe p={A} color={CIAN} r={0.2} />
      <Orbe p={B} color={ROSA} r={0.2} />
      {petalos.map((p, i) => {
        const y = 3.4 - ((f * p.v + p.o) % 7);
        return (
          <mesh key={i} position={[p.x, y, p.z]} rotation={[f * 0.05 + p.giro, f * 0.03 + p.giro, p.giro]}>
            <planeGeometry args={[0.07, 0.11]} />
            <meshBasicMaterial color={p.c} side={THREE.DoubleSide} transparent opacity={0.85} />
          </mesh>
        );
      })}
    </group>
  );
};

/** Dos agentes y, entre ellos, un modelo pequeñito que nace con un destello. */
const Hija: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const nace = Math.round(dur * 0.28);
  const p = salida((f - nace) / 18);
  const ola = interpolate(f, [nace, nace + 30], [0, 1], clamp);
  const A: V3 = [-1.15, 0.45 + Math.sin(f * 0.05) * 0.08, 0];
  const B: V3 = [1.15, 0.45 + Math.cos(f * 0.05) * 0.08, 0];
  const C: V3 = [0, -0.55, 0.3];
  return (
    <group rotation={[0, Math.sin(f * 0.012) * 0.35, 0]}>
      <Orbe p={A} color={CIAN} r={0.2} />
      <Orbe p={B} color={ROSA} r={0.2} />
      {p > 0 && (
        <>
          <Linea a={A} b={C} color={ORO} opacidad={0.5 * p} />
          <Linea a={B} b={C} color={ORO} opacidad={0.5 * p} />
          <Orbe p={lerp(A, C, (f * 0.03) % 1)} color={BLANCO} r={0.03} luz={p} />
          <Orbe p={lerp(B, C, (f * 0.03 + 0.5) % 1)} color={BLANCO} r={0.03} luz={p} />
          <Orbe p={C} color={ORO} r={0.1} escala={p * (1 + Math.sin(f * 0.15) * 0.06)} />
        </>
      )}
      {ola > 0 && ola < 1 && (
        <mesh position={C} scale={[0.2 + ola * 2.4, 0.2 + ola * 2.4, 1]}>
          <torusGeometry args={[0.5, 0.012, 8, 120]} />
          <meshBasicMaterial color={ORO} transparent opacity={1 - ola} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
};

/** Caja de arena (sandbox) con agentes adentro y un rayo que se escapa hasta un globo: internet. */
const Red: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const p = salida(interpolate(f, [dur * 0.12, dur * 0.55], [0, 1], clamp));
  const caja: V3 = [-0.95, -0.75, 0];
  const globo: V3 = [0.85, 1.05, -0.2];
  const rojo = p >= 1;
  const bordes = React.useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(1.3, 1.3, 1.3)), []);
  const dentro = React.useMemo(() => esfera(7, 0.4), []);
  const punta = lerp(caja, globo, p);
  return (
    <group rotation={[0.18, -0.35 + Math.sin(f * 0.01) * 0.12, 0]}>
      <group position={caja} rotation={[0, f * 0.008, 0]}>
        <lineSegments geometry={bordes}>
          <lineBasicMaterial color={rojo ? ROJO : CIAN} transparent opacity={0.85} />
        </lineSegments>
        {dentro.map((q, i) => <Orbe key={i} p={q} color={CIAN} r={0.07} />)}
      </group>
      <group position={globo} rotation={[0.3, f * 0.01, 0]}>
        <mesh>
          <sphereGeometry args={[0.7, 18, 12]} />
          <meshBasicMaterial color={CIAN} wireframe transparent opacity={0.32} />
        </mesh>
        <Orbe p={[0, 0, 0]} color={CIAN} r={0.12} luz={0.4 + 0.6 * p} />
      </group>
      {p > 0 && (
        <>
          <Linea a={caja} b={punta} color={ROJO} opacidad={0.95} />
          <Orbe p={punta} color={ROJO} r={0.09} />
        </>
      )}
    </group>
  );
};

/** El monitor: un anillo que escanea y late en rojo alrededor del agente líder. */
const Alerta: React.FC = () => {
  const f = useCurrentFrame();
  const late = (Math.sin(f * 0.25) + 1) / 2;
  return (
    <group rotation={[0.2, f * 0.01, 0]}>
      <Orbe p={[0, 0, 0]} color={ROJO} r={0.26} luz={0.6 + 0.4 * late} />
      {[1.0, 1.35, 1.7].map((r, i) => (
        <mesh key={i} rotation={[Math.PI / 2 + i * 0.5, f * 0.02 * (i % 2 ? -1 : 1), i]}>
          <torusGeometry args={[r, 0.015, 8, 160]} />
          <meshBasicMaterial color={i === 1 ? ROJO : CIAN} transparent opacity={0.6} />
        </mesh>
      ))}
      <mesh scale={[1 + late * 0.5, 1 + late * 0.5, 1]}>
        <torusGeometry args={[1.1, 0.04, 8, 160]} />
        <meshBasicMaterial color={ROJO} transparent opacity={0.35 * (1 - late)} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
    </group>
  );
};

/** Un solo agente que respira, con dos anillos como giroscopio: cierre y pregunta. */
const Pregunta: React.FC = () => {
  const f = useCurrentFrame();
  const s = 1 + Math.sin(f * 0.08) * 0.08;
  return (
    <group>
      <Orbe p={[0, 0, 0]} color={CIAN} r={0.32} escala={s} />
      <mesh rotation={[f * 0.02, f * 0.013, 0]}>
        <torusGeometry args={[0.95, 0.012, 8, 160]} />
        <meshBasicMaterial color={CIAN} transparent opacity={0.7} />
      </mesh>
      <mesh rotation={[Math.PI / 2 + f * 0.015, 0, f * 0.02]}>
        <torusGeometry args={[1.25, 0.01, 8, 160]} />
        <meshBasicMaterial color={ORO} transparent opacity={0.6} />
      </mesh>
    </group>
  );
};

/* ───────────── textos encima ───────────── */

/** "texto con [[acento]]" → spans. */
const conAcento = (t: string, color: string) =>
  t.split(/(\[\[.*?\]\])/g).map((s, i) =>
    s.startsWith("[[") ? <span key={i} style={{ color }}>{s.slice(2, -2)}</span> : <React.Fragment key={i}>{s}</React.Fragment>,
  );

const Chip: React.FC<{ texto: string; color?: string; top?: number }> = ({ texto, color = CIAN, top = 190 }) => {
  const f = useCurrentFrame();
  const p = salida(f / 10);
  return (
    <div style={{ position: "absolute", top, left: 0, width: W, display: "flex", justifyContent: "center", opacity: p, transform: `translateY(${(1 - p) * -16}px)` }}>
      <div style={{ fontFamily: MONO, fontSize: 30, letterSpacing: 4, color, border: `2px solid ${color}`, borderRadius: 40, padding: "8px 24px", background: "rgba(3,6,14,0.55)" }}>
        {texto.toUpperCase()}
      </div>
    </div>
  );
};

const Titulo: React.FC<{ texto: string; top?: number; color?: string }> = ({ texto, top = 262, color = ORO }) => {
  const f = useCurrentFrame();
  const p = salida((f - 3) / 12);
  return (
    <div style={{ position: "absolute", top, left: 60, right: 60, textAlign: "center", fontFamily: INTER, fontWeight: 900, fontSize: 82, lineHeight: 1.05, color: BLANCO,
      letterSpacing: -1.5, textShadow: "0 6px 30px rgba(0,0,0,0.8)", opacity: p, transform: `translateY(${(1 - p) * 30}px)` }}>
      {conAcento(texto, color)}
    </div>
  );
};

const Etiqueta: React.FC<{ texto: string; color?: string; top?: number; desde?: number }> = ({ texto, color = CIAN, top = 1035, desde = 8 }) => {
  const f = useCurrentFrame();
  const p = salida((f - desde) / 12);
  return (
    <div style={{ position: "absolute", top, left: 60, right: 60, textAlign: "center", fontFamily: MONO, fontWeight: 500, fontSize: 40, color,
      letterSpacing: 1, opacity: p, textShadow: "0 4px 20px rgba(0,0,0,0.9)" }}>
      {texto}
    </div>
  );
};

/** Número que sube hasta `valor` con separador de miles. */
const Numero: React.FC<{ valor: number; dur: number }> = ({ valor, dur }) => {
  const f = useCurrentFrame();
  const p = Easing.out(Easing.quad)(interpolate(f, [4, Math.max(20, dur * 0.6)], [0, 1], clamp));
  const n = Math.round(valor * p).toLocaleString("es-CO");
  return (
    <div style={{ position: "absolute", top: 560, left: 0, width: W, textAlign: "center", fontFamily: INTER, fontWeight: 900, fontSize: 210, color: BLANCO,
      letterSpacing: -6, textShadow: `0 0 60px ${CIAN}88, 0 10px 40px rgba(0,0,0,0.9)` }}>
      {n}
    </div>
  );
};

/** Terminal: líneas que aparecen una por una; las que dicen FAIL o NO salen en rojo. */
const Terminal: React.FC<{ lineas: string[]; dur: number; top?: number }> = ({ lineas, dur, top = 560 }) => {
  const f = useCurrentFrame();
  const cada = Math.max(6, Math.floor((dur * 0.7) / Math.max(1, lineas.length)));
  return (
    <div style={{ position: "absolute", top, left: 90, right: 90, background: "rgba(4,8,18,0.82)", border: `2px solid ${CIAN}55`, borderRadius: 22, padding: "26px 32px",
      fontFamily: MONO, fontSize: 36, lineHeight: 1.55, boxShadow: `0 0 60px ${CIAN}22` }}>
      <div style={{ display: "flex", gap: 12, marginBottom: 14 }}>
        {[ROJO, ORO, "#5cff9d"].map((c) => <div key={c} style={{ width: 18, height: 18, borderRadius: 9, background: c, opacity: 0.8 }} />)}
      </div>
      {lineas.map((l, i) => {
        const o = interpolate(f, [6 + i * cada, 10 + i * cada], [0, 1], clamp);
        const malo = /FAIL|NO\b|✗|ERROR/i.test(l);
        return <div key={i} style={{ opacity: o, color: malo ? ROJO : i === 0 ? "#9fb3d1" : BLANCO, whiteSpace: "pre" }}>{l}</div>;
      })}
    </div>
  );
};

/** Insignias de alerta (escena "alerta"): aparecen en cascada. */
const Insignias: React.FC<{ lineas: string[]; dur: number }> = ({ lineas, dur }) => {
  const f = useCurrentFrame();
  const cada = Math.max(10, Math.floor((dur * 0.55) / Math.max(1, lineas.length)));
  return (
    <div style={{ position: "absolute", top: 860, left: 70, right: 70, display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
      {lineas.map((l, i) => {
        const p = salida((f - 8 - i * cada) / 10);
        const malo = i > 0;
        return (
          <div key={i} style={{ opacity: p, transform: `scale(${0.9 + 0.1 * p})`, fontFamily: MONO, fontWeight: 500, fontSize: 36, color: malo ? BLANCO : ROJO,
            background: malo ? "rgba(255,64,64,0.85)" : "rgba(10,4,6,0.8)", border: `2px solid ${ROJO}`, borderRadius: 14, padding: "10px 26px" }}>
            {l}
          </div>
        );
      })}
    </div>
  );
};

/* ───────────── escena completa ───────────── */

const Fondo: React.FC<{ rojo?: boolean; oscuro?: number }> = ({ rojo, oscuro = 0 }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: rojo ? "radial-gradient(circle at 50% 38%, #2a0d14 0%, #0b0408 55%, #030104 100%)" : "radial-gradient(circle at 50% 38%, #10203f 0%, #060b18 55%, #020308 100%)" }} />
      <AbsoluteFill style={{
        backgroundImage: `linear-gradient(${rojo ? "rgba(255,64,64,0.06)" : "rgba(79,216,255,0.06)"} 1px, transparent 1px), linear-gradient(90deg, ${rojo ? "rgba(255,64,64,0.06)" : "rgba(79,216,255,0.06)"} 1px, transparent 1px)`,
        backgroundSize: "90px 90px", backgroundPosition: `0px ${f * 0.6}px`, maskImage: "radial-gradient(circle at 50% 40%, black 20%, transparent 75%)",
      }} />
      {oscuro > 0 && <AbsoluteFill style={{ background: "#000", opacity: oscuro }} />}
    </AbsoluteFill>
  );
};

export const EscenaIA: React.FC<{ v: IAVisual; dur: number; idx: number }> = ({ v, dur }) => {
  const f = useCurrentFrame();
  const entra = salida(f / 14);
  const n = 16;
  // Apagado: los agentes se apagan uno por uno; el líder (0) de último
  const luzApagado = (i: number) => {
    const orden = i === 0 ? n - 1 : i - 1;
    const ini = dur * 0.1 + (orden * dur * 0.6) / n;
    return interpolate(f, [ini, ini + 8], [1, 0.06], clamp);
  };
  const oscuro = v.visual === "apagado" ? interpolate(f, [dur * 0.5, dur * 0.85], [0, 0.35], clamp) : 0;
  const rojo = v.visual === "alerta" || (v.visual === "red" && f > dur * 0.55);
  let pieza: React.ReactNode = null;
  if (v.visual === "agentes") pieza = <Enjambre />;
  else if (v.visual === "contador") pieza = <Enjambre vel={3} opacidad={0.45} R={1.7} />;
  else if (v.visual === "boda") pieza = <Boda />;
  else if (v.visual === "hija") pieza = <Hija dur={dur} />;
  else if (v.visual === "pruebas") pieza = <Enjambre opacidad={0.3} vel={0.4} />;
  else if (v.visual === "red") pieza = <Red dur={dur} />;
  else if (v.visual === "alerta") pieza = <Alerta />;
  else if (v.visual === "apagado") pieza = <Enjambre luz={luzApagado} vel={0.6} />;
  else pieza = <Pregunta />;
  return (
    <AbsoluteFill>
      <Fondo rojo={rojo} oscuro={oscuro} />
      <AbsoluteFill style={{ opacity: entra, transform: `scale(${0.9 + 0.1 * entra})` }}>
        <ThreeCanvas width={W} height={H} camera={{ fov: 40, position: [0, 0, 10] }} gl={{ antialias: true, alpha: true }}>
          <group position={[0, 0.95, 0]}>{pieza}</group>
        </ThreeCanvas>
      </AbsoluteFill>
      {v.chip && <Chip texto={v.chip} color={rojo ? ROJO : CIAN} />}
      {v.titulo && <Titulo texto={v.titulo} top={v.chip ? 262 : 210} />}
      {v.visual === "contador" && v.valor !== undefined && <Numero valor={v.valor} dur={dur} />}
      {v.visual === "pruebas" && v.lineas?.length ? <Terminal lineas={v.lineas} dur={dur} /> : null}
      {v.visual === "alerta" && v.lineas?.length ? <Insignias lineas={v.lineas} dur={dur} /> : null}
      {v.etiqueta && <Etiqueta texto={v.etiqueta} color={v.visual === "hija" || v.visual === "boda" ? ORO : rojo ? ROJO : CIAN} top={v.visual === "contador" ? 800 : 1035}
        desde={v.visual === "hija" ? Math.round(dur * 0.3) : 8} />}
    </AbsoluteFill>
  );
};
