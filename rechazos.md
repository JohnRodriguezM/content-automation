# Rechazos de John → reglas

Cada cosa que John rechaza de un video (una foto, un gancho, el ritmo, un texto, la voz, el cierre) se vuelve una regla
aquí, con la fecha, qué rechazó y dónde quedó aplicada (guía, validador, render o prompt del Radar). Así no vuelve a pasar.
Idea del 15-dic, tomada de un flujo de video con Claude que John compartió: "cada corte que rechazo se vuelve una regla".

**Cómo se usa**
- El Radar y cualquier tarea que escriba guiones de John lo leen completo antes de escribir. Estas reglas mandan igual que
  GUIA-GUIONES.md; si chocan con estrategia.md, avisa a John en el mensaje en vez de escoger.
- Cuando John rechace algo en el chat, se agrega una fila (la más nueva arriba) y, si se puede revisar con código, la regla
  también va al validador (`pipeline/validar.ts`) o al render. Una regla que solo vive aquí se aplica a mano.
- Una fila se escribe como regla para quien escribe el guion, no como queja: qué hacer en vez de lo rechazado.

| Fecha | Qué rechazó John (o qué se encontró al revisar lo que pidió) | Regla | Dónde se aplica |
|---|---|---|---|
| 15-dic | Al revisar: Pixabay trajo furgonetas de DHL (competidora de Coordinadora) para "delivery vans", el Capitolio de EE. UU. para hablar del Congreso de Colombia y una gráfica técnica de Commons cuando Pixabay no tenía nada. | Para lugares e instituciones de Colombia (Congreso, ciudades, sedes), Commons con título exacto, nunca stock. En Pixabay, objetos sin marca ("cardboard parcels", no "delivery vans"). Una búsqueda de stock sin resultado no cae a Commons. | Buscador de imágenes · Revisión visual del Radar |
| 15-dic | John: fotos "no tan repetidas". Dato: en los 100 videos del 8 al 15-dic, "Skyline downtown Bogota" salió en 67 escenas y el 39 % de las fotos repetía otra del mismo video. | Cada búsqueda una sola vez por video (se tolera una: el cierre que vuelve al gancho). Una foto de Commons que ya salió en 2 o más videos de los 7 días anteriores, no. 2 fotos por escena, todas distintas. | Validador (error, guiones de John desde el 16-dic) · Guía, "Imágenes" · Radar, paso 6 |
| 15-dic | John: fotos "muchísimo mejores" y que "generen más impacto". Ejemplos del problema: billetes de 1900 para hablar del salario; fotos horizontales en una franja chiquita con el resto borroso. | Lo específico de la historia (tienda, sede, producto, ciudad) de Wikimedia Commons; lo genérico (plata, góndolas, bodegas, comida) de Pixabay (`"fuente": "pixabay"`), en inglés, visual y concreto; 1-2 clips en movimiento por video (`"fuente": "pixabay-video"`), ideal en el gancho o el giro. | Guía, "Imágenes" · Radar, paso 6 · Validador (aviso si no hay clip) |
| 15-dic | — (mismo pedido de impacto) | Fotos horizontales: llenan la franja central y la cámara las recorre de lado a lado. Verticales y clips: pantalla completa. | Render (`src/Documental.tsx`), automático |
| 15-dic | Regla de siempre de John (sin fotos de personas). Al revisar se encontró una foto con personas reconocibles en el video de D1 (búsqueda genérica en Commons). | Ninguna foto de personas. En Pixabay, nada que pida personas ("man", "woman", "people"…); manos sí ("hands …"). Nada de b-roll genérico en Commons. | Validador (error) · Buscador de imágenes (descarta resultados con personas) · Revisión visual del Radar |
| 15-dic | Al revisar: fotos que no tienen que ver con la escena (Pixabay trajo una catedral para "bank vault door", un tucán para "colombian peso bills", pesos mexicanos para "colombian pesos"). | Búsquedas de Pixabay concretas, de 2-4 palabras que describan lo que se ve. Si un título de Commons no aparece, se busca otra foto en Commons; nunca se manda ese título a Pixabay. | Buscador de imágenes (exige 2 etiquetas en común) · Revisión visual del Radar |
| 15-dic | John aprobó el proceso: "cada toma empieza como foto fija". | Cada video se revisa como foto fija antes de darlo por bueno: la hoja de cuadros (`<id>-john-documental.hoja.jpg` en Drive) se mira y se corrige lo que falle. | Render (hoja automática) · Radar, paso 9 |
