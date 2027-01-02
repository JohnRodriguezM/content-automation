# Guía para escribir los guiones diarios

La sigue la sesión programada que corre cada mañana (5:41 am, Bogotá): radar de noticias + guiones para completar el calendario de 3 videos diarios. También sirve para escribir uno a mano.

Antes de escribir, lee [`personalidad.md`](personalidad.md) completo (línea editorial, voz, reglas de veracidad, visual) y `temas/historial.json`.

**Primero lee [`estrategia.md`](estrategia.md)** (desde el 7-dic): la estrategia vigente que la tarea "Aprendizaje diario" reescribe cada noche con los datos. Sus "Reglas vigentes" y "Experimentos activos" mandan sobre esta guía donde choquen; en lo demás, esta guía sigue igual. Lo que nunca cambia está en su sección "Límites".

## Foco y calendario (desde el 18-nov)

**Categoría única: marcas y plata de Colombia.** Marcas que la gente usa en Colombia: quién es el dueño, cómo gana plata, qué decisión las cambió, cómo le toca al bolsillo de quien ve. Trae el 91 % de las vistas de la cuenta; GTA y marcas globales sin ángulo colombiano no van.
- Serie **"¿De quién es?"**: cuando el video revela el dueño de una marca, `portada.serie = "¿De quién es?"`.
- Narrador: `john`. Pilar: `negocios`, `biografias` (personas detrás de la marca) o `tecnologia` (apps, telcos, fintech).
- **5 videos al día desde el 6-dic** (antes 3): publicación 7:30 am, 10:30 am, 12:30 pm, 4:30 pm y 7:30 pm, hora Bogotá. El `id` lleva la fecha en que se publica. Un video más solo suma si puede despegar: del 20-nov al 5-dic, 9 de 70 videos trajeron el 75 % de los seguidores y los 44 de menos de 1.000 vistas trajeron 26 entre todos. Por eso los 5 son de marcas grandes y con el gancho de pregunta abierta. Siempre salen 5 en todas las redes (pedido de John, 5-dic): si faltan marcas grandes nuevas, una rivalidad o una marca grande ya hecha con un hecho nuevo verificado.
- **Noticia del día (opcional, máx. 1):** si en las últimas 24-36 h salió una noticia fuerte de una marca colombiana (cambio de dueño, quiebra, multa, precio, lanzamiento) con 2 fuentes serias, se escribe ese mismo día con la fecha de hoy y slug que termine en `-noticia`. Va a las 12:30 pm y el video de las 12:30 pasa a las 4:30 pm. La inmediatez manda: mejor un video correcto hoy que uno perfecto mañana.
- **Partes 2 (desde el 7-dic, las escribe sola la tarea "Parte 2 de los hits"):** cuando un video pasa de 10.000 vistas en menos de 36 h en cualquier red (TikTok, YouTube, Instagram o Facebook; en Instagram también cuentan los del archivo), ese mismo día sale su parte 2: otra capa de la misma historia que no estaba en la 1 (otra marca del mismo dueño en Colombia, cómo se la quedó, cuánto factura aquí, su rival), que se entienda sin haber visto la 1. Gancho que retoma la 1 en una frase y abre la duda nueva con pregunta ("Ya sabes quién maneja Domino's en Colombia. Pero tiene otra marca que seguro usas. ¿Cuál?"); `portada.serie = "Parte 2"`; cierre con envío dirigido ("Mándaselo a quien vio la parte 1."). id `<fecha>-<slug del hit>-parte-2`; en el historial `"tipo": "parte2"`, `"parte_de": "<id del hit>"`, `"cierre": "envio"`, franja `"14:30"` o `"21:45"` (las únicas a 2 h o más de las otras; las dos salen también en Instagram y Facebook: desde el 8-dic, la de 14:30 a las 14:30 y la de 21:45 a las 22:30, en franjas propias que no le quitan el puesto al video del archivo). No cuentan para los videos de calendario del día. Máximo 2 por día (o lo que diga `estrategia.md`).
- En `temas/historial.json` cada entrada de esta categoría lleva `"categoria": "marcas-colombia"`, `"franja"` (`"07:30"`, `"10:30"`, `"12:30"`, `"16:30"` o `"19:30"`; la noticia va en `"12:30"` y el video que tenía esa franja pasa a `"14:30"`) y `"cierre"` (`"promesa"` o `"bando"`, para medir la prueba del cierre) y `"tipo": "noticia"` si aplica. El tema más fuerte del día va a las 19:30.

## Lineamientos de John (acordados el 24-nov; aplican desde los videos del 30-nov)

Salen de la revisión de TikTok Studio del 24-nov (90 videos del 6 al 24 de nov.): los 3 fijados (Éxito, Arturo Calle, Alpina) hacen el 78 % de las vistas; la mediana es 489 vistas; marcas colombianas tienen mediana 594 y noticias de resultados 196; entran ~2,6 seguidores por cada 1.000 vistas; la mayoría se va en el segundo 2. Mandan sobre el resto de esta guía para los videos de John.

1. **Un solo nicho:** quién es el dueño de las marcas que usa el colombiano y cómo gana plata. Nada de GTA, noticias de resultados (Tecnoglass, Braskem, eToro…) ni empresas globales sin ángulo colombiano.
2. **Gancho = dato que crea la duda + pregunta abierta, SIN la respuesta (cambio del 5-dic).** Una afirmación concreta que abre el misterio y una pregunta explícita: "¿Sabes quién?", "¿Cuál?", "¿Adivinas de dónde?". El dueño, el país o el giro se revelan en la escena 6 o 7 de 8, nunca en el gancho, en el `titulo` del gancho ni en `portada.dato`. El campo `respuesta` lista 1-3 palabras clave de lo que se revela, y el validador las busca.
   - Así pegaron (22-29 nov): "Avianca es colombiana. Pero su dueño está registrado en otro país. ¿Cuál?" (50 mil vistas), "La Coca-Cola que tomas en Colombia no la hace Coca-Cola. ¿Sabes quién?" (42 mil), "OXXO eligió a Colombia antes que a cualquier otro país. ¿Sabes de dónde es?" (51 mil), "Cada vez que pagas Claro, le pagas a un hombre. ¿Sabes a quién?" (18 mil). En todos, la respuesta llega en la escena 7 de 8.
   - Así se cayeron (2-5 dic), con la respuesta en la primera frase: "Dolex es Panadol con otro nombre." (154 vistas), "Club Colombia lleva el país en el nombre. Pero es belga." (20), "Corona, la de los baños, sigue siendo colombiana." (3 mil).
   - La métrica que lo explica (TikTok Studio, 73 videos): los que pasaron de 17 mil vistas retenían 70 % a los 2 s, 55 % a los 5 s y 44 % a los 10 s. Los cortos del 2-5 dic: 62 %, 40 % y 28 %; ninguno llegó a 50 % a los 5 s.
   - "¿Quién es el dueño de X?" sigue como texto en pantalla y primera línea del caption (búsqueda); "¿De quién es?" como sello en `portada.serie`.
3. **30-38 segundos (cambio del 5-dic; antes 35-50 s):** 78-100 palabras, 8 escenas (7-9). Los cortos que pegaron tenían 83-96 palabras y 31-39 s, y los terminaba el 25-33 %. Los de 44-55 s del 2-5 dic los terminaba el 2-8 %. El validador exige 75-105 palabras para John desde el 2026-12-06. Los de 12 o más escenas de la tanda larga (30-nov a 6-dic) ya salieron y no se repiten: la prueba de más de 1 minuto (21 videos, 24-nov a 1-dic) no subió seguidores (1,1-1,7 por cada 1.000 vistas, igual que los cortos), y Creator Rewards exige 10.000 seguidores. Un dato nuevo cada 3-4 s y un giro a la mitad.
4. **Cierre. Desde el 29-dic, los de las 07:30 anuncian la rivalidad de las 12:30 de ese mismo día:** "Sígueme, que ya viene D1 contra Olímpica." (`promesa` = "D1 contra Olímpica", igual al título de ese video; `destacar` = las dos marcas; `"cierre": "promesa"`). El texto de TikTok lo repite solo. Ya no anuncian el Día del reto. **Prueba del 6-dic (2 semanas), de donde sale: promesa contra pregunta.** Los de las 07:30 y las 16:30 cierran prometiendo el siguiente video: "Sígueme: en el próximo, el dueño de X." (X = la marca del guion de la franja siguiente, que tiene que existir; campo `promesa` = X). Los de 10:30, 12:30 y 19:30 cierran con pregunta de bando. Se compara seguidores por cada 1.000 vistas: el formato actual da 1,3, y la promesa es la apuesta para darle a la gente una razón para seguir. Antes: **pedir la próxima marca** en los videos de dueños ("¿De qué marca quieres saber el dueño?"), máx. 15 palabras y una sola llamada; en los demás, pregunta con bando. Cuando alguien pida una marca en los comentarios, se anota en `temas/pedidos.json` (`marca`, `fecha`, `comentario`, `video`) y ese video arranca diciendo que la pidieron ("Me preguntaron quién es el dueño de…"). Solo si el pedido es real.
5. **Rivalidades y venganzas de marcas colombianas, mínimo 1 de cada 3 videos:** quién le quitó el mercado a quién, quién se burló y perdió. El de Lamborghini sacó 286 seguidores de 5.500 vistas (5,2 %), contra el 0,19 % del Éxito. Ideas para investigar (verificar antes): Postobón contra Coca-Cola, Bavaria y la chicha, Rappi contra los domicilios de siempre.
6. **Títulos que la gente busca:** el texto en pantalla (portada o título del gancho) y la primera línea del `caption` usan la frase de búsqueda: "¿Quién es el dueño de X?", "¿De dónde es X?". Búsquedas que ya llegan: "tiendas d1 quiebra", "por qué dicen que Bancolombia quita la plata".

- **Sin cara por ahora:** John no sale en cámara. La tarjeta final usa `public/marca/john.jpg` (primer plano de cara y hombros, cuadrada, ≥1080 px).
- **Métrica para decidir** (revisar cada semana en TikTok Studio): seguidores por cada 1.000 vistas (base 2,6; semana 25-nov a 1-dic: 0,8) y % promedio visto (base 24-48 %), por encima de las vistas. Desde el 2-dic también: personas que entran al canal de WhatsApp.

### Decisiones del 2-dic (comunidad y primer producto)
Semana 25-nov a 1-dic: 885.500 vistas pero **0 espectadores que volvieron** (445.900 nuevos de 445.900) y 99 % de For You: hay alcance, no comunidad. Lo que más piden los comentarios es saber qué marcas siguen siendo colombianas ("pensé que era colombiano, ya no compro ahí").
- **Comunidad:** un canal de WhatsApp. El caption termina invitando al canal (no la voz: la voz sigue con una sola llamada).
- **Primer producto (15 días):** el "Mapa de los dueños": marcas que usa el colombiano, quién es el dueño y cuáles siguen siendo colombianas, con alternativas por categoría. Gratis: el buscador ¿De quién es Colombia? y el regalo "20 marcas que crees que son colombianas y no lo son".
- **Instagram:** los videos se suben también a la cuenta personal de John (johnjrodriguez09), con nombre y bio del nicho.
- **Publicación:** cinco por día (desde el 6-dic), separados al menos 2 horas (el 1-dic salieron tres en el mismo minuto y se comieron entre sí). Los seguidores están más activos entre 6 y 7 p. m.

## El video del Día (10:30; John, 1-ene, desde el Día 21 = 5-ene)

Manda el Límite 18 de estrategia.md; las demás reglas de la serie, en E9. El validador rechaza lo que no cumpla.
- **35 segundos en total, con sus dos clips de cara: 62-72 palabras** (apunta a 68), 8 escenas. El log del render dice cuánto quedó ("el Día dura NN s"): si trae ⚠, recorta y guarda otra vez.
- **Abre con la marca o la persona**, nunca con "Día N": su nombre (en los de persona sirve el apellido) en la primera frase y en `portada.texto`. "Colanta empezó porque nadie compraba menos de 40 litros. ¿Qué hicieron los campesinos?". `copy.gancho` también la nombra y tampoco arranca con el día. El "Día N" lo ponen la etiqueta de la pantalla (`portada.serie`) y la línea de abajo del texto.
- **`respuesta` es el dato o el giro que se revela en la escena 6 o 7, no el nombre** (que ya se dijo en el gancho). También en los de persona.
- **Dos de cada tres son de persona**; los múltiplos de 3 (21, 24, 27, 30…), de empresa.
- **John sale en la portada y justo después del gancho** (John, 1-ene): lo pone el render, no el guion. Portada: la marca arriba, grande, y él debajo. Al terminar la primera escena entra su clip ("La historia de hoy…", "Y esta es la marca de hoy"), así que **la primera escena va completa por sí sola** (nombre, dato y pregunta, 9 a 14 palabras) y la segunda no arranca con "y", "pero" ni "por eso". Al final vuelve a salir. `portada.texto` corto (hasta ~40 letras): ahora tiene media pantalla.
- Sigue hasta el Día 100 (25-mar-2027).

## Cómo elegir un tema

**Regla #1: marcas que la gente usa.** El tema tiene que tocar algo con lo que el espectador tiene contacto: lo que come, compra, paga, usa en el celular o en la calle (apps, comida, bebidas, ropa, supermercados, bancos y billeteras, telefonía, aerolíneas, carros, plataformas, deportes). Una cementera, una petroquímica o una minera no le importan a la mayoría, aunque la noticia sea grande.
- Pregunta de control antes de escribir: *¿el espectador ha usado, comprado o visto esta marca esta semana?* Si no, descarta el tema o búscale el ángulo de consumo.
- Si la noticia es de una empresa B2B, solo sirve cuando afecta algo cotidiano y el video arranca por ahí ("El cemento de tu casa va a costar más porque…", "Tu celular tiene cobre chileno…").
- El gancho arranca desde la experiencia del espectador, no desde la empresa: "La tarjeta con la que pagas el almuerzo…", "Ese combo que compras en Costco…".
- Ejemplos que sí: Frisby, Crepes & Waffles, Rappi, Nequi, Mercado Libre, Coca-Cola, Avianca, Netflix, McDonald's, Juan Valdez, Totto, Falabella, Claro. Ejemplos que no (salvo con ángulo de consumo): Cemex, Holcim, Braskem, Codelco.

Un buen tema tiene: una **decisión concreta** de una persona o empresa real, una **consecuencia** medible y una **lección** que alguien que emprende o trabaja pueda aplicar. Busca historias poco contadas o un ángulo nuevo de una conocida. Evita temas que solo existan como rumor o que no tengan al menos dos fuentes serias.

## Investigación y fuentes

- Cada cifra, fecha o hecho sobre una empresa o persona real va en `fuentes` con la URL de donde salió (medio reconocido, reporte anual, libro, entrevista, documento oficial). Mínimo 2 fuentes, salvo en tecnología conceptual.
- Lee la fuente (no solo el snippet del buscador) antes de usar un dato.
- Si un dato no se puede verificar: quítalo o generalízalo. Si las fuentes no coinciden, usa la cifra más conservadora o dilo.
- Nada de citas textuales sin fuente primaria. Nada de atribuir pensamientos privados como hechos.

## Diseño Impacto (John, desde el 22-dic) — manda sobre lo que diga distinto el resto de esta guía

John (21-dic): "quiero que nuestras animaciones, videos, respuestas a comentarios y descripciones tengan un glow up total". Los videos de marcas de John salen con la plantilla Impacto (`src/Impacto.tsx`); el JSON es el mismo de siempre y la plantilla se escoge sola (narrador john, sin `plantilla` ni `marca`, id desde el 2026-12-22). El de Sebas y los de clientes no cambian.

**Por qué.** El video se decide en 2 segundos: los hits conservan 67-73 % de la gente en el segundo 2 y los que no pegan, 43-60 %. Del 16 al 21-dic casi todos abrían con la misma frase, un clip genérico y cerraban con 3-4 s de sello.

**Qué hace el render solo:** el cuadro 0 es la portada (foto de `portada.foto`, `portada.texto` gigante, `portada.dato` en rojo; en las rivalidades, las dos marcas partidas con VS) → ráfaga con un corte cada ~0,75 s usando las fotos del gancho y un adelanto de las pistas → "PISTA 1, 2, 3…" con barra de avance → la `respuesta` cae con golpe, confeti y rayos en la palabra exacta → cierre con la pregunta y el botón de seguir, sin tarjeta final. El carrusel usa las mismas pistas.

**Sin escenas de cine (John, 24-dic: marcas "sin nada de cine"):** nada de 3D realista ni del campo `cine` en estos guiones; eso es solo para los de IA (Límite 14).

**Qué cambia al escribir:**
1. **Las fotos se escogen viéndolas.** Antes de escribir las búsquedas, lanza el buscador visual y mira las hojas:
   `gh api -X POST repos/JohnRodriguezM/content-automation/actions/workflows/fotos.yml/dispatches -f ref=main -f "inputs[busquedas]=Tiendas D1; Oxxo Bogotá; pixabay:chocolate milk"` (separadas por `;`, máx. 40). Deja en Drive `fotos/<fecha>/<corrida>/NN-<búsqueda>.jpg` (hojas numeradas; se bajan con el conector de Drive) y en el log el nombre exacto de cada foto. En el guion va **ese nombre tal cual**: título exacto en `commons`, o la descripción con su número en `pixabay` ("chicharrón de paquete #4756831"). Con el título exacto el render pide el archivo directo; una búsqueda suelta en Commons falla la mitad de las veces.
2. **La primera foto es la marca o su tienda real** (`portada.foto` apunta a ella). Nunca un clip genérico, una calle de otro país ni una góndola cualquiera: 45 de los 51 videos del 16 al 21-dic abrían así y ninguno pegó. En una rivalidad, una foto de cada marca en las escenas 1 y 2 (la `busqueda` tiene que llevar el nombre de la marca: así el render sabe cuál va en cada lado).
3. **Mejor sin foto que con una que no tiene que ver.** Una escena con `motion` puede ir con `"imagenes": []`: el gráfico sale a pantalla completa. El gancho sí lleva fotos.
4. **`portada.dato` es la intriga, no una ficha:** lo que hace que alguien se quede ("Le ganó a Red Bull", "Uno tiene un pedazo del otro", "Alerta en Estados Unidos"). Máximo 5 palabras y nunca repite el título (1-ene: el validador lo frena). `portada.texto` lleva la marca entre [[ ]] y, si la foto tiene el aviso de la marca en el medio, va en dos líneas ("¿De quién es [[WOM]]?"): con tres lo tapa.
5. **Un `motion` por escena, casi siempre**, y que se lea en un segundo: `dato` con `valor` de máximo 7 caracteres, `titulo` de 2 a 5 palabras. El `titulo` no repite la frase que se oye: la remata.
6. **`respuesta`** es exactamente lo que se quiere ver en letras gigantes y tiene que estar igual en la narración ("PepsiCo", "Santo Domingo", "Uber tiene un pedazo de DiDi"). **Contesta la pregunta de la portada**, no un dato de al lado: "¿Cuál sigue siendo colombiano?" → "es Olímpica" (no "Char"); "¿Cuál perdió plata?" → "El que pierde: Cencosud".
7. **`copy` y `fijado`** se escriben a mano (ver "Texto para publicar").
8. **Nada de licores, cervezas, loterías, apuestas, tabaco ni vapeadores** en el calendario ni en noticias (22-dic): TikTok quitó o dejó sin publicar los tres que salieron en diciembre (Baloto, Gato Negro y el carrusel de Águila). El validador los rechaza.

9. **Las fotos del gancho van en el orden en que se nombran (27-dic).** Después de la portada (~1,2 s) hay un corte cada ~0,75 s: usa las `imagenes` del gancho en orden (máximo 6) y después presta de otras escenas. Va la de la portada y 3 a 5 más, cada una donde se oye su nombre. Si el aviso o el logo queda por fuera del recorte vertical, `portada.foco` lo centra ("69% 40%";
   de izquierda a derecha y de arriba abajo; también en la portada del carrusel). Hasta el 30-dic no hacía nada: ya funciona. Cualquier foto puede llevar su propio `foco`.
   **`al` amarra la foto a su palabra (30-dic):** `{"fuente": "commons", "busqueda": "…", "al": "buses"}` entra justo cuando se dice "buses" (una sola palabra, tal
   cual; "Metro#2" = la segunda vez que se dice). Va en 1 a 3 fotos: el objeto del dato, la ciudad, la otra marca. La de lo que se nombra en el primer segundo no lo
   necesita. Antes caían donde tocara: en Clic, "empezó con cuatro buses" salía sobre un avión. **`forma`** ("tarjeta", "mitad" o "completa", en cualquier escena)
   dice cómo sale una foto: "tarjeta" la muestra casi entera cuando el recorte vertical le corta el aviso.
   **La mejor foto es la que prueba el dato.** En Wingo (2-ene) la trompa del avión dice "Operado por Aero República" y otro sello, "una Aerolínea Copa Holdings": son la
   pista y la respuesta. Antes de poner otra fachada, busca la placa, el empaque o el aviso donde está escrito.
10. **Duelo solo si es duelo.** `portada.serie` con la palabra "Guerra" arma la portada partida con VS y los dos botones del cierre. Para lo demás, otra serie ("¿De quién es?", "¿Quién fue primero?"). Fuera de las rivalidades, los botones solo salen con una pregunta de dos opciones y sin promesa.
11. **La 07:30, desde el 29-dic, es una aerolínea, una empresa de telefonía o el transporte que usa todo el mundo** (reglas 3 y 6 de `estrategia.md`). La fórmula que más ha pegado ahí: "[Marca] nació aquí o tiene sede aquí. Pero su dueño es de otro país. ¿Cuál?" (Avianca 62.477 vistas, JetSMART 36.207, Claro 26.649, Wingo 10.381). Ejemplos nuevos: `guiones/2026-12-29-avianca-59-dias.json` y `guiones/2026-12-30-movistar-quien-se-quedo.json`.

12. **Duelo colgado de un tema del momento (27-dic).** Si las dos marcas tienen que ver con algo de lo que todo el mundo habla (un estreno, un partido, un paro), `portada.dato` va como "Tema: pregunta corta" ("Avengers: ¿te faltó el final?"): lo que va antes de los dos puntos (3 a 14 letras) sale gigante y en rojo en la franja del VS. Las historias de un solo cine murieron (189 a 242 vistas) y Cine Colombia contra Cinemark hizo 8.802. Cada cifra en su propia escena, y la escena de la respuesta con la foto de la marca que gana. Ejemplo: `guiones/2026-12-28-avengers-escena-cines.json`.

13. **Mensaje privado al que comenta, con una palabra distinta en cada video (`dm`; John, 28-dic: "va a cambiar para todos los videos").** Solo Instagram y
   solo si `publicar/mensajes.json` tiene `"activo": true`; si está en `false`, no se escribe nada de esto. Máximo un video al día y solo cuando hay algo
   real que mandar: la parte 2, una lista, una plantilla, el buscador de dueños. `"dm": {"palabra": "truco", "promesa": "las 3 frases para que ChatGPT
   admita que no sabe", "mensaje": "¡Hola! Aquí van: …", "boton": {"texto": "Ver la parte 2", "url": "https://…"}}`. La palabra sale del tema (una sola, de 3 a
   14 letras) y `promesa` completa la frase "Comenta TRUCO y te mando por privado…". El video no lo dice en voz alta, porque el mismo archivo va a TikTok y allá no se puede
   mandar el privado: va en el texto de Instagram. Lo demás (crear la respuesta en Zernio cuando sale el reel) lo hace `pipeline/mensajes.mjs`.

14. **Recuento o fecha especial (31-dic; modelo: `guiones/2026-12-31-marcas-que-no-llegan-al-2027.json`).** Solo si John lo pide. La portada puede ser una afirmación
   ("Movistar no llega al [[2027]]"): `portada.encabezado` es la pregunta que acompaña arriba ("¿Qué marcas no llegan al 2027?") y el `titulo` del gancho sale bajo el "?".
   `cap` en cada escena cambia "Pista 1" por su letrero ("Adiós 1", "Se salvó"). Con `encabezado`, el gancho no presta fotos de la lista: pon 4 o 5 propias.
   `portada.serieY` baja la etiqueta si tapa el aviso. `caraCierre` (número de clip) cierra con John y `despedida` ("¡Feliz 2027!") pone el saludo y el confeti.
   En el historial, `"tipo": "especial"` lo saca a la hora de su `franja` en TikTok y YouTube; en Instagram hay que sumar esa hora en `FRANJAS_JOHN`.

**Lo que más pegó, para copiar el ángulo:** "¿Quién es el dueño de VIVE 100?" + "Le ganó a Red Bull" (carrusel, 113.000), "Carrefour contra Éxito" (69.000), "Éxito contra ARA, parte 2" (70.000), Arroz Diana. Fórmula: marca que todo el mundo tiene en la casa + un dato que no cuadra + una pregunta que se contesta en una palabra.

## Estructura y longitud

- Escenas en orden: gancho → contexto → decisión → consecuencia → aprendizaje → cierre (puede haber 2 escenas del mismo bloque seguidas).
- **80 a 100 palabras** de narración (≈35-40 s) para Sebastián; el validador avisa desde 106. **John: 78-100 palabras (30-38 s) y campo `respuesta`**, ver lineamientos arriba. **Tope duro: 1:30 con la tarjeta final** → máximo 210 palabras.
- **Narración dinámica:** frases cortas (idealmente ≤12 palabras), un dato concreto por escena (cifra, fecha, nombre), nada de relleno. Cada frase debe aportar información nueva para que la gente siga pendiente.
- **Gancho:** la primera frase tiene máximo 10 palabras, con un número o un contraste concreto, y deja una pregunta abierta. Nada de arrancar con contexto ("Una empresa peruana acaba de..."). Ej.: "Vendió 45% más. Y la bolsa lo castigó."
- **Título del gancho:** sale arriba de la foto en el arranque, debajo del logo: 2-5 palabras, idealmente con el número ("De $140 a $9", "1.000 tiendas por $53M"). Obligatorio.
- **Cierre (corto, ≈3 s, máx. 15 palabras): UNA sola llamada, nunca dos.** En la serie de dueños de John, la pregunta por la próxima marca (ver lineamientos). Si no, una **pregunta con bando** que se contesta en una palabra y divide opiniones ("¿Tú le habrías vendido a Gilinski o a los Calleja?", "¿Equipo Adidas o equipo Puma?"), o un **envío dirigido** a una persona concreta ("Mándaselo a quien todavía cree que Totto es italiana"). Los envíos por DM son la señal que más alcance da. Prohibido "Te leo en los comentarios" (relleno) y "comenta SÍ si…" (cebo de interacción, lo castigan). Nada de "síguenos" en la voz: el `caption` termina con la pregunta y la línea "Síguenos: cada día contamos una decisión que cambió una empresa." La tarjeta final (foto + @ del narrador) la pone el render solo si existe `public/marca/<narrador>.jpg`.
- **No uses frases fijas.** Prohibido "La lección es esta". Varía cómo llegas a la lección: una pregunta ("¿Qué falló?"), un contraste ("No fue el producto. Fue el precio."), una regla corta ("Volumen sin margen es frágil."). Varía también el arranque de cada bloque entre videos.

## Retención (meta: ≥30 % ve el video completo)

En la cuenta, lo que más predice el alcance es el porcentaje que ve el video completo (los que pegaron estuvieron en 22-24 %, la mediana en 12 %). Casi todos pierden gente en los segundos 1-2. Reglas:
1. **Corto:** 80-100 palabras, 7-9 escenas de 1-2 frases (Sebastián y John). Nada de contexto antes de la tensión: el contexto cabe en una frase.
2. **Gancho que promete y no paga todavía:** la primera frase (≤10 palabras) plantea el dato o la pregunta; **la respuesta completa llega en el último 20 % del video**. Ej.: no "Ara no es colombiana. Es portuguesa." sino "Ara no es colombiana. Y su dueño manda en Polonia." … y "portuguesa" se revela al final.
3. **Un dato nuevo cada 3-4 s:** cifra, nombre, fecha o giro. Si una frase no aporta nada nuevo, se borra.
4. **Giro a la mitad** ("Pero…", "Lo curioso:") para retener el bajón del segundo 15-20.
5. **Cierre en loop:** la pregunta de bando (≤8 palabras) y, si cabe, un puente de ≤5 palabras que empate con la primera frase cuando el video vuelve a empezar (ej. cierre "¿D1 o Ara? Porque te repito:" → arranca "Ara no es colombiana."). Las repeticiones cuentan como vistas completas.
6. El primer cuadro ya tiene la foto más fuerte con el título encima (el render le da un golpe de cámara y un impacto de sonido al arrancar); el `titulo` del gancho es la promesa en 2-5 palabras.

## Etiquetas de voz (expresividad)

La voz usa Eleven v4 (con alta similitud a la voz clonada), que interpreta etiquetas entre corchetes dentro de `narracion`. No salen en los subtítulos ni cuentan como palabras.
- En inglés, minúsculas: `[curious]`, `[thoughtful]`, `[serious]`, `[excited]`, `[sighs]`, `[laughs softly]`, `[pause]`, `[whispers]`.
- 3 a 6 por guion. Donde cambia la emoción: curiosidad en el gancho, un suspiro antes del giro, emoción en el resultado, tono serio en la lección.
- Nunca en el cierre fijo. Nunca dos seguidas. La risa solo cuando el hecho es de verdad irónico o gracioso.

**Rechazos de John (`rechazos.md`):** lo que John rechazó de un video y la regla que salió de ahí. Léelo antes de escribir; manda igual que esta guía.

## Imágenes (`imagenes`, 2 por escena, todas distintas)

**Cambio del 15-dic (John: "muchísimo mejores, que no se repitan y generen más impacto").** En los 100 videos del 8 al 15-dic, "Skyline downtown Bogota" salió en 67 escenas, las 20 búsquedas más usadas fueron el 36 % de las fotos y el 39 % de las fotos repetía otra del mismo video. Desde los guiones del 16-dic el validador lo frena (solo John):
- **Cada búsqueda una sola vez por video.** Se tolera una repetida (el cierre que vuelve a la foto del gancho).
- **Una foto de Commons que ya salió en 2 o más videos de los 7 días anteriores, no.** Busca otra foto de esa marca o lugar (Commons tiene decenas de cada sede, tienda y producto grande) o pasa lo genérico a Pixabay.
- **Mejor 2 fotos buenas y un gráfico que 4 fotos de relleno.** 2 por escena (máx. 3), unas 16 por video, más los `motion`.

Tres fuentes, cada una para lo suyo (campo `fuente`):
- **`commons` (por defecto): lo específico de la historia.** La tienda, la sede, el producto, el logo, el fundador, la ciudad: título exacto del archivo o búsqueda inequívoca. Reglas de siempre (abajo).
- **`pixabay`: lo genérico, en foto de stock moderna.** Plata, góndolas, una caja registradora, un celular, una bodega, comida. Búsqueda en inglés, visual y concreta: "colombian peso bills", "empty supermarket aisle", "smartphone banking app", "coffee beans roasting". Nunca personas (el validador rechaza "man", "woman", "people"…; manos sí: "hands …"), nunca marcas que no son de la historia. La misma búsqueda en otro video trae otra toma.
- **`pixabay-video`: un clip en movimiento.** Máximo 1 por video, en el giro y solo si muestra justo eso; nunca abre el video (22-dic). Mismas reglas que `pixabay` ("money counting machine", "cargo ship port aerial", "rain city street night", "supermarket checkout"). Si no hay clip, sale una foto de Pixabay.

Pixabay es el banco por defecto (John, 15-dic; Pexels pausó las claves nuevas) y necesita `PIXABAY_API_KEY` en los secretos del repo. `pexels` y `pexels-video` siguen funcionando como sinónimos (Pixabay primero; Pexels solo si algún día hay `PEXELS_API_KEY`). Sin clave, esas imágenes quedan sin foto: nunca caen a Commons, que en inglés genérico trae cualquier cosa. Las fotos de Pixabay llegan a 1280 px: para lo que tiene que verse nítido a pantalla completa, mejor un clip.

Encuadre (lo hace el render solo, desde el 15-dic): las fotos verticales y los clips van a pantalla completa; las horizontales llenan la franja central y la cámara las recorre de un lado al otro. `modo: "completa"` sigue sirviendo para forzar pantalla completa.

Reglas de Commons:
- **Específica y en inglés:** nombre de la persona, edificio, producto o lugar real ("Steve Jobs 2007", "Blockbuster store", "Avianca Boeing 787"). Commons tiene muy buen material de empresas, sedes, productos y fundadores.
- **Cuidado con nombres que son palabras comunes:** "Mercado Pago" trajo un mercado de abastos en Cádiz. Para marcas así, busca algo inequívoco ("MercadoLibre logo", "Mercadolibre edificio") o fija la imagen con `url` (formato `https://commons.wikimedia.org/wiki/Special:FilePath/<Archivo>?width=1600`) más `credito`, `licencia` y `pagina`.
- **Errores reales de búsqueda:** "Coke" trajo una planta de coque y la foto de un actor; "Nubank card" trajo guacamayas; "Atari Lynx" trajo un lince; "Avenida Paulista" trajo una protesta política. Para marcas, productos y lugares con gente, fija la imagen.
- **"Amazon" a secas trae loros y la selva:** para empresas cuyo nombre es también un animal, lugar o palabra común, fija la imagen.
- **Nunca búsquedas de una persona + otra palabra** ("Sara Blakely Spanx" trajo la foto de otra mujer): busca solo el nombre.
- **Nunca b-roll genérico de apps** ("messaging app" trajo el logo de Threema, competidor de WhatsApp): usa la app real o un objeto.
- **Nunca búsquedas genéricas de personas** ("businessmen meeting", "office 1970s"): devuelven gente real identificable que no tiene nada que ver (pasó con Gerald Ford).
- **Nada de b-roll genérico en Commons** ("Colombian peso banknotes" trajo billetes de 1900; "Skyline downtown Bogota" ya está gastado): eso va a Pixabay.
- **Búsquedas de Pixabay que traen marcas o países ajenos** (revisión visual del 15-dic): "energy drink can" trajo latas de Monster y "beer can" de Guinness; "pesos banknotes" trajo pesos mexicanos; "money bills" y "dollar" traen dólares (úsalos solo si la cifra es en dólares); "bank transfer phone" y "bank card payment" trajeron Alipay; "stack of dollars" trajo una pistola; "house keys hand" una foto de terror; "bus station" trajo Greyhound; "bogota city night" y "financial district skyline" trajeron calles y ciudades de otros países. Para plata colombiana: "colombian peso" o "colombia money"; para productos, describe el objeto sin la categoría de marca ("ice cubes splash", no "energy drink"), o usa Commons con la marca de la historia. En la revisión del 16-dic salieron más: "lima peru city" trajo un gato; "assembly line machine", una botella de cerveza; "coins stack", una lavandería, y "coins jar", centavos de EE. UU.; "delivery motorbike city", una calle asiática; "smartphone app screen", una app de citas; "for sale sign", una tienda de botas en EE. UU.; "hands together teamwork", un avestruz; "bus interior seats" y "airport departures board" (video), pasajeros de espaldas. "vintage suitcases" trajo una maleta con estampado tipo Louis Vuitton y "airplane on runway", un avión militar con una moto. Ojo también con Commons de aerolíneas (aviones de Avianca o Air India en historias que no son de ellas) y con el bus de una competidora en el gancho: confunde la respuesta. Lo seguro: objetos concretos y neutros ("peru flag", "puzzle pieces", "empty bus seats", "price increase chart").
- Si la escena lleva `rotulo` con un nombre, una de sus imágenes debe buscar a esa persona por nombre.
- `modo`: `relleno` (por defecto) o `completa`. `filtro`: `bn` o `sepia` para material antiguo.

## Logo (`logo`, en casi todos)

Sale arriba, sobre el título del gancho, durante los primeros ~3 segundos. Fíjalo siempre con `url` (formato `https://commons.wikimedia.org/wiki/Special:FilePath/<Archivo>?width=800`, sirve SVG o PNG) más `credito`, `licencia` y `pagina`: la búsqueda automática de logos trae marcas equivocadas (pasó con Cemex). Si no hay un logo confiable en Commons, no pongas `logo`.

## Gráficos (`motion`, 1-3 por escena, en casi todas)

En el formato mixto, cada escena abre con la foto y luego entra el gráfico sobre la foto oscurecida. Escoge el gráfico que haga visible la idea de esa escena:
- `contraste`: antes → después (ideal para el gancho: "1975 → 2012").
- `dato`: un número que cuenta (`valor` ≤10 caracteres, `etiqueta`), con `progreso` 0-1 para porcentajes o con `icono`.
- `iconos`: 1-3 pasos o elementos con ícono y texto corto (≤36 caracteres).
- `titulo`: frase de la lección con `[[marcador]]` en la palabra clave e ícono opcional.

Íconos disponibles: `camara_digital`, `rollo`, `edificio`, `grafica_baja`, `tv`, `dinero`, `documentos`, `bombilla`, `pregunta`, `celular`, `cassette`, `reloj`. No inventes otros (el esquema los rechaza).

## Texto para publicar

- `caption`: ≤1.800 caracteres. **Es el respaldo, no lo que se publica en las cuentas de John**: 2-4 párrafos cortos con las cifras y fechas del video, cada dato con su medio, y una línea final `Fuentes: medio (fecha), …` (de ahí salen los nombres de las fuentes).
- **`copy` (John, desde el 22-dic): el texto que se publica.** `{"gancho": "…", "cuerpo": "…", "busqueda": "…", "pregunta": "…", "envio": "…"}`. Lo que dicen los datos (633 publicaciones de John en 45 días, medidas el 22-dic con `metricas.yml` modo `textos`): el largo no mueve las vistas (rho +0,10), así que cada línea está para que la persona haga algo.
  - `gancho` (≤125 caracteres): lo único que se ve antes del "más". La marca + lo que no cuadra. Un emoji, máximo. **Que termine en tensión, no en "¿Sabes de quién es?"** (la pregunta va después, en `busqueda`). Ej.: "Estados Unidos lanzó una alerta por DeTodito 🚨 Y su dueño dice que él no fue."
  - `cuerpo` (≤360; mejor ≤200): 1 a 3 frases que dan ganas de ver. **Nunca la respuesta** (tampoco en un hashtag). Sin pregunta al final: ya vienen dos.
  - **`busqueda` (≤90): la frase que alguien escribiría en el buscador y que el video contesta de verdad.** "¿Quién es el dueño de DeTodito?", "¿Quién es el dueño de D1 y quién el de Oxxo?", "¿De qué país es el Milo?". Entre videos de "¿de quién es?" que no pegaron, los que la llevan reciben el 2,9 % de sus vistas desde el buscador de TikTok y los que no, el 0,3 % (n=69 y 14; Drogas La Rebaja llegó al 32 % y Vive 100 al 22 %). En vistas es poco (unas 16 por video), pero es gente que estaba buscando justo eso. Si el video no contesta una búsqueda real, no se pone.
  - **`pregunta` (≤110): la que cierra el texto. De escoger, sobre la vida de la gente.** "¿Qué sacas primero de la bolsa: el chicharrón, la papa o el platanito?", "¿Con leche fría, caliente o a cucharadas?". Las de escoger traen 5,7 comentarios por cada 1.000 vistas; "¿Tú lo sabías?", 1,6: prohibida. En las rivalidades y el Día no hace falta: va la del cierre.
  - `envio` (≤90): a quién mandárselo, completando "📤 Mándaselo …": una persona real y graciosa ("al que hoy le tocó ir colgado en la puerta", "a quien se come el Milo a cucharadas"). Instagram reparte por envíos. El Día no lleva.
  - Prohibido: "¿Sabías que…?", "Descubre", "No vas a creer", "Te contamos", adjetivos de folleto y listas de emojis.
- **`fijado` (≤145): el comentario que la cuenta deja en TikTok (fijado) y en Instagram.** Distinto de `pregunta`.
  - En las rivalidades, siempre votación: "Voto abierto: 1️⃣ Olímpica o 2️⃣ Éxito. Escribe tu número y te digo cómo va 👇" (en el orden del título). Las respuestas a comentarios llevan la cuenta real.
  - En los demás, otra pregunta de una palabra que divida la casa: "¿En tu casa era Milo o Chocolisto? No se vale decir los dos 👇". Nunca la pregunta que el video ya contestó (90 así fijadas en 30 días: 3 respuestas). No pongas opiniones de John que él no haya dado.
- `hashtags`: 4-6 específicos, en este orden: la marca (o las dos), la categoría como la busca la gente (#Supermercados, #TransportePublico, #Mecato) y lo que quede. El pipeline arma los de cada red: **TikTok, 5 siempre** (9,5 millones de posts, Buffer 2026: +18 % de alcance con 5 contra ninguno en la misma cuenta; aquí, la semana del 9-nov, 745 vistas de mediana con 5 y 203 sin), y uno es #Colombia (dos semanas de datos propios: 2.164 y 986 contra 560 y 216); **Instagram y YouTube, 3**: con más no hay ganancia (Instapect y Metricool 2026) y el tope de Instagram es 5. Quita los que digan la respuesta y cambia los que significan otra cosa (#Exito → #AlmacenesExito, #Ara → #TiendasAra). Nada de #fyp ni #viral.
- `destacar`: 1-3 palabras por escena que se resaltan en los subtítulos (números, la palabra clave).
- **Cómo queda armado** (`pipeline/captions.ts`, un texto por red): gancho → cuerpo + búsqueda → pregunta 👇 → (Instagram) mandárselo a alguien → **seguir, diciendo cuál es el próximo video** ("➕ Sígueme: la próxima pelea es D1 contra Oxxo", tomado del calendario; antes las 281 descripciones de TikTok decían lo mismo) → fuentes con el nombre del medio → hashtags. El carrusel de TikTok y YouTube tienen su propio texto. El Día etiqueta a la marca y, desde el Día 21, abre con ella: la línea "Día N…" va abajo. Para verlos: `npx tsx pipeline/captions.ts guiones/<id>.json`.
- **Los textos se arman al publicar, no al renderizar** (22-dic, `pipeline/textos.mjs`): cambiar `copy`, `fijado` o `hashtags` antes de la hora de salida basta; no hay que volver a renderizar. El `.descripcion.txt` de Drive queda de respaldo y para leerlo.
  - Canal de WhatsApp "¿De quién es? · Marcas de Colombia": "enlace en el perfil", porque en TikTok e Instagram los enlaces del texto no se pueden tocar. En Facebook el publicador pone el enlace directo. La variable del repo `CANAL_WHATSAPP=0` la apaga.

## Antes de subir

1. `npm run validar -- guiones/<id>.json` para cada uno: cero errores.
2. Releer cada afirmación contra su fuente y quitar la que no se pueda defender.
3. Agregarlos a `temas/historial.json` (`id`, `tema`, `pilar`, `narrador`, `protagonistas`, `categoria`, y `tipo` si es noticia).
4. Un solo commit con los guiones + historial, push a `main`. El push dispara el render y la subida a Drive.

Ejemplo completo: `guiones/2026-11-05-kodak-camara-digital.json`.

## Estilo documental (piloto desde el 13-nov)

Es el estilo por defecto desde el 14-nov (push o workflow_dispatch). Cada escena alterna fotos y piezas; un cambio de plano cada 1,5-2 s.

Fórmula del guion: **gancho** con el dato que nadie cuenta (cifra concreta de una marca que la gente usa) → **desarrollo** como thriller (quién decidió, qué se jugó, qué salió mal) → **cierre** de bolsillo (cómo le toca a quien lo ve) + pregunta. 45-60 s (John: más de 1:00).

Piezas (`motion`) además de `dato`, `contraste` (barras), `titulo` e `iconos`:
- `mapa`: `{"tipo":"mapa","puntos":[{"lugar":"medellin","etiqueta":"Medellín · Éxito"}],"ruta":true}`. Lugares válidos en `src/lugares.ts` (agregar ahí los que falten).
- `recorte`: `{"tipo":"recorte","medio":"Portafolio","fecha":"25 feb 2026","titular":"…","resaltar":"…"}`. **Solo titulares reales, copiados de la fuente**, con medio y fecha. Nunca inventados. Máximo 14 palabras: si es más largo, se corta con "…" al principio o al final, sin cambiar lo que dice.
- `globo` (3D): `{"tipo":"globo","desde":"santiago","etiqueta":"Cruz Verde · Chile"}`. La Tierra gira desde el país del dueño y dibuja un arco hasta `hasta` (por defecto `bogota`). Claves de `src/lugares.ts`; etiqueta ≤28. Úsalo cuando el dueño es extranjero, normalmente una vez por video.
- `barras3d` (3D): `{"tipo":"barras3d","titulo":"Droguerías · participación","items":[{"texto":"Cruz Verde","valor":39.9,"etiqueta":"39,9 %"}, …]}`. 2-4 columnas; `valor` numérico (altura), `etiqueta` el texto encima (≤9), `texto` ≤14. Para participaciones o conteos comparables de la misma fuente.
- Las piezas 3D pesan el doble de tiempo en la escena (giran y crecen); máximo 2 por video: el render 3D es lento.

`orden` (por escena): secuencia de `f` (foto) y `p` (pieza), ej. `"pfpp"`. `rotulo`: lugar y fecha a máquina en la esquina.

`portada` (por guion): `{"texto":"¿De quién es el [[Éxito]]?","dato":"Ni colombiano ni francés","foto":"1.1"}`. Se sube a Drive como `<id>-portada.jpg`. Regenerar solo la portada: workflow con `solo_portada=1`.

Balance de pilares (meta 50/30/20): al 12-nov íbamos 60 % negocios, 18 % personas, 22 % tecnología → priorizar **personas detrás de marcas de consumo** (mínimo 1 de cada 3 videos).

### Estilo documental v2 (desde el 14-nov, inspirado en @didier.sotto)

Campos nuevos (todos opcionales, el validador y el esquema los conocen):
- **`contador`** (solo gancho): `{"valor":"2.850","etiqueta":"tiendas en Colombia"}`. Barra arriba con el logo y la cifra contando. Una cifra que deje la pregunta abierta.
- **`titulo`** del gancho admite `[[palabra]]`: va en caja amarilla en su propia línea (ej. `"GTA nació de [[un despido]]"`). Mientras está el título, el gancho muestra solo fotos (las piezas van después). No repitas el título en una pieza `titulo` del gancho.
- **`segun`** (escena): chip de fuente al arrancar la escena (`"según Forbes"`). **Y dilo en la voz**: "Según Forbes, …". Una o dos veces por video, en los datos más fuertes.
- **`fecha`** (escena): punto en la línea de tiempo que avanza por el video (`"1987"`, `"OCT. 2016"`). Úsala cuando la historia salta en el tiempo; mínimo 2 fechas por video o ninguna.
- **`cita`** (pieza): `{"tipo":"cita","texto":"…","autor":"David Jones, a The Courier"}`. **Solo citas reales copiadas de la fuente** (traducidas fielmente si están en inglés), con quién y dónde. La narración la lee completa.
- **`persona`** (en una imagen): `{"nombre":"Strauss Zelnick","cargo":"CEO de Take-Two"}`. Rótulo con nombre y cargo cuando la foto es de esa persona.

Antes de elegir tema: revisar el perfil de Didier Sotto (TikTok/Instagram) para no repetir sus historias recientes, o contarlas desde otro ángulo.

Fotos: antes de subir, conviene probar las búsquedas contra Commons (misma API que `pipeline/imagenes.ts`) y cambiar las que devuelvan algo raro; lo genérico va a Pixabay (ver "Imágenes"). Nunca capturas ni arte de videojuegos, películas o series.

