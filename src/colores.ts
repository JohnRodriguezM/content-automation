/**
 * Colores del video. Por defecto, los del canal (rojo y amarillo). Un guion con `marca` (videos para clientes)
 * los cambia por los de su marca: el componente raíz llama a usarMarca(guion.marca) antes de pintar.
 * Son `let` exportados a propósito: los módulos que los importan leen siempre el valor vigente.
 */
export const CANAL = { primario: "#E5372B", acento: "#FFD43B", tinta: "#0a111c" };

export let ROJO = CANAL.primario; // franjas, cajas y puntos (en una marca: su color principal)
export let AMARILLO = CANAL.acento; // cifras, cajas de título y trazos (en una marca: su color de acento)
export let TINTA = CANAL.tinta; // texto sobre el acento
export let FONDO_LOGO = "#fff"; // caja detrás del logo (una marca con logo blanco la necesita de su color)

export function usarMarca(m?: { primario: string; acento: string; tinta?: string; fondoLogo?: string } | null) {
  ROJO = m?.primario ?? CANAL.primario;
  AMARILLO = m?.acento ?? CANAL.acento;
  TINTA = m?.tinta ?? CANAL.tinta;
  FONDO_LOGO = m ? m.fondoLogo ?? m.primario : "#fff";
}
