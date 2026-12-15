# Estrategia vigente — Sebas

Actualizada: 2026-12-15 (versión inicial). Misma estructura que [`estrategia.md`](../../estrategia.md) de John; el contenido es de Sebas. Cuando exista la tarea "Aprendizaje diario · Sebas", la reescribirá cada noche y dejará la bitácora en `duenos/sebas/aprendizajes/AAAA-MM-DD.md`.

## Objetivo

**[Por definir por Sebas]** Meta de seguidores (sumando todas las cuentas), fecha límite y métrica que manda. Mientras no se defina, la métrica es **seguidores nuevos por día, por red y en total**.

## Cómo se usa este archivo

- **Manda** sobre `duenos/sebas/GUIA-GUIONES.md` en lo que digan las reglas y experimentos de abajo. En lo que no toque, la guía sigue igual.
- Lo lee la tarea de guiones de Sebas. Lo escribe solo el Aprendizaje diario de Sebas (o Sebas a mano).
- Estructura fija: "Común a todas las redes" (reglas de producción: lo que va en el guion) y una sección por red ("TikTok", "Instagram", "YouTube", "Facebook") con su papel, su métrica, sus reglas, su experimento activo y sus observaciones. Una conclusión de una red no se aplica a otra sin datos de esa otra.
- **Experimentos:** máximo 1 activo por red y 2 de producción, cada uno con una sola variable, métrica de su red, tamaño mínimo (4 o más por grupo) y fecha de decisión. Con menos de 3 videos por grupo no se concluye.
- En Instagram y Facebook se mide con la hora real de publicación (`en` de `publicar/estado-sebas-meta.json`); en TikTok y YouTube, con `publicar/estado-sebas-zernio.json`.
- **Límites que esta estrategia no puede cambiar** (si un aprendizaje los toca, va a "Cambios que necesitan código o a Sebas"):
  1. Veracidad: cada dato con fuente leída; nada inventado ni exagerado; nada engañoso.
  2. Fotos: sin personas, sin marcas ajenas a la historia, sin calles de otros países sin relación.
  3. Solo orgánico: nada de pagar pauta, comprar seguidores, seguir y dejar de seguir, ni pedir "sígueme y te sigo".
  4. El formato técnico del guion y el validador (`pipeline/validar.ts`): 80-100 palabras para Sebas (aviso desde 106), 7-9 escenas, cierre de máximo 15 palabras.
  5. **Volumen (Sebas, 15-dic): 7 videos por día** en las franjas 07:30, 10:30, 12:30, 13:30, 16:30, 19:30 y 21:00, en Instagram, Facebook, TikTok y YouTube.
  6. Sin asesoría a la medida (tributaria, laboral o financiera): reglas generales con fuente y, cuando aplique, "revísalo con tu contador".
  7. Pruebas en curso: no se cambian antes de su fecha de decisión.

## Común a todas las redes (producción: lo que va en el guion)

1. Nicho, promesa y pilares: los de `duenos/sebas/personalidad.md` (base por definir).
2. Prioridad de temas: fechas límite que se acercan, cambios del año nuevo, noticias de los últimos días que le tocan la caja a un dueño de negocio.

**Experimentos de producción activos:** ninguno todavía.

## TikTok

**Papel:** por definir. **Métrica:** seguidores por día; por video, % visto y seguidores por cada 1.000 vistas.

**Experimento activo:** ninguno. **Observaciones:** sin datos todavía.

## Instagram

**Papel:** por definir. **Métrica:** seguidores por día; por reel, vistas y tiempo visto.

**Experimento activo:** ninguno. **Observaciones:** sin datos todavía.

## YouTube

**Papel:** por definir. **Métrica:** suscriptores por día.

**Experimento activo:** ninguno. **Observaciones:** sin datos todavía. Falta confirmar que el canal está conectado en el Zernio de Sebas.

## Facebook

**Papel:** por definir. Publica desde el primer día (Sebas, 15-dic). Mientras la app "sebas-redes-app" siga en modo desarrollo, lo publicado puede no verlo el público.

## Ideas por probar (en orden)

1. Series diarias sobre un mismo frente ("Tu equipo · n/7", "Cambia en 2027 · n/7").

## Cambios que necesitan código o a Sebas

- (Sebas) Definir objetivo, nicho, promesa y pilares (arriba y en `personalidad.md`).
- (Sebas) Pasar la app de Meta a Live con las URLs de `legal/sebas/`.
- (Sebas) Confirmar YouTube en Zernio.
- (Código) Comentarios, métricas y partes 2 por dueño (hoy solo John).

## Trayectoria

| Fecha | TikTok | Instagram | Facebook | YouTube | Total |
|---|---|---|---|---|---|
