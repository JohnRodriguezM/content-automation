/**
 * El elenco de los videos de IA (22-dic): robots propios del canal, hechos con primitivas de Three.js, sin luces de neón
 * ni postproceso. Cada uno tiene color, gesto y mirada, y se mueve solo (respira, parpadea, mira). Son los que "actúan" la
 * noticia: se mandan mensajes, chocan, se apagan, se escapan. Todo sale del cuadro: el render es determinista.
 */
import React from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { random, useCurrentFrame } from "remotion";

export type V3 = [number, number, number];
export type Gesto = "normal" | "feliz" | "alerta" | "dormido" | "duda" | "enamorado" | "sorpresa" | "serio";

const cache = new Map<string, THREE.BufferGeometry>();
const caja = (w: number, h: number, d: number, r: number, seg = 5) => {
  const k = [w, h, d, r].join();
  if (!cache.has(k)) cache.set(k, new RoundedBoxGeometry(w, h, d, seg, r));
  return cache.get(k)!;
};
/** Bloque redondeado (mate, como de arcilla). */
export const Bloque: React.FC<{ p?: V3; t: V3; r?: number; color: string; rot?: V3; brillo?: number; metal?: number; opacidad?: number }> = ({ p = [0, 0, 0], t, r = 0.12, color, rot = [0, 0, 0], brillo = 0.45, metal = 0.05, opacidad = 1 }) => (
  <mesh position={p} rotation={rot} geometry={caja(t[0], t[1], t[2], Math.min(r, Math.min(...t) / 2 - 0.001))}>
    <meshStandardMaterial color={color} roughness={brillo} metalness={metal} transparent={opacidad < 1} opacity={opacidad} />
  </mesh>
);
export const Bola: React.FC<{ p?: V3; r: number; color: string; luz?: number; esc?: V3 }> = ({ p = [0, 0, 0], r, color, luz = 0, esc = [1, 1, 1] }) => (
  <mesh position={p} scale={esc}>
    <sphereGeometry args={[r, 28, 28]} />
    <meshStandardMaterial color={color} roughness={0.4} emissive={color} emissiveIntensity={luz} />
  </mesh>
);

/** Ojos y boca como formas planas sobre la pantalla de la cara. */
const forma = (() => {
  const c = new Map<string, THREE.ShapeGeometry>();
  return (k: "corazon" | "arco" | "ceja") => {
    if (c.has(k)) return c.get(k)!;
    const s = new THREE.Shape();
    if (k === "corazon") { s.moveTo(0, -0.11); s.bezierCurveTo(-0.2, 0.02, -0.12, 0.16, 0, 0.06); s.bezierCurveTo(0.12, 0.16, 0.2, 0.02, 0, -0.11); }
    if (k === "arco") { s.absarc(0, -0.03, 0.12, 0.25, Math.PI - 0.25, false); s.absarc(0, -0.03, 0.065, Math.PI - 0.25, 0.25, true); }
    if (k === "ceja") { s.moveTo(-0.12, 0.05); s.lineTo(0.12, -0.03); s.lineTo(0.12, 0.03); s.lineTo(-0.12, 0.11); }
    const g = new THREE.ShapeGeometry(s, 16);
    c.set(k, g);
    return g;
  };
})();

const Ojo: React.FC<{ x: number; gesto: Gesto; color: string; abre: number; mira: [number, number] }> = ({ x, gesto, color, abre, mira }) => {
  const mat = <meshBasicMaterial color={color} side={THREE.DoubleSide} toneMapped={false} />;
  const base: V3 = [x + mira[0] * 0.05, mira[1] * 0.05, 0.004];
  if (gesto === "enamorado") return <mesh position={base} geometry={forma("corazon")} scale={1.25}>{mat}</mesh>;
  if (gesto === "feliz") return <mesh position={[base[0], base[1] - 0.02, base[2]]} geometry={forma("arco")} scale={1.15}>{mat}</mesh>;
  if (gesto === "dormido") return <mesh position={base}><planeGeometry args={[0.2, 0.035]} />{mat}</mesh>;
  const alto = gesto === "sorpresa" ? 0.17 : 0.14;
  return (
    <group position={base}>
      <mesh scale={[gesto === "sorpresa" ? 1.15 : 0.82, Math.max(0.08, abre), 1]}><circleGeometry args={[alto, 32]} />{mat}</mesh>
      {(gesto === "alerta" || gesto === "serio") && <mesh position={[0, 0.13, 0.002]} scale={[x < 0 ? 1.25 : -1.25, 1.3, 1]} geometry={forma("ceja")}><meshBasicMaterial color="#14121f" side={THREE.DoubleSide} toneMapped={false} /></mesh>}
    </group>
  );
};

export type RobotProps = {
  p?: V3; esc?: number; color: string; acento?: string; gesto?: Gesto; seed?: string;
  mira?: [number, number]; gira?: number; inclina?: number; brazos?: "abajo" | "arriba" | "saluda" | "piensa" | "teclea" | "senala"; quieto?: boolean; bebe?: boolean; velo?: boolean;
};

/** Un robot de cuerpo entero mirando a la cámara, con el origen en el piso. Mide ~2,2 unidades. */
export const Robot: React.FC<RobotProps> = ({ p = [0, 0, 0], esc = 1, color, acento = "#FFFFFF", gesto = "normal", seed = "r", mira = [0, 0], gira = 0, inclina = 0, brazos = "abajo", quieto, bebe, velo }) => {
  const f = useCurrentFrame();
  const fase = random(seed) * 90;
  const t = f + fase;
  const apagado = gesto === "dormido";
  const flota = quieto || apagado ? 0 : Math.sin(t / 13) * 0.05;
  const respira = quieto || apagado ? 0 : Math.sin(t / 13 + 0.6) * 0.03;
  const pest = Math.floor(t) % 97;
  const abre = apagado ? 0 : pest < 3 ? 0.12 : pest < 5 ? 0.6 : 1;
  const ojos = apagado ? "#4a4762" : gesto === "alerta" ? "#ff4133" : gesto === "enamorado" ? "#ff5d8f" : "#8ff3ff";
  const cuerpo = bebe ? 0.62 : 1;
  const brazo = (lado: 1 | -1) => {
    let a = 0.35, y = 0;
    if (brazos === "arriba") a = 2.5 + Math.sin(t / 5 + lado) * 0.15;
    if (brazos === "saluda") a = lado === 1 ? 2.35 + Math.sin(t / 3.2) * 0.35 : 0.35;
    if (brazos === "piensa") a = lado === 1 ? 2.0 : 0.3;
    if (brazos === "senala") a = lado === 1 ? 1.55 + Math.sin(t / 6) * 0.06 : 0.35;
    if (brazos === "teclea") { a = 0.9 + Math.sin(t / 1.7 + (lado === 1 ? 0 : 1.6)) * 0.14; y = 0.05; }
    if (brazos === "abajo") a = 0.35 + Math.sin(t / 13 + lado) * 0.06;
    return (
      <group position={[0.5 * lado * cuerpo, 0.86 + y, brazos === "teclea" ? 0.2 : 0]} rotation={[brazos === "teclea" ? -0.9 : 0, 0, a * lado]}>
        <Bloque p={[0, -0.24, 0]} t={[0.17, 0.46, 0.17]} r={0.085} color={acento} />
        <Bola p={[0, -0.5, 0]} r={0.135} color={color} />
      </group>
    );
  };
  return (
    <group position={[p[0], p[1] + flota, p[2]]} scale={esc} rotation={[0, gira, inclina]}>
      {/* cuerpo */}
      <group scale={[cuerpo, cuerpo, cuerpo]}>
        <Bloque p={[0, 0.62, 0]} t={[0.86, 0.78, 0.66]} r={0.26} color={color} />
        <Bloque p={[0, 0.66, 0.31]} t={[0.44, 0.34, 0.08]} r={0.08} color={acento} />
        <Bola p={[-0.1, 0.66, 0.36]} r={0.05} color={apagado ? "#6a6880" : "#ff4d6d"} luz={apagado ? 0 : 0.5} />
        <Bola p={[0.1, 0.66, 0.36]} r={0.05} color={apagado ? "#6a6880" : "#2ee6a6"} luz={apagado ? 0 : 0.5} />
        <Bloque p={[-0.21, 0.13, 0.02]} t={[0.27, 0.27, 0.4]} r={0.12} color={acento} />
        <Bloque p={[0.21, 0.13, 0.02]} t={[0.27, 0.27, 0.4]} r={0.12} color={acento} />
      </group>
      {brazo(1)}{brazo(-1)}
      {/* cabeza */}
      <group position={[0, (bebe ? 1.12 : 1.52) + respira - (apagado ? 0.08 : 0), 0]} rotation={[apagado ? 0.42 : -mira[1] * 0.18, mira[0] * 0.4, gesto === "duda" ? 0.18 : Math.sin(t / 23) * 0.03]}>
        <Bloque t={[1.32, 1.0, 0.92]} r={0.34} color={color} />
        <Bloque p={[0, -0.02, 0.4]} t={[1.06, 0.72, 0.2]} r={0.1} color="#14121f" brillo={0.18} metal={0.2} />
        <group position={[0, 0, 0.505]}>
          <Ojo x={-0.24} gesto={gesto} color={ojos} abre={abre} mira={mira} />
          <Ojo x={0.24} gesto={gesto} color={ojos} abre={abre} mira={mira} />
          {gesto === "sorpresa" && <mesh position={[0, -0.23, 0]}><circleGeometry args={[0.055, 24]} /><meshBasicMaterial color={ojos} toneMapped={false} /></mesh>}
          {(gesto === "normal" || gesto === "enamorado") && <mesh position={[0, -0.17, 0]} rotation={[0, 0, Math.PI]} geometry={forma("arco")} scale={0.7}><meshBasicMaterial color={ojos} side={THREE.DoubleSide} toneMapped={false} /></mesh>}
          {(gesto === "duda" || gesto === "serio" || gesto === "alerta") && <mesh position={[0.02, -0.21, 0]} rotation={[0, 0, gesto === "duda" ? 0.2 : 0]}><planeGeometry args={[0.18, 0.032]} /><meshBasicMaterial color={ojos} toneMapped={false} /></mesh>}
        </group>
        <mesh position={[-0.7, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.2, 0.2, 0.16, 28]} /><meshStandardMaterial color={acento} roughness={0.5} /></mesh>
        <mesh position={[0.7, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.2, 0.2, 0.16, 28]} /><meshStandardMaterial color={acento} roughness={0.5} /></mesh>
        <mesh position={[0, 0.62, 0]}><cylinderGeometry args={[0.035, 0.035, 0.28, 12]} /><meshStandardMaterial color={acento} roughness={0.5} /></mesh>
        <Bola p={[0, 0.8, 0]} r={0.105} color={apagado ? "#6a6880" : gesto === "alerta" ? "#ff4133" : "#FFD21F"} luz={apagado ? 0 : 0.35 + 0.35 * Math.sin(t / 6)} />
        {velo && <mesh position={[0, 0.3, -0.2]} rotation={[-0.25, 0, 0]}><coneGeometry args={[0.95, 1.3, 32, 1, true]} /><meshStandardMaterial color="#ffffff" transparent opacity={0.55} side={THREE.DoubleSide} roughness={0.9} /></mesh>}
      </group>
    </group>
  );
};

/** Sombra redonda y suave en el piso (barata: sin mapas de sombra). */
let texSombra: THREE.Texture | null = null;
export const Sombra: React.FC<{ p: V3; r: number; o?: number }> = ({ p, r, o = 0.34 }) => {
  if (!texSombra) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const d = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    d.addColorStop(0, "rgba(10,8,20,1)"); d.addColorStop(0.55, "rgba(10,8,20,0.5)"); d.addColorStop(1, "rgba(10,8,20,0)");
    g.fillStyle = d; g.fillRect(0, 0, 128, 128);
    texSombra = new THREE.CanvasTexture(c);
  }
  return (
    <mesh position={[p[0], p[1] + 0.005, p[2]]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[r * 2, r * 1.5]} />
      <meshBasicMaterial map={texSombra} transparent opacity={o} depthWrite={false} toneMapped={false} />
    </mesh>
  );
};

/** Luz de estudio: principal cálida, relleno frío y contraluz (le da volumen a la arcilla). */
export const Estudio: React.FC<{ contra?: string }> = ({ contra = "#ffffff" }) => (
  <>
    <hemisphereLight args={["#ffffff", "#b9b2d8", 1.15]} />
    <directionalLight position={[3.5, 6, 6]} intensity={2.1} color="#fff6e6" />
    <directionalLight position={[-6, 2, 3]} intensity={0.7} color="#cfe0ff" />
    <directionalLight position={[0, 4, -6]} intensity={1.6} color={contra} />
  </>
);
