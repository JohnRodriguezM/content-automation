import "@fontsource/poppins/600.css";
import "@fontsource/poppins/800.css";
import "@fontsource/poppins/900.css";
import "@fontsource/playfair-display/400.css";
import "@fontsource/playfair-display/400-italic.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/700.css";
import React from "react";
import {
  AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig,
} from "remotion";
import type { Escena, Palabra, VideoProps } from "./schema";

/**
 * Plantilla "pro" para clientes (9-dic, JJ Autos): video real (sus reels, tomas propias o escenas 3D de Blender) a
 * pantalla completa, con capas encima: datos grandes que cuentan ("252 HP"), precio que se revela, pregunta con
 * cuenta regresiva, lista que se va marcando, versus partido en dos, ficha del carro y cierre con WhatsApp.
 * Cuatro temas: recorrido (blanco grueso, como sus reels), cine (franjas negras, grano, serif), juego (amarillo y
 * negro) y noche (negro y dorado). Sin voz, cada escena dura `pro.duracion` y manda la música.
 */

type Tema = "recorrido" | "cine" | "juego" | "noche";
const POP = "Poppins, sans-serif";
const SERIF = "'Playfair Display', serif";
const INTER = "Inter, sans-serif";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const src = (s: string) => (s.startsWith("http") ? s : staticFile(s));

const PALETA: Record<Tema, { acento: string; texto: string; sub: string; fondo: string }> = {
  recorrido: { acento: "#FFD60A", texto: "#FFFFFF", sub: "#FFFFFF", fondo: "#0B0B0C" },
  cine: { acento: "#E9D8B4", texto: "#F4EFE6", sub: "#F4EFE6", fondo: "#050505" },
  juego: { acento: "#FFD60A", texto: "#FFFFFF", sub: "#FFFFFF", fondo: "#111111" },
  noche: { acento: "#C9A45C", texto: "#FFFFFF", sub: "#FFFFFF", fondo: "#070707" },
};

const sombra = "0 6px 30px rgba(0,0,0,0.55), 0 2px 6px rgba(0,0,0,0.6)";

/** [[palabra]] en el color de acento y \n parte la línea. */
const Rico: React.FC<{ t: string; acento: string }> = ({ t, acento }) => (
  <>
    {t.split("\n").map((l, i) => (
      <React.Fragment key={i}>
        {i > 0 && <br />}
        {l.split(/(\[\[[^\]]+\]\])/).map((p, j) => (p.startsWith("[[") ? <span key={j} style={{ color: acento }}>{p.slice(2, -2)}</span> : <React.Fragment key={j}>{p}</React.Fragment>))}
      </React.Fragment>
    ))}
  </>
);

const useResorte = (retraso = 0, damping = 14) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - retraso, fps, config: { damping, mass: 0.7 } });
};
const Pop: React.FC<{ d?: number; style?: React.CSSProperties; children: React.ReactNode; desde?: number }> = ({ d = 0, style, children, desde = 0.55 }) => {
  const e = useResorte(d, 11);
  return <div style={{ ...style, opacity: Math.min(1, e * 1.6), transform: `scale(${interpolate(e, [0, 1], [desde, 1])})` }}>{children}</div>;
};
const Sube: React.FC<{ d?: number; style?: React.CSSProperties; children: React.ReactNode }> = ({ d = 0, style, children }) => {
  const e = useResorte(d, 200);
  return <div style={{ ...style, opacity: e, transform: `translateY(${interpolate(e, [0, 1], [50, 0])}px)` }}>{children}</div>;
};

/** Velocidad del clip: la pedida, pero más lenta si así no alcanza a pasar de `hasta` dentro de la escena. */
const velocidad = (c: { desde: number; hasta?: number; vel?: number }, cuadros: number, fps: number) => {
  const v = c.vel ?? 1;
  if (c.hasta === undefined) return v;
  return Math.max(0.2, Math.min(v, ((c.hasta - c.desde) * fps) / Math.max(1, cuadros)));
};

/** Fondo: pedazos de video que se cortan dentro de la escena, o fotos con un acercamiento lento. */
const Fondo: React.FC<{ e: Escena; dur: number; tema: Tema }> = ({ e, dur, tema }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const clips = e.pro?.clips ?? [];
  const fotos = e.imagenes.filter((i) => i.archivo);
  const lento = tema === "cine" ? 0.06 : 0.1;
  // Versus: pantalla partida en diagonal, el primer carro arriba y el segundo abajo
  if (e.pro?.capa === "versus" && clips.length + fotos.length >= 2) {
    const medios: React.ReactNode[] = [
      ...clips.map((c, i) => <OffthreadVideo key={`c${i}`} src={src(c.archivo)} startFrom={Math.round(c.desde * fps)} playbackRate={velocidad(c, dur, fps)} muted style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: c.foco ?? "50% 50%", transform: `scale(${c.zoom ?? 1})` }} />),
      ...fotos.map((im, i) => <Img key={`f${i}`} src={src(im.archivo!)} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${interpolate(f, [0, dur], [1.05, 1.12], clamp)})` }} />),
    ];
    const caja = (top: number, poligono: string, m: React.ReactNode, d: number) => (
      <div style={{ position: "absolute", left: 0, right: 0, top, height: 1000, overflow: "hidden", clipPath: poligono, transform: `translateX(${interpolate(f, [d, d + 10], [d ? 1080 : -1080, 0], { ...clamp, easing: (t) => 1 - Math.pow(1 - t, 3) })}px)` }}>{m}</div>
    );
    return (
      <AbsoluteFill style={{ background: "#000" }}>
        {caja(0, "polygon(0 0, 100% 0, 100% 90%, 0 100%)", medios[0], 0)}
        {caja(920, "polygon(0 8%, 100% 0, 100% 100%, 0 100%)", medios[1], 4)}
      </AbsoluteFill>
    );
  }
  if (clips.length) {
    const tramo = Math.max(1, Math.ceil(dur / clips.length));
    return (
      <AbsoluteFill>
        {clips.map((c, i) => {
          const z = (c.zoom ?? 1) * interpolate(f - i * tramo, [0, tramo], [1, 1 + lento * 0.6], clamp);
          return (
            <Sequence key={i} from={i * tramo} durationInFrames={i === clips.length - 1 ? dur - i * tramo : tramo} layout="none">
              <AbsoluteFill style={{ overflow: "hidden" }}>
                <OffthreadVideo
                  src={src(c.archivo)}
                  startFrom={Math.round(c.desde * fps)}
                  playbackRate={velocidad(c, i === clips.length - 1 ? dur - i * tramo : tramo, fps)}
                  muted
                  style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: c.foco ?? "50% 50%", transform: `scale(${z})`, transformOrigin: c.foco ?? "50% 50%" }}
                />
              </AbsoluteFill>
            </Sequence>
          );
        })}
      </AbsoluteFill>
    );
  }
  if (fotos.length) {
    const tramo = Math.max(1, Math.ceil(dur / fotos.length));
    return (
      <AbsoluteFill>
        {fotos.map((im, i) => {
          const local = f - i * tramo;
          const z = interpolate(local, [0, tramo], [1.04, 1.04 + lento], clamp);
          const x = interpolate(local, [0, tramo], [i % 2 ? -14 : 14, i % 2 ? 14 : -14], clamp);
          return (
            <Sequence key={i} from={i * tramo} durationInFrames={i === fotos.length - 1 ? dur - i * tramo : tramo} layout="none">
              <AbsoluteFill style={{ overflow: "hidden", background: "#000" }}>
                <Img src={src(im.archivo!)} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${z}) translateX(${x}px)` }} />
              </AbsoluteFill>
            </Sequence>
          );
        })}
      </AbsoluteFill>
    );
  }
  return <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 35%, #26262a 0%, ${PALETA[tema].fondo} 70%)` }} />;
};

/** Oscurece arriba y abajo para que se lean textos y subtítulos; en cine, franjas, grano y viñeta. */
const Tratamiento: React.FC<{ tema: Tema; capa?: string }> = ({ tema, capa }) => {
  const f = useCurrentFrame();
  const fuerte = capa === "cierre" || capa === "lista" || capa === "pregunta";
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill style={{ background: `linear-gradient(180deg, rgba(0,0,0,${tema === "cine" ? 0 : 0.5}) 0%, rgba(0,0,0,0) 28%, rgba(0,0,0,0) 55%, rgba(0,0,0,${tema === "cine" ? 0.2 : 0.72}) 100%)` }} />
      {fuerte && <AbsoluteFill style={{ background: "rgba(0,0,0,0.5)" }} />}
      {tema === "noche" && <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 40%, rgba(0,0,0,0.65) 100%)" }} />}
      {tema === "cine" && (
        <>
          <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.6) 100%)", mixBlendMode: "multiply" }} />
          <AbsoluteFill style={{ background: "rgba(255,170,90,0.06)", mixBlendMode: "overlay" }} />
          <svg width="1080" height="1920" style={{ position: "absolute", inset: 0, opacity: 0.11, mixBlendMode: "overlay" }}>
            <filter id="grano"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={f % 12} /></filter>
            <rect width="1080" height="1920" filter="url(#grano)" />
          </svg>
          <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 230, background: "#000" }} />
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 230, background: "#000" }} />
        </>
      )}
    </AbsoluteFill>
  );
};

/** Entrada de cada escena. */
const Transicion: React.FC<{ tipo?: string }> = ({ tipo }) => {
  const f = useCurrentFrame();
  if (tipo === "flash") return <AbsoluteFill style={{ background: "#fff", opacity: interpolate(f, [0, 7], [0.95, 0], clamp) }} />;
  if (tipo === "fundido") return <AbsoluteFill style={{ background: "#000", opacity: interpolate(f, [0, 12], [1, 0], clamp) }} />;
  return null;
};
const envoltura = (tipo: string | undefined, f: number): React.CSSProperties => {
  if (tipo === "zoom") {
    const e = interpolate(f, [0, 9], [1.22, 1], { ...clamp, easing: (t) => 1 - Math.pow(1 - t, 3) });
    return { transform: `scale(${e})`, filter: `blur(${interpolate(f, [0, 7], [10, 0], clamp)}px)` };
  }
  if (tipo === "barrido") {
    const x = interpolate(f, [0, 8], [260, 0], { ...clamp, easing: (t) => 1 - Math.pow(1 - t, 3) });
    return { transform: `translateX(${x}px)`, filter: `blur(${interpolate(f, [0, 7], [14, 0], clamp)}px)` };
  }
  return {};
};

const formatoPesos = (n: number) => "$" + Math.round(n).toLocaleString("es-CO").replace(/,/g, ".");

/** La capa de texto/gráfico de la escena. */
const Capa: React.FC<{ e: Escena; dur: number; tema: Tema; logo?: string; contacto?: string; web?: string; acento: string }> = ({ e, dur, tema, logo, contacto, web, acento }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = e.pro ?? {};
  const capa = p.capa ?? "ninguna";
  const pal = PALETA[tema];
  const grueso = tema === "cine" ? SERIF : POP;
  const top = p.posicion === "abajo" ? 1060 : p.posicion === "centro" ? 640 : tema === "cine" ? 300 : 250;
  const col: React.CSSProperties = { position: "absolute", left: 60, right: 60, top, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 18 };
  const Sobre = ({ t, d = 0 }: { t: string; d?: number }) => (
    <Sube d={d}><div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 30, letterSpacing: 10, textTransform: "uppercase", color: tema === "noche" ? acento : pal.texto, textShadow: sombra }}>{t}</div></Sube>
  );

  if (capa === "titulo") {
    const largo = Math.max(...(p.grande ?? "").replace(/\[\[|\]\]/g, "").split("\n").map((l) => l.length), 4);
    const tam = Math.min(150, Math.floor(960 / (0.62 * largo)));
    return (
      <div style={col}>
        {p.sobre && <Sobre t={p.sobre} />}
        {p.grande && (
          <Pop d={3}>
            <div style={{ fontFamily: grueso, fontWeight: 900, fontStyle: tema === "cine" ? "italic" : "normal", fontSize: tema === "cine" ? tam * 0.8 : tam, lineHeight: 1.0, letterSpacing: tema === "cine" ? 0 : -2, textTransform: tema === "cine" ? "none" : "uppercase", color: pal.texto, textShadow: sombra }}>
              <Rico t={p.grande} acento={acento} />
            </div>
          </Pop>
        )}
        {p.texto && <Sube d={8}><div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 44, color: pal.texto, textShadow: sombra, lineHeight: 1.25 }}><Rico t={p.texto} acento={acento} /></div></Sube>}
      </div>
    );
  }

  if (capa === "dato") {
    // Número que cuenta hasta su valor, con la unidad al lado (como el "252 HP" de sus reels)
    const m = (p.grande ?? "").match(/^([^\d]*)([\d.,]+)(.*)$/);
    const objetivo = m ? Number(m[2].replace(/\./g, "").replace(",", ".")) : NaN;
    const k = interpolate(f, [2, 22], [0, 1], { ...clamp, easing: (t) => 1 - Math.pow(1 - t, 3) });
    let mostrado = p.grande ?? "";
    if (m && Number.isFinite(objetivo)) {
      const v = objetivo * k;
      const conPuntos = m[2].includes(".") && !m[2].includes(",");
      mostrado = m[1] + (conPuntos ? Math.round(v).toLocaleString("es-CO").replace(/,/g, ".") : m[2].includes(",") ? v.toFixed(1).replace(".", ",") : String(Math.round(v))) + m[3];
    }
    const golpe = interpolate(f, [20, 24, 30], [1, 1.08, 1], clamp);
    return (
      <div style={{ ...col, top: p.posicion === "arriba" ? 260 : p.posicion === "abajo" ? 1040 : 640 }}>
        {p.sobre && <Sobre t={p.sobre} />}
        <Pop d={0} desde={0.4}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 18, transform: `scale(${golpe})` }}>
            <div style={{ fontFamily: grueso, fontWeight: 900, fontSize: 230, lineHeight: 0.95, letterSpacing: -6, color: pal.texto, textShadow: sombra }}>{mostrado}</div>
            {p.unidad && <div style={{ fontFamily: grueso, fontWeight: 900, fontSize: 96, color: tema === "recorrido" ? pal.texto : acento, textShadow: sombra }}>{p.unidad}</div>}
          </div>
        </Pop>
        {p.texto && <Sube d={10}><div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 42, color: pal.texto, textShadow: sombra }}>{p.texto}</div></Sube>}
      </div>
    );
  }

  if (capa === "precio") {
    const valor = p.valor ?? 0;
    const k = interpolate(f, [4, 40], [0, 1], { ...clamp, easing: (t) => 1 - Math.pow(1 - t, 4) });
    const listo = f > 40;
    const brillo = listo ? 0.5 + 0.5 * Math.sin((f - 40) / 6) : 0;
    return (
      <div style={{ ...col, top: p.posicion === "arriba" ? 300 : 620, gap: 26 }}>
        {p.sobre && <Sobre t={p.sobre} />}
        <Pop d={2} desde={0.7}>
          <div style={{ background: tema === "juego" ? acento : "rgba(0,0,0,0.55)", border: tema === "juego" ? "none" : `4px solid ${acento}`, borderRadius: 34, padding: "26px 44px", boxShadow: `0 0 ${40 + 50 * brillo}px ${tema === "juego" ? "rgba(255,214,10,0.55)" : "rgba(201,164,92,0.45)"}` }}>
            <div style={{ fontFamily: POP, fontWeight: 900, fontSize: 118, letterSpacing: -3, color: tema === "juego" ? "#111" : pal.texto, fontVariantNumeric: "tabular-nums" }}>{formatoPesos(valor * k)}</div>
          </div>
        </Pop>
        {p.texto && <Sube d={30}><div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 40, color: pal.texto, textShadow: sombra }}>{p.texto}</div></Sube>}
      </div>
    );
  }

  if (capa === "pregunta") {
    const restante = Math.max(0, (dur - f) / fps);
    const n = Math.ceil(Math.min(3, restante));
    const fraccion = (dur - f) / dur;
    const r = 120, c = 2 * Math.PI * r;
    return (
      <div style={{ ...col, top: 300, gap: 40 }}>
        {p.sobre && <Sobre t={p.sobre} />}
        {p.grande && <Pop d={2}><div style={{ fontFamily: POP, fontWeight: 900, fontSize: 112, lineHeight: 1.02, textTransform: "uppercase", color: pal.texto, textShadow: sombra }}><Rico t={p.grande} acento={acento} /></div></Pop>}
        {p.opciones && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20, width: 760 }}>
            {p.opciones.map((o, i) => (
              <Sube key={i} d={10 + i * 5}>
                <div style={{ display: "flex", alignItems: "center", gap: 24, background: "rgba(255,255,255,0.95)", borderRadius: 999, padding: "16px 30px", fontFamily: POP, fontWeight: 800, fontSize: 52, color: "#111" }}>
                  <div style={{ width: 62, height: 62, borderRadius: 31, background: acento, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 38 }}>{"ABC"[i]}</div>
                  {o}
                </div>
              </Sube>
            ))}
          </div>
        )}
        <div style={{ position: "relative", width: 280, height: 280, marginTop: 10 }}>
          <svg width="280" height="280" style={{ position: "absolute", inset: 0, transform: "rotate(-90deg)" }}>
            <circle cx="140" cy="140" r={r} stroke="rgba(255,255,255,0.18)" strokeWidth="18" fill="none" />
            <circle cx="140" cy="140" r={r} stroke={acento} strokeWidth="18" fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - fraccion)} />
          </svg>
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: POP, fontWeight: 900, fontSize: 150, color: pal.texto }}>{n || "¡Ya!"}</div>
        </div>
      </div>
    );
  }

  if (capa === "lista") {
    const items = p.items ?? [];
    return (
      <div style={{ ...col, top: 330, alignItems: "stretch", gap: 26 }}>
        {p.sobre && <div style={{ alignSelf: "center" }}><Sobre t={p.sobre} /></div>}
        {p.grande && <Pop d={2}><div style={{ fontFamily: tema === "noche" ? SERIF : POP, fontWeight: 900, fontSize: 86, lineHeight: 1.05, color: pal.texto, textAlign: "center", marginBottom: 14 }}><Rico t={p.grande} acento={acento} /></div></Pop>}
        {items.map((it, i) => {
          const ultimo = i === items.length - 1;
          const marca = ultimo ? interpolate(f, [8, 18], [0, 1], clamp) : 1;
          return (
            <Sube key={i} d={ultimo ? 4 : 0}>
              <div style={{ display: "flex", alignItems: "center", gap: 28, background: ultimo ? "rgba(0,0,0,0.55)" : "rgba(0,0,0,0.35)", border: `3px solid ${ultimo ? acento : "rgba(255,255,255,0.18)"}`, borderRadius: 30, padding: "28px 34px" }}>
                <div style={{ width: 72, height: 72, borderRadius: 36, border: `4px solid ${acento}`, background: marca > 0.5 ? acento : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <svg width="36" height="36" viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5" stroke="#111" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="30" strokeDashoffset={30 * (1 - marca)} /></svg>
                </div>
                <div style={{ fontFamily: POP, fontWeight: 800, fontSize: 54, color: ultimo ? pal.texto : "rgba(255,255,255,0.72)", textAlign: "left", lineHeight: 1.15 }}>{it}</div>
              </div>
            </Sube>
          );
        })}
      </div>
    );
  }

  if (capa === "versus") {
    const [a, b] = p.opciones ?? ["", ""];
    const filas = p.filas ?? [];
    return (
      <>
        <div style={{ position: "absolute", left: 0, right: 0, top: 905, height: 110, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Pop d={4}><div style={{ width: 150, height: 150, borderRadius: 75, background: acento, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: POP, fontWeight: 900, fontSize: 64, color: "#111", boxShadow: "0 10px 40px rgba(0,0,0,0.5)" }}>VS</div></Pop>
        </div>
        <Sube d={2} style={{ position: "absolute", left: 60, top: 250 }}><div style={{ background: "rgba(0,0,0,0.7)", color: "#fff", fontFamily: POP, fontWeight: 900, fontSize: 58, padding: "10px 30px", borderRadius: 18, textTransform: "uppercase" }}>{a}</div></Sube>
        <Sube d={6} style={{ position: "absolute", right: 60, top: p.nota ? 1540 : 1600 }}><div style={{ background: "rgba(0,0,0,0.7)", color: "#fff", fontFamily: POP, fontWeight: 900, fontSize: 58, padding: "10px 30px", borderRadius: 18, textTransform: "uppercase" }}>{b}</div></Sube>
        {filas.length > 0 && (
          <div style={{ position: "absolute", left: 70, right: 70, top: 1080, display: "flex", flexDirection: "column", gap: 12 }}>
            {filas.map((fi, i) => (
              <Sube key={i} d={14 + i * 7}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 220px 1fr", alignItems: "center", background: "rgba(0,0,0,0.72)", borderRadius: 18, padding: "14px 20px", fontFamily: POP, fontWeight: 800, fontSize: 40, color: "#fff" }}>
                  <div style={{ textAlign: "left" }}>{fi.a}</div>
                  <div style={{ textAlign: "center", fontFamily: INTER, fontWeight: 700, fontSize: 26, letterSpacing: 4, textTransform: "uppercase", color: acento }}>{fi.k}</div>
                  <div style={{ textAlign: "right" }}>{fi.b}</div>
                </div>
              </Sube>
            ))}
          </div>
        )}
      </>
    );
  }

  if (capa === "ficha") {
    // Tercio inferior: nombre del carro, año y dato (vitrina 3D)
    const ancho = interpolate(f, [0, 14], [0, 1], { ...clamp, easing: (t) => 1 - Math.pow(1 - t, 3) });
    return (
      <div style={{ position: "absolute", left: 70, right: 70, top: p.posicion === "arriba" ? 230 : 1290, display: "flex", flexDirection: "column", gap: 12 }}>
        {p.sobre && <Sube><div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 30, letterSpacing: 9, color: acento, textTransform: "uppercase" }}>{p.sobre}</div></Sube>}
        {p.grande && <Sube d={3}><div style={{ fontFamily: POP, fontWeight: 900, fontSize: 84, lineHeight: 1.0, color: "#fff", textShadow: sombra, textTransform: "uppercase" }}><Rico t={p.grande} acento={acento} /></div></Sube>}
        <div style={{ height: 5, width: `${70 * ancho}%`, background: acento, borderRadius: 3 }} />
        {p.texto && <Sube d={8}><div style={{ fontFamily: POP, fontWeight: 800, fontSize: 60, color: "#fff", textShadow: sombra }}>{p.texto}</div></Sube>}
      </div>
    );
  }

  if (capa === "cine") {
    const o = interpolate(f, [0, 14, dur - 10, dur], [0, 1, 1, 0], clamp);
    return (
      <div style={{ position: "absolute", left: 80, right: 80, top: p.posicion === "arriba" ? 280 : p.posicion === "centro" ? 820 : 1380, textAlign: "center", opacity: o }}>
        {p.sobre && <div style={{ fontFamily: INTER, fontWeight: 500, fontSize: 32, letterSpacing: 14, color: pal.texto, textTransform: "uppercase", marginBottom: 16, textShadow: sombra }}>{p.sobre}</div>}
        {p.grande && <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 120, lineHeight: 1.02, color: pal.texto, textShadow: sombra }}><Rico t={p.grande} acento={acento} /></div>}
        {p.texto && <div style={{ fontFamily: INTER, fontWeight: 500, fontSize: 34, letterSpacing: 2, color: pal.texto, marginTop: 18, textShadow: sombra }}>{p.texto}</div>}
      </div>
    );
  }

  if (capa === "cierre") {
    const pulso = 1 + 0.06 * Math.sin(f / 6);
    return (
      <div style={{ ...col, top: 330, gap: 34 }}>
        {logo && <Pop desde={0.8}><Img src={src(logo)} style={{ height: 430, objectFit: "contain" }} /></Pop>}
        <Sube d={6}><div style={{ width: 160, height: 5, background: acento, borderRadius: 3 }} /></Sube>
        {p.grande && <Sube d={9}><div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 76, color: "#fff", textShadow: sombra }}><Rico t={p.grande} acento={acento} /></div></Sube>}
        {contacto && (
          <Pop d={14} desde={0.7}>
            <div style={{ position: "relative", marginTop: 20 }}>
              <div style={{ position: "absolute", inset: -16, borderRadius: 999, border: "6px solid #25D366", opacity: 0.3, transform: `scale(${pulso})` }} />
              <div style={{ display: "flex", alignItems: "center", gap: 22, background: "#fff", color: "#111", fontFamily: POP, fontWeight: 800, fontSize: 56, padding: "22px 54px", borderRadius: 999 }}>
                <div style={{ width: 28, height: 28, borderRadius: 14, background: "#25D366" }} />
                {contacto}
              </div>
            </div>
          </Pop>
        )}
        {(p.texto || web) && <Sube d={20}><div style={{ fontFamily: INTER, fontWeight: 500, fontSize: 36, color: "rgba(255,255,255,0.85)", letterSpacing: 1 }}>{p.texto ?? web}</div></Sube>}
      </div>
    );
  }
  return null;
};

/** Subtítulos de 2 líneas: la palabra que suena resaltada. */
const Subtitulos: React.FC<{ palabras: Palabra[]; desde: number; hasta: number; tema: Tema; acento: string }> = ({ palabras, desde, hasta, tema, acento }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps + desde;
  const enEscena = palabras.filter((p) => p.inicio >= desde - 0.05 && p.inicio < hasta - 0.02);
  if (!enEscena.length) return null;
  const grupos: Palabra[][] = [];
  let actual: Palabra[] = [];
  let largo = 0;
  for (const p of enEscena) {
    if (actual.length && largo + p.texto.length + 1 > 24) { grupos.push(actual); actual = []; largo = 0; }
    actual.push(p);
    largo += p.texto.length + 1;
  }
  if (actual.length) grupos.push(actual);
  const g = [...grupos].reverse().find((gr) => gr[0].inicio <= t + 0.05) ?? grupos[0];
  return (
    <div style={{ position: "absolute", left: 60, right: 60, top: 1420, textAlign: "center", fontFamily: POP, fontWeight: 800, fontSize: 64, lineHeight: 1.2, textTransform: tema === "juego" ? "uppercase" : "none" }}>
      {g.map((p, i) => {
        const activa = t >= p.inicio && t < p.fin + 0.08;
        return (
          <span key={i} style={{ color: activa ? (tema === "juego" ? "#111" : acento) : "#fff", background: activa && tema === "juego" ? acento : "transparent", borderRadius: 12, padding: activa && tema === "juego" ? "0 10px" : 0, WebkitTextStroke: activa && tema === "juego" ? "0" : "2px rgba(0,0,0,0.85)", paintOrder: "stroke fill", textShadow: "0 4px 18px rgba(0,0,0,0.7)" }}>
            {p.texto}{i < g.length - 1 ? " " : ""}
          </span>
        );
      })}
    </div>
  );
};

export const ProVideo: React.FC<VideoProps> = ({ guion, timing, audio, musica }) => {
  const { fps, durationInFrames } = useVideoConfig();
  const ajustes = guion.pro ?? { tema: "recorrido" as Tema, subtitulos: true, sinVoz: false };
  const tema = (ajustes.tema ?? "recorrido") as Tema;
  const acento = guion.marca?.acento ?? PALETA[tema].acento;
  const logo = guion.logo?.archivo;
  const contacto = guion.marca?.contacto ? `WhatsApp ${guion.marca.contacto}` : undefined;
  const web = guion.marca?.cierre;
  const n = guion.escenas.length;
  const inicio = (i: number) => Math.round(timing.escenas[i].inicio * fps);
  const volMusica = ajustes.volumenMusica ?? (audio ? 0.12 : 0.7);
  return (
    <AbsoluteFill style={{ background: PALETA[tema].fondo }}>
      {audio && <Audio src={staticFile(audio)} />}
      {musica && (
        <Audio
          src={staticFile(musica)}
          volume={(fr) => volMusica * interpolate(fr, [0, 8, durationInFrames - 30, durationInFrames - 2], [0, 1, 1, 0], clamp)}
        />
      )}
      {guion.escenas.map((e, i) => {
        const desde = i === 0 ? 0 : inicio(i);
        const hasta = i === n - 1 ? durationInFrames : inicio(i + 1);
        const dur = Math.max(1, hasta - desde);
        const finVoz = i === n - 1 ? timing.duracion + 1 : timing.escenas[i + 1].inicio;
        return (
          <Sequence key={i} from={desde} durationInFrames={dur}>
            <Escenario e={e} dur={dur} tema={tema} />
            <Tratamiento tema={tema} capa={e.pro?.capa} />
            <Capa e={e} dur={dur} tema={tema} logo={logo} contacto={contacto} web={web} acento={acento} />
            {ajustes.subtitulos !== false && tema !== "cine" && audio && e.pro?.capa !== "cierre" && e.pro?.capa !== "versus" && (
              <Subtitulos palabras={timing.palabras} desde={desde / fps} hasta={finVoz} tema={tema} acento={acento} />
            )}
            {ajustes.marcaAgua && e.pro?.capa !== "cierre" && !e.pro?.nota && (
              <div style={{ position: "absolute", left: 0, right: 0, bottom: tema === "cine" ? 250 : 70, display: "flex", justifyContent: "center", opacity: 0.85 }}>
                <Img src={src(ajustes.marcaAgua)} style={{ height: 92, objectFit: "contain" }} />
              </div>
            )}
            {e.pro?.nota && <div style={{ position: "absolute", left: 100, right: 100, top: tema === "cine" ? 1640 : 1650, textAlign: "center", fontFamily: INTER, fontWeight: 500, fontSize: 26, color: "rgba(255,255,255,0.75)" }}>{e.pro.nota}</div>}
            <Transicion tipo={e.pro?.transicion} />
            {e.pro?.sonido && <Audio src={staticFile(`sonidos/${e.pro.sonido}.mp3`)} volume={0.55} />}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

/** Fondo con la transición de entrada aplicada. */
const Escenario: React.FC<{ e: Escena; dur: number; tema: Tema }> = ({ e, dur, tema }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ ...envoltura(e.pro?.transicion, f), overflow: "hidden" }}>
      <Fondo e={e} dur={dur} tema={tema} />
    </AbsoluteFill>
  );
};
