import "@fontsource/playfair-display/400.css";
import "@fontsource/playfair-display/400-italic.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/700.css";
import "@fontsource/inter/800.css";
import "@fontsource/inter/900.css";
import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { COLA_TARJETA, type Escena, type Imagen, type Palabra, type VideoProps } from "./schema";

/**
 * Plantilla "editorial" para clientes (9-dic, a partir de los reels de JJ Autos): fondo blanco, el logo arriba,
 * títulos que mezclan serif en cursiva con mayúsculas negras gruesas, una palabra en el color de la marca, píldoras,
 * fotos en tarjetas redondeadas, "VS", "SÍ / NO", subtítulos que se pintan palabra por palabra y un cierre con el logo
 * grande y la píldora de WhatsApp. Cada escena dice qué mostrar en `editorial` (ver schema.ts).
 */

const SERIF = "'Playfair Display', serif";
const SANS = "Inter, sans-serif";
const TINTA = "#111111";
const GRIS = "#C9C9C9";
const GRIS_TEXTO = "#6B6B6B";
const BLANCO = "#FFFFFF";

const src = (s: string) => (s.startsWith("http") ? s : staticFile(s));
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

type Colores = { acento: string; detalle: string };

/** Texto con [[palabras]] en el color de acento y saltos de línea con \n. */
const Rico: React.FC<{ t: string; acento: string }> = ({ t, acento }) => (
  <>
    {t.split("\n").map((linea, i) => (
      <React.Fragment key={i}>
        {i > 0 && <br />}
        {linea.split(/(\[\[[^\]]+\]\])/).map((p, j) =>
          p.startsWith("[[") ? <span key={j} style={{ color: acento }}>{p.slice(2, -2)}</span> : <React.Fragment key={j}>{p}</React.Fragment>,
        )}
      </React.Fragment>
    ))}
  </>
);
const plano = (t: string) => t.replace(/\[\[|\]\]/g, "");

/** Entrada suave: sube 40 px y aparece, con retraso en cuadros. */
const useEntrada = (retraso: number) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const e = spring({ frame: f - retraso, fps, config: { damping: 200, mass: 0.7 } });
  return { opacity: e, transform: `translateY(${interpolate(e, [0, 1], [40, 0])}px)` };
};
const usePop = (retraso: number) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const e = spring({ frame: f - retraso, fps, config: { damping: 12, mass: 0.6 } });
  return { opacity: Math.min(1, e * 1.5), transform: `scale(${interpolate(e, [0, 1], [0.6, 1])})` };
};

const Entra: React.FC<{ d?: number; pop?: boolean; style?: React.CSSProperties; children: React.ReactNode }> = ({ d = 0, pop, style, children }) => {
  const a = useEntrada(d);
  const b = usePop(d);
  return <div style={{ ...style, ...(pop ? b : a) }}>{children}</div>;
};

const Etiqueta: React.FC<{ t: string }> = ({ t }) => (
  <div style={{ background: TINTA, color: BLANCO, fontFamily: SANS, fontWeight: 800, fontSize: 34, letterSpacing: 1, textTransform: "uppercase", padding: "14px 36px", borderRadius: 999 }}>{t}</div>
);
const Pildora: React.FC<{ t: string }> = ({ t }) => (
  <div style={{ border: `5px solid ${TINTA}`, color: TINTA, fontFamily: SANS, fontWeight: 800, fontSize: 42, letterSpacing: 1, textTransform: "uppercase", padding: "14px 44px", borderRadius: 999, background: BLANCO }}>{t}</div>
);
const Sobre: React.FC<{ t: string; color: string }> = ({ t, color }) => (
  <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 30, letterSpacing: 9, textTransform: "uppercase", color }}>{t}</div>
);
const Serif: React.FC<{ t: string; c: Colores; tam?: number; cursiva?: boolean }> = ({ t, c, tam = 100, cursiva = true }) => (
  <div style={{ fontFamily: SERIF, fontStyle: cursiva ? "italic" : "normal", fontWeight: 400, fontSize: tam, lineHeight: 1.08, color: TINTA, textAlign: "center" }}>
    <Rico t={t} acento={c.acento} />
  </div>
);
/** Mayúsculas negras gruesas; el tamaño baja con la línea más larga para que quepa en 960 px. */
const Grande: React.FC<{ t: string; c: Colores; max?: number }> = ({ t, c, max = 170 }) => {
  const largo = Math.max(...plano(t).split("\n").map((l) => l.length));
  const tam = Math.min(max, Math.floor(960 / (0.66 * Math.max(4, largo))));
  return (
    <div style={{ fontFamily: SANS, fontWeight: 900, fontSize: tam, lineHeight: 0.98, letterSpacing: -2, textTransform: "uppercase", color: TINTA, textAlign: "center" }}>
      <Rico t={t} acento={c.acento} />
    </div>
  );
};

/** Foto en tarjeta redondeada con un acercamiento lento. */
const Tarjeta: React.FC<{ im: Imagen; w: number; h: number; dur: number }> = ({ im, w, h, dur }) => {
  const f = useCurrentFrame();
  const z = interpolate(f, [0, Math.max(1, dur)], [1, 1.07], clamp);
  return (
    <div style={{ width: w, height: h, borderRadius: 40, overflow: "hidden", boxShadow: "0 30px 70px rgba(0,0,0,0.14)", background: "#f2f2f2" }}>
      {im.archivo && <Img src={src(im.archivo)} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${z})` }} />}
    </div>
  );
};
/** Si la escena trae varias fotos, rotan dentro de la misma tarjeta. */
const TarjetaRotando: React.FC<{ imgs: Imagen[]; w: number; h: number; dur: number }> = ({ imgs, w, h, dur }) => {
  const f = useCurrentFrame();
  const n = Math.max(1, imgs.length);
  const tramo = Math.max(1, Math.floor(dur / n));
  const i = Math.min(n - 1, Math.floor(f / tramo));
  return (
    <Sequence from={i * tramo} durationInFrames={dur} layout="none">
      <Tarjeta im={imgs[i]} w={w} h={h} dur={tramo + 20} />
    </Sequence>
  );
};

const Sello: React.FC<{ t: string; c: Colores; d: number; fondo?: string }> = ({ t, c, d, fondo }) => {
  const p = usePop(d);
  return (
    <div style={{ ...p, transform: `${p.transform} rotate(-6deg)`, background: fondo ?? c.acento, color: BLANCO, fontFamily: SANS, fontWeight: 900, fontSize: 46, letterSpacing: 2, textTransform: "uppercase", padding: "14px 40px", borderRadius: 999, boxShadow: "0 14px 30px rgba(0,0,0,0.18)" }}>
      {t}
    </div>
  );
};

/** Una escena según su `editorial.vista`. */
const Vista: React.FC<{ e: Escena; c: Colores; dur: number; logo?: string; contacto?: string }> = ({ e, c, dur, logo, contacto }) => {
  const f = useCurrentFrame();
  const ed = e.editorial ?? { vista: e.imagenes.length ? "foto" : "titulo", serif: e.titulo };
  const imgs = e.imagenes.filter((im) => im.archivo);
  const col: React.CSSProperties = { position: "absolute", left: 0, right: 0, top: 300, display: "flex", flexDirection: "column", alignItems: "center", gap: 34, padding: "0 60px" };

  if (ed.vista === "cierre") {
    const pulso = 1 + 0.06 * Math.sin(f / 6);
    return (
      <div style={{ ...col, top: 250, gap: 40 }}>
        {logo && <Entra pop><Img src={src(logo)} style={{ height: 380, objectFit: "contain", mixBlendMode: "multiply" }} /></Entra>}
        <Entra d={6}><div style={{ width: 170, height: 5, background: c.detalle, borderRadius: 3 }} /></Entra>
        {ed.serif && <Entra d={10}><Serif t={ed.serif} c={c} tam={74} /></Entra>}
        {contacto && (
          <Entra d={14} pop>
            <div style={{ position: "relative", marginTop: 30 }}>
              <div style={{ position: "absolute", inset: -16, borderRadius: 999, border: `6px solid ${c.acento}`, opacity: 0.22, transform: `scale(${pulso})` }} />
              <div style={{ display: "flex", alignItems: "center", gap: 22, background: TINTA, color: BLANCO, fontFamily: SANS, fontWeight: 800, fontSize: 56, padding: "24px 56px", borderRadius: 999 }}>
                <div style={{ width: 26, height: 26, borderRadius: 13, background: "#25D366" }} />
                {contacto}
              </div>
            </div>
          </Entra>
        )}
        {ed.texto && <Entra d={20}><div style={{ fontFamily: SANS, fontWeight: 500, fontSize: 34, color: GRIS_TEXTO }}>{ed.texto}</div></Entra>}
      </div>
    );
  }

  if (ed.vista === "sino") {
    const anillo = (i: number) => 1 + 0.08 * Math.max(0, Math.sin((f - i * 8) / 7));
    const boton = (t: string, fondo: string, i: number) => (
      <Entra d={14 + i * 5} pop>
        <div style={{ position: "relative", width: 300, height: 300 }}>
          <div style={{ position: "absolute", inset: -22, borderRadius: "50%", border: `4px solid ${fondo}`, opacity: 0.25, transform: `scale(${anillo(i)})` }} />
          <div style={{ width: 300, height: 300, borderRadius: "50%", background: fondo, color: BLANCO, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: SANS, fontWeight: 900, fontSize: 120 }}>{t}</div>
        </div>
      </Entra>
    );
    return (
      <div style={col}>
        {ed.serif && <Entra><Serif t={ed.serif} c={c} tam={96} /></Entra>}
        {ed.grande && <Entra d={4}><Grande t={ed.grande} c={c} max={160} /></Entra>}
        {ed.pildora && <Entra d={9}><Pildora t={ed.pildora} /></Entra>}
        <div style={{ display: "flex", gap: 60, marginTop: 10 }}>
          {boton((ed.opciones?.[0] ?? "Sí").toUpperCase(), TINTA, 0)}
          {boton((ed.opciones?.[1] ?? "No").toUpperCase(), c.acento, 1)}
        </div>
      </div>
    );
  }

  if (ed.vista === "cifra") {
    return (
      <div style={{ ...col, top: 330, gap: 40 }}>
        {ed.etiqueta && <Entra><Etiqueta t={ed.etiqueta} /></Entra>}
        {ed.grande && <Entra d={4}><Grande t={ed.grande} c={c} max={130} /></Entra>}
        <div style={{ display: "flex", alignItems: "center", gap: 30, position: "relative", marginTop: 20 }}>
          {ed.antes && <Entra d={8}><div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 190, color: TINTA, letterSpacing: -6 }}>{ed.antes}</div></Entra>}
          {ed.antes && ed.despues && <Entra d={12}><div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 120, color: TINTA }}>→</div></Entra>}
          {ed.despues && (
            <div style={{ position: "relative" }}>
              {ed.insignia && <div style={{ position: "absolute", top: -60, right: -10 }}><Sello t={ed.insignia} c={c} d={22} /></div>}
              <Entra d={16} pop><div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 190, color: c.acento, letterSpacing: -6 }}>{ed.despues}</div></Entra>
            </div>
          )}
        </div>
        {ed.texto && <Entra d={20}><div style={{ fontFamily: SANS, fontWeight: 500, fontSize: 40, color: GRIS_TEXTO, textAlign: "center" }}>{ed.texto}</div></Entra>}
      </div>
    );
  }

  if (ed.vista === "versus") {
    const [a, b] = [imgs[0], imgs[1] ?? imgs[0]];
    return (
      <div style={{ ...col, top: 290, gap: 44 }}>
        {ed.serif && <Entra><Serif t={ed.serif} c={c} tam={84} /></Entra>}
        <div style={{ display: "flex", alignItems: "center", gap: 24, position: "relative" }}>
          {a && <Entra d={5}><Tarjeta im={a} w={450} h={560} dur={dur} /></Entra>}
          {b && <Entra d={9}><Tarjeta im={b} w={450} h={560} dur={dur} /></Entra>}
          <div style={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)" }}>
            <Entra d={14} pop>
              <div style={{ width: 130, height: 130, borderRadius: "50%", background: BLANCO, border: `6px solid ${TINTA}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: SANS, fontWeight: 900, fontSize: 52, color: TINTA }}>VS</div>
            </Entra>
          </div>
        </div>
        {ed.opciones && (
          <div style={{ display: "flex", gap: 24 }}>
            {ed.opciones.map((o, i) => (
              <Entra key={i} d={20 + i * 5} pop>
                <div style={{ width: 450, display: "flex", justifyContent: "center" }}><Etiqueta t={o} /></div>
              </Entra>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (ed.vista === "auto") {
    return (
      <div style={{ ...col, top: 280, gap: 22 }}>
        {ed.sobre && <Entra><Sobre t={ed.sobre} color={GRIS_TEXTO} /></Entra>}
        {ed.serif && <Entra d={3}><Serif t={ed.serif} c={c} tam={120} cursiva={false} /></Entra>}
        {imgs.length > 0 && (
          <div style={{ position: "relative", marginTop: 20 }}>
            <Entra d={7}><TarjetaRotando imgs={imgs} w={960} h={700} dur={dur} /></Entra>
            {ed.sello && <div style={{ position: "absolute", left: 30, bottom: -36 }}><Sello t={ed.sello} c={c} d={16} /></div>}
          </div>
        )}
      </div>
    );
  }

  if (ed.vista === "foto") {
    return (
      <div style={{ ...col, top: 290, gap: 30 }}>
        {ed.sobre && <Entra><Sobre t={ed.sobre} color={GRIS_TEXTO} /></Entra>}
        {imgs.length > 0 && (
          <div style={{ position: "relative" }}>
            <Entra d={4}><TarjetaRotando imgs={imgs} w={960} h={680} dur={dur} /></Entra>
            {ed.sello && <div style={{ position: "absolute", left: 0, right: 0, bottom: -40, display: "flex", justifyContent: "center" }}><Sello t={ed.sello} c={c} d={12} /></div>}
          </div>
        )}
        {ed.serif && <div style={{ marginTop: ed.sello ? 40 : 10 }}><Entra d={10}><Serif t={ed.serif} c={c} tam={84} cursiva={false} /></Entra></div>}
        {ed.texto && <Entra d={14}><Serif t={ed.texto} c={c} tam={58} cursiva={false} /></Entra>}
      </div>
    );
  }

  // titulo: píldoras, línea corta, serif, mayúsculas y, si hay, una o dos fotos debajo
  return (
    <div style={{ ...col, top: 300, gap: 26 }}>
      {ed.etiqueta && <Entra><Etiqueta t={ed.etiqueta} /></Entra>}
      {ed.pildora && <Entra><Pildora t={ed.pildora} /></Entra>}
      {ed.sobre && <Entra><Sobre t={ed.sobre} color={c.acento} /></Entra>}
      {ed.serif && <Entra d={3}><Serif t={ed.serif} c={c} tam={imgs.length ? 80 : ed.grande ? 92 : 118} /></Entra>}
      {ed.grande && <Entra d={6}><Grande t={ed.grande} c={c} max={imgs.length ? 128 : 170} /></Entra>}
      {ed.texto && <Entra d={9}><Serif t={ed.texto} c={c} tam={66} cursiva={false} /></Entra>}
      {imgs.length > 0 && (
        <div style={{ position: "relative", display: "flex", gap: 22, marginTop: 24 }}>
          {imgs.slice(0, 2).map((im, i) => (
            <Entra key={i} d={11 + i * 4}><Tarjeta im={im} w={imgs.length > 1 ? 460 : 940} h={imgs.length > 1 ? 400 : 420} dur={dur} /></Entra>
          ))}
          {ed.sello && <div style={{ position: "absolute", left: 0, right: 0, bottom: -36, display: "flex", justifyContent: "center" }}><Sello t={ed.sello} c={c} d={20} fondo={TINTA} /></div>}
        </div>
      )}
    </div>
  );
};

/** Subtítulos que se pintan: lo dicho en negro, la palabra que suena en el acento y lo que falta en gris claro. */
const Subtitulos: React.FC<{ palabras: Palabra[]; acento: string; desde: number; hasta: number }> = ({ palabras, acento, desde, hasta }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps + desde;
  const enEscena = palabras.filter((p) => p.inicio >= desde - 0.05 && p.inicio < hasta - 0.02);
  if (!enEscena.length) return null;
  const grupos: Palabra[][] = [];
  let actual: Palabra[] = [];
  let largo = 0;
  for (const p of enEscena) {
    if (actual.length && largo + p.texto.length + 1 > 30) { grupos.push(actual); actual = []; largo = 0; }
    actual.push(p);
    largo += p.texto.length + 1;
  }
  if (actual.length) grupos.push(actual);
  const g = [...grupos].reverse().find((gr) => gr[0].inicio <= t + 0.05) ?? grupos[0];
  return (
    <div style={{ position: "absolute", left: 70, right: 70, top: 1330, textAlign: "center", fontFamily: SANS, fontWeight: 800, fontSize: 50, lineHeight: 1.25 }}>
      {g.map((p, i) => {
        const color = t >= p.fin ? TINTA : t >= p.inicio ? acento : GRIS;
        return <span key={i} style={{ color }}>{p.texto}{i < g.length - 1 ? " " : ""}</span>;
      })}
    </div>
  );
};

export const EditorialVideo: React.FC<VideoProps> = ({ guion, timing, audio, musica }) => {
  const { fps, durationInFrames } = useVideoConfig();
  const c: Colores = { acento: guion.marca?.acento ?? "#B5122F", detalle: guion.marca?.detalle ?? "#B8935A" };
  const logo = guion.logo?.archivo;
  const contacto = guion.marca?.contacto ? `WhatsApp ${guion.marca.contacto}` : undefined;
  const n = guion.escenas.length;
  const inicio = (i: number) => Math.round(timing.escenas[i].inicio * fps);
  return (
    <AbsoluteFill style={{ background: BLANCO }}>
      {audio && <Audio src={staticFile(audio)} />}
      {musica && <Audio src={staticFile(musica)} volume={0.07} />}
      {guion.escenas.map((e, i) => {
        const desde = i === 0 ? 0 : inicio(i);
        const hasta = i === n - 1 ? durationInFrames : inicio(i + 1);
        const dur = Math.max(1, hasta - desde);
        const esCierre = e.editorial?.vista === "cierre";
        const finVoz = i === n - 1 ? timing.duracion + COLA_TARJETA : timing.escenas[i + 1].inicio;
        return (
          <Sequence key={i} from={desde} durationInFrames={dur}>
            {!esCierre && logo && (
              <div style={{ position: "absolute", top: 90, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
                <Img src={src(logo)} style={{ height: 150, objectFit: "contain", mixBlendMode: "multiply" }} />
              </div>
            )}
            <Vista e={e} c={c} dur={dur} logo={logo} contacto={contacto} />
            <Subtitulos palabras={timing.palabras} acento={c.acento} desde={desde / fps} hasta={finVoz} />
            {e.editorial?.nota && (
              <div style={{ position: "absolute", left: 120, right: 120, top: 1560, textAlign: "center", fontFamily: SANS, fontWeight: 500, fontSize: 28, lineHeight: 1.35, color: GRIS_TEXTO }}>{e.editorial.nota}</div>
            )}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
