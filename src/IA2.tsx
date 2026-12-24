/**
 * Plantilla "ia" v2 (22-dic): los videos de IA de John rediseñados. Mismo guion y mismos `visual` de antes (iaSchema), pero en vez
 * de puntos de luz sobre negro, un elenco de robots 3D propios (src/Robot.tsx) sobre fondos de color.
 *
 * Por qué: el primer explicado eran 170 s de la misma red de puntos sobre negro, con textos chicos y un tercio de la pantalla vacío
 * (en TikTok se vio el 15 %). Aquí cada escena tiene su color, su actor y su gesto, y cambia de cámara cada ~3 s: plano general con
 * el título → acercamiento con el dato. Sin postproceso (bloom): se renderiza varias veces más rápido.
 */
import "@fontsource/anton/400.css";
import "@fontsource/oswald/700.css";
import "@fontsource/inter/800.css";
import "@fontsource/ibm-plex-mono/500.css";
import React from "react";
import { AbsoluteFill, Audio, Easing, Sequence, interpolate, random, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Bloque, Bola, Estudio, Robot, Sombra, type Gesto, type RobotProps, type V3 } from "./Robot";
import { BotonSeguir, CaraPartida, Entero, Fondo, PANEL, Pegatina, Sfx, Subtitulos, ajusta, limpio, useResorte, type Color } from "./Impacto";
import { norm } from "./Video";
import { Grano, Plano, Son, bajoVoz, useDatos } from "./Cine";
import { momento } from "./cineTiempos";
import { segmentosImpacto } from "./impactoTiempos";
import { volumenMusica } from "./Efectos";
import { GANANCIA } from "./plantillas";
import type { Escena, Guion, IAVisual, Timing, VideoProps } from "./schema";

const W = 1080;
const H = 1920;
const GRANDE = "Anton, Oswald, sans-serif";
const MONO = "'IBM Plex Mono', monospace";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const salida = (p: number) => Easing.out(Easing.cubic)(Math.min(1, Math.max(0, p)));
const suave = (p: number) => Easing.inOut(Easing.cubic)(Math.min(1, Math.max(0, p)));
const src = (s: string) => (s.startsWith("http") ? s : staticFile(s));

/* ───────────── colores: otra familia que la de marcas, para que se reconozcan de lejos ───────────── */
const TINTA = "#14121F";
const VIOLETA: Color = { fondo: "#6B3DF5", tinta: "#FFFFFF", acento: "#C8FF3D", sobre: TINTA };
const LIMA: Color = { fondo: "#C8FF3D", tinta: TINTA, acento: "#6B3DF5", sobre: "#FFFFFF" };
const CREMA: Color = { fondo: "#F4F0E6", tinta: TINTA, acento: "#6B3DF5", sobre: "#FFFFFF" };
const NOCHE: Color = { fondo: "#17132E", tinta: "#FFFFFF", acento: "#C8FF3D", sobre: TINTA };
const CIELO: Color = { fondo: "#45C7F2", tinta: TINTA, acento: "#FF4D6D", sobre: "#FFFFFF" };
const CORAL: Color = { fondo: "#FF5A3C", tinta: "#FFFFFF", acento: "#FFE14D", sobre: TINTA };
const ALARMA: Color = { fondo: "#E8192C", tinta: "#FFFFFF", acento: "#FFE14D", sobre: TINTA };
const RUEDA = [VIOLETA, CREMA, CIELO, LIMA, CORAL, NOCHE];
/** Color de los actores. */
const R = { cian: "#3CC8F4", rosa: "#FF7AA8", oro: "#FFC93C", verde: "#38D996", violeta: "#8D6BFF", coral: "#FF6B4A", blanco: "#F7F5FF" };
const ELENCO = [R.cian, R.oro, R.rosa, R.verde, R.coral, R.violeta, R.blanco];

/* ───────────── escenario ───────────── */

type Cam = { pos: V3; mira: V3 };
const Camara: React.FC<{ c: Cam; dur: number; vaiven?: number; w: number; h: number; bajo: number }> = ({ c, dur, vaiven = 1, w, h, bajo }) => {
  const f = useCurrentFrame();
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const p = salida(f / Math.max(1, dur));
  const k = 1.1 - 0.1 * p; // empuje: siempre llega acercándose
  camera.position.set(c.mira[0] + (c.pos[0] - c.mira[0]) * k + Math.sin(f / 38) * 0.22 * vaiven, c.mira[1] + (c.pos[1] - c.mira[1]) * k + Math.cos(f / 44) * 0.07 * vaiven, c.mira[2] + (c.pos[2] - c.mira[2]) * k);
  camera.lookAt(...c.mira);
  // El encuadre se calcula para w × h y el lienzo sigue `bajo` píxeles más: en los acercamientos los cuerpos llegan hasta el
  // borde de la pantalla en vez de cortarse en línea recta detrás del subtítulo
  camera.aspect = w / h;
  if (bajo) camera.setViewOffset(w, h, 0, 0, w, h + bajo); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
  return null;
};
const Escenario: React.FC<{ cam: Cam; dur: number; top: number; alto: number; children: React.ReactNode; contra?: string; vaiven?: number; left?: number; ancho?: number; bajo?: number }> = ({ cam, dur, top, alto, children, contra, vaiven, left = 0, ancho = W, bajo = 0 }) => (
  <div style={{ position: "absolute", left, top, width: ancho, height: alto + bajo }}>
    <ThreeCanvas width={ancho} height={alto + bajo} dpr={1} flat camera={{ fov: 32, position: cam.pos, manual: true } as never} gl={{ antialias: true, alpha: true }}>
      <Camara c={cam} dur={dur} vaiven={vaiven} w={ancho} h={alto} bajo={bajo} />
      <Estudio contra={contra} />
      {children}
    </ThreeCanvas>
  </div>
);
/** Piso del set: una curva más oscura; los robots se paran en ella en vez de flotar. */
const Piso: React.FC<{ y: number }> = ({ y }) => (
  <div style={{ position: "absolute", left: -260, right: -260, top: y, height: H - y + 200, borderRadius: "50% 50% 0 0 / 170px 170px 0 0", background: "rgba(20,18,31,0.13)" }} />
);
const Actor: React.FC<RobotProps & { sombra?: number }> = ({ sombra = 0.85, ...r }) => (
  <>
    <Sombra p={[r.p?.[0] ?? 0, 0, (r.p?.[2] ?? 0) + 0.1]} r={(r.esc ?? 1) * sombra} />
    <Robot {...r} />
  </>
);
/** Un robot en su propio cuadrito, para que se asome al lado de una ventana, una cita o una gráfica. */
const Asomado: React.FC<{ left: number; top: number; tam?: number; dur: number; color: string; gesto: Gesto; brazos?: RobotProps["brazos"]; seed: string; mira?: [number, number]; gira?: number; t0?: number }> = ({ left, top, tam = 460, dur, color, gesto, brazos, seed, mira, gira = -0.25, t0 = 0 }) => {
  const e = useResorte(5 - t0, 170, 13);
  return (
    <div style={{ position: "absolute", left, top, width: tam, height: tam, transform: `translateY(${(1 - e) * 420}px)` }}>
      <Escenario cam={{ pos: [0, 1.5, 5.4], mira: [0, 1.15, 0] }} dur={dur} top={0} alto={tam} ancho={tam} vaiven={0.3}>
        <Robot color={color} gesto={gesto} brazos={brazos} seed={seed} mira={mira} gira={gira} />
      </Escenario>
    </div>
  );
};

/** Sobre que vuela de un robot a otro. */
const Mensaje: React.FC<{ a: V3; b: V3; t: number; color: string }> = ({ a, b, t, color }) => {
  if (t <= 0 || t >= 1) return null;
  const p: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + Math.sin(Math.PI * t) * 1.1, a[2] + (b[2] - a[2]) * t];
  return (
    <group position={p} rotation={[0.2, t * 5, Math.sin(t * 9) * 0.25]}>
      <Bloque t={[0.5, 0.34, 0.07]} r={0.03} color="#ffffff" />
      <Bloque p={[0, 0.04, 0.045]} t={[0.3, 0.05, 0.02]} r={0.008} color={color} />
      <Bloque p={[-0.04, -0.06, 0.045]} t={[0.22, 0.04, 0.02]} r={0.008} color="#b9b4cc" />
    </group>
  );
};
const Corazon: React.FC<{ p: V3; s: number; color: string }> = ({ p, s, color }) => {
  const g = React.useMemo(() => {
    const x = new THREE.Shape();
    x.moveTo(0, -0.5); x.bezierCurveTo(-0.95, 0.1, -0.55, 0.75, 0, 0.28); x.bezierCurveTo(0.55, 0.75, 0.95, 0.1, 0, -0.5);
    return new THREE.ExtrudeGeometry(x, { depth: 0.16, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.06, bevelSegments: 4 });
  }, []);
  return <mesh position={p} scale={s} geometry={g} rotation={[0, Math.sin(p[1] * 2) * 0.6, 0]}><meshStandardMaterial color={color} roughness={0.35} /></mesh>;
};

/* ───────────── cada visual, en 3D ───────────── */

type Tres = { cams: [Cam, Cam]; el: (f: number, dur: number, toma: number) => React.ReactNode; contra?: string };
/** Tercera cámara de las escenas largas: el contraplano de la segunda, un poco más abajo. */
const contraplano = (c: Cam): Cam => ({ pos: [-c.pos[0] * 1.3 + (Math.abs(c.pos[0]) < 0.6 ? 1.7 : 0), c.pos[1] * 0.78, c.pos[2] * 1.04], mira: [-c.mira[0] * 0.6, c.mira[1], c.mira[2]] });

const escena3D = (v: IAVisual, seed: string): Tres | null => {
  switch (v.visual) {
    case "agentes": {
      const P: V3[] = [[-1.55, 0, 0.9], [0, 0, 1.3], [1.55, 0, 0.9], [-2.3, 0, -1.2], [-0.8, 0, -1.4], [0.8, 0, -1.4], [2.3, 0, -1.2]];
      return {
        cams: [{ pos: [0, 2.5, 7.6], mira: [0, 1.12, 0] }, { pos: [-1.2, 1.9, 5.4], mira: [-0.6, 1.3, 0.8] }],
        el: (f) => (
          <>
            {P.map((p, i) => <Actor key={i} p={p} esc={0.86} color={ELENCO[i % ELENCO.length]} seed={`${seed}${i}`} gesto={i % 3 === 1 ? "feliz" : "normal"} mira={[Math.sin(f / 16 + i * 1.7), Math.cos(f / 21 + i) * 0.5]} gira={Math.sin(f / 30 + i) * 0.28} brazos={i % 3 === 0 ? "saluda" : i % 3 === 1 ? "arriba" : "abajo"} />)}
            {[[0, 1], [1, 2], [3, 4], [5, 6], [2, 5], [4, 0]].map(([a, b], k) => <Mensaje key={k} a={[P[a][0], 1.7, P[a][2]]} b={[P[b][0], 1.7, P[b][2]]} t={((f + k * 9) % 46) / 34} color={ELENCO[k]} />)}
          </>
        ),
      };
    }
    case "boda":
      return {
        cams: [{ pos: [0, 1.9, 6.9], mira: [0, 1.52, 0] }, { pos: [0.3, 1.8, 4.9], mira: [0, 1.45, 0] }],
        el: (f) => (
          <>
            <mesh position={[0, 0.9, -1.1]}><torusGeometry args={[2.05, 0.13, 18, 80, Math.PI]} /><meshStandardMaterial color="#ffffff" roughness={0.5} /></mesh>
            {[-2.05, 2.05].map((x) => <mesh key={x} position={[x, 0.45, -1.1]}><cylinderGeometry args={[0.13, 0.13, 0.92, 20]} /><meshStandardMaterial color="#ffffff" roughness={0.5} /></mesh>)}
            {Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * Math.PI; return <Bola key={i} p={[Math.cos(a) * 2.05, 0.9 + Math.sin(a) * 2.05, -1]} r={0.17 + 0.05 * (i % 3)} color={[R.rosa, "#ffffff", R.oro][i % 3]} />; })}
            <Actor p={[-0.85, 0, 0.2]} color={R.cian} gesto="enamorado" gira={0.55} seed={`${seed}a`} brazos="abajo" />
            <Actor p={[0.85, 0, 0.2]} color={R.rosa} gesto="enamorado" gira={-0.55} seed={`${seed}b`} brazos="saluda" velo />
            {Array.from({ length: 7 }, (_, i) => { const t = ((f + i * 14) % 90) / 90; return <Corazon key={i} p={[(random(`${seed}h${i}`) - 0.5) * 3.4, 1.8 + t * 2.4, 0.6 - i * 0.12]} s={0.3 * (1 - Math.abs(t - 0.45))} color={i % 2 ? "#ff2d55" : R.rosa} />; })}
          </>
        ),
      };
    case "hija":
      return {
        cams: [{ pos: [0, 1.9, 6.6], mira: [0, 1.2, 0] }, { pos: [0, 1.4, 4.6], mira: [0, 0.98, 0.6] }],
        el: (f, dur, toma) => {
          const n = toma ? 1 : salida((f - dur * 0.3) / 12);
          const salto = toma ? Math.abs(Math.sin(f / 7)) * 0.16 : Math.sin(Math.PI * Math.min(1, Math.max(0, (f - dur * 0.3) / 18))) * 0.8;
          return (
            <>
              <Actor p={[-1.6, 0, -0.2]} color={R.cian} gesto={n > 0.3 ? "feliz" : "normal"} gira={0.5} seed={`${seed}a`} mira={[0.8, -0.6]} brazos={n > 0.3 ? "arriba" : "abajo"} />
              <Actor p={[1.6, 0, -0.2]} color={R.rosa} gesto={n > 0.3 ? "enamorado" : "normal"} gira={-0.5} seed={`${seed}b`} mira={[-0.8, -0.6]} brazos={n > 0.3 ? "arriba" : "abajo"} />
              <Bloque p={[0, 0.28, 0.7]} t={[1.15, 0.56, 0.95]} r={0.06} color={R.violeta} />
              <Bloque p={[0, 0.28, 0.7]} t={[0.2, 0.58, 0.97]} r={0.03} color={R.oro} />
              {n > 0 && <group position={[0, 0.25 + salto, 0.7]} scale={0.62 * n}><Robot color={R.oro} gesto="feliz" bebe seed={`${seed}c`} brazos="arriba" /></group>}
            </>
          );
        },
      };
    case "red":
      return {
        cams: [{ pos: [0, 1.9, 7.3], mira: [0.1, 1.4, 0] }, { pos: [1.7, 1.8, 5.6], mira: [1.0, 1.4, 0] }],
        el: (f, dur, toma) => {
          const p = toma ? 1 : suave((f - dur * 0.35) / (dur * 0.4));
          return (
            <>
              <group position={[-1.55, 0, 0]}>
                <Bloque p={[0, 0.05, 0]} t={[2, 0.12, 1.8]} r={0.05} color="#ffffff" />
                <Bloque p={[0, 2.75, 0]} t={[2, 0.12, 1.8]} r={0.05} color="#ffffff" />
                {Array.from({ length: 6 }, (_, i) => <mesh key={i} position={[-0.9 + i * 0.36, 1.4, 0.8]} rotation={[0, 0, i > 3 ? p * (i === 4 ? 0.3 : -0.5) : 0]}><cylinderGeometry args={[0.045, 0.045, 2.6, 12]} /><meshStandardMaterial color="#ffffff" roughness={0.4} /></mesh>)}
              </group>
              <Actor p={[-1.55 + p * 1.6, 0, 0.1 + p * 1.2]} color={R.oro} gesto={p > 0.4 ? "feliz" : "duda"} seed={seed} gira={p * 0.7} mira={[0.9, 0.2]} brazos={p > 0.4 ? "senala" : "abajo"} />
              <group position={[2.05, 1.5, -0.3]} rotation={[0.35, f / 40, 0]}>
                <mesh><sphereGeometry args={[1.05, 40, 40]} /><meshStandardMaterial color="#2f7bff" roughness={0.45} /></mesh>
                {Array.from({ length: 9 }, (_, i) => <Bola key={i} p={[Math.cos(i * 2.4) * 0.88 * Math.cos(i - 4), (i - 4) * 0.2, Math.sin(i * 2.4) * 0.88 * Math.cos((i - 4) * 0.3)]} r={0.3} color={R.verde} esc={[1.2, 0.7, 1]} />)}
                <mesh rotation={[1.2, 0.3, 0]}><torusGeometry args={[1.38, 0.035, 12, 80]} /><meshStandardMaterial color="#ffffff" /></mesh>
              </group>
            </>
          );
        },
      };
    case "alerta":
      return {
        cams: [{ pos: [0, 1.8, 5.9], mira: [0, 1.35, 0] }, { pos: [0.2, 1.7, 4.0], mira: [0, 1.65, 0] }],
        contra: "#ff8a7a",
        el: (f) => (
          <>
            <Actor color={R.blanco} gesto="alerta" seed={seed} esc={1.1} brazos="abajo" mira={[Math.sin(f / 9) * 0.8, 0]} />
            {[-2, 2].map((x, i) => (
              <group key={x} position={[x, 0, -0.4]}>
                <Bloque p={[0, 0.3, 0]} t={[0.8, 0.6, 0.8]} r={0.1} color={TINTA} />
                <mesh position={[0, 0.85, 0]}><sphereGeometry args={[0.38, 28, 20, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#ffe14d" emissive="#ffd000" emissiveIntensity={0.3 + 0.9 * Math.max(0, Math.sin(f / 3 + i * 3))} /></mesh>
              </group>
            ))}
          </>
        ),
      };
    case "apagado":
      return {
        cams: [{ pos: [0, 2.0, 7.0], mira: [0, 1.1, 0] }, { pos: [-0.4, 1.7, 4.8], mira: [0, 1.2, 0.3] }],
        el: (f, dur, toma) => (
          <>
            {[-2.2, -1.1, 0, 1.1, 2.2].map((x, i) => {
              const cuando = dur * 0.12 + [0, 1, 4, 2, 3][i] * dur * 0.15;
              const off = toma ? i !== 2 || f > dur * 0.45 : f > cuando;
              return <Actor key={x} p={[x, 0, i === 2 ? 0.6 : -0.3]} esc={0.92} color={off ? "#7d7a94" : ELENCO[i]} acento={off ? "#a5a2b8" : "#fff"} gesto={off ? "dormido" : i === 2 ? "sorpresa" : "normal"} seed={`${seed}${i}`} mira={[i === 2 ? Math.sin(f / 8) : 0, 0]} />;
            })}
          </>
        ),
      };
    case "chip": {
      const pin = Array.from({ length: 28 }, (_, i) => { const l = i % 4, k = (Math.floor(i / 4) - 3) * 0.48; return { p: (l === 0 ? [k, 0, 2.02] : l === 1 ? [k, 0, -2.02] : l === 2 ? [2.02, 0, k] : [-2.02, 0, k]) as V3, h: l < 2 }; });
      return {
        cams: [{ pos: [0, 4.6, 6.6], mira: [0, 0.6, 0] }, { pos: [2.2, 2.6, 4.6], mira: [0, 0.8, 0] }],
        el: (f, dur) => (
          <group rotation={[0, 0.6 + f / 150, 0]}>
            <Sombra p={[0, -0.24, 0]} r={3.1} o={0.4} />
            <Bloque t={[3.8, 0.34, 3.8]} r={0.14} color="#2c2450" />
            {pin.map((x, i) => <Bloque key={i} p={x.p} t={x.h ? [0.2, 0.12, 0.5] : [0.5, 0.12, 0.2]} r={0.04} color={R.oro} metal={0.35} brillo={0.3} />)}
            {Array.from({ length: 16 }, (_, i) => { const l = i % 4, k = (Math.floor(i / 4) - 1.5) * 0.62; const on = (f + i * 7) % 52 < 22; const largo = 0.85; return <Bloque key={i} p={(l === 0 ? [k, 0.18, 1.35] : l === 1 ? [k, 0.18, -1.35] : l === 2 ? [1.35, 0.18, k] : [-1.35, 0.18, k]) as V3} t={l < 2 ? [0.09, 0.05, largo] : [largo, 0.05, 0.09]} r={0.02} color={on ? "#C8FF3D" : "#5a4d8f"} />; })}
            <Bloque p={[0, 0.27, 0]} t={[1.7, 0.24, 1.7]} r={0.08} color={R.cian} />
            <group rotation={[0, -0.6 - f / 150, 0]}><Robot p={[0, 0.38, 0]} esc={0.72 * salida(f / 12)} color={R.oro} gesto="feliz" seed={seed} brazos={f > dur * 0.4 ? "arriba" : "saluda"} /></group>
          </group>
        ),
      };
    }
    case "datacenter":
      return {
        cams: [{ pos: [0, 1.7, 7.6], mira: [0, 1.5, -3] }, { pos: [0.9, 1.4, 4.9], mira: [-0.2, 1.4, -1] }],
        el: (f, dur, toma) => (
          <>
            {Array.from({ length: 12 }, (_, i) => {
              const lado = i % 2 ? 1 : -1, z = 2.2 - Math.floor(i / 2) * 1.65;
              return (
                <group key={i} position={[2.05 * lado, 0, z]} rotation={[0, -0.42 * lado, 0]}>
                  <Bloque p={[0, 1.6, 0]} t={[1.35, 3.2, 1.2]} r={0.08} color={[R.violeta, "#4a3a9e"][Math.floor(i / 2) % 2]} />
                  {Array.from({ length: 7 }, (_, k) => {
                    const on = random(`${i}-${k}-${Math.floor((f + k * 5) / 7)}`) > 0.4;
                    return <group key={k}><Bloque p={[0, 0.42 + k * 0.4, 0.6]} t={[1.1, 0.27, 0.06]} r={0.02} color={TINTA} /><Bola p={[0.38, 0.42 + k * 0.4, 0.66]} r={0.055} color={on ? "#C8FF3D" : "#4d4870"} luz={on ? 0.8 : 0} /><Bola p={[0.2, 0.42 + k * 0.4, 0.66]} r={0.045} color={k % 3 ? "#3cc8f4" : "#ff6b4a"} luz={on ? 0.6 : 0} /></group>;
                  })}
                </group>
              );
            })}
            <Actor p={[Math.sin(f / 26) * 0.25, 0, toma ? 0.8 : -1 + (f / dur) * 1.6]} color={R.oro} gesto="normal" seed={seed} mira={[Math.sin(f / 13), 0.2]} brazos="saluda" />
          </>
        ),
      };
    case "neuronal": {
      const capas = [3, 5, 5, 3];
      const N = capas.map((n, c) => Array.from({ length: n }, (_, i) => [(c - 1.5) * 1.55, 1.75 + (i - (n - 1) / 2) * 0.78, 0] as V3));
      return {
        cams: [{ pos: [0, 2.0, 7.6], mira: [0, 1.72, 0] }, { pos: [2.4, 2.2, 5.4], mira: [0.4, 1.75, 0] }],
        el: (f) => (
          <group rotation={[0, Math.sin(f / 60) * 0.28, 0]}>
            {N.slice(0, -1).flatMap((capa, c) => capa.flatMap((a, i) => N[c + 1].map((b, j) => {
              const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
              const t = ((f + c * 14 + i * 5 + j * 3) % 42) / 30;
              const viva = random(`${seed}${c}${i}${j}`) > 0.55;
              return (
                <group key={`${c}${i}${j}`}>
                  <mesh position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -0.05]} rotation={[0, 0, Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2]}><cylinderGeometry args={[0.018, 0.018, d, 6]} /><meshStandardMaterial color="#ffffff" transparent opacity={0.5} /></mesh>
                  {viva && t < 1 && <Bola p={[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0.05]} r={0.075} color="#C8FF3D" luz={0.6} />}
                </group>
              );
            })))}
            {N.flat().map((p, i) => <Bola key={i} p={p} r={0.27 + 0.035 * Math.sin(f / 6 + i)} color={i < 3 ? R.oro : i > 12 ? R.rosa : [R.cian, R.violeta][i % 2]} luz={0.12} />)}
          </group>
        ),
      };
    }
    case "versus":
      return {
        cams: [{ pos: [0, 1.8, 6.2], mira: [0, 1.35, 0] }, { pos: [0, 1.7, 4.9], mira: [0, 1.5, 0] }],
        el: (f) => (
          <>
            <Actor p={[-1.15 + Math.sin(f / 5) * 0.03, 0, 0]} esc={1.12} color={R.cian} gesto="serio" gira={0.75} seed={`${seed}a`} mira={[0.5, 0]} inclina={-0.05} />
            <Actor p={[1.15 - Math.sin(f / 5) * 0.03, 0, 0]} esc={1.12} color={R.coral} gesto="serio" gira={-0.75} seed={`${seed}b`} mira={[-0.5, 0]} inclina={0.05} />
            {f % 26 < 12 && Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2, r = 0.2 + (f % 26) * 0.06; return <Bloque key={i} p={[Math.cos(a) * r, 1.75 + Math.sin(a) * r, 0.5]} t={[0.24, 0.07, 0.07]} r={0.02} rot={[0, 0, a]} color="#FFE14D" />; })}
          </>
        ),
      };
    case "contador":
    case "dinero": {
      const plata = v.visual === "dinero";
      return {
        cams: [{ pos: [0, 1.5, 6.3], mira: [0, 1.12, 0] }, { pos: [0.4, 1.4, 5.4], mira: [0, 1.12, 0] }],
        el: (f, dur) => plata ? (
          <>
            {[-2.1, -1.25, 1.25, 2.1].map((x, i) => {
              const n = Math.round([5, 9, 12, 7][i] * salida((f - i * 3) / (dur * 0.5)));
              return <group key={x} position={[x, 0, i % 3 === 0 ? 0.4 : -0.2]}><Sombra p={[0, 0, 0]} r={0.6} />{Array.from({ length: n }, (_, k) => <mesh key={k} position={[(random(`${i}${k}`) - 0.5) * 0.08, 0.08 + k * 0.155, 0]}><cylinderGeometry args={[0.38, 0.38, 0.14, 30]} /><meshStandardMaterial color={k % 2 ? "#ffc93c" : "#ffb11f"} metalness={0.25} roughness={0.35} /></mesh>)}</group>;
            })}
            <Actor p={[0, 0, 0.3]} esc={0.95} color={R.verde} gesto="sorpresa" brazos="arriba" seed={seed} />
          </>
        ) : (
          <>{[-2, -1, 0, 1, 2].map((x, i) => <Actor key={x} p={[x * 1.05, Math.max(0, Math.sin((f - i * 5) / 6)) * 0.35, Math.abs(x) * -0.2]} esc={0.8} color={ELENCO[i]} gesto="feliz" brazos="arriba" seed={`${seed}${i}`} />)}</>
        ),
      };
    }
    case "pregunta":
      return {
        cams: [{ pos: [0, 1.8, 5.6], mira: [0, 1.38, 0] }, { pos: [-0.7, 1.7, 4.2], mira: [0, 1.6, 0] }],
        el: (f) => <Actor color={R.cian} gesto="duda" esc={1.18} seed={seed} brazos="piensa" mira={[0.6, 0.9 + Math.sin(f / 20) * 0.2]} gira={0.2} />,
      };
    default:
      return null;
  }
};

/* ───────────── lo que va en HTML ───────────── */

/** Título en bloque: palabras que caen, [[acento]] en caja de color. */
const Titulo: React.FC<{ texto: string; c: Color; top: number; alto: number; max?: number; quieto?: boolean }> = ({ texto, c, top, alto, max = 170, quieto }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const trozos = texto.replace(/[«"“]\s*\[\[/g, "[[").replace(/\]\]\s*[»"”]/g, "]]").replace(/\]\]([?!.,:;]+)/g, "$1]]").split(/(\[\[[^\]]+\]\])/).filter((t) => t.trim()).flatMap((t) => (t.startsWith("[[") ? [{ w: t.slice(2, -2), on: true }] : t.trim().split(/\s+/).map((w) => ({ w, on: false }))));
  const tam = ajusta(texto, 900, alto, max, 0.5, 1.2);
  return (
    <div style={{ position: "absolute", left: 60, right: 60, top, height: alto, display: "flex", flexWrap: "wrap", alignContent: "flex-start", justifyContent: "center", columnGap: tam * 0.22, rowGap: tam * 0.08 }}>
      {trozos.map((t, i) => {
        const e = quieto ? 1 : f < i * 3 ? 0 : spring({ frame: f - i * 3, fps, config: { stiffness: 260, damping: 15, mass: 0.6 } });
        return (
          <span key={i} style={{ fontFamily: GRANDE, fontSize: tam, lineHeight: 1.1, textTransform: "uppercase", color: t.on ? c.sobre : c.tinta, background: t.on ? c.acento : undefined, padding: t.on ? `0 ${tam * 0.14}px ${tam * 0.05}px` : 0,
            transform: `translateY(${(1 - e) * -70}px) rotate(${t.on ? -1.6 : 0}deg)`, opacity: e > 0.05 ? 1 : 0, boxShadow: t.on ? "9px 11px 0 rgba(20,18,31,0.4)" : undefined, textAlign: "center" }}>{t.w}</span>
        );
      })}
    </div>
  );
};

const formato = (n: number, dec: number) => n.toLocaleString("es-CO", { minimumFractionDigits: dec, maximumFractionDigits: dec });
const Numero: React.FC<{ v: IAVisual; c: Color; dur: number; top: number; t0: number }> = ({ v, c, dur, top, t0 }) => {
  const f = useCurrentFrame() + t0;
  const p = salida((f - 2) / Math.min(40, dur * 0.5));
  const dec = (v.valor ?? 0) % 1 !== 0 ? 1 : 0;
  const final = `${v.prefijo ?? (v.visual === "dinero" ? "US$" : "")}${formato(v.valor ?? 0, dec)}`;
  const tam = Math.min(330, 960 / [...final].reduce((n, x) => n + (/\d/.test(x) ? 0.5 : /[.,]/.test(x) ? 0.26 : 0.56), 0));
  return (
    <div style={{ position: "absolute", left: 20, right: 20, top, textAlign: "center" }}>
      <div style={{ fontFamily: GRANDE, fontSize: tam, lineHeight: 1.05, color: c.tinta, whiteSpace: "nowrap", letterSpacing: -2 }}>{v.prefijo ?? (v.visual === "dinero" ? "US$" : "")}{formato((v.valor ?? 0) * p, dec)}</div>
      {v.sufijo && <div style={{ marginTop: 6 }}><Pegatina fondo={c.acento} tinta={c.sobre} tam={76} rot={-1.5} desde={8 - t0}>{v.sufijo}</Pegatina></div>}
    </div>
  );
};

/** Ventana de código o terminal que se escribe sola. */
const Ventana: React.FC<{ lineas: string[]; dur: number; titulo?: string; top: number; t0: number }> = ({ lineas, dur, titulo, top, t0 }) => {
  const f = useCurrentFrame() + t0;
  const e = useResorte(-t0, 170, 15);
  const total = lineas.join("").length;
  const vel = Math.max(1.4, total / Math.max(10, dur * 0.55));
  let resto = Math.max(0, f - 5) * vel;
  const largo = Math.max(...lineas.map((l) => l.length), 10);
  const tam = Math.min(50, 850 / (largo * 0.605));
  const color = (l: string) => (/FAIL|\bNO\b|✗|ERROR|CR[IÍ]TIC/i.test(l) ? "#ff6b6b" : /\bOK\b|PASS|✓|\bS[IÍ]\b/i.test(l) ? "#7dffa8" : /^\s*(#|\/\/)/.test(l) ? "#9a94bd" : /^\s*[$→>]/.test(l) ? "#C8FF3D" : "#ffffff");
  return (
    <div style={{ position: "absolute", left: 60, right: 60, top, background: "#14121F", border: "10px solid #fff", boxShadow: "18px 20px 0 rgba(20,18,31,0.75)", transform: `translateY(${(1 - e) * 240}px) rotate(-1deg)` }}>
      <div style={{ background: "#fff", height: 62, display: "flex", alignItems: "center", gap: 14, padding: "0 20px" }}>
        {["#FF5A3C", "#FFC93C", "#38D996"].map((x) => <div key={x} style={{ width: 24, height: 24, borderRadius: 12, background: x }} />)}
        {titulo && <div style={{ marginLeft: 12, fontFamily: MONO, fontSize: 28, color: TINTA }}>{titulo}</div>}
      </div>
      <div style={{ padding: "30px 34px 40px", fontFamily: MONO, fontWeight: 500, fontSize: tam, lineHeight: 1.62 }}>
        {lineas.map((l, i) => {
          const n = Math.max(0, Math.min(l.length, Math.floor(resto)));
          resto -= l.length;
          return <div key={i} style={{ color: color(l), whiteSpace: "pre", minHeight: "1.62em" }}>{l.slice(0, n)}{n > 0 && n < l.length && <span style={{ background: "#C8FF3D", color: "#C8FF3D" }}>_</span>}</div>;
        })}
      </div>
    </div>
  );
};

/** Celular con el chat en grande. */
const Celular: React.FC<{ lineas: string[]; dur: number; t0: number }> = ({ lineas, dur, t0 }) => {
  const f = useCurrentFrame() + t0;
  const { fps } = useVideoConfig();
  const e = useResorte(-t0, 140, 15);
  const cada = Math.max(12, Math.floor((dur * 0.68) / lineas.length));
  return (
    <div style={{ position: "absolute", left: 70, top: 326, perspective: 1900 }}>
      <div style={{ width: 720, height: 880, background: "#fff", border: "16px solid #14121F", borderRadius: 66, overflow: "hidden", boxShadow: "22px 26px 0 rgba(20,18,31,0.6)", transform: `translateY(${(1 - e) * 500}px) rotateY(${12 - 5 * e + Math.sin(f / 40) * 2}deg) rotate(-2deg)`, padding: "76px 30px 30px", display: "flex", flexDirection: "column", gap: 22, position: "relative" }}>
        <div style={{ position: "absolute", left: 250, top: 20, width: 190, height: 34, borderRadius: 20, background: "#14121F" }} />
        {lineas.map((l, i) => {
          const ia = /^IA:/i.test(l);
          const s = f < 5 + i * cada ? 0 : spring({ frame: f - 5 - i * cada, fps, config: { stiffness: 230, damping: 15, mass: 0.6 } });
          const escribe = ia && f >= 5 + (i - 0.55) * cada && s === 0;
          if (escribe) return <div key={i} style={{ alignSelf: "flex-start", background: "#ECE8FB", borderRadius: 34, padding: "18px 34px", display: "flex", gap: 10 }}>{[0, 1, 2].map((k) => <div key={k} style={{ width: 18, height: 18, borderRadius: 9, background: "#6B3DF5", transform: `translateY(${Math.sin(f / 2.6 + k) * 6}px)` }} />)}</div>;
          if (s === 0) return null;
          return <div key={i} style={{ alignSelf: ia ? "flex-start" : "flex-end", maxWidth: "86%", background: ia ? "#6B3DF5" : "#C8FF3D", color: ia ? "#fff" : TINTA, fontFamily: "Inter, sans-serif", fontWeight: 800, fontSize: 43, lineHeight: 1.2, padding: "20px 30px 24px", borderRadius: ia ? "38px 38px 38px 8px" : "38px 38px 8px 38px", transform: `scale(${0.6 + 0.4 * s})`, transformOrigin: ia ? "0% 100%" : "100% 100%" }}>{l.replace(/^(IA|U):\s*/i, "")}</div>;
        })}
      </div>
    </div>
  );
};

const BarrasIA: React.FC<{ items: { k: string; v?: number }[]; sufijo?: string; c: Color; dur: number; t0: number }> = ({ items, sufijo, c, dur, t0 }) => {
  const f = useCurrentFrame() + t0;
  const max = Math.max(...items.map((x) => x.v ?? 0), 0.0001);
  const alto = items.length > 4 ? 84 : items.length > 3 ? 104 : 130;
  return (
    <div style={{ position: "absolute", left: 70, right: 70, top: 470, height: 720, display: "flex", flexDirection: "column", justifyContent: "center", gap: items.length > 3 ? 22 : 34 }}>
      {items.map((x, i) => {
        const p = salida((f - 3 - i * 6) / Math.min(26, dur * 0.4));
        const dec = (x.v ?? 0) % 1 !== 0 ? 1 : 0;
        const gana = (x.v ?? 0) === max;
        return (
          <div key={i} style={{ opacity: Math.min(1, p * 5) }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontFamily: GRANDE, fontSize: 58, lineHeight: 1.2, color: c.tinta, textTransform: "uppercase" }}><span>{x.k}</span><span style={{ fontSize: gana ? 84 : 58 }}>{formato((x.v ?? 0) * p, dec)}{sufijo ?? ""}</span></div>
            <div style={{ width: `${Math.max(3, ((x.v ?? 0) / max) * 100) * p}%`, height: alto, background: gana ? c.acento : c.tinta, boxShadow: "12px 14px 0 rgba(20,18,31,0.3)" }} />
          </div>
        );
      })}
    </div>
  );
};

/** Hoja de noticia con el titular subrayado. */
const Hoja: React.FC<{ texto: string; chip?: string; pie?: string; cita?: boolean; t0: number }> = ({ texto, chip, pie, cita, t0 }) => {
  const f = useCurrentFrame() + t0;
  const e = useResorte(-t0, 160, 15);
  const linea = salida((f - 10) / 16) * 100;
  return (
    <div style={{ position: "absolute", left: 70, right: 70, top: 350, background: "#fff", padding: "46px 52px 56px", boxShadow: "18px 20px 0 rgba(20,18,31,0.8)", transform: `translateY(${(1 - e) * 340}px) rotate(${-1.5 - (1 - e) * 8}deg)` }}>
      {cita ? <div style={{ fontFamily: GRANDE, fontSize: 210, lineHeight: 0.75, height: 112, color: "#6B3DF5" }}>“</div>
        : <div style={{ display: "flex", justifyContent: "space-between", borderBottom: `6px solid ${TINTA}`, paddingBottom: 14, marginBottom: 26, fontFamily: MONO, fontSize: 30, color: TINTA, textTransform: "uppercase" }}><span>{chip ?? "Última hora"}</span><span>●</span></div>}
      <div style={{ fontFamily: GRANDE, fontSize: ajusta(texto, 820, 430, cita ? 112 : 168, 0.49, 1.2), lineHeight: 1.17, color: TINTA, textTransform: "uppercase" }}>
        {texto.split(/(\[\[[^\]]+\]\])/).filter(Boolean).map((t, i) => (t.startsWith("[[") ? <span key={i} style={{ backgroundImage: "linear-gradient(#C8FF3D,#C8FF3D)", backgroundRepeat: "no-repeat", backgroundSize: `${linea}% 62%`, backgroundPosition: "0 70%", boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" }}>{t.slice(2, -2)}</span> : <React.Fragment key={i}>{t}</React.Fragment>))}
      </div>
      {pie && <div style={{ marginTop: 30, fontFamily: MONO, fontWeight: 500, fontSize: 34, color: "#5d5878" }}>— {pie}</div>}
    </div>
  );
};

const NombresVersus: React.FC<{ items: { k: string }[]; t0: number }> = ({ items, t0 }) => {
  const a = useResorte(2 - t0, 210, 14), b = useResorte(6 - t0, 210, 14);
  return (
    <>
      {items.slice(0, 2).map((x, i) => (
        <div key={i} style={{ position: "absolute", top: 1050, left: i ? 556 : 36, width: 488, textAlign: "center", transform: `translateX(${(1 - (i ? b : a)) * (i ? 600 : -600)}px) rotate(${i ? 1.5 : -1.5}deg)` }}>
          <div style={{ display: "inline-block", background: i ? "#FF6B4A" : "#3CC8F4", color: i ? "#fff" : TINTA, border: "8px solid #fff", boxShadow: "10px 12px 0 rgba(20,18,31,0.6)", fontFamily: GRANDE, fontSize: Math.min(88, Math.max(50, 400 / (x.k.length * 0.47))), lineHeight: 1.1, padding: "10px 24px 16px", textTransform: "uppercase" }}>{x.k}</div>
        </div>
      ))}
      <div style={{ position: "absolute", left: 455, top: 560, width: 170, height: 170, borderRadius: 90, background: "#FFE14D", border: "12px solid #fff", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: GRANDE, fontSize: 92, color: TINTA, transform: `rotate(-8deg) scale(${a})`, boxShadow: "8px 10px 0 rgba(20,18,31,0.5)" }}>VS</div>
    </>
  );
};

/* ───────────── una escena: plano general → acercamiento ───────────── */

const colorDe = (v: IAVisual, idx: number, seed: string): Color => {
  if (v.visual === "alerta") return ALARMA;
  if (v.visual === "apagado") return NOCHE;
  if (v.visual === "dinero") return LIMA;
  if (v.visual === "datacenter") return NOCHE;
  if (v.visual === "titular" || v.visual === "cita") return [VIOLETA, CIELO, CORAL][Math.floor(random(seed) * 3)];
  if (v.visual === "boda") return VIOLETA;
  return RUEDA[idx % RUEDA.length];
};

export const EscenaIA2: React.FC<{ v: IAVisual; dur: number; idx: number; seed: string; c: Color; efectos?: boolean }> = ({ v, dur, seed, c, efectos }) => {
  const { fps } = useVideoConfig();
  // De una a tres tomas según lo que dure: general → acercamiento con el dato → contraplano. Nunca más de ~4 s sin un corte.
  const n = dur > 7.4 * fps ? 3 : dur > 3.6 * fps ? 2 : 1;
  const cortes = Array.from({ length: n }, (_, i) => Math.round((dur * i) / n));
  return (
    <AbsoluteFill>
      {cortes.map((d, i) => {
        const largo = (cortes[i + 1] ?? dur) - d;
        return (
          <Sequence key={i} from={d} durationInFrames={i < n - 1 ? largo : undefined}>
            <TomaIA v={v} dur={largo} seed={seed} c={c} toma={i as 0 | 1 | 2} unica={n === 1} t0={d} total={dur} />
            {i > 0 && <Sfx n="swish" v={0.22} on={efectos} />}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

const TomaIA: React.FC<{ v: IAVisual; dur: number; seed: string; c: Color; toma: 0 | 1 | 2; unica: boolean; t0: number; total: number }> = ({ v, dur, seed, c, toma, unica, t0, total }) => {
  const f = useCurrentFrame();
  const t = escena3D(v, seed);
  const zoom = 1 + 0.05 * salida(f / dur);
  const conTitulo = Boolean(v.titulo) && (toma === 0 || unica) && !["titular", "cita"].includes(v.visual);
  const palabra = limpio(v.titulo ?? v.chip ?? "").split(/\s+/).sort((a, b) => b.length - a.length)[0];
  const rayos = v.visual === "alerta" || v.visual === "versus" || (v.visual === "boda" && toma > 0);
  const lineas = v.lineas ?? [];
  const malo = lineas.some((l) => /FAIL|\bNO\b|ERROR|CR[IÍ]TIC/i.test(l));
  const numero = v.visual === "contador" || v.visual === "dinero";
  const ventana = v.visual === "pruebas" || v.visual === "codigo";
  // El título ocupa de 330 a ~620; el escenario arranca debajo (o arriba, si no hay título)
  const top = conTitulo ? 560 : numero ? (v.sufijo && v.etiqueta ? 790 : 700) : 300;
  const alto = (t && !numero ? 1330 : 1300) - top;
  const etiqueta = v.etiqueta && v.visual !== "cita" && (unica || toma > 0 || !v.titulo) ? v.etiqueta : null;
  const cam = t && (toma === 2 ? contraplano(t.cams[1]) : t.cams[toma]);
  return (
    <AbsoluteFill>
      <Fondo c={c} seed={`${seed}${toma}`} palabra={t || ventana ? undefined : palabra} rayos={rayos} />
      {(t || ventana || v.visual === "chat") && <Piso y={numero ? 1170 : 1120} />}
      <AbsoluteFill style={{ transform: `scale(${toma ? zoom : 1})`, transformOrigin: "50% 42%" }}>
        {v.visual === "pregunta" && <div style={{ position: "absolute", left: 0, right: 0, top: 250, textAlign: "center", fontFamily: GRANDE, fontSize: 1000, lineHeight: 1, color: c.acento, opacity: 0.55, transform: `rotate(${Math.sin(f / 22) * 5}deg)` }}>?</div>}
        {t && cam && <Escenario cam={cam} dur={dur} top={top} alto={alto} bajo={toma && !numero && v.visual !== "chip" && v.visual !== "neuronal" ? H - top - alto : 0} contra={t.contra}>{t.el(toma > 1 ? f + t0 : f, dur, toma)}</Escenario>}
        {numero && v.valor !== undefined && <Numero v={v} c={c} dur={total} t0={t0} top={conTitulo ? 520 : 320} />}
        {ventana && lineas.length > 0 && (
          <>
            <Ventana lineas={lineas} dur={total} t0={t0} titulo={v.chip?.toLowerCase()} top={conTitulo ? 590 : 350} />
            <Asomado left={530} top={lineas.length < 5 ? 780 : 850} tam={530} dur={dur} t0={t0} color={v.visual === "codigo" ? R.oro : malo ? R.coral : R.verde} gesto={malo ? "sorpresa" : toma ? "feliz" : "normal"} brazos={v.visual === "codigo" ? "teclea" : malo ? "arriba" : "senala"} seed={seed} mira={[-0.9, 0.6]} />
          </>
        )}
        {v.visual === "chat" && lineas.length > 0 && <><Celular lineas={lineas} dur={total} t0={t0} /><Asomado left={590} top={800} tam={520} dur={dur} t0={t0} color={R.violeta} gesto="feliz" brazos="saluda" seed={seed} mira={[-0.9, 0.3]} /></>}
        {v.visual === "barras" && v.items?.length ? <BarrasIA items={v.items} sufijo={v.sufijo} c={c} dur={total} t0={t0} /> : null}
        {v.visual === "versus" && v.items?.length ? <NombresVersus items={v.items} t0={t0} /> : null}
        {v.visual === "titular" && v.titulo && <><Hoja texto={v.titulo} chip={v.chip} t0={t0} /><Asomado left={240} top={760} tam={600} dur={dur} t0={t0} color={R.cian} gesto={toma ? "sorpresa" : "normal"} brazos="arriba" seed={seed} mira={[0, 1]} gira={0} /></>}
        {v.visual === "cita" && v.cita && <><Hoja texto={v.cita} pie={v.etiqueta} cita t0={t0} /><Asomado left={570} top={830} tam={500} dur={dur} t0={t0} color={R.oro} gesto="serio" brazos="piensa" seed={seed} mira={[-0.7, 0.8]} /></>}
        {v.visual === "alerta" && lineas.length > 0 && (unica || toma > 0) && (
          <div style={{ position: "absolute", left: 60, right: 60, top: 830, display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
            {lineas.slice(0, 4).map((l, i) => <Pegatina key={i} fondo={i % 2 ? TINTA : "#fff"} tinta={i % 2 ? "#fff" : "#E8192C"} tam={l.length > 26 ? 48 : 60} rot={i % 2 ? 1.5 : -1.5} desde={3 + i * Math.min(12, Math.round(dur / (lineas.length + 1)))}>{l.replace(/^⚠\s*/, "")}</Pegatina>)}
          </div>
        )}
        {conTitulo && <Titulo texto={v.titulo!} c={c} top={330} alto={numero ? 180 : 250} max={numero ? 100 : 150} />}
        {etiqueta && !(v.visual === "alerta" && lineas.length > 0) && v.visual !== "versus" && (
          <div style={{ position: "absolute", left: 40, right: 40, top: numero ? (conTitulo ? 860 : v.sufijo ? 800 : 700) : ventana ? 1130 : 1120, textAlign: ventana ? "left" : "center", paddingLeft: ventana ? 20 : 0 }}>
            <Pegatina fondo={numero ? TINTA : c.acento} tinta={numero ? "#fff" : c.sobre} tam={etiqueta.length > 30 ? 42 : 54} rot={-1.5} desde={7}>{etiqueta}</Pegatina>
          </div>
        )}
        {etiqueta && v.visual === "versus" && <div style={{ position: "absolute", left: 40, right: 40, top: 330, textAlign: "center" }}><Pegatina fondo={c.acento} tinta={c.sobre} tam={54} desde={7}>{etiqueta}</Pegatina></div>}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ───────────── arranque, encabezado y cierre ───────────── */

/** Cuadro 0: el titular gigante y el robot reaccionando. Con cara, es la mitad de arriba. */
const ArranqueIA: React.FC<{ g: Guion; dur: number; caja?: number }> = ({ g, dur, caja = H }) => {
  const f = useCurrentFrame();
  const texto = g.portada?.texto ?? g.escenas[0].titulo ?? g.escenas[0].ia?.titulo ?? g.tema;
  const partida = caja < H;
  const c = VIOLETA;
  const e = interpolate(f, [0, 5, 9], [0.95, 1.03, 1], clamp);
  const dato = g.portada?.dato;
  // Si el gancho tiene su escena 3D (una boda, un robot que se escapa), esa es la portada; si no, los dos presentadores
  const v0 = g.escenas[0].ia;
  const propia = v0 && !["chip", "neuronal", "datacenter", "contador"].includes(v0.visual) ? escena3D(v0, `arr${g.id}`) : null;
  return (
    <AbsoluteFill style={{ height: caja, overflow: "hidden" }}>
      <Fondo c={c} seed={`arr${g.id}`} rayos />
      {!partida && <Piso y={1330} />}
      <Escenario cam={propia ? { pos: [propia.cams[0].pos[0], propia.cams[0].pos[1], propia.cams[0].pos[2] * (partida ? 0.96 : 0.82)], mira: propia.cams[0].mira } : { pos: [0, 1.6, partida ? 5.2 : 5.0], mira: [0, partida ? 1.36 : 1.4, 0] }} dur={dur} top={partida ? 462 : 850} alto={partida ? 488 : 700} vaiven={0.6} contra={propia?.contra}>
        {propia ? propia.el(f + 70, 60, 0) : (
          <>
            <Robot p={[-1.15, 0, 0]} color={R.cian} gesto="sorpresa" brazos="arriba" gira={0.3} seed="a" mira={[0.6, 0.8]} />
            <Robot p={[1.15, 0, 0]} color={R.oro} gesto="duda" brazos="piensa" gira={-0.3} seed="b" mira={[-0.6, 0.8]} />
          </>
        )}
      </Escenario>
      <div style={{ position: "absolute", inset: 0, transform: `scale(${e})`, transformOrigin: "50% 30%" }}>
        <div style={{ position: "absolute", top: partida ? 120 : 216, left: 0, right: 0, textAlign: "center" }}><Pegatina fondo={TINTA} tinta="#fff" tam={42} rot={-1} quieta>{g.portada?.serie ?? "IA explicada"}</Pegatina></div>
        <Titulo texto={texto} c={c} top={partida ? 212 : 330} alto={partida ? 330 : 520} max={partida ? 150 : 210} quieto />
        {dato && !partida && <div style={{ position: "absolute", left: 0, right: 0, top: 1500, textAlign: "center" }}><Pegatina fondo="#FF5A3C" tinta="#fff" tam={60} desde={6} quieta={f === 0}>{dato}</Pegatina></div>}
      </div>
    </AbsoluteFill>
  );
};

/** Punto medio: el mismo titular gigante, pero encima de la escena de cine del gancho (que ya se está moviendo). */
const TituloCine: React.FC<{ g: Guion; dur: number }> = ({ g, dur }) => {
  const f = useCurrentFrame();
  const e = interpolate(f, [0, 5, 9], [0.97, 1.02, 1], clamp), o = interpolate(f, [dur - 5, dur], [1, 0], clamp);
  const top = g.escenas[0].cine?.cartel?.top ?? 350, abajo = top > 700; // que no tape lo que importa de la escena: arriba, o debajo de la cara del robot
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <AbsoluteFill style={{ background: abajo ? "linear-gradient(0deg, rgba(10,8,20,.80) 0%, rgba(10,8,20,.62) 42%, rgba(10,8,20,0) 62%)" : "linear-gradient(180deg, rgba(10,8,20,.72) 0%, rgba(10,8,20,.55) 34%, rgba(10,8,20,0) 58%)" }} />
      <div style={{ position: "absolute", inset: 0, transform: `scale(${e})`, transformOrigin: abajo ? "50% 60%" : "50% 24%" }}>
        <div style={{ position: "absolute", top: top - 100, left: 0, right: 0, textAlign: "center" }}><Pegatina fondo="#C8FF3D" tinta={TINTA} tam={42} rot={-1} quieta>{g.portada?.serie ?? "IA explicada"}</Pegatina></div>
        <Titulo texto={g.portada?.texto ?? g.escenas[0].titulo ?? g.tema} c={VIOLETA} top={top} alto={430} max={175} quieto />
      </div>
    </AbsoluteFill>
  );
};

const EncabezadoIA: React.FC<{ inicio: number; fin: number; cortes: number[]; chips: (string | undefined)[]; serie: string }> = ({ inicio, fin, cortes, chips, serie }) => {
  const f = useCurrentFrame();
  if (f < inicio || f >= fin) return null;
  const k = Math.max(0, cortes.filter((x) => f >= x).length - 1);
  // El chip se queda hasta que otra escena traiga uno nuevo: dice en qué parte del tema vamos
  let chip = "";
  for (let i = 0; i <= k; i++) if (chips[i]) chip = chips[i]!;
  const p = (f - inicio) / Math.max(1, fin - inicio);
  return (
    <div style={{ position: "absolute", left: 60, right: 60, top: 196 }}>
      <div style={{ height: 20, background: "rgba(255,255,255,0.5)", border: `4px solid ${TINTA}`, position: "relative" }}>
        <div style={{ width: `${p * 100}%`, height: "100%", background: "#C8FF3D" }} />
        <div style={{ position: "absolute", left: `calc(${p * 100}% - 24px)`, top: -18, width: 48, height: 42, borderRadius: 14, background: "#3CC8F4", border: `4px solid ${TINTA}`, display: "flex", alignItems: "center", justifyContent: "center", gap: 7 }}><div style={{ width: 8, height: f % 97 < 3 ? 2 : 11, borderRadius: 4, background: TINTA }} /><div style={{ width: 8, height: f % 97 < 3 ? 2 : 11, borderRadius: 4, background: TINTA }} /></div>
      </div>
      <div style={{ display: "flex", marginTop: 16 }}>
        <div style={{ background: "#C8FF3D", color: TINTA, fontFamily: GRANDE, fontSize: 40, lineHeight: 1.1, padding: "6px 18px 9px", border: `4px solid ${TINTA}`, textTransform: "uppercase", whiteSpace: "nowrap" }}>{serie}</div>
        {chip && <div style={{ background: TINTA, color: "#fff", fontFamily: "Oswald, sans-serif", fontWeight: 700, fontSize: 34, padding: "9px 18px", whiteSpace: "nowrap", textTransform: "uppercase" }}>{chip}</div>}
      </div>
    </div>
  );
};

/** Última escena: la pregunta en grande, el robot mirando a cámara y el botón. */
const CierreIA: React.FC<{ g: Guion; dur: number; usuario: string | null; efectos?: boolean }> = ({ g, dur, usuario, efectos }) => {
  const e = useResorte(1, 200, 14);
  const pregunta = limpio(g.pregunta_principal);
  return (
    <AbsoluteFill>
      <Fondo c={VIOLETA} seed={`fin${g.id}`} rayos />
      <div style={{ position: "absolute", left: 60, right: 60, top: 226, height: 470, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ fontFamily: GRANDE, fontSize: ajusta(pregunta, 920, 460, 150, 0.48, 1.14), lineHeight: 1.12, color: "#fff", textTransform: "uppercase", textAlign: "center", textWrap: "balance", textShadow: "0 9px 0 rgba(20,18,31,0.6)", transform: `scale(${0.7 + 0.3 * e}) rotate(-1.4deg)` }}><Entero t={pregunta} /></div>
      </div>
      <Piso y={1080} />
      <Escenario cam={{ pos: [0, 1.6, 4.7], mira: [0, 1.22, 0] }} dur={dur} top={650} alto={600} vaiven={0.5}>
        <Robot color={R.cian} gesto="feliz" brazos="saluda" seed="fin" />
      </Escenario>
      {usuario && <div style={{ position: "absolute", left: 0, right: 0, top: 1250 }}><BotonSeguir usuario={usuario} desde={Math.max(10, Math.round(dur * 0.35))} efectos={efectos} /></div>}
    </AbsoluteFill>
  );
};

/* ───────────── montaje ───────────── */

const VACIAS = new Set("de del la las el los lo en y e o u a al un una unos unas por con que se su sus es le mi tu no más menos".split(" "));

export const IAVideo: React.FC<VideoProps> = ({ guion: g, timing, audio, musica, efectos, usuario, apertura, cierre, cine }) => {
  const { fps, durationInFrames: total } = useVideoConfig();
  const nA = apertura ? Math.round(apertura.duracion * fps) : 0;
  const nC = cierre ? Math.round(cierre.duracion * fps) : 0;
  return (
    <AbsoluteFill style={{ background: TINTA }}>
      {apertura && (
        <Sequence durationInFrames={nA}>
          <CaraPartida src={apertura.src} texto={apertura.texto} dur={nA} color="#C8FF3D"><ArranqueIA g={g} dur={nA} caja={PANEL} /></CaraPartida>
          <Sfx n="impacto" v={0.35} on={efectos} />
        </Sequence>
      )}
      <Sequence from={nA} durationInFrames={total - nA - nC}>
        <CuerpoIA g={g} timing={timing} audio={audio} musica={musica} efectos={efectos} usuario={usuario ?? null} total={total - nA - nC} conCara={nA > 0} cine={cine} />
      </Sequence>
      {cierre && (
        <Sequence from={total - nC} durationInFrames={nC}>
          <CaraPartida src={cierre.src} texto={cierre.texto} dur={nC} color="#C8FF3D">
            <AbsoluteFill style={{ height: PANEL, overflow: "hidden" }}>
              <Fondo c={LIMA} seed="fin" />
              <Titulo texto={g.pregunta_principal} c={LIMA} top={250} alto={560} max={150} quieto />
            </AbsoluteFill>
          </CaraPartida>
        </Sequence>
      )}
    </AbsoluteFill>
  );
};

const CuerpoIA: React.FC<{ g: Guion; timing: Timing; audio: string | null; musica: string | null; efectos?: boolean; usuario: string | null; total: number; conCara: boolean; cine?: boolean }> = ({ g, timing, audio, musica, efectos, usuario, total, conCara, cine }) => {
  const { fps } = useVideoConfig();
  const n = g.escenas.length;
  // Punto medio (John, 23-dic): escenas de cine en el gancho y la respuesta; solo si están todas sus tomas, si no, la pieza 3D de siempre
  const segsCine = React.useMemo(() => (cine ? segmentosImpacto(g, timing, fps, total, conCara) : []), [cine, g, timing, fps, total, conCara]);
  const dCine = useDatos(segsCine.map((s) => s.toma.id));
  const cines = React.useMemo(() => (dCine ? segsCine.filter((s) => segsCine.every((q) => q.esc !== s.esc || dCine.dur[q.toma.id])) : []), [segsCine, dCine]);
  const enCine = React.useMemo(() => new Set(cines.map((s) => s.esc)), [cines]);
  const baja = React.useMemo(() => bajoVoz(timing.palabras, fps), [timing, fps]);
  const ini = React.useMemo(() => timing.escenas.map((e, i) => (i === 0 ? 0 : Math.max(0, Math.round(e.inicio * fps) - 3))), [timing, fps]);
  const fin = (i: number) => (i < n - 1 ? ini[i + 1] : total);
  const destacar = React.useMemo(() => new Set(g.escenas.flatMap((e) => e.destacar.flatMap((d) => d.split(/\s+/).map(norm))).filter((w) => /[\p{L}\d]/u.test(w) && !VACIAS.has(w))), [g]);
  const volumen = React.useMemo(() => volumenMusica(timing.palabras, fps, total, 0.15), [timing.palabras, fps, total]);
  const colores = React.useMemo(() => {
    const out: Color[] = [];
    let k = Math.floor(random(`rueda-${g.id}`) * RUEDA.length);
    g.escenas.forEach((e, i) => {
      let c = colorDe(e.ia!, k++, `${g.id}${i}`);
      if (out[i - 1]?.fondo === c.fondo) c = RUEDA[k++ % RUEDA.length];
      if (out[i - 1]?.fondo === c.fondo) c = RUEDA[k++ % RUEDA.length];
      out.push(c);
    });
    return out;
  }, [g]);
  // Sin cara, el cuadro 0 es la portada; con cara ya se vio en la pantalla partida
  const portada = conCara ? 0 : Math.min(Math.round(1.3 * fps), Math.round(fin(0) * 0.45));
  const portadaCine = Math.min(Math.round(1.9 * fps), Math.round(fin(0) * 0.5));
  const T = 7;
  if (!dCine) return <AbsoluteFill style={{ background: TINTA }} />;
  return (
    <AbsoluteFill style={{ background: TINTA }}>
      {audio && <Audio src={src(audio)} />}
      {musica && <Audio src={src(musica)} loop volume={(f) => volumen(f) * (GANANCIA[musica] ?? 1)} />}
      {g.escenas.map((e: Escena, i) => {
        if (enCine.has(i)) {
          const suyas = cines.filter((s) => s.esc === i);
          return (
            <React.Fragment key={i}>
              {suyas.map((s, j) => (
                <Sequence key={j} from={s.from} durationInFrames={s.dur + (j === suyas.length - 1 ? T : 0)}>
                  <Plano s={s} k={j} segs={suyas} sig={suyas[j + 1]} d={dCine} g={g} timing={timing} />
                  <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,.40) 0%, rgba(0,0,0,0) 26%, rgba(0,0,0,0) 56%, rgba(0,0,0,.42) 76%, rgba(0,0,0,.52) 100%)" }} />
                  <Grano />
                </Sequence>
              ))}
            </React.Fragment>
          );
        }
        const from = i === 0 ? portada : ini[i];
        const dur = fin(i) - from;
        const ultima = i === n - 1;
        return (
          <Sequence key={i} from={from} durationInFrames={dur + (ultima ? 0 : T)}>
            <Entrada tipo={i === 0 ? 0 : 1 + (i % 3)} color={colores[i].acento}>
              {ultima ? <CierreIA g={g} dur={dur} usuario={usuario} efectos={efectos} /> : e.ia ? <EscenaIA2 v={i === 0 && e.titulo && !e.ia.titulo ? { ...e.ia, titulo: e.titulo } : e.ia} dur={dur} idx={i} seed={`${g.id}-${i}`} c={colores[i]} efectos={efectos} /> : null}
            </Entrada>
            {i > 0 && <Sfx n={i % 3 === 1 ? "whoosh" : "swish"} v={i % 3 === 1 ? 0.13 : 0.3} on={efectos} />}
            {(e.ia?.visual === "contador" || e.ia?.visual === "dinero" || e.ia?.visual === "versus" || e.ia?.visual === "alerta") && <Sfx n="impacto" v={0.4} on={efectos} desde={3} />}
          </Sequence>
        );
      })}
      {efectos ? cines.flatMap((s, i) => (s.toma.sonidos ?? []).map((x, k) => <Son key={`${i}-${k}`} n={x.n} v={x.v} baja={baja} cuida en={s.from + momento(x.en, timing.palabras.filter((p) => p.inicio >= s.from / fps - 0.2 && p.inicio < (s.from + s.dur) / fps), s.from / fps) * fps} />)) : null}
      {portada > 0 && !enCine.has(0) && <Sequence durationInFrames={portada}><ArranqueIA g={g} dur={portada} /><Sfx n="impacto" v={0.45} on={efectos} /></Sequence>}
      {portada > 0 && enCine.has(0) && <Sequence durationInFrames={portadaCine}><TituloCine g={g} dur={portadaCine} /><Sfx n="impacto" v={0.45} on={efectos} /></Sequence>}
      <EncabezadoIA inicio={enCine.has(0) && portada > 0 ? portadaCine : portada} fin={ini[n - 1]} cortes={ini} chips={g.escenas.map((e) => e.ia?.chip)} serie={g.portada?.serie ?? "IA explicada"} />
      <Subtitulos palabras={timing.palabras} destacar={destacar} mudo={[[0, enCine.has(0) && portada > 0 ? portadaCine : portada], [ini[n - 1], total]]} colorClave="#6B3DF5" colorCifra="#C8FF3D" top={1300} />
    </AbsoluteFill>
  );
};

const Entrada: React.FC<{ tipo: number; color: string; children: React.ReactNode }> = ({ tipo, color, children }) => {
  const p = useCurrentFrame() / 7;
  if (tipo === 0 || p >= 1) return <AbsoluteFill>{children}</AbsoluteFill>;
  if (tipo === 1) return <AbsoluteFill style={{ transform: `translateX(${(1 - suave(p)) * W}px)` }}>{children}</AbsoluteFill>;
  if (tipo === 2) {
    const r = 1400 * suave(p);
    return <><AbsoluteFill style={{ background: color, clipPath: `circle(${r + 130}px at 50% 42%)` }} /><AbsoluteFill style={{ clipPath: `circle(${r}px at 50% 42%)` }}>{children}</AbsoluteFill></>;
  }
  return <AbsoluteFill style={{ transform: `translateY(${(1 - suave(p)) * H}px)` }}>{children}</AbsoluteFill>;
};
