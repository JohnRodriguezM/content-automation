# Guía de cine: la historia y las tomas

John, 23-dic: "que todo se sienta muy real y que el storytelling vaya relacionado con animaciones realistas, cinematográficas, y todo
bien estructurado en contar una historia que sea atrapante, y se queden ahí escuchando hasta el final, tanto en los videos de IA como en
los videos de marcas".

**Estado: en muestras.** Nada de esto entra al calendario hasta que John apruebe las dos muestras (`muestras/`). Mientras tanto, los
guiones diarios siguen con GUIA-GUIONES.md y GUIA-IA.md.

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

## Las tomas (blender/cine/tomas; se ven en Drive JOHN/_cine)

| Toma | Para decir | Cambia con `p` |
|---|---|---|
| duelo (`vista: "lado"`) | dos marcas que chocan | choque, colores |
| monedas | cuánto vende cada uno; una pérdida que se derrumba | valores, cae, armada, tc, lento (0,055 = cámara lenta) |
| balanza | quién pesa más | gana, pesos |
| tablero | un año o una cifra que gira hasta quedar (y puede cambiar a otra) | lineas, lineas2, t2, paso (0,055 = rápido), color |
| letras | un nombre: la respuesta | lineas, metal, tono |
| contrato | compró, vendió, firmó, le negaron | sello, titulo, lineas, tc |
| persiana | abrió, cerró, desde qué año | accion, ini, tarda, letrero, neon |
| fabrica | lo produce, cuánto se fabrica | color, tapa, producto |
| gondola | el supermercado, el precio (etiqueta en blanco para el precio real) | modo, carrito |
| valla | la foto real de la marca; las lámparas prenden en la palabra | prende, falla |
| tierra | de qué país es, a cuántos llega | centro, pares, sale |
| robot_retrato | la IA: mira, duda, sonríe | color, ojos, gesto |
| pantallas (telefono, monitor, muro) | un chat, código, la IA escogiendo palabras | tipo, tono, robot |
| mar, cables | internet, por dónde viaja | — |
| datacenter | el edificio, el cómputo; un apagón; una alarma | pulso, apaga, alerta |
| chip | el procesador (con nombre grabado o destapado) | texto, die, color |
| neuronal | por dentro del modelo; aprende | camara, color, aprende |
| entrena, ensamble, agentes, caja, versus | entrenar, una IA que hace otra, miles de agentes, encerrarla, dos modelos | ver cada archivo |

## Cómo se escribe

`"plantilla": "cine"`, `"cine": {"musica": "cine" | "tension" | …, "portada": 1.6}` (`portada` = segundo del video que queda en el perfil),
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
- `vivo` = lo que se pega con la perspectiva exacta: `chat`, `palabras`, `lineas`, `foto`, `precio`.
- `sello` = una palabra que cae grande. Con `tras` cae un pelo después de la palabra, para no taparla: `{"texto": "INVENTADO", "al": "perfecto", "tras": 0.34}`.
- `tacha` (en `cine`, no en la toma) = lo que NO hay, tachado mientras se dice: `[{"texto": "libros", "al": "libro"}]`.
- `dato` = cifra grande arriba, cuando se dice; en rojo si empieza con "−".
- `sonidos` = efecto, volumen (`v`) y segundo de la toma (`en`). Los golpes van en los silencios o justo después de la palabra clave; todo lo
  demás queda 8 a 12 dB por debajo de la voz (se mide con el paso `audio` de `scripts/cine-prueba.ts`).
- `id` = nombre en la biblioteca (`blender/cine/plan.json`): sirve para cualquier video y ya está hecha.
- `haz` = una toma a la medida de este video (una cifra, un año, un nombre en el contrato). El `id` lo pones tú, distinto a los de la
  biblioteca. Los tiempos se escriben con la palabra: `"@firmó"` es el segundo en que se dice; `"@firmó-0.1"`, un pelo antes. Lo que dura
  la toma lo calcula la voz.

```json
{"id": "jumbo-contrato", "al": "en", "haz": {"toma": "contrato", "p": {"sello": "COMPRADO", "tc": "@pagó+0.2",
  "lineas": ["Vende: Carrefour Colombia", "Precio: US$ 2.600 millones"]}}}
```

- Por video, máximo 3 tomas a la medida: las demás, de la biblioteca. Lo que diga un contrato, un tablero o un letrero sale de las fuentes
  del guion, igual que la narración. Cada toma nueva de 5 s son entre 40 minutos y 2 horas de una máquina (se reparten entre varias).
- `npx tsx pipeline/validar.ts` revisa que las tomas existan, que las palabras se digan y que no falte nada.

## Cómo se produce

`producir-cine.yml` hace todo: la voz, las tomas que falten, el video, la portada y la hoja de cuadros, y lo deja en Drive `JOHN/<fecha>/`
como cualquier otro. Lo que ya está en Drive no se vuelve a hacer: cambiar el caption o un subtítulo cuesta 5 minutos; cambiar una frase
rehace solo las tomas a la medida que dependan de ella.

- Un segundo de video son 24 cuadros de 15 a 80 s de máquina cada uno. Con 12 trabajos a la vez, 10 s de tomas nuevas tardan unos 15 a 25
  minutos. En toda la cuenta corren 20 trabajos a la vez: siempre quedan libres los que publican a su hora.
- Para agregar algo a la biblioteca: se escribe en `blender/cine/plan.json`, se mira con `cine.yml modo=foto` y se renderiza con `modo=video`.
- Muestras que John tiene que aprobar: `cine-muestra.yml` (`paso=voz`, luego `paso=video`). Quedan en `JOHN/_cine/muestras`, fuera del
  calendario. `paso=calendario` pone una muestra aprobada en lugar del video de ese día, y `volver=1` lo deshace.
- Para revisar en segundos: `scripts/cine-prueba.ts` (cuadros sueltos, video chiquito o solo la mezcla de sonido).
