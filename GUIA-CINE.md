# Guía de cine: la historia y las tomas

John, 23-dic: "que todo se sienta muy real y que el storytelling vaya relacionado con animaciones realistas, cinematográficas, y todo
bien estructurado en contar una historia que sea atrapante, y se queden ahí escuchando hasta el final, tanto en los videos de IA como en
los videos de marcas".

**Estado (John, 24-dic): solo para los videos de IA, y ahí al 100 %** ("los de IA 100% en cine y los de marcas en el formato que habiamos
definido Ayer, osea sin nada de cine"). La referencia son los seis del 26 al 28-dic (`guiones/2026-12-2[678]-*` con `"plantilla": "cine"`);
los más logrados, `2026-12-28-la-ia-que-chantajeo` (historia) y `2026-12-27-chatgpt-se-acuerda-de-ti` (explicación). Van sin la cara de John y duran cerca de 1 minuto. Los de marcas siguen con GUIA-GUIONES.md
(Diseño Impacto) y no llevan `cine`; lo que esta guía dice de historia y ritmo también les sirve, lo de las tomas no.

(El punto medio, con `cine` solo en el gancho y la respuesta de la plantilla de siempre, se probó el 23-dic en la noche y John lo descartó. El
código sigue ahí, apagado: `src/impactoTiempos.ts` y `muestras/mixto/`.)

## En qué segundo se va la gente (TikTok, 234 videos con curva, 9-nov a 23-dic)

| Tramo | Pierde por segundo (de los que quedan) | Qué hay ahí hoy |
|---|---|---|
| Escena 1 (0-5 s) | 15,3 % | el gancho |
| Escena 2 (5-9 s) | 6,1 % | el contexto: "Según…", "Nació en…" |
| Escenas 3 a 7 | 1,9-2,9 % | las pistas |
| La última | 5,0 % | la pregunta y el "sígueme" |

- De cada 100 que se van, 53 lo hacen antes del segundo 3 y 79 antes del 12. **La historia se gana en 12 segundos.**
- Los que más retienen a los 12 s (45-50 %): *algo que la gente usa + algo que no cuadra + una pregunta corta*. "La Coca-Cola que tomas en
  Colombia no la hace Coca-Cola. ¿Sabes quién?", "Avianca es colombiana. Pero su dueño está registrado en otro país. ¿Cuál?".
- Los que menos (9-13 %): el dato cerrado, que no deja nada por saber. "El logo de Nike costó 35 dólares."
- En la mitad del video, las frases que empiezan con "Pero" o "Y" (un giro) son las que menos gente pierden.

## La entrada: igual a la de los videos de marcas (John, 28-dic)

"Los de IA no han pegado tanto, creo que tenemos que ver cómo cambiar un poquitico el formato". Los cuatro primeros en cine (26 y 27-dic) dejaron en
TikTok al 41-58 % de la gente en el segundo 2; los de marcas, al 65-75 %. Abrían oscuros, con letra mediana y una toma de 2 a 4 segundos. Desde el
28-dic el gancho (toda la escena 1) se ve como el de marcas y desde la escena 2 sigue el cine de siempre. Lo hace solo `src/EntradaIA.tsx`:

- 0 a 1,15 s: portada clara con `portada.texto` gigante, la `[[palabra]]` en bloque amarillo y la serie en la pegatina de arriba.
- El resto del gancho: un corte cada 0,75 s sobre las tomas de la escena 1, más claras, y subtítulos grandes de dos o tres palabras.
- La pregunta final: el "?" rojo del canal sobre amarillo, máximo 1,35 s.

Lo que decide quien escribe:

- **`cine.abre` = la escena de la portada**: `"cine": {"musica": "cine", "abre": {"id": "gondola-precio", "desde": 1.0}}` (`zoom` 1 a 2 y `foco` son
  opcionales). Clara, con color, sin letras adentro y con lo importante en la mitad de arriba, porque abajo va el título. Si se puede, que muestre
  **de qué va el tema en la vida de la gente** (una góndola, un celular, un vaso, plata), no otra vez el robot: ya abrió los dos del 28-dic. No se repite la de
  los últimos 4 videos.
  - Abren bien y ya están hechas: gondola-precio, cables, datacenter-pulso, datacenter-alerta, red-dentro, neuronal-dentro, ensamble-despierta,
    ensamble-manos, ensamble-alarma, telefono, robot-bebe, entrena, persiana-1938-2, versus, monedas-caen-2 (oscura, pero el video que abrió con
    monedas es el que más retuvo).
  - Abren bien, pero el Mac todavía tiene que hacerlas (20 a 30 minutos cada una, con el Mac prendido): gondola-pasillo, vaso-naranja, fabrica,
    costura-flores, costura-lisa, lab-limon, lab-polvo, chip-model8, duelo-carritos. Máximo una por día. Qué hay hecho: `blender/cine/hechas.json`.
  - No abren (el validador no deja): muro-*, monitor-*, balanza*, tierra*, agentes*, valla*, caja-encerrado, neuronal, neuronal-aprende.
- **`portada.texto`**: dos líneas de máximo 18 letras y una sola `[[palabra]]`, la que hace parar.
- **El gancho termina en una pregunta de 1 a 4 palabras** ("¿Cómo?", "¿Quién le enseñó eso?"): ahí cae el "?".
- La primera toma después de la portada no es un muro con letras por más de 1,5 s.
- `"entrada": "suave"` en `cine` devuelve la entrada de antes (solo si John la pide).

## La historia, segundo a segundo

1. **0-3 s · El choque.** La escena más fuerte del video, ya en movimiento, y una frase que no cuadra con lo que la gente cree.
2. **3-5 s · La pregunta.** Corta, y se contesta solo al final.
3. **5-12 s · Nada de contexto.** La primera pista o el primer paso del viaje, con otra escena fuerte. Aquí van las dos mejores tomas.
4. **12-24 s · Pero… por eso… pero…** Cada frase existe por la anterior. Prueba: si dos frases se pueden cambiar de orden, no es historia,
   es lista. Un "pero" cada 8-10 segundos.
5. **24-30 s (al 65-75 %) · La respuesta**, con su escena propia y la palabra exacta golpeando con la imagen.
6. **30-36 s · Lo que no esperaban.** Un último hecho después de la respuesta ("¿Y se va? No…"): es la razón para quedarse.
7. **Cierre de 3 a 9 palabras.** Una pregunta que se contesta con algo propio. Sin "sígueme", sin tarjeta: corta seco y empalma con el
   comienzo.

**Un hilo que se ve.** Algo atraviesa el video de principio a fin: en el de IA, la pregunta es dorada y la seguimos del celular al cable,
al edificio, al chip y a la red; en el de marcas, los dos carritos que se estrellan abren y cierran.

**Cada video tiene alguien.** Una familia contra un gigante, una pregunta que viaja, un robot que no sabe. Si no hay a quién seguir, falta
la historia.

## La imagen cuenta, no decora

- La toma muestra **lo que dice la frase**, no el tema: "perdió" es una torre de monedas que se cae; "vende desde 1938" es un local que
  abre; "acaba de comprar" es un sello que cae.
- **Lo que pasa en la imagen pasa en la palabra.** El sello cae en "firmó", las lámparas prenden en "Alkosto".
- 2 a 5 segundos por toma. Si dura más, adentro tiene que pasar algo nuevo, o se corta a un encuadre más cerrado de la misma toma
  (`zoom`) en la palabra que importa. Nada se queda quieto más de 2 segundos.
- Un "Pero" o un giro grande entra desde negro (`"entra": "negro"`); un viaje sigue de largo (`"entra": "empuje"`); lo demás, corte seco.
- **Logos, productos y tiendas: siempre foto real** (en la valla o impresa). En 3D no se recrean marcas, personajes ni billetes de verdad;
  un nombre en letra neutra sí.
- Los documentos y escenas que representan un hecho real llevan "Recreación" en `fuente`.

## Un video de IA, de la idea al guion

1. **Tema: de ahora y de lo que la gente usa (John, 28-dic: "temas muy actualizados, como de cómo funciona el ChatGPT"; desde los del 30-dic).** Los
   dos del día son de ChatGPT o de algo igual de conocido (Gemini, WhatsApp, Siri, Alexa, los mapas, el banco del celular), y al menos uno es de ChatGPT:
   - **Por dentro** (`"nota": "IA-dentro"`): cómo hace algo que la gente le pide todos los días y que no cuadra ("ChatGPT no se acuerda de ti").
   - **De esta semana** (`"nota": "IA-semana"`): algo que salió, cambió o se descubrió en los **últimos 10 días** en esos mismos productos, contado por lo
     que pasa por dentro. La fecha se dice o se ve en pantalla. Una historia que pasó (una prueba, un error, un experimento) entra aquí si es reciente.
   - El de esta semana va a las 16:30 los días pares y a las 21:00 los impares, para no confundir el tema con la hora.
   - **Quedan fuera** las noticias de laboratorio, chips, plata, regulación o peleas entre empresas que no cambien algo que la gente usa. En YouTube, los
     ocho largos de noticias (22 al 25-dic) tienen mediana de 340 vistas y los cuatro de ChatGPT (26 y 27-dic), 1.087; en Instagram, 409 contra 1.030. Ojo:
     esos cuatro también estrenaron el cine y duran un minuto, así que no se sabe cuánto es el tema y cuánto el formato.
   - Se escribe para toda América Latina (en YouTube el 82 % no es de Colombia): se aterriza con cosas de acá, pero el tema no puede depender de Colombia.
   - **Temas que esperan** (verificar cada uno con 2 fuentes; borrar el que se use). De esta semana: ¿por qué ChatGPT no da risa? (perdió contra los
     finalistas humanos de un concurso de chistes; The Decoder, 27-dic) · ¿qué ve ChatGPT cuando le prendes la cámara? (voz con video, 18-dic) · ¿por qué
     unas veces contesta de una y otras se queda pensando? (escoge solo cuánto razonar, 14-dic) · ChatGPT ya le escribe correos a otra persona por ti
     (15-dic). Por dentro: ¿por qué escribe palabra por palabra? · ¿por qué la misma pregunta da dos respuestas distintas? · ¿cómo te entiende cuando
     escribes con errores? · ¿qué hace con la foto que le mandas? · ¿aprende de lo que tú le escribes? · ¿quién le enseñó a ser tan amable? · ¿cómo sabe
     en qué idioma contestarte? · ¿cómo hace una imagen de la nada?
   Si hay una fecha que ayude de verdad, se usa (Día de los Inocentes: la IA que inventa).
   - **Título de YouTube (30-dic): siempre dice de qué IA habla.** Si `portada.texto` no la nombra, va `"youtube": {"titulo": "¿Por qué ChatGPT te contesta distinto si le
     preguntas lo mismo?"}` (máximo 100 letras, sin la respuesta). Con ChatGPT en el título, 5 de 5 pasaron de 1.000 vistas; de los cortos que no la nombran, 0 de 4 llegaron
     a 500 (dos de esos llevaban menos de 20 horas). No cambia el video ni las otras redes. Se mira el 4-ene.
2. **Texto: 9 o 10 escenas, 140 a 175 palabras (50-60 s).** Escena 1: el choque en máximo 10 palabras y la pregunta. Una pista temprana que se
   paga después ("ya no sabe cómo te llamas" → "ahí estaba tu nombre"). La respuesta en la 6 o la 7. Una comparación de la vida de acá (el Icfes, el
   almuerzo, el primo). Al final, el matiz honesto contado como giro ("con un detalle: pudieron haber leído sobre la prueba").
3. **La pantalla muestra la prueba, no un resumen:** el chat, los correos, la hoja del examen, las barras con "?" hasta que se dice quién gana.
   Personajes y ejemplos inventados, con nombre (Laura, Kyle) y marcados "Ejemplo ilustrativo" en `fuente` o en el caption.
4. **Verdad.** Mínimo 2 fuentes, una primaria. Si fue una prueba, se dice en la escena 2. Lo que dice una empresa de sí misma va con "según" o
   "cree". Los límites del estudio van en el caption. La cifra en pantalla lleva su `fuente`.
5. **Tomas:** 2 o 3 por escena, máximo 2 frases seguidas en el muro, y la primera toma distinta a la que abrió los últimos 4 videos de IA.
6. **Cierre** de 3 a 9 palabras que se contesta con algo propio y que no se haya usado en los últimos 10 videos.

Lo que hubo que corregir en los primeros seis (para no repetirlo):

- La primera imagen es la portada: ya prendida y clara (`cine.abre`; ver "La entrada").
- Una pantalla vacía más de 1 segundo se siente como un error: algo se escribe mientras llega la palabra.
- En `chat`, sin `respuesta`, la pregunta se demora 1,5 s en salir. Si tiene que verse de una, van `respuesta` y `responde`.
- Acercarse mucho a un texto lo corta por los lados o lo tapa con los subtítulos: el muro va con `zoom` 1.2 a 1.27.
- Un golpe encima de la frase del gancho tapa la voz: máximo 0,3. En una palabra del medio, máximo 0,4.
- `dato` tapa lo que esté en la parte de arriba del muro: con pantalla, la cifra va adentro de la pantalla.

## Las tomas (blender/cine/tomas; se ven en Drive JOHN/_cine)

| Toma | Para decir | Cambia con `p` |
|---|---|---|
| duelo (`vista: "lado"`) | dos marcas que chocan | choque, colores |
| monedas | cuánto vende cada uno; una pérdida que se derrumba | valores, cae, armada, tc, lento (0,055 = cámara lenta) |
| balanza | quién pesa más, o un empate | gana ("izq", "der", "empate"), pesos |
| tablero | un año o una cifra que gira hasta quedar (y puede cambiar a otra) | lineas, lineas2, t2, paso (0,055 = rápido), color |
| letras | un nombre: la respuesta | lineas, metal, tono |
| contrato | compró, vendió, firmó, le negaron | sello, titulo, lineas, tc |
| persiana | abrió, cerró, desde qué año | accion, ini, tarda, letrero, neon |
| fabrica | lo produce, cuánto se fabrica | color, tapa, producto |
| gondola | el supermercado, el precio (etiqueta en blanco para el precio real) | modo, carrito |
| valla | la foto real de la marca; las lámparas prenden en la palabra | prende, falla |
| foto_mesa | una foto real impresa cae sobre el escritorio (la marca, el lugar, el producto) | lado (−1 o 1), cae |
| tablon | "¿de quién es?": un hilo rojo sale de la foto de la marca y llega a su dueño (`vivo` y `vivo2`) | llega |
| tiendas | abre tiendas sin parar: una cuadra donde las persianas suben una tras otra; o las cierra | accion, letrero, neon, paso |
| vehiculo | un bus de noche o un tren en el túnel, de frente, con aviso de luces | tipo, letrero, llega, sigue, color |
| liquido | una bebida cae sobre hielo (`vaso`); mezclar un ingrediente o exprimir limón (`lab`) | modo, color, cae, ini, fin |
| costura | la ropa: aguja, tela y puntada en primerísimo plano | tela, color, hilo, ritmo, para |
| robot_bebe | lo que la IA consume: toma con pitillo y el vaso baja de nivel | color, liquido, desde, hasta, mira |
| cuchara | una cantidad mínima a escala real: una gota junto a una semilla de ajonjolí, o una cuchara que se llena hasta los ml exactos | fase, ml |
| tierra | de qué país es, a cuántos llega | centro, pares, sale |
| robot_retrato | la IA: mira, duda, sonríe | color, ojos, gesto |
| robot-apagon (ya hecha) | "la iban a apagar", una amenaza: se va la luz del taller en el segundo 1,5 y quedan los ojos prendidos | sale de robot-retrato con apagon.py: así se sacan variaciones de una escena final sin volver a renderizar |
| pantallas (telefono, monitor, muro) | un chat, código, la IA escogiendo palabras | tipo, tono, robot |
| mar, cables | internet, por dónde viaja | — |
| datacenter | el edificio, el cómputo; un apagón; una alarma | pulso, apaga, alerta |
| chip | el procesador (con nombre grabado o destapado) | texto, die, color |
| neuronal | por dentro del modelo; aprende | camara, color, aprende |
| entrena, ensamble, agentes, caja, versus | entrenar, una IA que hace otra, miles de agentes, encerrarla, dos modelos | ver cada archivo |
| termometro | cuánto calor hizo: la columna sube hasta la temperatura exacta | desde, hasta, t0, tarda, cerca |
| pacifico | el Pacífico desde el espacio: el agua caliente cruza; o el Sol detrás de la Tierra (`vista: "limbo"`) | afloja, vuelve, llega, baja |
| maqueta | cómo se mueve el aire: sube del mar caliente y baja seco sobre las montañas; las nubes se deshacen | nubes, aire, abre |
| oceano | el mar: una boya que lo mide (atardecer) o el bote de un pescador (noche, con una estrella) | objeto, prende, estrella |
| suelo | la sequía: barro cuarteado y un bote varado; la sombra se va y pega el sol | sombra, plano |

**Un tema que no es de IA** (solo si John lo pide, como el calor del 26-dic): `"experimento": "tema"` en el guion y en el historial, para que el texto y
los hashtags no hablen de IA; categoría `marcas-colombia` y tipo `noticia`. Ejemplo: `guiones/2026-12-26-por-que-hace-tanto-calor.json`. Los sonidos de
lugar (`cine-chicharras`, `cine-mar`, `cine-bote`, `cine-viento`) van con `v` de 0,18 a 0,5 y se apagan solos cuando se acaba su toma.

## Cómo se escribe

`"plantilla": "cine"`, `"cine": {"musica": "cine" | "tension" | …, "abre": {"id": "gondola-precio"}}` (`abre` = la escena de la portada, ver "La entrada"; la
miniatura del perfil sale sola del segundo 0,4),
`portada.texto` con `\n` entre líneas (dos líneas; cada una llena el ancho) y en cada escena `"imagenes": []` (o la foto real) y su `cine`:

```json
{"narracion": "Y la familia ganó: Alkosto vendió 14,5 billones…",
 "destacar": ["alkosto"],
 "cine": {"tomas": [
    {"id": "valla", "vivo": {"tipo": "foto", "n": 1, "x": 0.79, "y": 0.42, "zoom": 1.9}, "sonidos": [{"n": "impacto", "v": 0.5, "en": 1.28}]},
    {"id": "tablero-alkosto", "al": "14,5"}],
  "fuente": "Supersociedades, 2025"}}
```

- `al` = la palabra en la que entra la toma ("sigue#2" = la segunda vez que se dice). La misma toma en dos frases seguidas continúa.
- `zoom` (1,15 a 1,45) y `foco` = la misma toma de antes, cortada a un encuadre más cerrado. Va con la palabra (`al`) y no reinicia la escena.
- `desde` = segundo de la toma en que arranca, para saltarse la entrada.
- `vivo` = lo que se pega con la perspectiva exacta: `chat`, `palabras`, `lineas`, `hilo`, `barras`, `foto`, `precio`, `nota` (una hoja con un
  nombre o una cifra impresa, para lo que no tiene foto: una familia, un socio, un porcentaje). En el tablón, `vivo` es la primera y `vivo2` la segunda.
- La pantalla se mueve con la voz (referencia: los del 27 y el 28-dic). En `chat`, `responde` = palabra en la que la IA contesta (antes salen los tres
  puntos). `hilo` = la conversación completa en el muro: `llega`, `lee` (la recorre; con `total: 50`, se devuelve al primer mensaje y los cuenta),
  `cae` (se le cae el primero), `borra`. `barras` = 2 a 4 resultados con `al`: antes de esa palabra salen con "?" y no se sabe quién gana. En `lineas`,
  `al: ["palabra", …]` dice cuándo se escribe cada una y `borra: {al, n: [2, 4]}` las tacha y las borra (`queda: true` las deja tachadas).
  `examen` = hoja de respuestas con una en blanco que se rellena en `al` y se pega en `pega`. En `barras`, `rojo: true` cuando ganar es malo
  (errores). Un `chat` sin `pregunta` es la IA escribiendo primero. Con mucho texto, `zoom` 1.2 y `foco` [0.5, 0.62] para que se lea sin chocar con los subtítulos.
- La foto se encuadra con `x`, `y` (centro, 0 a 1) y `zoom`: que se lea el logo y que no salga gente reconocible. `"esc": 1` usa la foto de otra
  escena (pedir dos veces la misma foto no funciona: la segunda llega vacía).
- `sello` = una palabra que cae grande. Con `tras` cae un pelo después de la palabra, para no taparla: `{"texto": "INVENTADO", "al": "perfecto", "tras": 0.34}`.
- `tacha` (en `cine`, no en la toma) = lo que NO hay, tachado mientras se dice: `[{"texto": "libros", "al": "libro"}]`.
- `dato` = cifra grande arriba, cuando se dice; en rojo si empieza con "−".
- `sonidos` = efecto, volumen (`v`) y segundo desde que entra la toma (`en`: un número, o `"@palabra-0.1"` para que caiga con esa palabra). Los golpes van en los silencios o justo después de la palabra clave; todo lo
  demás queda 8 a 12 dB por debajo de la voz (se mide con el paso `audio` de `scripts/cine-prueba.ts`). Los ambientes largos (tren, bus, lluvia,
  servidores, costura…) bajan solos a la mitad mientras John habla.
- `id` = nombre en la biblioteca (`blender/cine/plan.json`): sirve para cualquier video y ya está hecha.
- `haz` = una toma a la medida de este video (una cifra, un año, un nombre en el contrato). El `id` lo pones tú, distinto a los de la
  biblioteca. Los tiempos se escriben con la palabra: `"@firmó"` es el segundo en que se dice; `"@firmó-0.1"`, un pelo antes. Lo que dura
  la toma lo calcula la voz.

```json
{"id": "jumbo-contrato", "al": "en", "haz": {"toma": "contrato", "p": {"sello": "COMPRADO", "tc": "@pagó+0.2",
  "lineas": ["Vende: Carrefour Colombia", "Precio: US$ 2.600 millones"]}}}
```

- `si_falta` = la toma de la biblioteca que la reemplaza si a la hora de publicar no alcanzó a hacerse. Toda toma nueva lleva una que cuente
  casi lo mismo (un contrato → `contrato-vendido`; una foto → `valla`).
- El primer corte puede llegar en menos de 1 segundo: el título aguanta hasta el siguiente (mínimo 1,9 s) para que se alcance a leer.
- Por video, máximo 4 tomas a la medida: las demás, de la biblioteca. Lo que diga un contrato, un tablero o un letrero sale de las fuentes
  del guion, igual que la narración. Cada toma nueva de 5 s son entre 6 y 15 minutos del Mac de John (chip M4), si está prendido y conectado.
- `npx tsx pipeline/validar.ts` revisa que las tomas existan, que las palabras se digan y que no falte nada.

## Cómo se produce

1. El guion entra a `guiones/` y `producir-cine.yml` hace la voz, resuelve los `"@palabra"` y mira qué tomas faltan en Drive (`JOHN/_cine/tomas`).
2. Lo que falte va a la cola (`blender/cine/cola.json`) y **lo renderiza el Mac de John** (`blender/cine/mac/cola.py`, que él instaló con
   `instalar.sh`): primero los videos con fecha; de noche, la biblioteca. Cada toma terminada sube sola y `recibir-toma.yml` la guarda en Drive.
3. Cuando llega la última, el video se arma solo y queda en `JOHN/<fecha>/` como `<id>-john-cine.mp4`.
4. **Plan B:** `cine-vigilante.yml` revisa hoy y mañana. Si faltan menos de 9 horas para la franja y la toma no llegó, arma el video con
   `si_falta` o con la escena que más se le parece. Ninguna franja se queda vacía porque el Mac estuvo apagado.

- `node pipeline/cola-cine.mjs estado` dice qué falta. Lo que ya está en Drive no se vuelve a hacer: cambiar el caption cuesta 5 minutos;
  cambiar una frase rehace solo las tomas a la medida que dependan de ella.
- **Nada de renderizar escenas a diario en GitHub** (`donde=nube`): sus términos reservan esas máquinas para el código del repositorio y ahí
  corre todo lo que publica. Es solo para una urgencia, avisándole a John.
- Para agregar algo a la biblioteca: se escribe en `blender/cine/plan.json` con `"biblioteca": true` y su `orden`; el Mac la hace esa noche.
- Muestras que John tiene que aprobar: `cine-muestra.yml` (`paso=voz`, luego `paso=video`). Quedan en `JOHN/_cine/muestras`, fuera del
  calendario. `paso=calendario` pone una muestra aprobada en lugar del video de ese día, y `volver=1` lo deshace.
- Para revisar en segundos: `scripts/cine-prueba.ts` (cuadros sueltos, video chiquito o solo la mezcla de sonido).
