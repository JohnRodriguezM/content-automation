/**
 * Láminas internas del carrusel de John desde el 22-dic (1080×1350). La portada sigue siendo la de siempre (Vive 100: 113.000 vistas
 * con esa portada); lo que cambia es lo que hay después de deslizar: antes, el texto del video sobre un fondo oscuro igual en las
 * siete láminas. Ahora cada lámina es una pista con su color, un dato gigante o una foto, y la última pista antes de la
 * respuesta deja la duda. La respuesta tiene su propia lámina y el cierre, una sola invitación.
 */
import "@fontsource/anton/400.css";
import "@fontsource/oswald/700.css";
import "@fontsource/inter/800.css";
import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { Fondo, Pegatina, ajusta, esPuesto, limpio, type Color } from "./Impacto";
import { leerNumero } from "./Documental";
import { escenasCarrusel, laminasDe } from "./carrusel-laminas";
import type { Escena, Guion, Imagen, Motion } from "./schema";

const GRANDE = "Anton, Oswald, sans-serif";
const NEGRO = "#101014";
const AMARILLO: Color = { fondo: "#FFD21F", tinta: NEGRO, acento: "#E5372B", sobre: "#FFFFFF" };
const AZUL: Color = { fondo: "#1A3BE0", tinta: "#FFFFFF", acento: "#FFD21F", sobre: NEGRO };
const CREMA: Color = { fondo: "#F6EDDC", tinta: NEGRO, acento: "#E5372B", sobre: "#FFFFFF" };
const ROJO: Color = { fondo: "#E5372B", tinta: "#FFFFFF", acento: "#FFD21F", sobre: NEGRO };
const RUEDA = [AMARILLO, AZUL, CREMA];
const src = (s: string) => (s.startsWith("http") ? s : staticFile(s));
const fotoDe = (im?: Imagen) => im?.archivo ?? im?.url;
const plano = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const voz = (t: string) => t.replace(/\[[a-z ]+\]\s*/gi, "").trim();

/** Frase con las palabras de `destacar` en caja de color. */
const Frase: React.FC<{ texto: string; destacar: string[]; c: Color; tam: number }> = ({ texto, destacar, c, tam }) => {
  const frases = destacar.filter((d) => d && texto.toLowerCase().includes(d.toLowerCase())).sort((a, b) => b.length - a.length);
  const partes = frases.length ? texto.split(new RegExp(`(${frases.map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi")) : [texto];
  return (
    <div style={{ fontFamily: "Inter, sans-serif", fontWeight: 800, fontSize: tam, lineHeight: 1.28, color: c.tinta, letterSpacing: -0.5 }}>
      {partes.map((p, i) => (frases.some((f) => f.toLowerCase() === p.toLowerCase())
        ? <span key={i} style={{ background: c.acento, color: c.sobre, padding: "0 12px", boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" }}>{p}</span>
        : <React.Fragment key={i}>{p}</React.Fragment>))}
    </div>
  );
};

const Foto: React.FC<{ img?: Imagen; w: number; h: number; rot: number }> = ({ img, w, h, rot }) => (fotoDe(img) ? (
  <div style={{ width: w, height: h, border: "14px solid #fff", boxShadow: "16px 20px 0 rgba(10,10,14,0.55)", transform: `rotate(${rot}deg)`, overflow: "hidden", background: "#222" }}>
    <Img src={src(fotoDe(img)!)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
  </div>
) : null);

const PIEZAS = new Set(["dato", "contraste", "barras3d", "iconos", "titulo", "cita", "recorte"]);
const Pieza: React.FC<{ m: Motion; c: Color; img?: Imagen }> = ({ m, c, img }) => {
  switch (m.tipo) {
    case "dato": {
      const tam = Math.min(330, 920 / [...m.valor].reduce((n, x) => n + (/[.,\s]/.test(x) ? 0.26 : /[→←]/.test(x) ? 1.05 : /[%$MW]/.test(x) ? 0.6 : 0.5), 0));
      return (
        <div style={{ textAlign: "center" }}>
          {fotoDe(img) && <div style={{ display: "flex", justifyContent: "center", marginBottom: 34 }}><Foto img={img} w={560} h={330} rot={-2.5} /></div>}
          <div style={{ fontFamily: GRANDE, fontSize: fotoDe(img) ? Math.min(250, tam) : tam, lineHeight: 1.05, color: c.tinta, letterSpacing: -2, whiteSpace: "nowrap" }}>{m.valor}</div>
          <div style={{ marginTop: 18 }}><Pegatina fondo={c.acento} tinta={c.sobre} tam={m.etiqueta.length > 30 ? 36 : 46} rot={-1.5} quieta>{m.etiqueta}</Pegatina></div>
        </div>
      );
    }
    case "contraste": {
      // Si son dos cifras, cada barra mide lo que vale (7 contra 16,9 se ve de una)
      const na = esPuesto(m.antes.valor) ? null : leerNumero(m.antes.valor), nb = esPuesto(m.despues.valor) ? null : leerNumero(m.despues.valor);
      const compara = na && nb && !na.anio && !nb.anio && na.n >= 0 && nb.n >= 0;
      const max = compara ? Math.max(na.n, nb.n) || 1 : 1;
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 34 }}>
          {[m.antes, m.despues].map((d, i) => {
            const frac = compara ? Math.max(0.44, (i ? nb! : na!).n / max) : 1;
            return (
              <div key={i}>
                <div style={{ fontFamily: "Oswald, sans-serif", fontWeight: 700, fontSize: 42, color: c.tinta, textTransform: "uppercase", marginBottom: 10 }}>{d.texto}</div>
                <div style={{ width: `${frac * 100}%`, height: 206, display: "flex", alignItems: "center", background: i ? c.acento : c.tinta, color: i ? c.sobre : c.fondo, fontFamily: GRANDE, textTransform: "uppercase", whiteSpace: "nowrap", fontSize: ajusta(d.valor.replace(/\s/g, ""), 960 * frac - 80, 180, 170, 0.5, 1.05), lineHeight: 1.1, padding: "0 34px 10px", boxShadow: "12px 14px 0 rgba(10,10,14,0.3)" }}>{d.valor}</div>
              </div>
            );
          })}
        </div>
      );
    }
    case "barras3d": {
      const max = Math.max(...m.items.map((x) => x.valor), 1);
      return (
        <div>
          {m.titulo && <div style={{ marginBottom: 34 }}><Pegatina fondo={NEGRO} tinta="#fff" tam={42} rot={-1} quieta>{m.titulo}</Pegatina></div>}
          {m.items.map((x, i) => (
            <div key={i} style={{ marginBottom: 30 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontFamily: GRANDE, fontSize: 62, lineHeight: 1.2, color: c.tinta, textTransform: "uppercase" }}><span>{x.texto}</span><span style={{ fontSize: x.valor === max ? 92 : 62 }}>{x.etiqueta}</span></div>
              <div style={{ width: `${Math.max(5, (100 * x.valor) / max)}%`, height: 96, background: x.valor === max ? c.acento : c.tinta, boxShadow: "12px 14px 0 rgba(10,10,14,0.3)" }} />
            </div>
          ))}
        </div>
      );
    }
    case "iconos":
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          {m.items.map((x, i) => (
            <div key={i} style={{ display: "flex", background: "#fff", boxShadow: "12px 14px 0 rgba(10,10,14,0.55)", transform: `rotate(${i % 2 ? 1 : -1}deg)` }}>
              <div style={{ width: 118, background: c.fondo === "#FFFFFF" ? ROJO.fondo : c.acento, color: c.sobre, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: GRANDE, fontSize: 80 }}>{i + 1}</div>
              <div style={{ flex: 1, padding: "26px 30px 34px", fontFamily: GRANDE, fontSize: ajusta(x.texto, 720, 140, 74, 0.5, 1.15), lineHeight: 1.15, color: NEGRO, textTransform: "uppercase" }}>{x.texto}</div>
            </div>
          ))}
        </div>
      );
    case "titulo": {
      const conFoto = Boolean(fotoDe(img));
      return (
        <div>
          {conFoto && <div style={{ display: "flex", justifyContent: "center", marginBottom: 40 }}><Foto img={img} w={800} h={390} rot={-2} /></div>}
          <div style={{ fontFamily: GRANDE, fontSize: ajusta(m.texto, 900, conFoto ? 250 : 520, conFoto ? 150 : 190, 0.5, 1.16), lineHeight: 1.16, color: c.tinta, textTransform: "uppercase", textAlign: "center" }}>
            {m.texto.split(/(\[\[[^\]]+\]\])/).filter(Boolean).map((t, i) => (t.startsWith("[[") ? <span key={i} style={{ display: "inline-block", lineHeight: 1.06, background: c.acento, color: c.sobre, padding: "0 20px 14px", margin: "4px 0" }}>{t.slice(2, -2)}</span> : <React.Fragment key={i}>{t}</React.Fragment>))}
          </div>
        </div>
      );
    }
    case "cita":
      return (
        <div style={{ background: "#fff", padding: "40px 48px 50px", boxShadow: "16px 18px 0 rgba(10,10,14,0.5)", transform: "rotate(-1.2deg)" }}>
          <div style={{ fontFamily: GRANDE, fontSize: 170, lineHeight: 0.8, height: 90, color: ROJO.fondo }}>“</div>
          <div style={{ fontFamily: "Inter, sans-serif", fontWeight: 800, fontSize: ajusta(m.texto, 800, 360, 66, 0.52, 1.24), lineHeight: 1.24, color: NEGRO }}>{m.texto}</div>
          <div style={{ marginTop: 26, fontFamily: "Oswald, sans-serif", fontWeight: 700, fontSize: 34, color: "#55525e" }}>— {m.autor}</div>
        </div>
      );
    case "recorte":
      return (
        <div style={{ background: "#fff", padding: "38px 44px 48px", boxShadow: "16px 18px 0 rgba(10,10,14,0.5)", transform: "rotate(-1.2deg)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", borderBottom: `5px solid ${NEGRO}`, paddingBottom: 14, marginBottom: 24, fontFamily: "Oswald, sans-serif", fontWeight: 700, fontSize: 32, color: NEGRO, textTransform: "uppercase" }}><span>{m.medio}</span><span>{m.fecha}</span></div>
          <div style={{ fontFamily: "Inter, sans-serif", fontWeight: 800, fontSize: ajusta(m.titular, 800, 380, 66, 0.52, 1.22), lineHeight: 1.22, color: NEGRO }}>{m.titular}</div>
        </div>
      );
    default:
      return null;
  }
};

const Marco: React.FC<{ g: Guion; c: Color; clase: string; claseColor: Color; lamina: number; total: number; credito?: string; rayos?: boolean; children: React.ReactNode; sigue?: string }> = ({ g, c, clase, claseColor, lamina, total, credito, rayos, children, sigue }) => (
  <AbsoluteFill style={{ overflow: "hidden", background: c.fondo }}>
    <Fondo c={c} seed={`${g.id}-l${lamina}`} rayos={rayos} />
    <div style={{ position: "absolute", left: 56, right: 56, top: 48, display: "flex", alignItems: "stretch" }}>
      <div style={{ background: claseColor.acento, color: claseColor.sobre, border: `5px solid ${NEGRO}`, fontFamily: GRANDE, fontSize: 50, lineHeight: 1.1, padding: "6px 22px 12px", textTransform: "uppercase", whiteSpace: "nowrap" }}>{clase}</div>
      <div style={{ background: NEGRO, color: "#fff", fontFamily: "Oswald, sans-serif", fontWeight: 700, fontSize: 32, padding: "0 20px", display: "flex", alignItems: "center", maxWidth: 620, overflow: "hidden", whiteSpace: "nowrap" }}>{limpio(g.portada?.texto ?? g.pregunta_principal)}</div>
    </div>
    <div style={{ position: "absolute", left: 56, right: 56, top: 146, display: "flex", gap: 8 }}>
      {Array.from({ length: total }, (_, i) => <div key={i} style={{ flex: 1, height: 12, border: `3px solid ${NEGRO}`, background: i < lamina ? NEGRO : "rgba(255,255,255,0.6)" }} />)}
    </div>
    {children}
    {credito && <div style={{ position: "absolute", left: 56, right: 330, bottom: 34, fontFamily: "Inter, sans-serif", fontWeight: 800, fontSize: 17, color: c.tinta, opacity: 0.55, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{credito}</div>}
    {sigue && <div style={{ position: "absolute", right: 48, bottom: 40 }}><Pegatina fondo={NEGRO} tinta="#fff" tam={40} rot={-2} quieta>{`${sigue} →`}</Pegatina></div>}
  </AbsoluteFill>
);

export const LaminaImpacto: React.FC<{ g: Guion; lamina: number; usuario: string | null }> = ({ g, lamina, usuario }) => {
  const total = laminasDe(g);
  const escenas = escenasCarrusel(g);
  if (lamina >= total) {
    // Si la pregunta es la de la portada (ya se contestó) o la promesa del Día, se cambia por una que sí invite a escribir
    const contestada = /^s[ií]gue(me|nos)/i.test(g.pregunta_principal) || plano(limpio(g.portada?.texto ?? "")) === plano(g.pregunta_principal);
    const pregunta = contestada ? "¿Qué marca investigo después?" : g.pregunta_principal;
    return (
      <Marco g={g} c={AZUL} clase="Tu turno" claseColor={AZUL} lamina={total} total={total} rayos>
        <div style={{ position: "absolute", left: 56, right: 56, top: 250, height: 470, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ fontFamily: GRANDE, fontSize: ajusta(pregunta, 940, 460, 176, 0.5, 1.14), lineHeight: 1.14, color: "#fff", textTransform: "uppercase", textAlign: "center", textWrap: "balance", textShadow: "0 9px 0 rgba(10,10,14,0.6)", transform: "rotate(-1.4deg)" }}>{pregunta}</div>
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 790, textAlign: "center" }}><Pegatina fondo="#FFD21F" tinta={NEGRO} tam={56} rot={-1.5} quieta>Dímelo en los comentarios</Pegatina></div>
        <div style={{ position: "absolute", left: 56, right: 56, top: 960, textAlign: "center", fontFamily: "Inter, sans-serif", fontWeight: 800, fontSize: 40, lineHeight: 1.35, color: "#fff" }}>Cada día, el dueño de una marca que usas.<br />{usuario && <span style={{ color: "#FFD21F" }}>Sígueme: {usuario}</span>}</div>
        <div style={{ position: "absolute", left: 56, right: 56, bottom: 44, fontFamily: "Inter, sans-serif", fontWeight: 800, fontSize: 19, lineHeight: 1.4, color: "#fff", opacity: 0.6, textAlign: "center" }}>{(g.caption ?? "").split("\n").find((l) => l.startsWith("Fuentes:"))}</div>
      </Marco>
    );
  }
  const i = lamina - 2;
  const e: Escena = escenas[i];
  const dice = (x: Escena) => (g.respuesta ?? []).find((r) => plano(x.narracion).includes(plano(r)));
  const idxR = escenas.findIndex((x) => dice(x));
  const r = dice(e);
  const frase = voz(e.narracion);
  const img = e.imagenes[0] ?? escenas.slice(0, i).reverse().find((x) => x.imagenes.length)?.imagenes[0];
  if (r && idxR >= 0) {
    const primera = i === idxR;
    return (
      <Marco g={g} c={ROJO} clase={primera ? "La respuesta" : "Y el otro"} claseColor={ROJO} lamina={lamina} total={total} credito={e.imagenes[0]?.credito} rayos sigue={lamina < total - 1 ? "Sigue" : "Y tú"}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 226, display: "flex", justifyContent: "center" }}><Foto img={img} w={740} h={400} rot={-2} /></div>
        <div style={{ position: "absolute", left: 40, right: 40, top: 668, textAlign: "center" }}>
          <div style={{ display: "inline-block", background: "#FFD21F", color: NEGRO, fontFamily: GRANDE, fontSize: ajusta(r, 880, 230, 210, 0.5, 1.1), lineHeight: 1.1, textTransform: "uppercase", textWrap: "balance", padding: "8px 42px 22px", boxShadow: "16px 18px 0 rgba(10,10,14,0.85)", transform: "rotate(-2deg)" }}>{r}</div>
        </div>
        <div style={{ position: "absolute", left: 64, right: 64, top: 960, height: 270, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center" }}><Frase texto={frase} destacar={[]} c={ROJO} tam={frase.length > 90 ? 46 : 54} /></div>
      </Marco>
    );
  }
  const c = RUEDA[(i + g.id.length) % RUEDA.length];
  const m = (e.motion ?? []).find((x) => PIEZAS.has(x.tipo));
  const antes = idxR < 0 || i < idxR;
  const tam = frase.length <= 60 ? 60 : frase.length <= 100 ? 52 : 45;
  return (
    <Marco g={g} c={c} clase={antes ? `Pista ${i + 1}` : "Y ojo"} claseColor={c} lamina={lamina} total={total} credito={!m || m.tipo === "dato" || m.tipo === "titulo" ? e.imagenes[0]?.credito : undefined} sigue={i === idxR - 1 ? "La respuesta" : "Sigue"}>
      <div style={{ position: "absolute", left: 60, right: 60, top: 200, height: 700, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        {m ? <Pieza m={m} c={c} img={e.imagenes[0]} /> : <div style={{ display: "flex", justifyContent: "center" }}><Foto img={img} w={880} h={620} rot={i % 2 ? 1.8 : -1.8} /></div>}
      </div>
      <div style={{ position: "absolute", left: 60, right: 60, top: 930, height: 290, display: "flex", alignItems: "center" }}><Frase texto={frase} destacar={e.destacar} c={c} tam={tam} /></div>
    </Marco>
  );
};
