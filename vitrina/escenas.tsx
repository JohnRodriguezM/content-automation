import React from "react";
import { AbsoluteFill, Img, interpolate, random, useCurrentFrame } from "remotion";
import { ANTON, Avatar, EstudioHogar, EstudioMotor, FotoViva, Gigante, INTER, MONO, Producto, SERIF, WA, ajustar, alfa, clamp, entraSale, golpe, iv, luz, medir, mezcla, sale, sobre, url, useP, type Escena, type Pos } from "./base";

const PISO = 1485;
const DISP = (piel: string) => (piel === "hogar" ? { familia: SERIF, peso: 400, estilo: "normal" } : { familia: ANTON, peso: 400, estilo: "normal" });

/** Dónde queda el producto en el estudio: lo más grande que quepa, pegado al borde si la foto lo cortó */
export const posHeroe = (s: { w: number; h: number; cortado: any }, k = 1, piso = PISO): Pos => {
  const r = s.h / s.w; const anchoMax = r > 1.15 ? 760 : r > 0.85 ? 900 : 1040; let w = Math.min(anchoMax, 960 / r) * k; let x = 540;
  if (s.cortado?.izq && !s.cortado?.der) { w = Math.max(w, 980); x = w / 2 - 6; } else if (s.cortado?.der && !s.cortado?.izq) { w = Math.max(w, 980); x = 1086 - w / 2; } else if (s.cortado?.izq && s.cortado?.der) { w = 1096; }
  return { x, base: piso, ancho: w };
};
const Etiqueta: React.FC<{ t: string; color: string; f: number; d?: number; s?: number; linea?: string }> = ({ t, color, f, d = 0, s = 30, linea }) => {
  const e = iv(f, d, d + 12, 0, 1);
  return <div style={{ display: "flex", alignItems: "center", gap: 18, opacity: e, transform: `translateX(${(1 - e) * -40}px)` }}>{linea && <div style={{ width: 64 * e, height: 5, background: linea }} />}<div style={{ fontFamily: MONO, fontWeight: 500, fontSize: s, letterSpacing: "0.14em", textTransform: "uppercase", color, whiteSpace: "nowrap" }}>{t}</div></div>;
};
const Estudio: React.FC<{ f: number; enciende?: number; piso?: number; variante?: number }> = ({ f, enciende = 0, piso = PISO, variante }) => { const p = useP(); return p.piel === "hogar" ? <EstudioHogar f={f} piso={piso} /> : <EstudioMotor f={f} enciende={enciende} piso={piso} variante={variante ?? p.semilla} />; };
const tintaEstudio = (piel: string, acento: string) => (piel === "hogar" ? mezcla(acento, "#33241A", luz(acento) > 0.5 ? 0.8 : luz(acento) > 0.2 ? 0.55 : 0.3) : "#FFFFFF");

/** Cuadro de portada: lo mismo que se ve al terminar el gancho */
export const Heroe: React.FC<{ e: Escena; f: number; quieto?: boolean; k?: number }> = ({ e, f, quieto, k = 1 }) => {
  const p = useP(); const s = p.fotos[e.foto ?? 0].sujeto!; const pos = posHeroe(s, k); const g = quieto ? 999 : f; const h = (pos.ancho * s.h) / s.w; const D = DISP(p.piel); const tin = tintaEstudio(p.piel, p.marca.acento);
  const techo = 322; const lin: string[] = e.grande; const r = s.h / s.w, dos = lin.length > 1; const tapa = r > 0.85 ? (dos ? 0.97 : 0.88) : r > 0.7 ? (dos ? 0.92 : 0.81) : dos ? 0.87 : 0.74; /* cuánto del alto del producto queda por debajo del nombre: los de frente tapan más, así que el nombre baja menos */ const altoH = Math.min(PISO - h * 0.9 - techo + 20, lin.length > 1 ? 560 : 400); const alto = Math.max(dos ? (r > 0.85 ? 330 : 400) : 300, Math.min(700, PISO - h * tapa - techo));
  return (<>
    <div style={{ position: "absolute", left: 40, top: p.piel === "hogar" ? Math.max(techo - 20, PISO - h * 0.9 - altoH) : techo }}><Gigante lineas={lin} ancho={1000} alto={p.piel === "hogar" ? altoH : alto} color={tin} f={g} {...D} sombra={p.piel === "hogar" ? undefined : `0 0 26px ${alfa(p.marca.acento, 0.6)}`} /></div>
    <div style={{ position: "absolute", left: 0, right: 0, top: 236, display: "flex", justifyContent: "center" }}><Etiqueta t={e.sobre} color={p.piel === "hogar" ? tin : mezcla(p.marca.acento, "#FFFFFF", 0.45)} f={g} d={6} s={34} /></div>
  </>);
};

/** 1. La foto tal como la publicaron → el producto sale de la foto y queda en el estudio */
export const Gancho: React.FC<{ e: Escena }> = ({ e }) => {
  const f0 = useCurrentFrame(); const p = useP(); const i = e.foto ?? 0; const ft = p.fotos[i], s = ft.sujeto!; const B = e.golpe as number; const P0 = e.portada ?? 4; const quieto = f0 < P0; const f = f0 - P0;
  const W = ft.h / ft.w > 1.3 ? 800 : ft.h / ft.w > 1.05 ? 880 : 960, H = (W * ft.h) / ft.w, cx = (1080 - W) / 2, cy = 880 - H / 2; const b = B - P0;
  const fin = posHeroe(s); const ini: Pos = { x: cx + (s.caja[0] + s.caja[2] / 2) * W, base: cy + (s.caja[1] + s.caja[3]) * H, ancho: s.caja[2] * W };
  const t = quieto ? 1 : iv(f, b - 2, b + 11, 0, 1, golpe); const em = 1 + 0.05 * iv(f, b + 8, e.dur, 0, 1, (x) => x); const pos = { x: ini.x + (fin.x - ini.x) * t, base: ini.base + (fin.base - ini.base) * t, ancho: (ini.ancho + (fin.ancho - ini.ancho) * t) * (quieto ? 1 : em) };
  const cae = iv(f, b - 1, b + 12, 0, 1, (x) => x * x); const antes = !quieto && f < b + 12; const g = quieto ? 999 : f - b; const sac = f >= b && f < b + 8 ? (1 - (f - b) / 8) * 14 : 0;
  const claro = p.piel === "hogar"; const Q = e.pregunta as string | undefined; const qs = Q ? ajustar(Q, 900, 66, INTER, 900) : 0;
  return (
    <AbsoluteFill style={{ background: claro ? "#2A211A" : "#070708", overflow: "hidden", transform: sac ? `translate(${(random(`a${f}`) - 0.5) * sac * 2}px, ${(random(`b${f}`) - 0.5) * sac * 2}px)` : undefined }}>
      <AbsoluteFill style={{ opacity: quieto ? 1 : iv(f, b - 1, b + 3, 0, 1) }}><Estudio f={quieto ? 200 : g} enciende={0} /></AbsoluteFill>
      {(quieto || f >= b) && <Heroe e={e} f={g} quieto={quieto} />}
      {antes && (
        <div style={{ position: "absolute", left: cx, top: cy, width: W, height: H, transformOrigin: "50% 100%", transform: `perspective(1600px) translateY(${cae * 900}px) rotateX(${-cae * 62}deg) rotate(${iv(f, 0, 9, -3.5, -1.2)}deg) scale(${iv(f, 0, 9, 1.12, 1)})`, opacity: 1 - cae }}>
          <div style={{ position: "absolute", inset: -16, border: "16px solid #F6F3EE", boxShadow: "0 50px 120px rgba(0,0,0,.6)" }} />
          <Img src={url(p, f < b - 2 ? `f${i}-original.jpg` : `f${i}-hueco.webp`)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
          <div style={{ position: "absolute", left: 0, top: -76, fontFamily: MONO, fontWeight: 500, fontSize: 32, letterSpacing: "0.1em", color: "#F6F3EE" }}>{(e.antes ?? "LA FOTO").toUpperCase()}</div>
        </div>
      )}
      <div style={{ position: "absolute", inset: 0, opacity: antes ? iv(f, b - 3, b - 2, 0, 1) : 1, transform: antes ? undefined : undefined }}>
        <Producto i={i} pos={pos} reflejo={claro ? 0.1 * t : 0.26 * t} sombra={t} filo={`linear-gradient(100deg, ${mezcla(p.marca.acento, "#ffffff", 0.5)}, rgba(255,255,255,.2) 45%, ${mezcla(p.marca.acento, "#ffffff", 0.35)})`} filoOp={claro ? 0 : 0.42 * t} brillo={quieto ? -1 : interpolate(f, [b + 9, b + 30], [0, 1])} />
      </div>
      {!quieto && f >= b && f < b + 6 && <AbsoluteFill style={{ background: "#fff", opacity: interpolate(f, [b, b + 6], [0.85, 0], clamp) }} />}
      {Q && <div style={{ position: "absolute", left: 0, right: 0, top: 1600, display: "flex", justifyContent: "center", opacity: quieto ? 1 : iv(f, b + 12, b + 20, 0, 1), transform: `translateY(${quieto ? 0 : iv(f, b + 12, b + 24, 60, 0)}px)` }}>
        <div style={{ background: p.marca.acento, color: sobre(p.marca.acento), fontFamily: INTER, fontWeight: 900, fontSize: qs, letterSpacing: "-0.02em", padding: "20px 36px 22px", whiteSpace: "nowrap" }}>{Q}</div></div>}
    </AbsoluteFill>
  );
};

/** 2. Un dato por golpe: el fondo cambia de color y el producto pasa de largo, cada vez desde otro lado */
const numero = (v: string, f: number, a: number, b: number) => { const m = v.match(/^(\D*)([\d.,]+)(.*)$/); if (!m || /\d[.,]\d{1,2}(?!\d)/.test(v)) return v; /* 3.6 no es 36 ni 132,5 es 1.325 */ const n = Number(m[2].replace(/[.,]/g, "")); if (!n || n < 30 || (n >= 1950 && n <= 2035)) return v; const t = iv(f, a, b, 0, 1); return m[1] + Math.round(n * t).toLocaleString("de-DE") + m[3]; };
export const Dato: React.FC<{ e: Escena }> = ({ e }) => {
  const f = useCurrentFrame(); const p = useP(); const i = e.foto ?? 0; const s = p.fotos[i].sujeto; const hogar = p.piel === "hogar"; const A = p.marca.acento; const papel = hogar ? mezcla("#F4EDE3", A, 0.05) : "#F2F0EB"; const noche = mezcla(p.marca.fondo, A, 0.1);
  const fondo = e.tono === "acento" ? A : e.tono === "papel" ? papel : noche; const tinta = sobre(fondo); const D = DISP(p.piel); const txt = numero(e.valor, f, 3, 17);
  const lado = e.lado as "izq" | "der" | "cen"; const r = s ? s.h / s.w : 1; const zoom = e.zoom ?? (r > 1 ? 1.15 : 1.55); const deci = /(^|\D)\d[.,]\d{1,2}(?!\d)/.test(e.valor); /* "3.6" sin su punto se lee 36 */ const an = s ? Math.min(posHeroe(s).ancho * zoom, (deci ? 1040 : 1210) / r) : 0; const corre = lado === "izq" ? an * 0.17 : lado === "der" ? -an * 0.17 : 0;
  const ent = iv(f, 0, 11, 1, 0), sal = iv(f, e.dur - 5, e.dur, 0, 1, (x) => x * x); const dir = e.dir ?? 1; const x = 540 + corre + ent * 1500 * dir - sal * 1500 * dir - interpolate(f, [0, e.dur], [18, -18]) * dir; const bar = Math.max(f < 9 ? 1 - f / 9 : 0, sal > 0 ? sal * 1.4 : 0);
  const linea = e.tono === "acento" ? tinta : A; const base = 1770; const tope = s ? base - (an * s.h) / s.w : 1100; const altoN = Math.max(250, Math.min(hogar ? 400 : 600, deci ? tope - 322 - 16 : (tope - 322) / (hogar ? 0.94 : 0.84)));
  return (
    <AbsoluteFill style={{ background: fondo, overflow: "hidden" }}>
      {e.tono === "noche" && <AbsoluteFill style={{ background: `radial-gradient(900px 800px at 50% 1150px, ${alfa(A, 0.5)} 0%, rgba(0,0,0,0) 75%)` }} />}
      {hogar && e.tono !== "noche" && <AbsoluteFill style={{ background: "radial-gradient(1000px 900px at 50% 1250px, rgba(255,255,255,.45) 0%, rgba(255,255,255,0) 75%)" }} />}
      <div style={{ position: "absolute", left: 64, top: 232 }}><Etiqueta t={e.nombre} color={tinta} f={f} d={2} s={40} linea={linea} /></div>
      <div style={{ position: "absolute", left: 52, top: 322, transform: `translateX(${iv(f, 0, 10, -120 * dir, 0)}px)` }}><Gigante lineas={[txt]} mide={[e.valor]} ancho={976} alto={altoN} color={tinta} f={f} {...D} alinea={hogar ? "abajo" : "arriba"} /></div>
      {s && <Producto i={i} pos={{ x, base, ancho: an }} barrido={Math.min(1, bar)} reflejo={0} sombra={0.8} />}
      {e.extra && <div style={{ position: "absolute", [dir > 0 ? "left" : "right"]: 0, top: 1560, overflow: "hidden" }}><div style={{ background: tinta, color: fondo, fontFamily: INTER, fontWeight: 900, fontSize: ajustar(e.extra, 760, 58, INTER, 900), letterSpacing: "-0.02em", padding: "20px 40px 23px 64px", whiteSpace: "nowrap", transform: `translateX(${iv(f, 7, 17, -101 * dir, 0)}%)` }}>{e.extra}</div></div>}
    </AbsoluteFill>
  );
};

/** 3. Más fotos, con la cámara moviéndose por dentro y el texto metido entre planos */
export const Mirada: React.FC<{ e: Escena }> = ({ e }) => {
  const f = useCurrentFrame(); const p = useP(); const hogar = p.piel === "hogar"; const D = DISP(p.piel); const A = p.marca.acento; const abre = iv(f, 0, 9, 0, 1); const dir = e.dir ?? 1;
  const forma = e.entra === "puerta" ? `inset(0 ${50 - abre * 50}% 0 ${50 - abre * 50}%)` : e.entra === "alto" ? `inset(${(1 - abre) * 100}% 0 0 0)` : undefined; const fs = ajustar(e.texto, 952, hogar ? 128 : 190, D.familia, D.peso);
  return (
    <AbsoluteFill style={{ background: "transparent" }}>
      <AbsoluteFill style={{ clipPath: forma, transform: forma ? undefined : `translateX(${(1 - abre) * 1080 * dir}px)`, overflow: "hidden" }}>
        <FotoViva i={e.foto!} f={f} k={e.k} />
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,.25) 0%, rgba(0,0,0,0) 22%, rgba(0,0,0,0) 48%, rgba(0,0,0,.86) 92%)" }} />
        <div style={{ position: "absolute", left: 64, bottom: 330, right: 50 }}>
          {e.nombre && <div style={{ marginBottom: 20 }}><Etiqueta t={e.nombre} color="#fff" f={f} d={5} s={36} linea={A} /></div>}
          <div style={{ overflow: "hidden", paddingBottom: 12 }}><div style={{ fontFamily: D.familia, fontWeight: D.peso, fontSize: fs, lineHeight: 1.06, color: "#fff", transform: `translateY(${iv(f, 5, 17, 110, 0)}%)`, whiteSpace: "nowrap" }}>{e.texto}</div></div>
        </div>
      </AbsoluteFill>
      {forma && abre < 1 && e.entra === "puerta" && [0, 1].map((k) => <div key={k} style={{ position: "absolute", top: 0, bottom: 0, width: 8, left: k ? 540 + abre * 540 - 8 : 540 - abre * 540, background: A }} />)}
    </AbsoluteFill>
  );
};

/** 4a. Tres, dos, uno */
export const Cuenta: React.FC<{ e: Escena }> = ({ e }) => {
  const f = useCurrentFrame(); const p = useP(); const s = p.fotos[e.foto ?? 0].sujeto; const paso = e.dur / 3; const k = Math.min(2, Math.floor(f / paso)); const g = f - k * paso; const hogar = p.piel === "hogar"; const A = p.marca.acento;
  const fondo = k === 0 ? mezcla(p.marca.fondo, A, 0.1) : k === 1 ? A : hogar ? mezcla("#F4EDE3", A, 0.05) : "#F2F0EB"; const tinta = k === 0 && !hogar ? A : sobre(fondo); const pos = s ? posHeroe(s, 1 + k * 0.05) : null; const altoC = pos && s ? Math.max(520, Math.min(900, 1660 - (pos.ancho * s.h) / s.w * 0.72 - 300)) : 800;
  return (
    <AbsoluteFill style={{ background: fondo, overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 215, textAlign: "center", fontFamily: INTER, fontWeight: 900, fontSize: 58, letterSpacing: "-0.01em", color: sobre(fondo) }}>{e.texto ?? "Di tu número"}</div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 300, height: altoC, transformOrigin: "50% 60%", transform: `scale(${iv(g, 0, 6, 1.45, 1)})`, opacity: iv(g, 0, 2, 0, 1) }}><svg width={1080} height={altoC} style={{ overflow: "visible" }}><text x={540} y={altoC} textAnchor="middle" fill={tinta} style={{ fontFamily: hogar ? SERIF : ANTON, fontSize: altoC / (hogar ? 0.71 : 0.86) }}>{3 - k}</text></svg></div>
      {pos && <Producto i={e.foto ?? 0} pos={{ ...pos, base: 1660 }} reflejo={0} sombra={0.8} />}
      {!s && <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 760, overflow: "hidden" }}><FotoViva i={e.foto ?? 0} f={f} k={e.k} alto={760} /></div>}
    </AbsoluteFill>
  );
};

/** Cifras que ruedan hasta el precio */
const Rodillo: React.FC<{ t: string; fs: number; color: string; f: number; familia: string }> = ({ t, fs, color, f, familia }) => {
  const nd = t.replace(/\D/g, "").length; let d = -1;
  return <div style={{ display: "flex", justifyContent: "center", fontFamily: familia, fontSize: fs, lineHeight: 1, color, height: fs * 1.16, overflow: "hidden", alignItems: "center" }}>{t.split("").map((c, j) => {
    if (!/\d/.test(c)) return <span key={j} style={{ width: medir(c, familia, 400) * fs, textAlign: "center" }}>{c}</span>;
    d++; const fin = 6 + d * (12 / nd) + 6; const n = Number(c); const vueltas = 10 * (1 + (d % 2)) + n; const v = iv(f, 0, fin, 0, vueltas, sale); const w = Math.max(...[0, 4, 8].map((q) => medir(String(q), familia, 400))) * fs;
    return <span key={j} style={{ width: w, height: fs * 1.16, position: "relative", display: "inline-block", overflow: "hidden" }}>{[Math.floor(v), Math.floor(v) + 1].map((q) => <span key={q} style={{ position: "absolute", left: 0, right: 0, top: `${(q - v) * fs * 1.16 + fs * 0.08}px`, textAlign: "center" }}>{q % 10}</span>)}</span>;
  })}</div>;
};
/** 4b. El precio que publicaron */
export const Precio: React.FC<{ e: Escena }> = ({ e }) => {
  const f = useCurrentFrame(); const p = useP(); const i = e.foto ?? 0; const s = p.fotos[i].sujeto; const hogar = p.piel === "hogar"; const D = DISP(p.piel); const fs = ajustar(e.valor.replace(/\d/g, "0"), 980, hogar ? 210 : 330, D.familia, D.peso); /* cada cifra rueda en un cajón del ancho del 0 */ const em = interpolate(f, [0, e.dur], [1, 1.06]); const tin = tintaEstudio(p.piel, p.marca.acento);
  const pos = s ? posHeroe(s) : null; if (pos && s) { const cabe = PISO - (350 + (e.extra ? fs * (hogar ? 1.16 : 1.682) + 62 : fs * (hogar ? 1.02 : 1.36))); pos.ancho *= Math.min(1, cabe / ((pos.ancho * 1.06 * s.h) / s.w)); } // el precio se lee completo
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#000" }}>
      {s ? <Estudio f={f + 40} enciende={-20} variante={p.semilla + 1} /> : <FotoViva i={i} f={f} k={e.k} oscuro={0.55} />}
      <div style={{ position: "absolute", left: 0, right: 0, top: 250, display: "flex", justifyContent: "center" }}><Etiqueta t={e.nombre ?? "Precio"} color={s && hogar ? tin : "#fff"} f={f} s={42} /></div>
      <div style={{ position: "absolute", left: 0, right: 0, top: s ? 350 : 700, transformOrigin: "50% 0%", transform: `scale(${iv(f, 0, 8, 1.25, 1)}) scaleY(${hogar ? 1 : 1.45})` }}><Rodillo t={e.valor} fs={fs} color={s && hogar ? tin : "#fff"} f={f} familia={D.familia} /></div>
      {e.extra && <div style={{ position: "absolute", left: 0, right: 0, top: (s ? 350 : 700) + fs * 1.16 * (hogar ? 1 : 1.45) + 20, textAlign: "center", fontFamily: INTER, fontWeight: 700, fontSize: 46, color: s && hogar ? tin : mezcla(p.marca.acento, "#FFFFFF", 0.5), opacity: iv(f, 12, 20, 0, 1) }}>{e.extra}</div>}
      {pos && <Producto i={i} pos={{ ...pos, ancho: pos.ancho * em }} reflejo={hogar ? 0.1 : 0.26} filo={`linear-gradient(100deg, ${mezcla(p.marca.acento, "#ffffff", 0.5)}, rgba(255,255,255,.2) 45%, ${mezcla(p.marca.acento, "#ffffff", 0.35)})`} filoOp={hogar ? 0 : 0.42} brillo={interpolate(f, [12, 36], [0, 1])} />}
      {f < 6 && <AbsoluteFill style={{ background: "#fff", opacity: interpolate(f, [0, 6], [0.9, 0], clamp) }} />}
      {e.nota && <div style={{ position: "absolute", left: 90, right: 90, top: 1640, textAlign: "center", fontFamily: INTER, fontWeight: 500, fontSize: 27, lineHeight: 1.35, color: s && hogar ? alfa("#2A211A", 0.75) : "rgba(255,255,255,.72)" }}>{e.nota}</div>}
    </AbsoluteFill>
  );
};

/** 4c. Si no publicaron precio: el mensaje que les llegaría */
export const Mensaje: React.FC<{ e: Escena }> = ({ e }) => {
  const f = useCurrentFrame(); const p = useP(); const i = e.foto ?? 0; const s = p.fotos[i].sujeto; const pos = s ? posHeroe(s) : null; const t: string = e.texto; const n = Math.round(iv(f, 5, 5 + Math.min(24, t.length), 0, t.length, (x) => x)); const sale2 = iv(f, 32, 42, 0, 1, golpe); const hogar = p.piel === "hogar";
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#000" }}>
      {s ? <Estudio f={f + 40} enciende={-20} variante={p.semilla + 1} /> : <FotoViva i={i} f={f} k={e.k} oscuro={0.5} />}
      {pos && <Producto i={i} pos={{ ...pos, ancho: pos.ancho * interpolate(f, [0, e.dur], [1, 1.05]) }} reflejo={hogar ? 0.1 : 0.26} brillo={interpolate(f, [10, 34], [0, 1])} />}
      <div style={{ position: "absolute", right: 64, top: 300, maxWidth: 880, transformOrigin: "100% 100%", transform: `scale(${iv(f, 0, 9, 0.5, 1, golpe)})`, opacity: iv(f, 0, 4, 0, 1) }}>
        <div style={{ background: "#D9FDD3", color: "#111B21", fontFamily: INTER, fontWeight: 500, fontSize: 60, lineHeight: 1.24, padding: "34px 44px 30px", borderRadius: "40px 40px 8px 40px", boxShadow: "0 24px 70px rgba(0,0,0,.35)" }}>{t.slice(0, n)}{n < t.length && <span style={{ opacity: f % 10 < 5 ? 1 : 0 }}>|</span>}
          <div style={{ textAlign: "right", fontSize: 30, color: "#667781", marginTop: 8, opacity: n >= t.length ? 1 : 0 }}>ahora <span style={{ color: f > 30 ? "#53BDEB" : "#8696A0", letterSpacing: "-0.28em", fontWeight: 700 }}>✓✓</span></div></div>
      </div>
      <div style={{ position: "absolute", left: 64, top: 590, transformOrigin: "0% 0%", transform: `scale(${sale2})` }}><div style={{ background: "#fff", borderRadius: "40px 40px 40px 8px", padding: "34px 46px", display: "flex", gap: 16, boxShadow: "0 24px 70px rgba(0,0,0,.3)" }}>{[0, 1, 2].map((k) => <div key={k} style={{ width: 24, height: 24, borderRadius: 24, background: "#8696A0", transform: `translateY(${Math.sin((f - k * 4) / 3.2) * 9}px)` }} />)}</div></div>
    </AbsoluteFill>
  );
};

/** 5. Cierre: quién es y cómo escribirle */
export const Cierre: React.FC<{ e: Escena }> = ({ e }) => {
  const f = useCurrentFrame(); const p = useP(); const M = p.marca; const hogar = p.piel === "hogar"; const fondo = hogar ? mezcla("#F4EDE3", M.acento, 0.06) : mezcla(M.fondo, M.acento, 0.07); const tin = sobre(fondo); const i = e.foto ?? 0; const s = p.fotos[i].sujeto; const pos = s ? (() => { const q0 = posHeroe(s, 1.08); const mx = 830 / (s.h / s.w); return { ...q0, ancho: Math.min(q0.ancho, mx), x: q0.ancho > mx ? 540 : q0.x }; })() : null; const D = DISP(p.piel);
  const q = ajustar(e.pregunta, 940, hogar ? 120 : 150, D.familia, D.peso); const nom = ajustar(M.nombre, 900, 64, INTER, 900); const ini = iv(f, 0, 12, 0, 1);
  return (
    <AbsoluteFill style={{ background: fondo, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: `radial-gradient(900px 900px at 50% 560px, ${alfa(M.acento, hogar ? 0.2 : 0.38)} 0%, rgba(0,0,0,0) 72%)` }} />
      {pos ? <div style={{ opacity: 1 }}><Producto i={i} pos={{ ...pos, base: 1990, x: pos.x + iv(f, 0, 16, 900, 0) }} barrido={f < 9 ? 1 - f / 9 : 0} reflejo={0} sombra={0.7} /></div>
        : <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 620, overflow: "hidden", opacity: ini, WebkitMaskImage: "linear-gradient(180deg, transparent 0%, #000 38%)", maskImage: "linear-gradient(180deg, transparent 0%, #000 38%)" }}><FotoViva i={i} f={f} k={e.k} alto={620} /></div>}
      <div style={{ position: "absolute", left: 0, right: 0, top: 230, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ transform: `scale(${iv(f, 2, 16, 0.3, 1, golpe)})`, opacity: iv(f, 2, 7, 0, 1) }}><Avatar d={280} /></div>
        <div style={{ marginTop: 30, fontFamily: INTER, fontWeight: 900, fontSize: nom, letterSpacing: "-0.02em", color: tin, opacity: iv(f, 7, 15, 0, 1), whiteSpace: "nowrap" }}>{M.nombre}</div>
        <div style={{ marginTop: 34, overflow: "hidden", padding: "0 20px 10px" }}><div style={{ fontFamily: D.familia, fontSize: q, lineHeight: 1.1, color: tin, transform: `translateY(${iv(f, 9, 22, 110, 0)}%)`, whiteSpace: "nowrap" }}>{e.pregunta}</div></div>
        {M.wa ? <div style={{ marginTop: 34, display: "flex", alignItems: "center", gap: 20, background: "#25D366", color: "#062E16", borderRadius: 90, padding: "24px 46px 24px 34px", fontFamily: INTER, fontWeight: 900, fontSize: 58, letterSpacing: "-0.02em", transform: `scale(${iv(f, 16, 28, 0.4, 1, golpe) * (1 + 0.018 * Math.sin(f / 4))})`, opacity: iv(f, 16, 20, 0, 1), whiteSpace: "nowrap" }}><WA s={66} c="#062E16" />{M.wa}</div>
          : <div style={{ marginTop: 34, background: M.acento, color: sobre(M.acento), borderRadius: 90, padding: "24px 50px", fontFamily: INTER, fontWeight: 900, fontSize: 54, transform: `scale(${iv(f, 16, 28, 0.4, 1, golpe)})`, opacity: iv(f, 16, 20, 0, 1), whiteSpace: "nowrap" }}>@{M.usuario}</div>}
        <div style={{ marginTop: 28, fontFamily: INTER, fontWeight: 500, fontSize: ajustar(M.linea, 920, 36, INTER, 500), color: alfa(tin, 0.8), opacity: iv(f, 22, 30, 0, 1), whiteSpace: "nowrap" }}>{M.linea}</div>
      </div>
    </AbsoluteFill>
  );
};

/* ================= ESPACIOS ================= */
/** 1. Del plano a la realidad: la foto dibujada a línea, una luz la recorre y se vuelve real */
export const Plano: React.FC<{ e: Escena }> = ({ e }) => {
  const f0 = useCurrentFrame(); const p = useP(); const i = e.foto ?? 0; const ft = p.fotos[i]; const P0 = e.portada ?? 4; const quieto = f0 < P0; const f = f0 - P0; const b = (e.golpe as number) - P0; const A = p.marca.acento; const azul = mezcla(p.marca.fondo, A, 0.22);
  const k = Math.max(1080 / ft.w, 1920 / ft.h), W = ft.w * k, H = ft.h * k; const foco = e.foco ?? ft.foco ?? 0.5; const cx = Math.max(0, W - 1080) * foco; const s0 = Math.min(1, Math.max(1000 / W, 900 / H)); // arranca viendo la foto entera y la cámara entra
  const ent = quieto ? 1 : iv(f, b - 1, b + 16, 0, 1, entraSale); const sc = s0 + (1.05 - s0) * ent + (quieto ? 0 : 0.05 * iv(f, b + 16, e.dur, 0, 1, (x) => x)); const luzX = iv(f, 2, b + 4, -0.08, 1.1, (x) => x); const dib = quieto ? 1 : iv(f, 0, 12, 0.22, 1, (x) => x); const rev = quieto ? 1.2 : f < b - 8 ? 0 : iv(f, b - 8, b + 5, 0, 1.12, (x) => x);
  const caja: React.CSSProperties = { position: "absolute", left: 540 - W / 2 + (W / 2 - 540 - cx) * ent, top: 960 - H / 2 + (1 - ent) * -40, width: W, height: H, transform: `scale(${sc})`, transformOrigin: `${W / 2 - (W / 2 - 540 - cx) * ent}px ${H / 2}px` };
  const D = DISP(p.piel); const Q = e.pregunta as string | undefined; const lin: string[] = e.grande; const g = quieto ? 999 : f - b - 6; const altoT = lin.length > 1 ? 560 : 400; void luzX;
  return (
    <AbsoluteFill style={{ background: azul, overflow: "hidden" }}>
      <AbsoluteFill style={{ opacity: 1 - ent, backgroundImage: `linear-gradient(${alfa("#FFFFFF", 0.09)} 2px, transparent 2px), linear-gradient(90deg, ${alfa("#FFFFFF", 0.09)} 2px, transparent 2px)`, backgroundSize: "90px 90px", backgroundPosition: `0 ${-f * 0.6}px` }} />
      <div style={caja}>
        {!quieto && <Img src={url(p, `f${i}-plano.webp`)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", clipPath: `inset(0 ${(1 - dib) * 100}% 0 0)` }} />}
        {rev > 0 && <div style={{ position: "absolute", inset: 0, clipPath: `polygon(0 0, ${rev * 100}% 0, ${rev * 100 - 9}% 100%, 0 100%)` }}><Img src={url(p, `f${i}.jpg`)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} /></div>}
        {rev > 0 && rev < 1.1 && <div style={{ position: "absolute", top: -40, bottom: -40, left: `${rev * 100 - 4.5}%`, width: 16, background: "#fff", transform: "rotate(5deg)", boxShadow: `0 0 50px 22px ${alfa(mezcla(A, "#FFFFFF", 0.4), 0.9)}` }} />}
      </div>
      {!quieto && <div style={{ position: "absolute", left: 64, top: 236, opacity: 1 - iv(f, b - 4, b + 2, 0, 1) }}><Etiqueta t={e.antes ?? "El plano"} color="#fff" f={f} s={38} linea={A} /></div>}
      <AbsoluteFill style={{ opacity: quieto ? 1 : iv(f, b + 2, b + 12, 0, 1), background: "linear-gradient(180deg, rgba(0,0,0,.72) 0%, rgba(0,0,0,.3) 34%, rgba(0,0,0,0) 56%, rgba(0,0,0,.55) 100%)" }} />
      {(quieto || g >= 0) && <><div style={{ position: "absolute", left: 0, right: 0, top: 236, display: "flex", justifyContent: "center" }}><Etiqueta t={e.sobre} color={mezcla(A, "#FFFFFF", 0.6)} f={g} d={2} s={36} /></div><div style={{ position: "absolute", left: 40, top: 320 }}><Gigante lineas={lin} ancho={1000} alto={altoT} color="#fff" f={g} {...D} sombra="0 6px 22px rgba(0,0,0,.4)" /></div></>}
      {Q && <div style={{ position: "absolute", left: 0, right: 0, top: 1560, display: "flex", justifyContent: "center", opacity: quieto ? 1 : iv(g, 8, 16, 0, 1), transform: `translateY(${quieto ? 0 : iv(g, 8, 20, 60, 0)}px)` }}><div style={{ background: A, color: sobre(A), fontFamily: INTER, fontWeight: 900, fontSize: ajustar(Q, 900, 66, INTER, 900), letterSpacing: "-0.02em", padding: "20px 36px 22px", whiteSpace: "nowrap" }}>{Q}</div></div>}
    </AbsoluteFill>
  );
};
/** 2. Datos del espacio: la cifra sobre el color de la marca y la foto entra viva por el otro lado */
export const ALTO_PANEL = 1120;
export const DatoEspacio: React.FC<{ e: Escena }> = ({ e }) => {
  const f = useCurrentFrame(); const p = useP(); const A = p.marca.acento; const D = DISP(p.piel); const tono = e.tono === "papel" ? "#F2F0EB" : e.tono === "noche" ? mezcla(p.marca.fondo, A, 0.12) : A; const tin = sobre(tono); const ent = iv(f, 0, 12, 1, 0); const arriba = e.lado !== "der"; const txt = numero(e.valor, f, 4, 17); const y0 = arriba ? 0 : ALTO_PANEL; const altoN = p.piel === "hogar" ? 270 : e.extra ? 330 : 400;
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: tono }}>
      <div style={{ position: "absolute", left: 0, top: arriba ? 1920 - ALTO_PANEL : 0, width: 1080, height: ALTO_PANEL, transform: `translateY(${ent * (arriba ? ALTO_PANEL : -ALTO_PANEL)}px)` }}><FotoViva i={e.foto!} f={f} k={e.k} alto={ALTO_PANEL} /></div>
      <div style={{ position: "absolute", left: 64, top: y0 + (arriba ? 232 : 84) }}><Etiqueta t={e.nombre} color={tin} f={f} d={4} s={40} linea={tono === A ? tin : A} /></div>
      <div style={{ position: "absolute", left: 52, top: y0 + (arriba ? 318 : 170) }}><Gigante lineas={[txt]} mide={[e.valor]} ancho={976} alto={altoN} color={tin} f={f} desde={2} {...D} alinea="arriba" /></div>
      {e.extra && <div style={{ position: "absolute", left: 64, top: y0 + (arriba ? 318 : 170) + altoN + 22, fontFamily: INTER, fontWeight: 900, fontSize: ajustar(e.extra, 940, 56, INTER, 900), letterSpacing: "-0.02em", color: tin, opacity: iv(f, 9, 17, 0, 1), whiteSpace: "nowrap" }}>{e.extra}</div>}
    </AbsoluteFill>
  );
};
