import "@fontsource/oswald/700.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/600.css";
import React from "react";
import { AbsoluteFill, Audio, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

/**
 * Clip de muestra de 10 s para escribirle a un negocio: 2,5 s con su nombre, 6 s de un video real del canal
 * y 1,5 s de cierre. No lleva voz propia: el pedazo del canal ya trae la voz y la música.
 */

export type DemoProps = {
  negocio: string;
  categoria?: string;
  ciudad?: string;
  muestra: string; // ruta dentro de public/ (p. ej. "demo/muestra.mp4")
  inicio?: number; // segundo del video del canal donde empieza el pedazo
  oferta?: "planes" | "historia"; // planes: negocios (videos que se publican solos); historia: marcas (video documental)
};

const CIERRES = {
  planes: { pregunta: "¿Hacemos el de", linea: "Videos con guion, voz y edición que se publican solos en tu Instagram y tu Facebook." },
  historia: { pregunta: "¿Contamos la de", linea: "Un video documental sobre tu marca, en TikTok, Instagram y Facebook." },
};

const ROJO = "#E5372B";
const AMARILLO = "#FFD43B";
const FONDO = "#0a111c";
const GRUESA = "Oswald, sans-serif";
const TEXTO = "Inter, sans-serif";

export const FPS_DEMO = 30;
const INTRO = 75; // 2,5 s
const MUESTRA = 180; // 6 s
const CIERRE = 45; // 1,5 s
export const DURACION_DEMO = INTRO + MUESTRA + CIERRE;

const tamNombre = (n: string) => (n.length <= 12 ? 120 : n.length <= 18 ? 96 : n.length <= 26 ? 78 : n.length <= 36 ? 64 : 54);

const Entra: React.FC<{ desde: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ desde, children, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - desde, fps, config: { damping: 14, mass: 0.6 } });
  return (
    <div style={{ ...style, opacity: interpolate(s, [0, 1], [0, 1]), transform: `translateY(${interpolate(s, [0, 1], [40, 0])}px) scale(${interpolate(s, [0, 1], [0.96, 1])})` }}>
      {children}
    </div>
  );
};

const Caja: React.FC<{ fondo: string; color: string; tam: number; children: React.ReactNode }> = ({ fondo, color, tam, children }) => (
  <span style={{ display: "inline-block", background: fondo, color, fontFamily: GRUESA, fontWeight: 700, fontSize: tam, lineHeight: 1.05, textTransform: "uppercase", padding: "6px 24px", boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" }}>
    {children}
  </span>
);

const Fondo: React.FC = () => (
  <AbsoluteFill style={{ background: `radial-gradient(120% 70% at 50% 35%, #16233a 0%, ${FONDO} 70%)` }} />
);

const Intro: React.FC<DemoProps> = ({ negocio, categoria, ciudad }) => {
  const frame = useCurrentFrame();
  const sale = interpolate(frame, [INTRO - 8, INTRO], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const linea = [categoria, ciudad].filter(Boolean).join(" · ");
  return (
    <AbsoluteFill style={{ opacity: sale }}>
      <Fondo />
      <AbsoluteFill style={{ justifyContent: "center", padding: "0 80px", gap: 34 }}>
        <Entra desde={0}>
          <div style={{ fontFamily: TEXTO, fontWeight: 600, fontSize: 40, color: "#9fb0c8", letterSpacing: 4, textTransform: "uppercase" }}>Muestra para</div>
        </Entra>
        <Entra desde={5}>
          <Caja fondo={AMARILLO} color={FONDO} tam={tamNombre(negocio)}>{negocio}</Caja>
        </Entra>
        <Entra desde={12} style={{ marginTop: 40 }}>
          <div style={{ fontFamily: GRUESA, fontWeight: 700, fontSize: 150, lineHeight: 1.02, color: "#fff", textTransform: "uppercase", letterSpacing: -1 }}>Así se vería</div>
        </Entra>
        <Entra desde={18}>
          <Caja fondo={ROJO} color="#fff" tam={150}>tu historia</Caja>
        </Entra>
        {linea && (
          <Entra desde={26} style={{ marginTop: 20 }}>
            <div style={{ fontFamily: TEXTO, fontWeight: 400, fontSize: 42, color: "#9fb0c8" }}>{linea}</div>
          </Entra>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Muestra: React.FC<DemoProps> = ({ muestra, inicio = 0 }) => {
  const frame = useCurrentFrame();
  const entra = interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp" });
  const zoom = interpolate(frame, [0, 8], [1.06, 1], { extrapolateRight: "clamp" });
  const vol = (f: number) => interpolate(f, [0, 6, MUESTRA - 10, MUESTRA], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: FONDO }}>
      <AbsoluteFill style={{ opacity: entra, transform: `scale(${zoom})` }}>
        <OffthreadVideo src={staticFile(muestra)} startFrom={Math.round(inicio * FPS_DEMO)} volume={vol} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </AbsoluteFill>
      <div style={{ position: "absolute", top: 110, left: 60, background: "rgba(10,17,28,0.78)", borderRadius: 40, padding: "12px 28px", fontFamily: TEXTO, fontWeight: 600, fontSize: 34, color: AMARILLO, letterSpacing: 2, textTransform: "uppercase", opacity: entra }}>
        Ejemplo real del canal
      </div>
    </AbsoluteFill>
  );
};

const Cierre: React.FC<DemoProps> = ({ negocio, oferta = "planes" }) => (
  <AbsoluteFill>
    <Fondo />
    <AbsoluteFill style={{ justifyContent: "center", padding: "0 80px", gap: 30 }}>
      <Entra desde={0}>
        <div style={{ fontFamily: GRUESA, fontWeight: 700, fontSize: CIERRES[oferta].pregunta.length > 14 ? 116 : 132, lineHeight: 1.02, color: "#fff", textTransform: "uppercase", letterSpacing: -1, whiteSpace: "nowrap" }}>{CIERRES[oferta].pregunta}</div>
      </Entra>
      <Entra desde={4}>
        <Caja fondo={AMARILLO} color={FONDO} tam={tamNombre(negocio)}>{negocio}?</Caja>
      </Entra>
      <Entra desde={10} style={{ marginTop: 30 }}>
        <div style={{ fontFamily: TEXTO, fontWeight: 400, fontSize: 44, lineHeight: 1.3, color: "#c9d4e3" }}>{CIERRES[oferta].linea}</div>
      </Entra>
      <Entra desde={14} style={{ marginTop: 40 }}>
        <div style={{ fontFamily: TEXTO, fontWeight: 600, fontSize: 36, color: "#9fb0c8" }}>John · Marcas de Colombia</div>
      </Entra>
    </AbsoluteFill>
  </AbsoluteFill>
);

export const Demo: React.FC<DemoProps> = (props) => (
  <AbsoluteFill style={{ background: FONDO }}>
    <Sequence durationInFrames={INTRO}>
      <Intro {...props} />
      <Audio src={staticFile("sonidos/musica-tension.mp3")} startFrom={600} volume={(f) => interpolate(f, [0, 6, INTRO - 10, INTRO], [0, 1, 1, 0], { extrapolateRight: "clamp" })} />
    </Sequence>
    <Sequence from={INTRO - 6} durationInFrames={20}>
      <Audio src={staticFile("sonidos/whoosh.mp3")} volume={0.6} />
    </Sequence>
    <Sequence from={INTRO} durationInFrames={MUESTRA}>
      <Muestra {...props} />
    </Sequence>
    <Sequence from={INTRO + MUESTRA} durationInFrames={CIERRE}>
      <Cierre {...props} />
      <Audio src={staticFile("sonidos/ping.mp3")} volume={0.7} />
      <Audio src={staticFile("sonidos/musica-tension.mp3")} startFrom={660} volume={(f) => interpolate(f, [0, 6, CIERRE - 8, CIERRE], [0, 0.9, 0.9, 0], { extrapolateRight: "clamp" })} />
    </Sequence>
  </AbsoluteFill>
);
