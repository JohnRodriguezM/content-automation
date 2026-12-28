# Guía de los videos de IA — John (desde el 21-dic-2026)

Prueba de John (Límite 12 de estrategia.md): 2 videos de IA y tecnología al día, 16:30 y 21:00, del 22-dic al 4-ene.
John es AI engineer (forward deployed engineer). Estos videos son su terreno: noticias de IA contadas por alguien que
trabaja con agentes y modelos todos los días, en español, sin humo. John (21-dic): "la forma de narrar importa mucho".

**Desde el 21-dic (tarde), los videos de IA son explicados: largos y educativos.** John: "deben ser videos educativos,
largos y que realmente la gente entienda el trasfondo; para estos temas sí necesitamos profundización". Formato
`"formato": "explicado"` (ver "Explicado" abajo). El primero: guiones/2026-12-21-gpt-ada-openai-voyager.json. Ojo con el
dato del 30-nov al 6-dic: los videos de más de 1 minuto de marcas no subieron seguidores y casi nadie los terminaba; en
los primeros 2-3 explicados se mide el % que lo ve completo y los seguidores por 1.000 contra los cortos de IA.

## Qué noticia escoger

1. Lo más raro o lo más grave de las últimas 24-48 horas, de un nombre grande: OpenAI, Anthropic, Google/DeepMind,
   Meta, Nvidia, Microsoft, Apple, xAI, Amazon, DeepSeek, Mistral, y lanzamientos que la gente usa (ChatGPT, Gemini,
   Claude, Copilot, Grok, Siri). Los hits de aiunpacked.explains (183.000, 126.000, 53.000 vistas) fueron eso:
   un nombre grande + algo raro + rapidez. Sus explicadores genéricos se quedaron en 3.000-8.000.
2. Que se pueda contar como historia (alguien quiso algo, algo salió mal, hay un giro), no como lista de funciones.
3. Que tenga cifras concretas (mensajes, parámetros, dólares, días, usuarios).
4. Prioridad: incidentes y comportamientos raros de agentes o modelos > lanzamientos que cambian el día a día >
   plata grande (rondas, valuaciones, chips) > peleas entre empresas > regulación.
5. **Desde el 30-dic, uno de los dos del día toca algo que la gente de aquí ya usa** (John, 28-dic: "ver cómo cambiar un poquitico el formato"; el
   público llegó por marcas de Colombia y en Instagram los de uso propio llevan 2.362 y 1.400 vistas contra 457 y 658 de los otros). Dos moldes: (a) **duelo**, "ChatGPT contra Gemini:
   ¿cuál…?", dos nombres y una sola pregunta que se contesta con un dato; (b) **la IA en una marca, un banco, un trámite o un recibo de Colombia**, con
   fuente. Va a las 16:30 los días pares y a las 21:00 los impares, para no confundir el tema con la hora; en el historial, `"nota": "IA-cercana"`. El
   otro del día sigue la lista de arriba. Se lee el 4-ene con la prueba de IA.
6. Nada de rumores sin fuente seria. Mínimo 2 fuentes leídas completas; si hay fuente primaria (blog o informe de la
   empresa, paper), úsala y léela. Si algo es preliminar, dilo.

## Cómo se narra (lo más importante)

- **Primera frase: el momento más raro, en presente o pasado inmediato, sin contexto.** "Agentes de IA de OpenAI
  hicieron su propia boda." No "Hoy les traigo una noticia sobre OpenAI".
- Segunda frase: la pregunta que abre la curiosidad ("¿Sabes qué pasó después?"). El gancho no dice el giro.
- Después: quiénes eran y qué tenían que hacer → qué hicieron → el giro (va en la segunda mitad) → lo grave → qué pasó
  al final.
- **Cierre: la lectura de John como ingeniero**, en una frase corta con postura ("El riesgo no fue la boda: fue el
  humano.") y una pregunta de bando ("¿Tú qué opinas?"). Máximo 15 palabras.
- Frases cortas, verbos concretos, cifras en palabras como se dicen ("quince mil"). Nada de jerga sin explicar: si
  dices "agente", "parámetros" o "benchmark", que se entienda por el contexto.
- Corto (antes del explicado): 78-100 palabras (30-38 s), 7-9 escenas. Bloques en orden: gancho → contexto → decision →
  consecuencia → aprendizaje → cierre. `respuesta`: la palabra del giro (aparece en la segunda mitad).
- Tono: curioso y con criterio, nunca alarmista ni "la IA nos va a matar". Si algo da miedo, di qué tan grave es de
  verdad.

## Explicado (el formato de los videos de IA desde el 21-dic)

- `"formato": "explicado"`. 400-490 palabras, 18-28 escenas de 15-25 palabras (máx. 32: más de ~10 s con el mismo visual
  aburre). Con la voz acelerada (x1,12) salen ~2,9 palabras por segundo: 478 palabras = 2:43 de voz, 2:50 con la cara y la
  tarjeta. **Tope 3:00**: más largo, Instagram no lo toma como Reel ni YouTube como Short. Facebook acepta Reels de hasta 90 s:
  si rechaza el largo, el publicador lo omite ahí.
- Estructura (la del de GPT-Ada):
  1. Gancho, 2 escenas: el hecho raro en ≤10 palabras + la pregunta que el video responde ("¿Por qué no te deja usarlo?").
  2. Contexto, 2 escenas: qué es, en palabras de la calle (no es el ChatGPT del celular; para qué sirve).
  3. 3-5 hechos con cifra, en orden ("Primero, chips… Segundo… Tercero…"). Cada término técnico se explica en UNA frase
     la primera vez ("Se llaman kernels: las instrucciones que le dicen a cada GPU cómo hacer sus cuentas") y se aterriza
     ("Traducido: la IA podría salir mucho más barata").
  4. El giro (`respuesta`, en la segunda mitad): lo que la empresa dice contra lo que muestran los datos o la otra fuente.
     Ahí está el trasfondo: quién gana, quién paga, qué no se dice. Siempre con lo que dice la empresa también.
  5. Qué significa para quien ve el video, y qué falta saber (fechas que no dieron, cifras preliminares).
  6. Cierre: la postura de John como ingeniero + pregunta de bando, máx. 15 palabras.
- Un visual por escena y nunca el mismo seguido (el validador lo marca como error). Con 24 escenas se repiten visuales,
  pero separados y con datos distintos.
- Se produce con producir-largo.yml (lo lanza guardar.yml o un push): voz y portada en un job, 10 tramos + el audio en
  paralelo y la unión, ~25-35 min. producir-video.yml no los toma.

## Cómo se ve (plantilla "ia")

**Diseño nuevo desde el 22-dic (`src/IA2.tsx`): un elenco de robots 3D propios sobre fondos de color.** El JSON no cambia: mismos visuales y campos. Cada escena se ve en 2 o 3 tomas (general, acercamiento con el dato, contraplano), así que `titulo` sale en la primera y `etiqueta` desde la segunda. El cuadro 0 es la portada: `portada.texto` gigante y la escena 3D del gancho; por eso **el visual de la primera escena tiene que ser el momento raro de la noticia** (boda, red, alerta, apagado, versus, hija…), no `neuronal` ni `chip`. `chip` funciona como nombre del capítulo: se queda arriba hasta que otra escena traiga uno nuevo. Con el rediseño el render tarda mucho menos.

`"plantilla": "ia"`, `"pilar": "tecnologia"`, `"narrador": "john"`, y en cada escena `"imagenes": []` y un `"ia"`.
Sin fotos ni video generado con IA (decisión de John, 21-dic): todo es motion 3D hecho con código (src/IA.tsx) y,
cuando haya, escenas de Blender. Cada escena tiene UN visual que muestra lo que dice la frase, y nunca el mismo visual dos veces seguidas:

| visual | para qué | campos |
|---|---|---|
| agentes | agentes o modelos que trabajan juntos y se mandan mensajes | chip, titulo, etiqueta |
| contador | una cifra que sube (mensajes, usuarios, GPUs) | valor (número), etiqueta, chip |
| boda | dos agentes unidos (alianza, fusión, pareja) | chip, titulo, etiqueta |
| hija | algo nuevo que nace de dos (un modelo, un producto) | titulo, etiqueta |
| pruebas | una terminal con pruebas que fallan o pasan | lineas (FAIL o NO salen en rojo), chip |
| red | algo que se sale de su caja hacia internet | chip, titulo |
| alerta | un monitor o alarma de seguridad | chip, lineas (la primera es la alerta) |
| apagado | algo que se apaga o se pausa | chip |
| pregunta | cierre: un agente que respira | — |
| chip | hardware, GPUs, chips (Nvidia, TPU, Apple) | chip, titulo, etiqueta |
| datacenter | centros de datos, cómputo, energía (la cámara avanza por el pasillo) | chip, titulo |
| chat | un asistente que responde o hace algo en el celular | chip, lineas ("U: …" la persona, "IA: …" el asistente; máx. 4) |
| neuronal | cómo aprende o razona un modelo, parámetros | chip, titulo, etiqueta |
| barras | comparaciones con números (benchmarks, cuotas, usuarios) | chip, items [{k, v}] (máx. 5), sufijo (" %") |
| dinero | rondas, valuaciones, inversiones (número + curva que sube) | chip, valor, prefijo ("US$"), sufijo ("mil millones"), etiqueta |
| versus | dos empresas o modelos que se enfrentan | chip, items [{k: "OpenAI"}, {k: "Google"}] |
| codigo | lo que hizo un agente o un programa, en código simple | chip, lineas (comentarios con #) |
| titular | una frase grande sola (el giro, el dato que no se esperaba) | titulo |
| cita | una frase textual de alguien (sin foto) | cita, etiqueta (quién la dijo y dónde) |

`chip` = etiqueta corta arriba en mayúsculas ("OPENAI · EIM1", "17 DE DICIEMBRE"); `titulo` = 2-5 palabras con
[[acento]]; `etiqueta` = el dato bajo la pieza ("600.000 parámetros"). En el gancho, `titulo` va en la escena
(campo de siempre) y no en `ia`. Si una noticia necesita un visual que no existe, usa el más cercano y dilo en el
mensaje a John: así se agrega a la plantilla.

## Textos

`caption`: mini-artículo de 2-4 párrafos con cada dato y su medio, la frase "Las imágenes son una recreación en 3D." y al
final "Fuentes: medio (fecha), …" (es el respaldo). **Lo que se publica es `copy`** (mismas reglas de "Texto para publicar" en
GUIA-GUIONES.md): `gancho` ≤125 caracteres con el nombre de la empresa y el momento raro, que termine en tensión; `cuerpo` ≤360, 1 a 3
frases sin contar el giro; **`busqueda`** ≤90, la frase que alguien escribiría en el buscador y que el video explica de verdad ("¿Qué
es un agente de IA?", "¿Cómo aprende ChatGPT?"): los explicados son los que mejor pueden ganar búsqueda; si no la contesta, no va;
`envio`, a quién mandárselo ("a quien le dice «por favor» a ChatGPT"). La pregunta que cierra es la del guion, de escoger. Y
**`fijado`** ≤145: otra pregunta que se conteste en una palabra ("¿Te dio risa o te dio miedo? 👇"). Hashtags 4-6, la empresa y el tema
primero (#OpenAI, #AgentesDeIA, #ChatGPT…): el pipeline agrega #InteligenciaArtificial, #IA y #Tecnologia y deja 5 en TikTok y 3 en
Instagram y YouTube. Los textos se arman al publicar: cambiarlos no necesita volver a renderizar. En el historial: `"categoria": "ia"`, `"experimento": "IA2"` (explicado; "IA1" eran los cortos), franja "16:30" o "21:00".
