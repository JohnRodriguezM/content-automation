import React from "react";
import { AbsoluteFill, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { VideoProps } from "./schema";

/**
 * Abre el video con un clip real de John (experimento E3 de estrategia.md): el clip va primero, con su frase como
 * subtítulo, y después el video de siempre corrido esos segundos. Dentro de la Sequence, useVideoConfig() del video
 * devuelve su propia duración, así que la tarjeta final y la música quedan donde siempre.
 * Cierre (video del Día, E9, 16-dic): otro clip de John después de la tarjeta final, con su frase como subtítulo.
 */
const Frase: React.FC<{ texto: string; cuadros: number }> = ({ texto, cuadros }) => {
  const f = useCurrentFrame();
  const entra = interpolate(f, [0, 5], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const sale = interpolate(f, [cuadros - 4, cuadros], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    // Arriba de la cabeza (16-dic): en los clips de John la cara queda en la mitad y abajo tapa la interfaz de TikTok
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", paddingTop: 330 }}>
      <div
        style={{
          maxWidth: 940, textAlign: "center", fontFamily: "Oswald, sans-serif", fontWeight: 700, fontSize: texto.length > 90 ? 56 : texto.length > 55 ? 68 : 84, lineHeight: 1.08,
          color: "#fff", textTransform: "uppercase", letterSpacing: -1, opacity: Math.min(entra, sale),
          transform: `translateY(${(1 - entra) * 24}px)`, textShadow: "0 6px 26px rgba(0,0,0,0.9), 0 0 4px rgba(0,0,0,0.9)",
        }}
      >
        {texto}
      </div>
    </AbsoluteFill>
  );
};

export function conApertura(Video: React.FC<VideoProps>): React.FC<VideoProps> {
  const ConApertura: React.FC<VideoProps> = (props) => {
    const { fps, durationInFrames } = useVideoConfig();
    const a = props.apertura;
    const c = props.cierre;
    if (!a && !c) return <Video {...props} />;
    const n = a ? Math.round(a.duracion * fps) : 0;
    const m = c ? Math.round(c.duracion * fps) : 0;
    return (
      <AbsoluteFill style={{ background: "#000" }}>
        {a && (
          <Sequence durationInFrames={n}>
            <OffthreadVideo src={staticFile(a.src)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            <Frase texto={a.texto} cuadros={n} />
          </Sequence>
        )}
        <Sequence from={n} durationInFrames={durationInFrames - n - m}>
          <Video {...props} />
        </Sequence>
        {c && (
          <Sequence from={durationInFrames - m} durationInFrames={m}>
            <OffthreadVideo src={staticFile(c.src)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            <Frase texto={c.texto} cuadros={m} />
          </Sequence>
        )}
      </AbsoluteFill>
    );
  };
  return ConApertura;
}
