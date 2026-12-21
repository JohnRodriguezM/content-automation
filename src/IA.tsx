/**
 * Plantilla "ia" (John, 21-dic): videos de IA y tecnología en motion 3D, sin fotos ni video generado con IA. Cada
 * escena es una pieza hecha con código (Three.js vía @remotion/three, con bloom de @react-three/postprocessing):
 * agentes como esferas de luz que se mandan mensajes, un chip, un datacenter, un celular con un chat, una red
 * neuronal, barras, una valuación, un versus, código que se escribe, un titular, una cita… Encima, textos en HTML.
 * Los subtítulos, el audio y la cara de John los pone Documental.tsx, que llama a EscenaIA cuando la escena trae `ia`.
 *
 * Sistema visual fijo (para que se vea de estudio): fondo casi negro azulado, cian + oro como colores principales,
 * rosa y violeta de apoyo, rojo solo para alertas. Inter 900 para títulos, IBM Plex Mono para etiquetas.
 * Todo depende del cuadro (useCurrentFrame) y de random(semilla): el render es determinista.
 */
import "@fontsource/inter/800.css";
import "@fontsource/inter/900.css";
import "@fontsource/ibm-plex-mono/500.css";
import React from "react";
import { AbsoluteFill, Easing, interpolate, random, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import * as THREE from "three";
import type { IAVisual } from "./schema";

const W = 1080;
const H = 1920;
const INTER = "Inter, sans-serif";
const MONO = "'IBM Plex Mono', monospace";
export const CIAN = "#4fd8ff";
export const ORO = "#ffcf5a";
const ROSA = "#ff6b9a";
const VIOLETA = "#8b7bff";
const ROJO = "#ff4040";
const BLANCO = "#f4f7ff";
const FONDO = "#04060d";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const salida = (p: number) => Easing.out(Easing.cubic)(Math.min(1, Math.max(0, p)));
const suave = (p: number) => Easing.inOut(Easing.cubic)(Math.min(1, Math.max(0, p)));
type V3 = [number, number, number];
/** Centro vertical de las piezas: un poco arriba del centro, para dejar abajo los subtítulos (top 1170 px). */
const ALTO_PIEZA = 0.8;
/** Piezas que ocupan casi todo el ancho: se achican para no chocar con el título de arriba ni con los subtítulos. */
const GRANDES = new Set(["boda", "agentes", "contador", "pruebas", "apagado", "alerta", "red", "hija", "pregunta"]);
/** px por unidad del mundo en z=0 con la cámara a 10 y fov 40 (7,28 unidades de alto en 1920 px). */
const PX = H / (2 * 10 * Math.tan((20 * Math.PI) / 180));

/* ───────────── piezas básicas ───────────── */

let texturaBrillo: THREE.Texture | null = null;
const brillo = () => {
  if (!texturaBrillo) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.2, "rgba(255,255,255,0.45)");
    r.addColorStop(0.5, "rgba(255,255,255,0.1)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
    texturaBrillo = new THREE.CanvasTexture(c);
  }
  return texturaBrillo;
};

/** Esfera de luz: núcleo blanco, capa de color y halo aditivo. `luz` 0-1 la apaga. */
const Orbe: React.FC<{ p: V3; color: string; r?: number; luz?: number; escala?: number }> = ({ p, color, r = 0.12, luz = 1, escala = 1 }) => {
  const s = Math.max(0.0001, escala);
  return (
    <group position={p} scale={[s, s, s]}>
      <mesh>
        <sphereGeometry args={[r, 32, 32]} />
        <meshBasicMaterial color={luz > 0.3 ? "#ffffff" : color} transparent opacity={0.12 + 0.88 * luz} toneMapped={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[r * 1.4, 32, 32]} />
        <meshBasicMaterial color={color} transparent opacity={0.4 * luz} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <sprite scale={[r * 7 * (0.2 + luz), r * 7 * (0.2 + luz), 1]}>
        <spriteMaterial map={brillo()} color={color} transparent opacity={0.6 * luz} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </sprite>
    </group>
  );
};

/** Segmento recto entre dos puntos. */
const Linea: React.FC<{ a: V3; b: V3; color: string; opacidad?: number }> = ({ a, b, color, opacidad = 0.35 }) => {
  const obj = React.useMemo(() => {
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a), new THREE.Vector3(...b)]);
    const m = new THREE.LineBasicMaterial({ color, transparent: true, opacity: opacidad, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    return new THREE.Line(g, m);
  }, [a.join(), b.join(), color, opacidad]);
  return <primitive object={obj} />;
};

/** Polilínea (para pistas de circuito). */
const Trazo: React.FC<{ puntos: V3[]; color: string; opacidad?: number }> = ({ puntos, color, opacidad = 0.4 }) => {
  const obj = React.useMemo(() => {
    const g = new THREE.BufferGeometry().setFromPoints(puntos.map((p) => new THREE.Vector3(...p)));
    const m = new THREE.LineBasicMaterial({ color, transparent: true, opacity: opacidad, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    return new THREE.Line(g, m);
  }, [puntos.map((p) => p.join()).join("|"), color, opacidad]);
  return <primitive object={obj} />;
};

const lerp = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Punto a lo largo de una polilínea, t de 0 a 1 por longitud. */
const enTrazo = (P: V3[], t: number): V3 => {
  const seg = P.slice(1).map((p, i) => Math.hypot(p[0] - P[i][0], p[1] - P[i][1], p[2] - P[i][2]));
  const total = seg.reduce((x, y) => x + y, 0);
  let d = Math.min(0.9999, Math.max(0, t)) * total;
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i]) return lerp(P[i], P[i + 1], d / seg[i]);
    d -= seg[i];
  }
  return P[P.length - 1];
};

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

/** Polvo de luz al fondo (profundidad): 500 puntos que derivan despacio. */
const Polvo: React.FC<{ color?: string }> = ({ color = CIAN }) => {
  const f = useCurrentFrame();
  const geo = React.useMemo(() => {
    const n = 500;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (random(`dx${i}`) - 0.5) * 16;
      pos[i * 3 + 1] = (random(`dy${i}`) - 0.5) * 14;
      pos[i * 3 + 2] = -random(`dz${i}`) * 14 + 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);
  return (
    <points geometry={geo} position={[0, (f * 0.004) % 1, 0]} rotation={[0, f * 0.0015, 0]}>
      <pointsMaterial color={color} size={0.035} sizeAttenuation transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </points>
  );
};

/** Piso de rejilla que se pierde en la niebla. */
const Piso: React.FC<{ color?: string; y?: number }> = ({ color = CIAN, y = -2.6 }) => {
  const f = useCurrentFrame();
  const obj = React.useMemo(() => {
    const g = new THREE.GridHelper(40, 60, color, color);
    const m = g.material as THREE.LineBasicMaterial;
    m.transparent = true;
    m.opacity = 0.16;
    m.depthWrite = false;
    return g;
  }, [color]);
  return <primitive object={obj} position={[0, y, -4 + ((f * 0.02) % (40 / 60))]} />;
};

/** Cámara: empuje lento hacia adelante con un vaivén lateral (sensación de toma, no de diapositiva). */
const Camara: React.FC<{ dur: number; fija?: boolean; desde?: number; hasta?: number }> = ({ dur, fija, desde = 10.8, hasta = 9.6 }) => {
  const f = useCurrentFrame();
  const { camera } = useThree();
  const p = suave(f / Math.max(1, dur));
  const z = fija ? 10 : desde + (hasta - desde) * p;
  const x = fija ? 0 : Math.sin(f * 0.013) * 0.35;
  const y = fija ? 0 : Math.cos(f * 0.011) * 0.12;
  camera.position.set(x, y, z);
  camera.lookAt(x * 0.4, y * 0.4, 0);
  camera.updateProjectionMatrix();
  return null;
};

/* ───────────── escenas 3D ───────────── */

/** Enjambre de agentes que se mandan mensajes. `luz(i)` apaga uno por uno; `vel` acelera los mensajes. */
const Enjambre: React.FC<{ n?: number; R?: number; vel?: number; luz?: (i: number) => number; color?: string; lider?: boolean; opacidad?: number }> = ({
  n = 18, R = 1.6, vel = 1, luz = () => 1, color = CIAN, lider = true, opacidad = 1,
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
            <Linea a={P[i]} b={P[j]} color={color} opacidad={0.3 * l} />
            {l > 0.2 && <Orbe p={lerp(P[i], P[j], t)} color={BLANCO} r={0.026} luz={0.9 * l} />}
          </group>
        );
      })}
      {P.map((p, i) => <Orbe key={i} p={p} color={lider && i === 0 ? ORO : i % 5 === 3 ? VIOLETA : color} r={lider && i === 0 ? 0.17 : 0.1} luz={luz(i) * opacidad} />)}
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
    () => Array.from({ length: 80 }, (_, i) => ({
      x: (random(`px${i}`) - 0.5) * 4.6, z: (random(`pz${i}`) - 0.5) * 3, v: 0.012 + random(`pv${i}`) * 0.02,
      o: random(`po${i}`) * 7, giro: random(`pg${i}`) * 6, c: random(`pc${i}`) < 0.6 ? ROSA : "#ff2d55",
    })),
    [],
  );
  return (
    <group>
      <group rotation={[0.15, f * 0.006, 0]}>
        <mesh>
          <torusGeometry args={[1.55, 0.028, 16, 200]} />
          <meshBasicMaterial color={ORO} toneMapped={false} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, f * 0.01]}>
          <torusGeometry args={[1.25, 0.012, 8, 200]} />
          <meshBasicMaterial color={ORO} transparent opacity={0.6} toneMapped={false} />
        </mesh>
      </group>
      <Linea a={A} b={B} color={ORO} opacidad={0.6} />
      <Orbe p={A} color={CIAN} r={0.2} />
      <Orbe p={B} color={ROSA} r={0.2} />
      {petalos.map((p, i) => {
        const y = 3.4 - ((f * p.v + p.o) % 7);
        return (
          <mesh key={i} position={[p.x, y, p.z]} rotation={[f * 0.05 + p.giro, f * 0.03 + p.giro, p.giro]}>
            <planeGeometry args={[0.07, 0.11]} />
            <meshBasicMaterial color={p.c} side={THREE.DoubleSide} transparent opacity={0.8} />
          </mesh>
        );
      })}
    </group>
  );
};

/** Dos agentes y, entre ellos, algo pequeñito que nace con un destello. */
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
          <meshBasicMaterial color={ORO} transparent opacity={1 - ola} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
};

/** Caja de arena (sandbox) con agentes adentro y un rayo que se escapa hasta un globo: internet. */
const Red: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const p = salida(interpolate(f, [dur * 0.12, dur * 0.55], [0, 1], clamp));
  const caja: V3 = [-1, -0.95, 0];
  const globo: V3 = [0.9, 0.5, -0.2];
  const rojo = p >= 1;
  const bordes = React.useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(1.3, 1.3, 1.3)), []);
  const dentro = React.useMemo(() => esfera(7, 0.4), []);
  const punta = lerp(caja, globo, p);
  return (
    <group rotation={[0.18, -0.35 + Math.sin(f * 0.01) * 0.12, 0]}>
      <group position={caja} rotation={[0, f * 0.008, 0]}>
        <lineSegments geometry={bordes}>
          <lineBasicMaterial color={rojo ? ROJO : CIAN} transparent opacity={0.9} toneMapped={false} />
        </lineSegments>
        {dentro.map((q, i) => <Orbe key={i} p={q} color={CIAN} r={0.07} />)}
      </group>
      <group position={globo} rotation={[0.3, f * 0.01, 0]}>
        <mesh>
          <sphereGeometry args={[0.7, 20, 14]} />
          <meshBasicMaterial color={CIAN} wireframe transparent opacity={0.3} toneMapped={false} />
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

/** El monitor: anillos que escanean y laten en rojo alrededor del agente líder. */
const Alerta: React.FC = () => {
  const f = useCurrentFrame();
  const late = (Math.sin(f * 0.25) + 1) / 2;
  return (
    <group rotation={[0.2, f * 0.01, 0]}>
      <Orbe p={[0, 0, 0]} color={ROJO} r={0.26} luz={0.6 + 0.4 * late} />
      {[1.0, 1.35, 1.7].map((r, i) => (
        <mesh key={i} rotation={[Math.PI / 2 + i * 0.5, f * 0.02 * (i % 2 ? -1 : 1), i]}>
          <torusGeometry args={[r, 0.014, 8, 200]} />
          <meshBasicMaterial color={i === 1 ? ROJO : CIAN} transparent opacity={0.6} toneMapped={false} />
        </mesh>
      ))}
      <mesh scale={[1 + late * 0.5, 1 + late * 0.5, 1]}>
        <torusGeometry args={[1.1, 0.04, 8, 160]} />
        <meshBasicMaterial color={ROJO} transparent opacity={0.35 * (1 - late)} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
};

/** Un solo agente que respira, con dos anillos como giroscopio: cierre, pregunta, cita, titular. */
const Nucleo: React.FC<{ color?: string }> = ({ color = CIAN }) => {
  const f = useCurrentFrame();
  const s = 1 + Math.sin(f * 0.08) * 0.08;
  return (
    <group>
      <Orbe p={[0, 0, 0]} color={color} r={0.32} escala={s} />
      <mesh rotation={[f * 0.02, f * 0.013, 0]}>
        <torusGeometry args={[0.95, 0.011, 8, 200]} />
        <meshBasicMaterial color={color} transparent opacity={0.7} toneMapped={false} />
      </mesh>
      <mesh rotation={[Math.PI / 2 + f * 0.015, 0, f * 0.02]}>
        <torusGeometry args={[1.25, 0.009, 8, 200]} />
        <meshBasicMaterial color={ORO} transparent opacity={0.6} toneMapped={false} />
      </mesh>
    </group>
  );
};

/** Un chip visto en ángulo: pistas que se encienden desde el núcleo hacia los pines, con pulsos de luz. */
const Chip: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const L = 1.25;
  const pistas = React.useMemo(() => {
    const out: V3[][] = [];
    for (let i = 0; i < 40; i++) {
      const lado = i % 4;
      const k = (Math.floor(i / 4) + 0.5) / 10 - 0.5;
      const fin: V3 = lado === 0 ? [k * 2 * L, 0.07, -L] : lado === 1 ? [L, 0.07, k * 2 * L] : lado === 2 ? [k * 2 * L, 0.07, L] : [-L, 0.07, k * 2 * L];
      const ini: V3 = [k * 0.6 * (lado % 2 ? 0.3 : 1), 0.07, k * 0.6 * (lado % 2 ? 1 : 0.3)];
      const codo: V3 = lado % 2 ? [ini[0] + (fin[0] - ini[0]) * (0.4 + random(`c${i}`) * 0.3), 0.07, ini[2]] : [ini[0], 0.07, ini[2] + (fin[2] - ini[2]) * (0.4 + random(`c${i}`) * 0.3)];
      const codo2: V3 = lado % 2 ? [codo[0], 0.07, fin[2]] : [fin[0], 0.07, codo[2]];
      out.push([ini, codo, codo2, fin]);
    }
    return out;
  }, []);
  const enciende = salida(f / (dur * 0.5));
  const pines = React.useMemo(() => Array.from({ length: 64 }, (_, i) => {
    const lado = i % 4;
    const k = (Math.floor(i / 4) + 0.5) / 16 - 0.5;
    return (lado === 0 ? [k * 2 * L, 0, -L - 0.12] : lado === 1 ? [L + 0.12, 0, k * 2 * L] : lado === 2 ? [k * 2 * L, 0, L + 0.12] : [-L - 0.12, 0, k * 2 * L]) as V3;
  }), []);
  return (
    <group rotation={[0.85, f * 0.004 + 0.6, 0]} position={[0, -0.2, 0]}>
      <mesh>
        <boxGeometry args={[2 * L, 0.12, 2 * L]} />
        <meshStandardMaterial color="#0b1222" metalness={0.8} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.07, 0]}>
        <boxGeometry args={[0.75, 0.04, 0.75]} />
        <meshBasicMaterial color={CIAN} transparent opacity={0.2 + 0.6 * enciende} toneMapped={false} />
      </mesh>
      <lineSegments position={[0, 0.07, 0]} geometry={React.useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(2 * L, 0.001, 2 * L)), [])}>
        <lineBasicMaterial color={CIAN} transparent opacity={0.6} toneMapped={false} />
      </lineSegments>
      {pines.map((p, i) => (
        <mesh key={i} position={p}>
          <boxGeometry args={[i % 2 ? 0.2 : 0.06, 0.03, i % 2 ? 0.06 : 0.2]} />
          <meshBasicMaterial color={ORO} transparent opacity={0.7} toneMapped={false} />
        </mesh>
      ))}
      {pistas.map((P, i) => {
        const visible = i / pistas.length < enciende;
        const t = (f * 0.02 + random(`t${i}`)) % 1;
        return (
          <group key={i}>
            <Trazo puntos={P} color={i % 7 === 0 ? ORO : CIAN} opacidad={visible ? 0.55 : 0.08} />
            {visible && <Orbe p={enTrazo(P, t)} color={BLANCO} r={0.022} luz={0.9} />}
          </group>
        );
      })}
      <Orbe p={[0, 0.12, 0]} color={CIAN} r={0.14} luz={0.3 + 0.7 * enciende} />
    </group>
  );
};

/** Pasillo de un datacenter: racks con bordes de luz y LEDs que titilan; la cámara avanza entre ellos. */
const Datacenter: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const { camera } = useThree();
  const p = suave(f / Math.max(1, dur));
  camera.position.set(Math.sin(f * 0.01) * 0.15, -0.3, 9 - p * 5);
  camera.lookAt(0, -0.5, -10);
  camera.updateProjectionMatrix();
  const racks = React.useMemo(() => Array.from({ length: 20 }, (_, i) => ({ x: i % 2 ? 1.35 : -1.35, z: 5 - Math.floor(i / 2) * 1.5 })), []);
  const bordes = React.useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(0.9, 3.2, 1.3)), []);
  return (
    <group position={[0, -ALTO_PIEZA, 0]}>
      {racks.map((r, i) => (
        <group key={i} position={[r.x, -0.4, r.z]}>
          <mesh>
            <boxGeometry args={[0.9, 3.2, 1.3]} />
            <meshStandardMaterial color="#111a2e" emissive="#070d1c" metalness={0.7} roughness={0.4} />
          </mesh>
          <lineSegments geometry={bordes}>
            <lineBasicMaterial color={i % 4 < 2 ? CIAN : VIOLETA} transparent opacity={0.45} toneMapped={false} />
          </lineSegments>
          {Array.from({ length: 36 }, (_, k) => {
            const on = random(`l${i}-${k}-${Math.floor(f / 3 + random(`s${i}${k}`) * 9)}`) > 0.4;
            return (
              <mesh key={k} position={[r.x > 0 ? -0.46 : 0.46, -1.35 + (k % 12) * 0.23, -0.45 + Math.floor(k / 12) * 0.45]} rotation={[0, r.x > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}>
                <planeGeometry args={[0.13, 0.05]} />
                <meshBasicMaterial color={k % 11 === 0 ? ORO : k % 7 === 0 ? "#5cff9d" : CIAN} transparent opacity={on ? 1 : 0.1} toneMapped={false} />
              </mesh>
            );
          })}
        </group>
      ))}
      {[-0.55, 0.55].map((x) => (
        <mesh key={x} position={[x, 2.2, -5]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.08, 26]} />
          <meshBasicMaterial color={CIAN} toneMapped={false} />
        </mesh>
      ))}
      <mesh position={[0, -1.99, -5]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.05, 26]} />
        <meshBasicMaterial color={CIAN} transparent opacity={0.7} toneMapped={false} />
      </mesh>
      <mesh position={[0, -2.0, -5]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[4, 30]} />
        <meshStandardMaterial color="#0a1122" metalness={0.9} roughness={0.2} />
      </mesh>
      <pointLight position={[0, 1.8, 3]} intensity={25} distance={14} color={CIAN} />
      <pointLight position={[0, 1.8, -4]} intensity={25} distance={14} color={VIOLETA} />
      <pointLight position={[0, 1.8, -11]} intensity={25} distance={14} color={CIAN} />
      <ambientLight intensity={0.5} />
    </group>
  );
};

/** Red neuronal en capas: señales que viajan de izquierda a derecha. */
const Neuronal: React.FC = () => {
  const f = useCurrentFrame();
  const capas = [3, 5, 5, 4, 2];
  const P = React.useMemo(() => capas.map((n, c) => Array.from({ length: n }, (_, i) => [(c - 2) * 0.95, (i - (n - 1) / 2) * 0.62, Math.sin(i + c) * 0.25] as V3)), []);
  const E = React.useMemo(() => P.slice(0, -1).flatMap((capa, c) => capa.flatMap((a, i) => P[c + 1].map((b, j) => ({ a, b, k: `${c}-${i}-${j}` })))), [P]);
  return (
    <group rotation={[0.1, Math.sin(f * 0.012) * 0.5, 0]}>
      {E.map(({ a, b, k }, n) => {
        const t = (f * 0.03 + random(`n${k}`) * 3) % 3;
        return (
          <group key={k}>
            <Linea a={a} b={b} color={n % 6 === 0 ? VIOLETA : CIAN} opacidad={0.18} />
            {t < 1 && random(`v${k}`) < 0.35 && <Orbe p={lerp(a, b, t)} color={BLANCO} r={0.022} />}
          </group>
        );
      })}
      {P.flat().map((p, i) => <Orbe key={i} p={p} color={i < 3 ? ORO : i > 18 ? ROSA : CIAN} r={0.1} luz={0.7 + 0.3 * Math.sin(f * 0.1 + i)} />)}
    </group>
  );
};

/** Dos lados que chocan: un orbe por lado y un rayo que se encuentra en el medio con chispas. */
const Versus: React.FC = () => {
  const f = useCurrentFrame();
  const A: V3 = [-1.25, Math.sin(f * 0.05) * 0.1, 0];
  const B: V3 = [1.25, Math.cos(f * 0.05) * 0.1, 0];
  const medio: V3 = [Math.sin(f * 0.07) * 0.15, 0, 0];
  const chispas = Array.from({ length: 24 }, (_, i) => {
    const t = (f * 0.04 + random(`ch${i}`)) % 1;
    const ang = random(`ca${i}`) * Math.PI * 2;
    return [medio[0] + Math.cos(ang) * t * 0.8, medio[1] + Math.sin(ang) * t * 0.8, 0] as V3;
  });
  return (
    <group rotation={[0, Math.sin(f * 0.01) * 0.25, 0]}>
      <Orbe p={A} color={CIAN} r={0.32} />
      <Orbe p={B} color={ROSA} r={0.32} />
      <Linea a={A} b={medio} color={CIAN} opacidad={0.9} />
      <Linea a={B} b={medio} color={ROSA} opacidad={0.9} />
      <Orbe p={medio} color={ORO} r={0.08} luz={0.7 + 0.3 * Math.sin(f * 0.4)} />
      {chispas.map((p, i) => <Orbe key={i} p={p} color={ORO} r={0.018} />)}
    </group>
  );
};

/** Celular flotando: el chat va encima en HTML (la cámara queda fija para que encaje con la pantalla). */
const CEL = { w: 1.55, h: 3.05 };
const Celular: React.FC = () => {
  const f = useCurrentFrame();
  const flota = Math.sin(f * 0.04) * 0.03;
  return (
    <group position={[0, flota, 0]}>
      <mesh position={[0, 0, -0.08]}>
        <boxGeometry args={[CEL.w + 0.12, CEL.h + 0.12, 0.12]} />
        <meshStandardMaterial color="#10151f" metalness={0.9} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0, -0.015]}>
        <planeGeometry args={[CEL.w, CEL.h]} />
        <meshBasicMaterial color="#070b14" />
      </mesh>
      <lineSegments position={[0, 0, -0.01]} geometry={React.useMemo(() => new THREE.EdgesGeometry(new THREE.PlaneGeometry(CEL.w + 0.12, CEL.h + 0.12)), [])}>
        <lineBasicMaterial color={CIAN} transparent opacity={0.6} toneMapped={false} />
      </lineSegments>
      <sprite position={[0, 0, -0.4]} scale={[5, 6, 1]}>
        <spriteMaterial map={brillo()} color={CIAN} transparent opacity={0.25} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
      <pointLight position={[1.5, 1.5, 2]} intensity={4} color={CIAN} />
      <pointLight position={[-1.5, -1, 2]} intensity={3} color={VIOLETA} />
    </group>
  );
};

/* ───────────── textos encima ───────────── */

/** "texto con [[acento]]" → spans. */
const conAcento = (t: string, color: string) =>
  t.split(/(\[\[.*?\]\])/g).map((s, i) =>
    s.startsWith("[[") ? <span key={i} style={{ color }}>{s.slice(2, -2)}</span> : <React.Fragment key={i}>{s}</React.Fragment>,
  );

const Chip2D: React.FC<{ texto: string; color?: string; top?: number }> = ({ texto, color = CIAN, top = 190 }) => {
  const f = useCurrentFrame();
  const p = salida(f / 10);
  return (
    <div style={{ position: "absolute", top, left: 0, width: W, display: "flex", justifyContent: "center", opacity: p, transform: `translateY(${(1 - p) * -16}px)` }}>
      <div style={{ fontFamily: MONO, fontSize: 30, letterSpacing: 4, color, border: `2px solid ${color}`, borderRadius: 40, padding: "8px 24px", background: "rgba(3,6,14,0.55)", boxShadow: `0 0 24px ${color}44` }}>
        {texto.toUpperCase()}
      </div>
    </div>
  );
};

/** Título que entra palabra por palabra (con desenfoque), [[acento]] en oro. */
const Titulo: React.FC<{ texto: string; top?: number; color?: string; tam?: number }> = ({ texto, top = 262, color = ORO, tam = 84 }) => {
  const f = useCurrentFrame();
  const partes = texto.split(/(\[\[.*?\]\])/g).filter(Boolean).flatMap((s) => {
    const acento = s.startsWith("[[");
    return (acento ? s.slice(2, -2) : s).split(/(\s+)/).filter((w) => w.trim()).map((w) => ({ w, acento }));
  });
  return (
    <div style={{ position: "absolute", top, left: 50, right: 50, textAlign: "center", fontFamily: INTER, fontWeight: 900, fontSize: tam, lineHeight: 1.04, letterSpacing: -1.5, textShadow: "0 6px 30px rgba(0,0,0,0.85)" }}>
      {partes.map((x, i) => {
        const p = salida((f - 2 - i * 3) / 9);
        return (
          <span key={i} style={{ display: "inline-block", marginRight: 22, color: x.acento ? color : BLANCO, opacity: p, transform: `translateY(${(1 - p) * 26}px)`, filter: `blur(${(1 - p) * 8}px)` }}>{x.w}</span>
        );
      })}
    </div>
  );
};

const Etiqueta: React.FC<{ texto: string; color?: string; top?: number; desde?: number }> = ({ texto, color = CIAN, top = 1035, desde = 8 }) => {
  const f = useCurrentFrame();
  const p = salida((f - desde) / 12);
  const letras = Math.round(texto.length * p);
  return (
    <div style={{ position: "absolute", top, left: 60, right: 60, textAlign: "center", fontFamily: MONO, fontWeight: 500, fontSize: 40, color, letterSpacing: 1, textShadow: "0 4px 20px rgba(0,0,0,0.9)" }}>
      {texto.slice(0, letras)}<span style={{ opacity: letras < texto.length ? 1 : 0 }}>▍</span>
    </div>
  );
};

/** Número que sube hasta `valor` con separador de miles; prefijo y sufijo opcionales. */
const Numero: React.FC<{ valor: number; dur: number; prefijo?: string; sufijo?: string; top?: number }> = ({ valor, dur, prefijo, sufijo, top = 560 }) => {
  const f = useCurrentFrame();
  const p = Easing.out(Easing.quad)(interpolate(f, [4, Math.max(20, dur * 0.6)], [0, 1], clamp));
  const dec = valor % 1 !== 0 ? 1 : 0;
  const n = (valor * p).toLocaleString("es-CO", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  const largo = `${prefijo ?? ""}${n}`.length;
  return (
    <div style={{ position: "absolute", top, left: 0, width: W, textAlign: "center", fontFamily: INTER, fontWeight: 900, color: BLANCO, textShadow: `0 0 60px ${CIAN}88, 0 10px 40px rgba(0,0,0,0.9)` }}>
      <div style={{ fontSize: largo > 8 ? 150 : 200, letterSpacing: -6, fontVariantNumeric: "tabular-nums" }}>
        {prefijo && <span style={{ color: ORO, fontSize: "0.55em", marginRight: 14, verticalAlign: "0.4em" }}>{prefijo}</span>}{n}
      </div>
      {sufijo && <div style={{ fontSize: 54, color: ORO, marginTop: -10, letterSpacing: -1 }}>{sufijo}</div>}
    </div>
  );
};

/** Línea de crecimiento que se dibuja (para "dinero"). */
const Curva: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const p = salida(f / (dur * 0.7));
  const puntos = Array.from({ length: 24 }, (_, i) => [60 + i * 40, 1000 - Math.pow(i / 23, 2.2) * 230 - random(`cv${i}`) * 30]);
  const d = puntos.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" ");
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
      <defs>
        <linearGradient id="cv" x1="0" x2="1"><stop offset="0" stopColor={CIAN} /><stop offset="1" stopColor={ORO} /></linearGradient>
      </defs>
      <path d={d} fill="none" stroke="url(#cv)" strokeWidth={8} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} style={{ filter: `drop-shadow(0 0 14px ${ORO})` }} />
    </svg>
  );
};

/** Terminal: líneas que se escriben letra por letra; FAIL, NO o ERROR en rojo, OK/PASS en verde. */
const Terminal: React.FC<{ lineas: string[]; dur: number; top?: number; codigo?: boolean }> = ({ lineas, dur, top = 560, codigo }) => {
  const f = useCurrentFrame();
  const total = lineas.join("").length;
  const vel = Math.max(1.2, total / Math.max(10, dur * 0.65)); // letras por cuadro
  let resto = Math.max(0, f - 6) * vel;
  const colorDe = (l: string, i: number) => (/FAIL|NO\b|✗|ERROR/i.test(l) ? ROJO : /\bOK\b|PASS|✓/i.test(l) ? "#5cff9d" : codigo ? (/^\s*(\/\/|#)/.test(l) ? "#7f8ea8" : i % 3 === 0 ? CIAN : BLANCO) : i === 0 ? "#9fb3d1" : BLANCO);
  return (
    <div style={{ position: "absolute", top, left: 80, right: 80, background: "rgba(4,8,18,0.86)", border: `2px solid ${CIAN}55`, borderRadius: 24, padding: "26px 34px 30px",
      fontFamily: MONO, fontSize: 34, lineHeight: 1.6, boxShadow: `0 0 80px ${CIAN}22, inset 0 0 40px rgba(79,216,255,0.05)` }}>
      <div style={{ display: "flex", gap: 12, marginBottom: 16 }}>
        {[ROJO, ORO, "#5cff9d"].map((c) => <div key={c} style={{ width: 18, height: 18, borderRadius: 9, background: c, opacity: 0.85 }} />)}
      </div>
      {lineas.map((l, i) => {
        const n = Math.min(l.length, Math.floor(resto));
        resto -= l.length;
        if (n <= 0 && i > 0) return null;
        return (
          <div key={i} style={{ color: colorDe(l, i), whiteSpace: "pre" }}>
            {l.slice(0, Math.max(0, n))}{n < l.length && n >= 0 && <span style={{ color: CIAN }}>▍</span>}
          </div>
        );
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

/** Chat dentro de la pantalla del celular: burbujas que entran una por una, "IA:" a la izquierda. */
const Chat: React.FC<{ lineas: string[]; dur: number }> = ({ lineas, dur }) => {
  const f = useCurrentFrame();
  const w = CEL.w * PX;
  const h = CEL.h * PX;
  const cx = W / 2;
  const cy = H / 2 - ALTO_PIEZA * PX;
  const cada = Math.max(12, Math.floor((dur * 0.7) / Math.max(1, lineas.length)));
  return (
    <div style={{ position: "absolute", left: cx - w / 2, top: cy - h / 2, width: w, height: h, padding: "70px 26px", display: "flex", flexDirection: "column", gap: 18, overflow: "hidden" }}>
      <div style={{ fontFamily: MONO, fontSize: 24, color: "#7f8ea8", textAlign: "center", marginBottom: 6 }}>● ● ●</div>
      {lineas.map((l, i) => {
        const ia = /^IA:/i.test(l);
        const texto = l.replace(/^(IA|U):\s*/i, "");
        const p = salida((f - 6 - i * cada) / 9);
        const escribiendo = ia && f - 6 - i * cada < 0 && f - 6 - (i - 1) * cada > cada * 0.5;
        if (escribiendo) return <div key={i} style={{ alignSelf: "flex-start", fontFamily: INTER, fontSize: 30, color: CIAN, padding: "14px 22px", background: "rgba(79,216,255,0.1)", borderRadius: 24 }}>{["•", "• •", "• • •"][Math.floor(f / 6) % 3]}</div>;
        if (p <= 0) return null;
        return (
          <div key={i} style={{ alignSelf: ia ? "flex-start" : "flex-end", maxWidth: "82%", opacity: p, transform: `translateY(${(1 - p) * 24}px) scale(${0.94 + 0.06 * p})`,
            fontFamily: INTER, fontWeight: 800, fontSize: 31, lineHeight: 1.25, color: ia ? BLANCO : "#04060d",
            background: ia ? "rgba(79,216,255,0.16)" : ORO, border: ia ? `2px solid ${CIAN}88` : "none", borderRadius: ia ? "26px 26px 26px 6px" : "26px 26px 6px 26px", padding: "16px 22px",
            boxShadow: ia ? `0 0 24px ${CIAN}33` : `0 0 24px ${ORO}44` }}>
            {texto}
          </div>
        );
      })}
    </div>
  );
};

/** Barras en HTML que suben con su valor (benchmarks, cuotas, comparaciones). */
const Barras: React.FC<{ items: { k: string; v?: number }[]; dur: number; sufijo?: string }> = ({ items, dur, sufijo }) => {
  const f = useCurrentFrame();
  const max = Math.max(...items.map((x) => x.v ?? 0), 1);
  const colores = [ORO, CIAN, VIOLETA, ROSA, "#5cff9d"];
  return (
    <div style={{ position: "absolute", top: 470, left: 80, right: 80, display: "flex", flexDirection: "column", gap: 34 }}>
      {items.map((x, i) => {
        const p = salida((f - 6 - i * 6) / Math.max(12, dur * 0.4));
        const v = (x.v ?? 0) * p;
        const dec = (x.v ?? 0) % 1 !== 0 ? 1 : 0;
        return (
          <div key={i} style={{ opacity: Math.min(1, p * 3) }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontFamily: INTER, fontWeight: 800, fontSize: 40, color: BLANCO, marginBottom: 10 }}>
              <span>{x.k}</span>
              <span style={{ color: colores[i % 5], fontVariantNumeric: "tabular-nums" }}>{v.toLocaleString("es-CO", { minimumFractionDigits: dec, maximumFractionDigits: dec })}{sufijo ?? ""}</span>
            </div>
            <div style={{ height: 30, borderRadius: 15, background: "rgba(255,255,255,0.06)", overflow: "hidden" }}>
              <div style={{ width: `${(v / max) * 100}%`, height: "100%", borderRadius: 15, background: `linear-gradient(90deg, ${colores[i % 5]}66, ${colores[i % 5]})`, boxShadow: `0 0 30px ${colores[i % 5]}` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
};

/** Nombres de los dos lados del versus, cada uno bajo su orbe. */
const LadosVersus: React.FC<{ items: { k: string }[] }> = ({ items }) => {
  const f = useCurrentFrame();
  const p = salida((f - 4) / 12);
  const y = H / 2 - ALTO_PIEZA * PX + 0.65 * PX;
  return (
    <>
      {items.slice(0, 2).map((x, i) => (
        <div key={i} style={{ position: "absolute", top: y, left: i ? W / 2 + 20 : 30, width: W / 2 - 50, textAlign: "center", fontFamily: INTER, fontWeight: 900, fontSize: 60, color: i ? ROSA : CIAN,
          opacity: p, transform: `translateX(${(1 - p) * (i ? 60 : -60)}px)`, textShadow: "0 6px 30px rgba(0,0,0,0.9)" }}>{x.k}</div>
      ))}
      <div style={{ position: "absolute", top: y - 10, left: 0, width: W, textAlign: "center", fontFamily: INTER, fontWeight: 900, fontSize: 44, color: ORO, opacity: p }}>VS</div>
    </>
  );
};

/** Cita grande con comillas, se escribe; la persona o la fuente va abajo. */
const Cita: React.FC<{ texto: string; autor?: string; dur: number }> = ({ texto, autor, dur }) => {
  const f = useCurrentFrame();
  const n = Math.round(texto.length * salida((f - 4) / Math.max(12, dur * 0.55)));
  const pa = salida((f - dur * 0.6) / 10);
  return (
    <div style={{ position: "absolute", top: 380, left: 90, right: 90, fontFamily: INTER, fontWeight: 800, color: BLANCO }}>
      <div style={{ fontSize: 220, lineHeight: 0.6, color: ORO, textShadow: `0 0 40px ${ORO}88` }}>“</div>
      <div style={{ fontSize: 60, lineHeight: 1.2, letterSpacing: -1, textShadow: "0 6px 30px rgba(0,0,0,0.9)" }}>{texto.slice(0, n)}</div>
      {autor && <div style={{ marginTop: 34, fontFamily: MONO, fontSize: 34, color: CIAN, opacity: pa }}>— {autor}</div>}
    </div>
  );
};

/* ───────────── escena completa ───────────── */

/** Rejilla y viñeta encima del 3D (en HTML, para que no las toque el bloom). */
const Rejilla: React.FC<{ rojo?: boolean }> = ({ rojo }) => {
  const f = useCurrentFrame();
  const c = rojo ? "rgba(255,64,64,0.05)" : "rgba(79,216,255,0.045)";
  return (
    <AbsoluteFill style={{ backgroundImage: `linear-gradient(${c} 1px, transparent 1px), linear-gradient(90deg, ${c} 1px, transparent 1px)`, backgroundSize: "90px 90px",
      backgroundPosition: `0px ${f * 0.6}px`, maskImage: "radial-gradient(circle at 50% 40%, black 15%, transparent 70%)", pointerEvents: "none" }} />
  );
};

/** Velo de entrada: cada escena arranca con un barrido de luz muy breve (corte de estudio, no fundido). */
const Entrada: React.FC = () => {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, 7], [0.35, 0], clamp);
  return o > 0 ? <AbsoluteFill style={{ background: `linear-gradient(180deg, transparent, ${CIAN}, transparent)`, opacity: o, mixBlendMode: "screen" }} /> : null;
};

export const EscenaIA: React.FC<{ v: IAVisual; dur: number; idx: number }> = ({ v, dur }) => {
  const f = useCurrentFrame();
  const entra = salida(f / 12);
  const n = 18;
  // Apagado: los agentes se apagan uno por uno; el líder (0) de último
  const luzApagado = (i: number) => {
    const orden = i === 0 ? n - 1 : i - 1;
    const ini = dur * 0.1 + (orden * dur * 0.6) / n;
    return interpolate(f, [ini, ini + 8], [1, 0.06], clamp);
  };
  const rojo = v.visual === "alerta" || (v.visual === "red" && f > dur * 0.55);
  const fondo = rojo ? "#0c0306" : FONDO;
  // Escenas donde la cámara se queda quieta (lo que va encima en HTML tiene que encajar con el 3D) o la mueve la pieza
  const fija = v.visual === "chat" || v.visual === "versus" || v.visual === "barras" || v.visual === "dinero" || v.visual === "codigo" || v.visual === "cita" || v.visual === "titular";
  const propia = v.visual === "datacenter";
  let pieza: React.ReactNode = null;
  switch (v.visual) {
    case "agentes": pieza = <Enjambre />; break;
    case "contador": pieza = <Enjambre vel={3} opacidad={0.4} R={1.75} />; break;
    case "boda": pieza = <Boda />; break;
    case "hija": pieza = <Hija dur={dur} />; break;
    case "pruebas": pieza = <Enjambre opacidad={0.28} vel={0.4} />; break;
    case "red": pieza = <Red dur={dur} />; break;
    case "alerta": pieza = <Alerta />; break;
    case "apagado": pieza = <Enjambre luz={luzApagado} vel={0.6} />; break;
    case "chip": pieza = <Chip dur={dur} />; break;
    case "datacenter": pieza = <Datacenter dur={dur} />; break;
    case "neuronal": pieza = <Neuronal />; break;
    case "versus": pieza = <Versus />; break;
    case "chat": pieza = <Celular />; break;
    case "barras": pieza = <group position={[0, 2.2, -4]}><Enjambre opacidad={0.22} vel={0.5} R={2.4} /></group>; break;
    case "dinero": pieza = <group position={[0, 0.4, -3]}><Enjambre opacidad={0.25} vel={1.5} R={2.2} color={ORO} lider={false} /></group>; break;
    case "codigo": pieza = <group position={[0, 0, -3]}><Neuronal /></group>; break;
    case "cita": pieza = <group position={[0, -0.6, -4]}><Nucleo color={VIOLETA} /></group>; break;
    case "titular": pieza = <group position={[0, -0.4, -2]}><Nucleo /></group>; break;
    default: pieza = <Nucleo />;
  }
  const atenuado = v.visual === "codigo" || v.visual === "cita" || v.visual === "barras";
  return (
    <AbsoluteFill style={{ background: fondo }}>
      <AbsoluteFill style={{ opacity: entra * (atenuado ? 0.55 : 1), transform: `scale(${0.94 + 0.06 * entra})` }}>
        <ThreeCanvas width={W} height={H} dpr={0.75} camera={{ fov: 40, position: [0, 0, 10] }} gl={{ antialias: false, alpha: false, powerPreference: "high-performance" }}>
          <color attach="background" args={[fondo]} />
          <fog attach="fog" args={[fondo, propia ? 6 : 10, propia ? 24 : 26]} />
          {!propia && <Camara dur={dur} fija={fija} />}
          <Polvo color={rojo ? ROJO : CIAN} />
          {!propia && v.visual !== "chat" && <Piso color={rojo ? ROJO : CIAN} />}
          <ambientLight intensity={0.35} />
          <pointLight position={[3, 4, 6]} intensity={30} color={CIAN} />
          <pointLight position={[-4, -2, 5]} intensity={20} color={VIOLETA} />
          <group position={[0, ALTO_PIEZA, 0]} scale={GRANDES.has(v.visual) ? 0.82 : 1}>{pieza}</group>
          <EffectComposer multisampling={0} frameBufferType={THREE.UnsignedByteType}>
            <Bloom intensity={1.15} luminanceThreshold={0.18} luminanceSmoothing={0.35} mipmapBlur radius={0.75} levels={5} />
            <Vignette offset={0.28} darkness={0.75} />
          </EffectComposer>
        </ThreeCanvas>
      </AbsoluteFill>
      <Rejilla rojo={rojo} />
      <Entrada />
      {v.chip && <Chip2D texto={v.chip} color={rojo ? ROJO : CIAN} />}
      {v.titulo && v.visual !== "titular" && <Titulo texto={v.titulo} top={v.chip ? 262 : 210} />}
      {v.visual === "titular" && v.titulo && <Titulo texto={v.titulo} top={520} tam={120} />}
      {v.visual === "contador" && v.valor !== undefined && <Numero valor={v.valor} dur={dur} sufijo={v.sufijo} prefijo={v.prefijo} />}
      {v.visual === "dinero" && v.valor !== undefined && <><Curva dur={dur} /><Numero valor={v.valor} dur={dur} prefijo={v.prefijo ?? "US$"} sufijo={v.sufijo} top={500} /></>}
      {v.visual === "pruebas" && v.lineas?.length ? <Terminal lineas={v.lineas} dur={dur} /> : null}
      {v.visual === "codigo" && v.lineas?.length ? <Terminal lineas={v.lineas} dur={dur} top={480} codigo /> : null}
      {v.visual === "alerta" && v.lineas?.length ? <Insignias lineas={v.lineas} dur={dur} /> : null}
      {v.visual === "chat" && v.lineas?.length ? <Chat lineas={v.lineas} dur={dur} /> : null}
      {v.visual === "barras" && v.items?.length ? <Barras items={v.items} dur={dur} sufijo={v.sufijo} /> : null}
      {v.visual === "versus" && v.items?.length ? <LadosVersus items={v.items} /> : null}
      {v.visual === "cita" && v.cita ? <Cita texto={v.cita} autor={v.etiqueta} dur={dur} /> : null}
      {v.etiqueta && v.visual !== "cita" && (
        <Etiqueta texto={v.etiqueta} color={v.visual === "hija" || v.visual === "boda" || v.visual === "dinero" ? ORO : rojo ? ROJO : CIAN}
          top={v.visual === "contador" ? 820 : v.visual === "dinero" ? 790 : 1040} desde={v.visual === "hija" ? Math.round(dur * 0.3) : 8} />
      )}
    </AbsoluteFill>
  );
};
