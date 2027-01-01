import React from "react";
import { AbsoluteFill, Audio, Composition, Sequence, Still, interpolate, registerRoot, staticFile, useCurrentFrame } from "remotion";
import { ANTON, Grano, INTER, MONO, Proveedor, clamp, useLetras, useP, type Escena, type Props } from "./base";
import { Cierre, Cuenta, Dato, DatoEspacio, Gancho, Mensaje, Mirada, Plano, Precio } from "./escenas";
import { Lamina } from "./carrusel";

const TIPOS: Record<string, React.FC<{ e: Escena }>> = { gancho: Gancho, plano: Plano, dato: Dato, datoEspacio: DatoEspacio, mirada: Mirada, cuenta: Cuenta, precio: Precio, mensaje: Mensaje, cierre: Cierre };
const s = (n: string) => staticFile(`sonidos/${n}.mp3`);
// Volumen de cada pista mientras habla la voz y cuando no (las pistas vienen a distinto nivel)
const NIVEL: Record<string, [number, number]> = { energia: [0.15, 0.38], juego: [0.21, 0.52], lujo: [0.21, 0.52] };

/** Sonido de cada escena, pegado al corte */
const Sonido: React.FC<{ e: Escena }> = ({ e }) => {
  const toca = (n: string, en: number, v: number, dur = 60) => <Sequence key={n + en} from={Math.max(0, e.ini + en)} durationInFrames={dur} layout="none"><Audio src={s(n)} volume={v} /></Sequence>;
  if (e.t === "gancho") return <>{toca("obturador", 4, 0.55, 20)}{toca("subida", Math.max(0, e.golpe - 30), 0.35, 34)}{toca("impacto", e.golpe - 1, 0.95)}{toca("whoosh", e.golpe + 8, 0.2)}</>;
  if (e.t === "plano") return <>{toca("papel", 4, 0.45, 24)}{toca("subida", Math.max(0, e.golpe - 30), 0.35, 34)}{toca("impacto", e.golpe - 1, 0.85)}</>;
  if (e.t === "dato" || e.t === "datoEspacio") return <>{toca("whoosh", -2, 0.26)}{toca("swish", e.dur - 6, 0.14, 24)}</>;
  if (e.t === "mirada") return <>{toca("swish", -1, 0.3, 30)}</>;
  if (e.t === "cuenta") return <>{[0, 1, 2].map((k) => toca("tic", Math.round((k * e.dur) / 3), 0.9, 14))}{toca("subida", 2, 0.16, e.dur)}</>;
  if (e.t === "precio") return <>{toca("revelar", -1, 0.8)}{toca("impacto", 0, 0.5)}</>;
  if (e.t === "mensaje") return <>{toca("ping", 2, 0.5)}{toca("ping", 34, 0.5)}</>;
  if (e.t === "cierre") return <>{toca("whoosh", -2, 0.26)}{toca("ping", 16, 0.4)}</>;
  return null;
};
/** Muestra: se nota que es de Vuupy sin taparle nada al negocio */
const Muestra: React.FC = () => {
  const p = useP();
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: 44, top: 96, display: "flex", alignItems: "center", gap: 12, background: "rgba(10,10,12,.62)", borderRadius: 40, padding: "10px 22px 11px" }}>
        <div style={{ width: 12, height: 12, borderRadius: 12, background: "#fff" }} /><div style={{ fontFamily: MONO, fontWeight: 500, fontSize: 25, letterSpacing: "0.08em", color: "#fff" }}>MUESTRA · VUUPY</div></div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 52, display: "flex", justifyContent: "center" }}><div style={{ background: "rgba(10,10,12,.5)", borderRadius: 30, padding: "7px 20px 8px", fontFamily: INTER, fontWeight: 500, fontSize: 23, color: "rgba(255,255,255,.92)" }}>Muestra de Vuupy con fotos de @{p.marca.usuario}</div></div>
    </AbsoluteFill>
  );
};
const Dentro: React.FC = () => {
  const p = useP(); const f = useCurrentFrame(); const fin = p.escenas[p.escenas.length - 1]; const total = fin.ini + fin.dur; const g = p.escenas[0].golpe as number; const voces = p.escenas.filter((e) => e.voz && p.voz).map((e) => [e.ini + (e.vozEn ?? 2), e.ini + (e.vozEn ?? 2) + Math.ceil((e.voz![1] - e.voz![0]) * 30)] as const);
  // Cada golpe de la música empuja un poquito la imagen: hasta los momentos quietos se sienten vivos
  const U = p.pulso ?? 0; const q = U && f >= g ? (f - g) % (U * 2) : 99; const late = Math.exp(-q / 3.2);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <AbsoluteFill style={{ transform: `scale(${1 + 0.02 * late})` }}>
      {p.escenas.map((e, k) => { const C = TIPOS[e.t]; const cola = p.escenas[k + 1]?.t === "mirada" ? 10 : 0; return <Sequence key={k} from={e.ini} durationInFrames={e.dur + cola}><C e={e} /></Sequence>; })}
      </AbsoluteFill>
      <Grano op={p.piel === "motor" ? 0.14 : 0.08} />
      {p.muestra && <Muestra />}
      <Audio src={s(`musica-${p.musica}`)} startFrom={Math.round(p.musicaDesde * 30)} volume={(x) => { const [con, sin] = NIVEL[p.musica] ?? [0.2, 0.5]; const d = Math.min(...voces.map(([i, j]) => (x < i ? i - x : x > j ? x - j : 0)), 99); const v = con + (sin - con) * Math.min(1, d / 7); return (x < g ? Math.min(v, con * 1.25) : v) * interpolate(x, [total - 22, total], [1, 0], clamp); }} />
      {p.voz && p.escenas.map((e, k) => e.voz && <Sequence key={`v${k}`} from={e.ini + (e.vozEn ?? 2)} durationInFrames={Math.ceil((e.voz[1] - e.voz[0]) * 30) + 3} layout="none"><Audio src={staticFile(p.voz!)} startFrom={Math.round(e.voz[0] * 30)} volume={1} /></Sequence>)}
      {p.escenas.map((e, k) => <Sonido key={`s${k}`} e={e} />)}
      {f < 0 && <div style={{ fontFamily: ANTON }} />}
    </AbsoluteFill>
  );
};
const Vitrina: React.FC<Props> = (p) => { const listo = useLetras(); return <Proveedor p={p}>{listo ? <Dentro /> : null}</Proveedor>; };
const Ficha: React.FC<Props> = (p) => { const listo = useLetras(); const f = useCurrentFrame(); return <Proveedor p={p}>{listo ? <Lamina n={f} /> : null}</Proveedor>; };

const vacio = { piel: "motor", semilla: 0, marca: { nombre: "", acento: "#F0303A", fondo: "#101014", avatar: "a.jpg", linea: "" }, base: "", fotos: [], escenas: [{ t: "cierre", ini: 0, dur: 30, golpe: 0 }], voz: null, musica: "energia", musicaDesde: 0, muestra: true, laminas: [] } as unknown as Props;
const Raiz: React.FC = () => (
  <>
    <Composition id="Vitrina" component={Vitrina as any} width={1080} height={1920} fps={30} durationInFrames={300} defaultProps={vacio as any} calculateMetadata={({ props }: any) => { const u = props.escenas[props.escenas.length - 1]; return { durationInFrames: u.ini + u.dur }; }} />
    <Composition id="Ficha" component={Ficha as any} width={1080} height={1350} fps={30} durationInFrames={6} defaultProps={vacio as any} />
  </>
);
void Still;
registerRoot(Raiz);
