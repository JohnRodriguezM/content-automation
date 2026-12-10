/**
 * Seguimiento de chats por video (servicio para clientes): cada video lleva su propio enlace de WhatsApp con un mensaje
 * escrito de antemano que incluye un código corto. El dueño busca ese código en WhatsApp y ve cuántos chats le llegaron
 * por ese video, sin que nadie tenga que probar nada.
 *
 * En Instagram y TikTok los enlaces del texto no se pueden tocar: allá va el código y el enlace va en el sticker de la
 * historia. En Facebook el enlace sí se puede tocar.
 */
import { createHash } from "node:crypto";
import type { Guion } from "../src/schema";

// Sin 0/O, 1/I/L ni 5/S: el código se lee y se dicta sin confundir letras
const ALFABETO = "ABCDEFGHJKMNPQRTUVWXYZ2346789";

export type Seguimiento = { codigo: string; whatsapp: string; mensaje: string; enlace: string };

/** "jj-autos" → "JJ"; "constructora-la-ramada" → "CLR". */
export const prefijoCliente = (cliente: string) =>
  (cliente.includes("-") && cliente.split("-")[0].length <= 3
    ? cliente.split("-")[0]
    : cliente.split("-").map((p) => p[0]).join("")
  ).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4) || "V";

/** Código estable por video: el mismo guion siempre da el mismo código. */
export function codigoVideo(id: string, prefijo: string) {
  const h = createHash("sha256").update(id).digest();
  let s = "";
  for (let i = 0; i < 4; i++) s += ALFABETO[h[i] % ALFABETO.length];
  return `${prefijo}-${s}`;
}

/** Número de WhatsApp con indicativo, solo dígitos. Un celular colombiano de 10 dígitos que empieza por 3 lleva el 57. */
export function numeroWhatsApp(texto?: string) {
  const d = (texto ?? "").replace(/\D/g, "");
  if (/^3\d{9}$/.test(d)) return `57${d}`;
  if (/^\d{11,15}$/.test(d)) return d;
  return null;
}

// Primera línea del caption sin emojis ni signos de pregunta o exclamación, hasta el primer punto
const primeraLinea = (t: string) =>
  (t.split("\n").map((l) => l.replace(/\p{Extended_Pictographic}|\p{Regional_Indicator}|\u{FE0F}|[¿?¡!]/gu, "").trim()).find(Boolean) ?? "")
    .split(/\.\s/)[0].replace(/\.$/, "").trim();
const recortar = (t: string, n: number) => (t.length <= n ? t : t.slice(0, t.lastIndexOf(" ", n)).replace(/[,;:—-]\s*$/, "").trim());

/** Null si el guion no tiene a qué WhatsApp mandar. */
export function seguimientoDe(g: Guion, cliente = process.env.CLIENTE ?? ""): Seguimiento | null {
  const s = g.seguimiento;
  const whatsapp = numeroWhatsApp(s?.whatsapp ?? g.marca?.contacto);
  if (!whatsapp) return null;
  const codigo = s?.codigo ?? codigoVideo(g.id, prefijoCliente(cliente || g.id));
  const producto = s?.producto ?? recortar(primeraLinea(g.caption), 40);
  const mensaje = `Hola 👋 Vi el video ${producto ? `«${producto}» ` : ""}(ref. ${codigo}). ${s?.pregunta ?? "¿Me das más información?"}`;
  return { codigo, whatsapp, mensaje, enlace: `https://wa.me/${whatsapp}?text=${encodeURIComponent(mensaje)}` };
}

/** Las secciones del .descripcion.txt de un video de cliente. */
export function textosCliente(g: Guion, cliente?: string) {
  const tags = g.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" ");
  const base = g.caption.trim();
  const sg = seguimientoDe(g, cliente);
  if (!sg) return ["===== TEXTO PARA PUBLICAR (TikTok, Instagram y Facebook) =====", base, "", tags].join("\n");
  // Si el texto ya trae una línea de WhatsApp, esa línea lleva el código (IG/TikTok) o el enlace (Facebook); si no, se agrega
  const linea = /^.*whats\s*app.*$/im;
  const conLinea = (l: string) => (linea.test(base) ? base.replace(linea, l) : `${base}\n\n${l}`);
  return [
    "===== INSTAGRAM y TIKTOK (pega desde aquí) =====",
    conLinea(`📲 WhatsApp ${sg.whatsapp.replace(/^57(\d{3})(\d{3})(\d{4})$/, "$1 $2 $3")} · menciona el código ${sg.codigo}`),
    "",
    tags,
    "",
    "===== FACEBOOK (aquí el enlace sí se puede tocar) =====",
    conLinea(`📲 Escríbenos por WhatsApp: ${sg.enlace}`),
    "",
    tags,
    "",
    "===== HISTORIA DE INSTAGRAM =====",
    "Comparte el video en tu historia y ponle el sticker de enlace con este link (texto del botón: «Escríbenos»):",
    sg.enlace,
    "",
    "===== SEGUIMIENTO (para ti, no publicar) =====",
    `Código de este video: ${sg.codigo}`,
    `Mensaje que le llega al WhatsApp: «${sg.mensaje}»`,
    `Para contar los chats que trajo este video: en WhatsApp, busca ${sg.codigo}.`,
  ].join("\n");
}
