import type { Guion } from "./schema";

/** Escenas que van en el carrusel: todas menos el gancho (es la portada) y el cierre (es la última lámina); máximo 7. */
export const escenasCarrusel = (g: Guion) => g.escenas.filter((e, i) => i > 0 && e.bloque !== "cierre").slice(0, 7);

/** Láminas: portada + una por escena + cierre. */
export const laminasDe = (g: Guion) => 1 + escenasCarrusel(g).length + 1;

/** @ de cada narrador (el mismo de la tarjeta final del video). */
export const USUARIOS: Record<string, string> = { john: "@johnjrodriguez_", sebas: "@sebastianbarrero_" };
