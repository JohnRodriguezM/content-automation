# Guía de los videos de IA — John (desde el 21-dic-2026)

Prueba de John (Límite 12 de estrategia.md): 2 videos de IA y tecnología al día, 16:30 y 21:00, del 22-dic al 4-ene.
John es AI engineer (forward deployed engineer). Estos videos son su terreno: noticias de IA contadas por alguien que
trabaja con agentes y modelos todos los días, en español, sin humo. John (21-dic): "la forma de narrar importa mucho".

## Qué noticia escoger

1. Lo más raro o lo más grave de las últimas 24-48 horas, de un nombre grande: OpenAI, Anthropic, Google/DeepMind,
   Meta, Nvidia, Microsoft, Apple, xAI, Amazon, DeepSeek, Mistral, y lanzamientos que la gente usa (ChatGPT, Gemini,
   Claude, Copilot, Grok, Siri). Los hits de aiunpacked.explains (183.000, 126.000, 53.000 vistas) fueron eso:
   un nombre grande + algo raro + rapidez. Sus explicadores genéricos se quedaron en 3.000-8.000.
2. Que se pueda contar como historia (alguien quiso algo, algo salió mal, hay un giro), no como lista de funciones.
3. Que tenga cifras concretas (mensajes, parámetros, dólares, días, usuarios).
4. Prioridad: incidentes y comportamientos raros de agentes o modelos > lanzamientos que cambian el día a día >
   plata grande (rondas, valuaciones, chips) > peleas entre empresas > regulación.
5. Nada de rumores sin fuente seria. Mínimo 2 fuentes leídas completas; si hay fuente primaria (blog o informe de la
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
- 78-100 palabras (30-38 s). 7-9 escenas. Bloques en orden: gancho → contexto → decision → consecuencia →
  aprendizaje → cierre. `respuesta`: la palabra del giro (aparece en la segunda mitad).
- Tono: curioso y con criterio, nunca alarmista ni "la IA nos va a matar". Si algo da miedo, di qué tan grave es de
  verdad.

## Cómo se ve (plantilla "ia")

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

`caption`: mini-artículo de 2-4 párrafos con cada dato y su medio, la frase "Las imágenes son una recreación en 3D."
y al final "Fuentes: medio (fecha), …". Hashtags 4-6: #InteligenciaArtificial, la empresa, el tema (#AgentesDeIA,
#ChatGPT…). En el historial: `"categoria": "ia"`, `"experimento": "IA1"`, franja "16:30" o "21:00".
