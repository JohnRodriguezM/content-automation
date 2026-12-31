import "@fontsource/oswald/500.css";
import "@fontsource/oswald/700.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/playfair-display/800.css";
import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { AMARILLO, ROJO, usarMarca } from "./colores";
import type { Escena, Guion, Imagen, Motion } from "./schema";
import { escenasCarrusel, laminasDe } from "./carrusel-laminas";
import { LaminaImpacto } from "./Carrusel2";
import { esImpacto } from "./plantillas";

/**
 * Carrusel de Instagram (1080×1350, 4:5) sacado del mismo guion del video: portada, una lámina por idea (con su
 * gráfica si la escena la tiene) y un cierre con la pregunta, la marca y las fuentes. Una lámina por render
 * (pipeline/carrusel.ts la recorre con `lamina` = 1..N).
 */
export type CarruselProps = { guion: Guion; lamina: number; usuario: string | null; proximo?: string; diseno?: "color" | "sobrio" }; // proximo: título del siguiente video (última lámina); diseno: ver abajo

const GRUESA = "Oswald, sans-serif";
const MONO = "'IBM Plex Mono', monospace";
const FONDO = "#0a111c";
const src = (s: string) => (s.startsWith("http") ? s : staticFile(s));
/** Espacio no separable antes de % y de unidades cortas, para que no queden solos en una línea. */
const nb = (t: string) => t.replace(/ (%|M\b|millones\b|pesos\b)/g, " $1");
const limpiar = (t: string) => nb(t.replace(/\[[a-z ]+\]\s*/gi, "").trim());
const fotoDe = (im?: Imagen) => im?.archivo ?? im?.url;

/** Texto con [[resaltado]] o con las frases de `destacar` en amarillo. */
const Resaltado: React.FC<{ texto: string; destacar?: string[] }> = ({ texto, destacar = [] }) => {
  const partes = texto.includes("[[")
    ? texto.split(/(\[\[[^\]]+\]\])/).map((t) => (t.startsWith("[[") ? { t: t.slice(2, -2), on: true } : { t, on: false }))
    : (() => {
        const frases = destacar.map(nb).filter((d) => d && texto.toLowerCase().includes(d.toLowerCase()));
        if (!frases.length) return [{ t: texto, on: false }];
        const re = new RegExp(`(${frases.map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
        return texto.split(re).map((t) => ({ t, on: frases.some((f) => f.toLowerCase() === t.toLowerCase()) }));
      })();
  return <>{partes.map((p, k) => (p.on ? <span key={k} style={{ color: AMARILLO }}>{p.t}</span> : <span key={k}>{p.t}</span>))}</>;
};

const Marca: React.FC<{ narrador?: string; tam?: number }> = ({ narrador, tam = 1 }) =>
  narrador === "john" ? (
    <div style={{ display: "flex", alignItems: "center", gap: 16 * tam }}>
      <div style={{ width: 58 * tam, height: 58 * tam, borderRadius: 29 * tam, background: AMARILLO, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ fontFamily: GRUESA, fontWeight: 700, fontSize: 44 * tam, color: "#111", lineHeight: 1, marginTop: -4 * tam }}>?</div>
      </div>
      <div style={{ fontFamily: MONO, fontWeight: 500, fontSize: 24 * tam, color: "#fff", letterSpacing: 4 * tam }}>MARCAS DE COLOMBIA</div>
    </div>
  ) : null;

const Pie: React.FC<{ lamina: number; total: number; credito?: string }> = ({ lamina, total, credito }) => (
  <>
    {credito && (
      <div style={{ position: "absolute", left: 56, right: 260, bottom: 40, fontFamily: MONO, fontSize: 17, color: "rgba(255,255,255,0.55)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{credito}</div>
    )}
    <div style={{ position: "absolute", right: 56, bottom: 36, fontFamily: MONO, fontWeight: 500, fontSize: 26, color: "rgba(255,255,255,0.7)", letterSpacing: 3 }}>
      {String(lamina).padStart(2, "0")} / {String(total).padStart(2, "0")}
    </div>
  </>
);

const Portada: React.FC<{ g: Guion }> = ({ g }) => {
  const p = g.portada ?? {};
  const [e, i] = (p.foto ?? "1.1").split(".").map((n) => Number(n) - 1);
  const img = g.escenas[e]?.imagenes[i] ?? g.escenas[0].imagenes[0];
  const texto = p.texto ?? g.escenas[0].titulo ?? g.tema;
  const largo = texto.replace(/\[\[|\]\]/g, "").length;
  const tam = largo <= 16 ? 150 : largo <= 26 ? 128 : largo <= 40 ? 104 : 88;
  return (
    <AbsoluteFill style={{ background: FONDO }}>
      {fotoDe(img) && <Img src={src(fotoDe(img)!)} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", objectPosition: p.foco ?? img?.foco ?? "50% 50%", filter: "saturate(0.9) contrast(1.08)" }} />}
      <AbsoluteFill style={{ background: "linear-gradient(to bottom, rgba(5,8,14,0.7) 0%, rgba(5,8,14,0) 26%, rgba(5,8,14,0) 38%, rgba(5,8,14,0.9) 72%, rgba(5,8,14,0.97) 100%)" }} />
      <div style={{ position: "absolute", top: 56, left: 56, right: 56, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Marca narrador={g.narrador} />
        {p.serie && <div style={{ background: AMARILLO, color: "#111", fontFamily: GRUESA, fontWeight: 700, fontSize: 36, textTransform: "uppercase", padding: "4px 18px" }}>{p.serie}</div>}
      </div>
      <div style={{ position: "absolute", left: 56, right: 56, bottom: 120 }}>
        <div style={{ fontFamily: GRUESA, fontWeight: 700, fontSize: tam, lineHeight: 1.02, color: "#fff", textTransform: "uppercase", letterSpacing: -1, textShadow: "0 6px 30px rgba(0,0,0,0.6)" }}>
          <Resaltado texto={texto} />
        </div>
        {p.dato && <div style={{ display: "inline-block", marginTop: 26, background: ROJO, color: "#fff", fontFamily: GRUESA, fontWeight: 700, fontSize: 52, textTransform: "uppercase", padding: "4px 20px" }}>{p.dato}</div>}
      </div>
      {img?.credito && <div style={{ position: "absolute", left: 56, right: 300, bottom: 40, fontFamily: MONO, fontSize: 17, color: "rgba(255,255,255,0.55)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{img.credito}</div>}
      <div style={{ position: "absolute", right: 56, bottom: 36, fontFamily: MONO, fontWeight: 500, fontSize: 28, color: "#fff", letterSpacing: 3 }}>DESLIZA →</div>
    </AbsoluteFill>
  );
};

// ---------- Gráficas (estado final, sin animación) ----------
const Dato: React.FC<{ m: Extract<Motion, { tipo: "dato" }> }> = ({ m }) => {
  const tam = m.valor.length <= 5 ? 230 : m.valor.length <= 7 ? 190 : 150;
  return (
    <div style={{ textAlign: "center" }}>
      <div style={{ fontFamily: GRUESA, fontWeight: 700, fontSize: tam, lineHeight: 1, color: AMARILLO, letterSpacing: -3 }}>{m.valor}</div>
      <div style={{ width: 520, height: 8, background: ROJO, margin: "26px auto 22px" }} />
      <div style={{ fontFamily: MONO, fontWeight: 500, fontSize: 32, color: "#EDE7DA", textTransform: "uppercase", letterSpacing: 2, lineHeight: 1.3 }}>{nb(m.etiqueta)}</div>
    </div>
  );
};

const Contraste: React.FC<{ m: Extract<Motion, { tipo: "contraste" }> }> = ({ m }) => (
  <div style={{ display: "flex", gap: 28, alignItems: "stretch" }}>
    {[{ d: m.antes, c: "#2a3445" }, { d: m.despues, c: ROJO }].map(({ d, c }, k) => (
      <div key={k} style={{ flex: 1, background: c, borderRadius: 28, padding: "44px 30px", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center" }}>
        <div style={{ fontFamily: GRUESA, fontWeight: 700, fontSize: d.valor.length <= 5 ? 124 : 96, color: "#fff", lineHeight: 1 }}>{nb(d.valor)}</div>
        <div style={{ fontFamily: MONO, fontWeight: 500, fontSize: 26, color: "rgba(255,255,255,0.88)", textTransform: "uppercase", letterSpacing: 1.5, marginTop: 20, lineHeight: 1.3 }}>{nb(d.texto)}</div>
      </div>
    ))}
  </div>
);

const Barras: React.FC<{ m: Extract<Motion, { tipo: "barras3d" }> }> = ({ m }) => {
  const max = Math.max(...m.items.map((x) => x.valor), 1);
  return (
    <div>
      {m.titulo && <div style={{ display: "inline-block", background: AMARILLO, color: "#111", fontFamily: GRUESA, fontWeight: 700, fontSize: 40, textTransform: "uppercase", padding: "4px 18px", marginBottom: 40 }}>{m.titulo}</div>}
      {m.items.map((x, k) => (
        <div key={k} style={{ marginBottom: 34 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontFamily: GRUESA, fontWeight: 500, fontSize: 44, color: "#fff", textTransform: "uppercase" }}>
            <span>{x.texto}</span><span style={{ color: k === 0 ? AMARILLO : "#fff", fontWeight: 700 }}>{x.etiqueta}</span>
          </div>
          <div style={{ height: 34, background: "rgba(255,255,255,0.1)", borderRadius: 6, marginTop: 10 }}>
            <div style={{ width: `${Math.max(4, (100 * x.valor) / max)}%`, height: "100%", borderRadius: 6, background: k === 0 ? AMARILLO : k === m.items.length - 1 ? "#5b6b84" : ROJO }} />
          </div>
        </div>
      ))}
    </div>
  );
};

const Iconos: React.FC<{ m: Extract<Motion, { tipo: "iconos" }> }> = ({ m }) => (
  <div>
    {m.items.map((x, k) => (
      <div key={k} style={{ display: "flex", alignItems: "center", gap: 28, background: "rgba(255,255,255,0.06)", border: "2px solid rgba(255,212,59,0.5)", borderRadius: 24, padding: "28px 32px", marginBottom: 22 }}>
        <div style={{ width: 64, height: 64, borderRadius: 14, background: AMARILLO, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <svg width="36" height="36" viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5" stroke="#111" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </div>
        <div style={{ fontFamily: GRUESA, fontWeight: 500, fontSize: 50, color: "#fff", lineHeight: 1.1 }}>{x.texto}</div>
      </div>
    ))}
  </div>
);

const Recorte: React.FC<{ m: Extract<Motion, { tipo: "recorte" }> }> = ({ m }) => {
  const partes = m.resaltar && m.titular.includes(m.resaltar) ? m.titular.split(m.resaltar) : [m.titular];
  return (
    <div style={{ background: "#F4EFE6", borderRadius: 10, padding: "44px 46px 50px", transform: "rotate(-1.5deg)", boxShadow: "0 30px 70px rgba(0,0,0,0.5)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontFamily: MONO, fontWeight: 500, fontSize: 26, color: "#4b4741", textTransform: "uppercase", letterSpacing: 2 }}>
        <span>{m.medio}</span><span>{m.fecha}</span>
      </div>
      <div style={{ height: 3, background: "#141210", margin: "18px 0 26px" }} />
      <div style={{ fontFamily: "'Playfair Display', serif", fontWeight: 800, fontSize: m.titular.length <= 70 ? 64 : 52, lineHeight: 1.12, color: "#141210" }}>
        {partes.length > 1 ? (<>{partes[0]}<span style={{ background: `linear-gradient(transparent 55%, ${AMARILLO} 55%)` }}>{m.resaltar}</span>{partes.slice(1).join(m.resaltar!)}</>) : m.titular}
      </div>
    </div>
  );
};

const Titulo: React.FC<{ m: Extract<Motion, { tipo: "titulo" }> }> = ({ m }) => (
  <div style={{ fontFamily: GRUESA, fontWeight: 700, fontSize: m.texto.length <= 30 ? 120 : 92, lineHeight: 1.04, color: "#fff", textTransform: "uppercase", textAlign: "center" }}>
    <Resaltado texto={m.texto} />
  </div>
);

const Cita: React.FC<{ m: Extract<Motion, { tipo: "cita" }> }> = ({ m }) => (
  <div>
    <div style={{ fontFamily: "'Playfair Display', serif", fontWeight: 800, fontSize: 160, lineHeight: 0.6, color: AMARILLO }}>“</div>
    <div style={{ fontFamily: "'Playfair Display', serif", fontWeight: 800, fontSize: 64, lineHeight: 1.18, color: "#fff", marginTop: 10 }}>{m.texto}</div>
    <div style={{ fontFamily: MONO, fontWeight: 500, fontSize: 28, color: "rgba(255,255,255,0.75)", marginTop: 26, textTransform: "uppercase", letterSpacing: 2 }}>— {m.autor}</div>
  </div>
);

const Grafica: React.FC<{ m: Motion }> = ({ m }) =>
  m.tipo === "dato" ? <Dato m={m} /> : m.tipo === "contraste" ? <Contraste m={m} /> : m.tipo === "barras3d" ? <Barras m={m} /> : m.tipo === "iconos" ? <Iconos m={m} />
    : m.tipo === "recorte" ? <Recorte m={m} /> : m.tipo === "titulo" ? <Titulo m={m} /> : m.tipo === "cita" ? <Cita m={m} /> : null;

const GRAFICAS = new Set(["dato", "contraste", "barras3d", "iconos", "recorte", "titulo", "cita"]);

const LaminaEscena: React.FC<{ g: Guion; e: Escena; lamina: number; total: number }> = ({ g, e, lamina, total }) => {
  const img = e.imagenes[0];
  const m = (e.motion ?? []).find((x) => GRAFICAS.has(x.tipo));
  const frase = limpiar(e.narracion);
  const tamFrase = frase.length <= 70 ? 62 : frase.length <= 110 ? 54 : 46;
  if (m) {
    return (
      <AbsoluteFill style={{ background: FONDO }}>
        {fotoDe(img) && <Img src={src(fotoDe(img)!)} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", filter: "blur(14px) brightness(0.32) saturate(0.8)", transform: "scale(1.08)" }} />}
        <div style={{ position: "absolute", top: 56, left: 56 }}><Marca narrador={g.narrador} tam={0.8} /></div>
        <div style={{ position: "absolute", left: 70, right: 70, top: 200, height: 640, display: "flex", flexDirection: "column", justifyContent: "center" }}>
          <Grafica m={m} />
        </div>
        <div style={{ position: "absolute", left: 70, right: 70, top: 900, fontFamily: GRUESA, fontWeight: 500, fontSize: tamFrase, lineHeight: 1.18, color: "#fff" }}>
          <Resaltado texto={frase} destacar={e.destacar} />
        </div>
        <Pie lamina={lamina} total={total} credito={img?.credito} />
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ background: FONDO }}>
      {fotoDe(img) && <Img src={src(fotoDe(img)!)} style={{ position: "absolute", left: 0, top: 0, width: "100%", height: 760, objectFit: "cover" }} />}
      <div style={{ position: "absolute", left: 0, right: 0, top: 460, height: 300, background: `linear-gradient(to bottom, rgba(10,17,28,0), ${FONDO})` }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 180, background: "linear-gradient(to bottom, rgba(5,8,14,0.65), rgba(5,8,14,0))" }} />
      <div style={{ position: "absolute", top: 56, left: 56 }}><Marca narrador={g.narrador} tam={0.8} /></div>
      <div style={{ position: "absolute", left: 70, right: 70, top: 800, fontFamily: GRUESA, fontWeight: 500, fontSize: tamFrase + 8, lineHeight: 1.16, color: "#fff" }}>
        <div style={{ width: 90, height: 8, background: ROJO, marginBottom: 30 }} />
        <Resaltado texto={frase} destacar={e.destacar} />
      </div>
      <Pie lamina={lamina} total={total} credito={img?.credito} />
    </AbsoluteFill>
  );
};

// 31-dic: la última lámina pide seguir y dice por qué, como la de color. No lo pedía, y con ella Primax hizo 52.424 vistas y 61 seguidores.
const Cierre: React.FC<{ g: Guion; usuario: string | null; lamina: number; total: number }> = ({ g, usuario, lamina, total }) => {
  const fuentes = (g.caption ?? "").split("\n").find((l) => l.startsWith("Fuentes:"));
  const pregunta = g.copy?.pregunta ?? (g.pregunta_principal && g.pregunta_principal !== "-" ? g.pregunta_principal : limpiar(g.escenas[g.escenas.length - 1].narracion));
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 30%, #18243a 0%, ${FONDO} 70%)` }}>
      <div style={{ position: "absolute", left: 70, right: 70, top: 170, textAlign: "center" }}>
        <div style={{ fontFamily: MONO, fontWeight: 500, fontSize: 28, color: AMARILLO, letterSpacing: 6, textTransform: "uppercase" }}>Te pregunto</div>
        <div style={{ fontFamily: GRUESA, fontWeight: 700, fontSize: pregunta.length <= 40 ? 104 : 84, lineHeight: 1.05, color: "#fff", textTransform: "uppercase", marginTop: 24 }}>{pregunta}</div>
        <div style={{ fontFamily: MONO, fontWeight: 500, fontSize: 30, color: "rgba(255,255,255,0.8)", marginTop: 40, lineHeight: 1.4 }}>Respóndeme en los comentarios<br />y guárdalo para después.</div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: g.narrador === "john" ? 800 : 860, display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>
        <Marca narrador={g.narrador} tam={1.25} />
        {g.narrador === "john" && <div style={{ fontFamily: GRUESA, fontWeight: 700, fontSize: 64, lineHeight: 1.1, color: AMARILLO, textTransform: "uppercase", textAlign: "center", marginTop: 6 }}>Cada día te cuento<br />de quién es lo que compras</div>}
        {usuario && (g.narrador === "john"
          ? <div style={{ fontFamily: GRUESA, fontWeight: 700, fontSize: 50, color: "#fff" }}>Toca el <span style={{ background: ROJO, borderRadius: 40, padding: "0 20px 4px" }}>+</span> y sigue a {usuario}</div>
          : <div style={{ fontFamily: GRUESA, fontWeight: 700, fontSize: 60, color: "#fff" }}>{usuario}</div>)}
        {g.narrador !== "john" && <div style={{ fontFamily: MONO, fontWeight: 500, fontSize: 28, color: "rgba(255,255,255,0.8)", textAlign: "center" }}>Cada día explicamos por dentro<br />un negocio de Colombia</div>}
      </div>
      {fuentes && <div style={{ position: "absolute", left: 56, right: 56, bottom: 96, fontFamily: MONO, fontSize: 20, color: "rgba(255,255,255,0.55)", textAlign: "center", lineHeight: 1.4 }}>{fuentes}</div>}
      <Pie lamina={lamina} total={total} />
    </AbsoluteFill>
  );
};

export const Carrusel: React.FC<CarruselProps> = ({ guion, lamina, usuario, proximo, diseno }) => {
  usarMarca(guion.marca);
  const total = laminasDe(guion);
  if (lamina <= 1) return <Portada g={guion} />;
  // John: láminas de color para los guiones desde el 22-dic. `diseno` lo cambia: "sobrio" trae las de antes (Vive 100: 115.026 vistas y 107
  // seguidores en TikTok) y "color" se las pone a un guion viejo (que necesita `respuesta`). Prueba T1 de estrategia.md, 28-dic al 3-ene.
  const color = diseno === "color" ? guion.narrador === "john" && !guion.marca && !guion.plantilla : diseno !== "sobrio" && esImpacto(guion);
  if (color) return <LaminaImpacto g={guion} lamina={lamina} usuario={usuario} proximo={proximo} />;
  if (lamina >= total) return <Cierre g={guion} usuario={usuario} lamina={total} total={total} />;
  return <LaminaEscena g={guion} e={escenasCarrusel(guion)[lamina - 2]} lamina={lamina} total={total} />;
};
