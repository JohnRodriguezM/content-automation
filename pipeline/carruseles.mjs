/**
 * Qué carrusel de TikTok toca en una franja, según temas/carruseles-12.json (lo usa publicar-tiktok.mjs).
 *   "dias" y "noche": { "2026-12-30": "<id>" o { "id": "<id>", "diseno": "sobrio" } } → el de ese día a las 12:00 o a las 20:45.
 *   "reserva": [ "<id>" o { "id", "diseno" }, … ] → para los días sin entrada: el primero que no haya salido, en ese orden.
 * Por qué hay reserva (31-dic): los de una sola marca dejan 12,9 seguidores por carrusel (n=19) y los de duelos, 0,8 (n=16); sin ella, un
 * día sin entrada volvía al del corto de las 19:30, que es un duelo. Solo entran ids con las láminas ya en Drive (carrusel.yml).
 */
const idDe = (y) => (typeof y === "string" ? y : y?.id) || null;

/** Ids por probar, en orden: el del día y después la reserva. Sin los que ya salieron ni los que tienen un día reservado más adelante. */
export function opcionesCarrusel(lista, parte, dia, salio = () => false) {
  const apartados = new Set(["dias", "noche"].flatMap((p) => Object.entries(lista?.[p] || {}).filter(([d, y]) => d >= dia && !(p === parte && d === dia) && idDe(y)).map(([, y]) => idDe(y))));
  const delDia = idDe(lista?.[parte]?.[dia]);
  const reserva = (lista?.reserva || []).map(idDe).filter((id) => id && !apartados.has(id));
  return [...new Set([delDia, ...reserva])].filter((id) => id && !salio(id));
}
