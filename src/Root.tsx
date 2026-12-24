import React from "react";
import { Composition, registerRoot } from "remotion";
import { Video } from "./Video";
import { MotionVideo } from "./Motion";
import { MixtoVideo } from "./Mixto";
import { TableroVideo } from "./Tablero";
import { DocumentalVideo } from "./Documental";
import { EditorialVideo } from "./Editorial";
import { ProVideo } from "./Pro";
import { conApertura } from "./Apertura";
import { ImpactoVideo } from "./Impacto";
import { COLA_IMPACTO } from "./plantillas";
import { IAVideo } from "./IA2";
import { CineVideo, COLA_CINE, FPS_CINE } from "./Cine";
import { Portada } from "./Portada";
import { Carrusel, type CarruselProps } from "./Carrusel";
import { Demo, DURACION_DEMO, FPS_DEMO, type DemoProps } from "./Demo";
import { COLA_TARJETA, guionSchema, type VideoProps } from "./schema";
import ejemplo from "../guiones/2026-11-05-kodak-camara-digital.json";
import { estimarTiming } from "./timing";

const FPS = 30;
const DocumentalConApertura = conApertura(DocumentalVideo);

const Root: React.FC = () => {
  const guion = guionSchema.parse(ejemplo);
  const comun = {
    width: 1080,
    height: 1920,
    fps: FPS,
    durationInFrames: FPS * 10,
    defaultProps: { guion, timing: estimarTiming(guion), audio: null, musica: null } satisfies VideoProps,
    calculateMetadata: ({ props }: { props: VideoProps }) => ({
      // con tarjeta final, COLA_TARJETA s más; con apertura (clip de John, E3), su duración antes del video; con cierre (Día), después
      durationInFrames: Math.round((props.apertura?.duracion ?? 0) * FPS) + Math.ceil((props.timing.duracion + (props.usuario ? COLA_TARJETA : 0.6)) * FPS) + Math.round((props.cierre?.duracion ?? 0) * FPS),
    }),
  };
  return (
    <>
      {/* Documental: fotos reales con fondo desenfocado */}
      <Composition id="Video" component={Video} {...comun} />
      {/* Motion 2D: íconos planos y tipografía cinética */}
      <Composition id="Motion" component={MotionVideo} {...comun} />
      {/* Mixto: fotos reales con gráficos animados encima (formato principal) */}
      <Composition id="Mixto" component={MixtoVideo} {...comun} />
      {/* Tablero de investigación: pruebas clavadas, hilo rojo y cámara que recorre el tablero */}
      <Composition id="Tablero" component={TableroVideo} {...comun} />
      {/* Documental premium: mapas, recortes de prensa, cifras y fotos de archivo con sonido */}
      <Composition id="Documental" component={DocumentalConApertura} {...comun} />
      {/* Impacto (22-dic): videos de marcas de John; el cuadro 0 es la portada, pistas y respuesta, sin tarjeta final */}
      <Composition
        id="Impacto"
        component={ImpactoVideo}
        {...comun}
        calculateMetadata={({ props }: { props: VideoProps }) => ({
          durationInFrames: Math.round((props.apertura?.duracion ?? 0) * FPS) + Math.ceil((props.timing.duracion + COLA_IMPACTO) * FPS) + Math.round((props.cierre?.duracion ?? 0) * FPS),
        })}
      />
      {/* IA v2 (22-dic): videos de IA de John con el elenco de robots (src/Robot.tsx) */}
      <Composition
        id="IA"
        component={IAVideo}
        {...comun}
        calculateMetadata={({ props }: { props: VideoProps }) => ({
          durationInFrames: Math.round((props.apertura?.duracion ?? 0) * FPS) + Math.ceil((props.timing.duracion + COLA_IMPACTO) * FPS) + Math.round((props.cierre?.duracion ?? 0) * FPS),
        })}
      />
      {/* Cine (23-dic): escenas realistas de blender/cine a 24 cuadros por segundo; termina seco en la última frase */}
      <Composition
        id="Cine"
        component={CineVideo}
        {...comun}
        fps={FPS_CINE}
        calculateMetadata={({ props }: { props: VideoProps }) => ({ durationInFrames: Math.round((props.apertura?.duracion ?? 0) * FPS_CINE) + Math.ceil((props.timing.duracion + COLA_CINE) * FPS_CINE) + Math.round((props.cierre?.duracion ?? 0) * FPS_CINE) })}
      />
      {/* Editorial: fondo blanco y diseño de revista, para clientes (plantilla "editorial" en el guion) */}
      <Composition id="Editorial" component={EditorialVideo} {...comun} />
      {/* Pro: video real o 3D a pantalla completa con datos, precio, versus y cierre (plantilla "pro", clientes) */}
      <Composition id="Pro" component={ProVideo} {...comun} />
      {/* Clip de 10 s para escribirle a un negocio: su nombre + un pedazo real del canal + cierre */}
      <Composition
        id="Demo"
        component={Demo}
        width={1080}
        height={1920}
        fps={FPS_DEMO}
        durationInFrames={DURACION_DEMO}
        defaultProps={{ negocio: "Panadería La Espiga", categoria: "Panadería", ciudad: "Bogotá", muestra: "demo/muestra.mp4", inicio: 0 } satisfies DemoProps}
      />
      {/* Portada para la cuadrícula del perfil (un cuadro, se exporta como JPG) */}
      <Composition id="Portada" component={Portada} {...comun} durationInFrames={1} calculateMetadata={undefined} />
      {/* Carrusel de Instagram 4:5 sacado del guion: una lámina por render (pipeline/carrusel.ts) */}
      <Composition id="Carrusel" component={Carrusel} width={1080} height={1350} fps={FPS} durationInFrames={1} defaultProps={{ guion, lamina: 1, usuario: null } satisfies CarruselProps} />
    </>
  );
};

registerRoot(Root);
