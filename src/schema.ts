import { z } from "zod";
import { NOMBRES_ICONOS } from "./iconos";

/**
 * Una imagen de la escena. Se escribe `busqueda` (y opcionalmente `fuente`);
 * pipeline/imagenes.ts la resuelve y completa `archivo`, `credito` y `licencia`.
 */
export const imagenSchema = z.object({
  busqueda: z.string().describe("Qué buscar, en inglés si es un tema internacional"),
  // commons: lo específico (la tienda, el edificio, el producto, el fundador) · pixabay: foto de stock para lo genérico
  // (plata, góndolas, una calculadora) · pixabay-video: clip en movimiento (15-dic, pedido de John). "pexels" y
  // "pexels-video" quedan como sinónimos: van al mismo banco de stock (Pixabay primero, Pexels si hay clave).
  fuente: z.enum(["commons", "pixabay", "pixabay-video", "pexels", "pexels-video"]).default("commons"),
  // relleno: foto centrada sobre su propia versión desenfocada (fotos horizontales o de archivo)
  // completa: la foto cubre toda la pantalla (fotos verticales o b-roll)
  modo: z.enum(["relleno", "completa"]).default("relleno"),
  filtro: z.enum(["ninguno", "bn", "sepia"]).default("ninguno"),
  // Estilo documental: si la foto es de una persona, su nombre y cargo en un rótulo (ej. "Michel Olmi" / "cofundador de D1")
  persona: z.object({ nombre: z.string().max(40), cargo: z.string().max(40) }).optional(),
  // Gancho de los videos de marcas (30-dic): la palabra en la que entra la foto ("buses"; "Ara#2" = la segunda vez). Sin `al`, entra en su turno
  al: z.string().max(30).optional(),
  // Cómo sale la foto en los videos de marcas: si el recorte vertical corta el aviso, "tarjeta" la muestra entera. Sin `forma`, la escoge el render
  forma: z.enum(["completa", "tarjeta", "mitad"]).optional(),
  // Qué parte se ve cuando se recorta ("14% 45%" = a la izquierda, casi en la mitad), en el video y en el carrusel
  foco: z.string().regex(/^\d{1,3}% \d{1,3}%$/).optional(),
  // Se completan solos al resolver:
  url: z.string().url().optional(),
  archivo: z.string().optional(), // siempre una imagen (en los clips, su póster: lo usan la portada y el carrusel)
  clip: z.string().optional(), // pixabay-video: el mp4 descargado, que el render pone en lugar de la foto
  ancho: z.number().optional(), // tamaño de la imagen descargada: el render decide con esto el encuadre
  alto: z.number().optional(),
  credito: z.string().optional(),
  licencia: z.string().optional(),
  pagina: z.string().url().optional(),
});

/** Visual de la versión motion 2D (opcional; si falta, se usa la narración como título). */
const iconoSchema = z.enum(NOMBRES_ICONOS);
export const motionSchema = z.discriminatedUnion("tipo", [
  // Frase grande con [[palabra]] resaltada; ícono opcional encima
  z.object({ tipo: z.literal("titulo"), texto: z.string().max(70), icono: iconoSchema.optional() }),
  // Número que cuenta hasta su valor. `progreso` (0-1) dibuja un anillo.
  z.object({ tipo: z.literal("dato"), valor: z.string().max(10), etiqueta: z.string().max(50), icono: iconoSchema.optional(), progreso: z.number().min(0).max(1).optional() }),
  // 1-3 íconos con texto, aparecen uno tras otro
  z.object({ tipo: z.literal("iconos"), items: z.array(z.object({ icono: iconoSchema, texto: z.string().max(36) })).min(1).max(3) }),
  // Antes → después
  z.object({
    tipo: z.literal("contraste"),
    antes: z.object({ valor: z.string().max(10), texto: z.string().max(40), icono: iconoSchema }),
    despues: z.object({ valor: z.string().max(10), texto: z.string().max(40), icono: iconoSchema }),
  }),
  // Estilo documental: mapa con puntos (claves de src/lugares.ts) y una ruta animada entre ellos
  z.object({
    tipo: z.literal("mapa"),
    puntos: z.array(z.object({ lugar: z.string(), etiqueta: z.string().max(32) })).min(1).max(4),
    ruta: z.boolean().default(true),
  }),
  // 3D: globo que gira desde el país del dueño (`desde`, clave de src/lugares.ts) hasta `hasta` (por defecto Bogotá)
  z.object({ tipo: z.literal("globo"), desde: z.string(), hasta: z.string().optional(), etiqueta: z.string().max(28) }),
  // 3D: participaciones como columnas que suben; `valor` numérico para la altura, `etiqueta` es el texto encima ("43 %")
  z.object({
    tipo: z.literal("barras3d"),
    titulo: z.string().max(40).optional(),
    items: z.array(z.object({ texto: z.string().max(14), valor: z.number().min(0), etiqueta: z.string().max(9) })).min(2).max(4),
  }),
  // Estilo documental: cita textual con su autor y dónde la dijo (solo citas reales, copiadas de la fuente)
  z.object({
    tipo: z.literal("cita"),
    texto: z.string().max(120),
    autor: z.string().max(70),
  }),
  // Estilo documental: recorte de prensa con un titular REAL (verificado), medio y fecha
  z.object({
    tipo: z.literal("recorte"),
    medio: z.string().max(40),
    fecha: z.string().max(24),
    titular: z.string().max(150),
    resaltar: z.string().max(80).optional(),
  }),
]);

// Plantilla "editorial" (clientes, 9-dic): qué muestra cada escena sobre el fondo blanco (ver src/Editorial.tsx).
// [[palabra]] sale en el color de acento y \n parte la línea.
export const editorialSchema = z.object({
  vista: z.enum(["titulo", "foto", "auto", "cifra", "versus", "sino", "cierre"]),
  sobre: z.string().max(40).optional(), // línea corta en mayúsculas espaciadas ("ESTA NAVIDAD", "TOYOTA")
  etiqueta: z.string().max(40).optional(), // píldora negra rellena
  pildora: z.string().max(40).optional(), // píldora con borde ("TODAVÍA NO ES LEY", "RESPONDE")
  serif: z.string().max(60).optional(), // línea elegante en cursiva (en "auto" y "foto", el nombre en serif normal)
  grande: z.string().max(40).optional(), // mayúsculas negras gruesas
  texto: z.string().max(90).optional(), // serif normal más pequeña (en "cierre": la web)
  sello: z.string().max(40).optional(), // sello sobre la foto ("AHORA", "PRIMER DEBATE · APROBADO")
  antes: z.string().max(10).optional(), // "cifra": 5% → 19%
  despues: z.string().max(10).optional(),
  insignia: z.string().max(16).optional(),
  opciones: z.array(z.string().max(24)).max(2).optional(), // "versus": píldoras debajo; "sino": textos de los botones
  nota: z.string().max(160).optional(), // letra pequeña abajo (condiciones, "proyecto en trámite")
});

// Plantilla "pro" (clientes, 9-dic, ver src/Pro.tsx): video real o 3D a pantalla completa con capas encima.
// Cada escena puede traer pedazos de video (`clips`, cortes rápidos dentro de la escena) o usa sus fotos.
export const clipSchema = z.object({
  archivo: z.string(), // ruta en public/ (clientes/<cliente>/instagram/clips/<código>.mp4, clientes/<cliente>/3d/<nombre>.mp4)
  desde: z.number().min(0), // segundo del video donde arranca
  hasta: z.number().min(0).optional(), // segundo que no se puede pasar (texto o logo quemado después): si la escena dura más, el clip va más lento
  vel: z.number().min(0.25).max(3).optional(), // velocidad (0.5 = cámara lenta)
  zoom: z.number().min(1).max(2.5).optional(), // recorte para tapar textos o logos quemados en el video original
  foco: z.string().max(20).optional(), // object-position del recorte ("50% 30%")
});
export const proSchema = z.object({
  clips: z.array(clipSchema).max(8).optional(),
  capa: z.enum(["ninguna", "titulo", "dato", "precio", "pregunta", "lista", "versus", "cierre", "ficha", "cine"]).optional(),
  sobre: z.string().max(40).optional(), // línea corta encima (mayúsculas espaciadas)
  grande: z.string().max(40).optional(), // número o título grande ("252", "BMW X4"); [[x]] en el acento
  unidad: z.string().max(20).optional(), // al lado del número ("HP", "KM")
  texto: z.string().max(90).optional(),
  valor: z.number().optional(), // "precio": el contador sube hasta aquí
  items: z.array(z.string().max(48)).max(6).optional(), // "lista": se marcan uno por uno
  filas: z.array(z.object({ k: z.string().max(18), a: z.string().max(20), b: z.string().max(20) })).max(5).optional(), // "versus"
  opciones: z.array(z.string().max(24)).max(3).optional(), // "pregunta" y "versus": nombres de cada lado
  posicion: z.enum(["arriba", "centro", "abajo"]).optional(),
  duracion: z.number().min(0.4).max(20).optional(), // segundos, solo en videos sin voz
  transicion: z.enum(["corte", "flash", "barrido", "fundido", "zoom"]).optional(),
  sonido: z.enum(["motor", "puerta", "llave", "paso", "tic", "revelar", "redoble", "impacto", "whoosh", "swish", "caja"]).optional(),
  nota: z.string().max(160).optional(),
});

/**
 * Plantilla "ia" (John, 21-dic): videos de IA y tecnología en motion 3D, sin fotos. Cada escena es una pieza 3D
 * hecha con código (src/IA.tsx): agentes que se mandan mensajes, un contador, una "boda", un modelo que nace, etc.
 */
export const iaSchema = z.object({
  visual: z.enum(["agentes", "contador", "boda", "hija", "pruebas", "red", "alerta", "apagado", "pregunta",
    "chip", "datacenter", "chat", "neuronal", "barras", "dinero", "versus", "codigo", "titular", "cita"]),
  chip: z.string().max(32).optional(), // etiqueta pequeña arriba, en mono ("OPENAI · EIM1")
  titulo: z.string().max(42).optional(), // título grande arriba; [[x]] en el acento
  valor: z.number().optional(), // "contador": sube hasta aquí
  etiqueta: z.string().max(44).optional(), // texto bajo la pieza o bajo el número
  lineas: z.array(z.string().max(44)).max(7).optional(), // "pruebas", "alerta", "codigo": líneas; "chat": "U: …" (persona) / "IA: …"
  items: z.array(z.object({ k: z.string().max(22), v: z.number().optional() })).max(5).optional(), // "barras": nombre y valor; "versus": los 2 lados
  prefijo: z.string().max(6).optional(), // "dinero": "US$"
  sufijo: z.string().max(24).optional(), // "dinero" y "contador": "mil millones", "%"
  cita: z.string().max(140).optional(), // "cita": la frase (la persona va en `etiqueta`)
});

/**
 * Plantilla "cine" (John, 23-dic): escenas realistas hechas en Blender (blender/cine) a pantalla completa, que cuentan la historia
 * paso a paso. Cada escena trae sus tomas; la primera entra con la frase y las demás cuando se dice la palabra `al`.
 */
export const vivoSchema = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("chat"), pregunta: z.string().max(60).default(""), respuesta: z.string().max(120).optional(), responde: z.string().optional(), quien: z.string().max(20).optional(), estado: z.string().max(22).optional() }), // en el celular; `quien` = con quién se habla cuando no es la IA (con su inicial en vez de los ojitos) y `estado`, lo que dice debajo ("videollamada"); `responde` = palabra en la que contesta (sin ella, contesta apenas aparece; si se dice cuando ya cambió la toma, se queda escribiendo). Sin `pregunta`, es la IA la que escribe
  // La IA escogiendo palabra por palabra: cada paso tiene sus candidatas y su probabilidad (la primera es la que gana)
  z.object({ tipo: z.literal("palabras"), inicio: z.string().max(40), pasos: z.array(z.object({ al: z.string().optional(), op: z.array(z.tuple([z.string().max(14), z.number()])).min(2).max(4) })).min(1).max(6), nota: z.string().max(40).optional() }),
  // La conversación completa en una pantalla (los impares son de la persona). `llega` = palabra en la que aparece toda de golpe; `lee` = palabra desde la que
  // una luz la recorre de arriba abajo (con `total`, se devuelve al primer mensaje y los pasa todos con un contador; los que faltan los pone el video); `borra` = palabra en la que se apaga todo; `cae` = palabra en la que se cae el primer mensaje
  z.object({ tipo: z.literal("hilo"), mensajes: z.array(z.string().max(34)).min(2).max(8), total: z.number().int().min(10).max(200).optional(), llega: z.string().optional(), lee: z.string().optional(), borra: z.string().optional(), cae: z.string().optional() }),
  // Resultados que se comparan (0-100): gana el más alto, menos cuando la diferencia es de menos de 1 punto. `al` = palabra en la que crecen
  z.object({ tipo: z.literal("barras"), titulo: z.string().max(34), filas: z.array(z.tuple([z.string().max(14), z.number().min(0).max(100)])).min(2).max(4), al: z.string().optional(), nota: z.string().max(46).optional(), rojo: z.boolean().optional() }), // rojo: el más alto es malo (errores)
  z.object({ tipo: z.literal("lineas"), titulo: z.string().max(30).optional(), lineas: z.array(z.string().max(34)).min(1).max(7), borra: z.object({ al: z.string(), n: z.array(z.number().int().min(1)).min(1), queda: z.boolean().optional() }).optional(), al: z.array(z.string()).max(7).optional() }), // reglas, código, lista; `borra` tacha y borra esas líneas al decir la palabra (`queda`: las deja tachadas); `al` = palabra en la que se escribe cada línea
  // Hoja de examen con óvalos A-D: una pregunta quedó en blanco (parpadea), en `al` se rellena una al azar y en `pega` sale el chulo
  z.object({ tipo: z.literal("examen"), titulo: z.string().max(30).default("PREGUNTAS 21 A 25"), blanco: z.number().int().min(1).max(5).default(4), al: z.string().optional(), pega: z.string().optional() }),
  // foto real de la escena (imagenes[n-1]) en una valla o impresa; x, y = centro del encuadre (0-1) y zoom, para que se lea el logo
  z.object({ tipo: z.literal("foto"), n: z.number().int().min(1).default(1), esc: z.number().int().min(1).optional(), x: z.number().min(0).max(1).default(0.5), y: z.number().min(0).max(1).default(0.5), zoom: z.number().min(1).max(4).default(1), desde: z.number().optional() }), // desde = segundo de la toma en que aparece (cuando prenden las lámparas); esc = la foto es de otra escena (para repetirla sin pedirla otra vez)
  z.object({ tipo: z.literal("precio"), valor: z.string().max(12), detalle: z.string().max(24).optional() }), // etiqueta de la góndola
  z.object({ tipo: z.literal("nota"), texto: z.string().max(40), detalle: z.string().max(34).optional() }), // hoja con un nombre o una cifra, donde iría una foto (\n parte líneas)
]);
export const tomaCineSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/), // nombre en blender/cine/plan.json: el video llega a public/cine/<id>.mp4
  // Toma hecha a la medida de este video: archivo de blender/cine/tomas y sus parámetros. Un parámetro "@firmó" (o "@firmó-0.1") es el
  // segundo en que se dice esa palabra; lo que dura la toma sale de la voz. La hace producir-cine.yml y queda en Drive con este id.
  haz: z.object({ toma: z.string().regex(/^[a-z_0-9]+$/), p: z.record(z.any()).default({}) }).optional(),
  si_falta: z.string().regex(/^[a-z0-9-]+$/).optional(), // toma de la biblioteca que la reemplaza si a la hora de publicar no alcanzó a hacerse
  al: z.string().optional(), // palabra de la narración en la que entra
  desde: z.number().min(0).optional(), // segundo de la toma donde arranca
  vel: z.number().min(0.4).max(2.5).optional(),
  entra: z.enum(["corte", "empuje", "fundido", "negro"]).optional(),
  // acercamiento: con la misma toma de antes y sin `desde`, corta a un encuadre más cerrado sin devolver la escena
  zoom: z.number().min(1).max(2).optional(),
  foco: z.tuple([z.number(), z.number()]).optional(), // hacia dónde se acerca (0-1)
  vivo: vivoSchema.optional(),
  vivo2: vivoSchema.optional(), // en el tablón, la segunda foto (a la que llega el hilo): foto o nota
  numeros: z.string().optional(), // red neuronal: palabra desde la que cada esfera muestra su número
  sello: z.object({ texto: z.string().max(14), al: z.string(), tras: z.number().min(0).max(1.5).optional() }).optional(), // palabra grande que cae como un sello ("INVENTADO"), `tras` segundos después de decir `al`
  sonidos: z.array(z.object({ n: z.string(), v: z.number().min(0).max(1).optional(), en: z.union([z.number(), z.string().regex(/^@/)]).optional() })).max(4).optional(), // en = segundos desde que entra la toma, o "@palabra±s"
});
export const cineSchema = z.object({
  tomas: z.array(tomaCineSchema).min(1).max(4),
  // Cifra o nombre grande arriba, cuando se dice la palabra `al`
  dato: z.object({ valor: z.string().max(22), etiqueta: z.string().max(60).optional(), al: z.string().optional(), hasta: z.string().optional() }).optional(),
  // Lista que se va tachando mientras se dice ("ni un libro, ni una página")
  tacha: z.array(z.object({ texto: z.string().max(18), al: z.string() })).max(4).optional(),
  fuente: z.string().max(60).optional(), // letra pequeña arriba ("Supersociedades, 2025")
  al: z.string().optional(), // solo en el punto medio: palabra en la que entra el cine; antes van las fotos y los datos de la escena
  // Solo en el punto medio (plantillas impacto e ia): el cartel de la respuesta, encima de la escena. `al` = la palabra en la que cae (si no, la de `respuesta`); `dura` = segundos (1,7); `texto` vacío = solo la etiqueta (la escena ya dice el nombre);
  // `top` = a qué altura, para no tapar la escena
  cartel: z.object({ al: z.string().optional(), dura: z.number().min(0.8).max(4).optional(), top: z.number().min(300).max(1100).optional(), etiqueta: z.string().max(24).optional(), texto: z.string().max(40).optional() }).optional(),
});

export const escenaSchema = z.object({
  bloque: z.enum(["gancho", "contexto", "decision", "consecuencia", "aprendizaje", "cierre"]),
  narracion: z.string().min(1),
  // 1-6 imágenes; en el tablero caen una tras otra (más imágenes = escenas más dinámicas)
  imagenes: z.array(imagenSchema).max(6), // al menos 1, salvo en las escenas de la plantilla editorial (ver guionSchema)
  // Palabras de la narración que salen en serif dorada en los subtítulos
  destacar: z.array(z.string()).default([]),
  // Título grande sobre la imagen (solo en el gancho, normalmente)
  titulo: z.string().max(60).optional(),
  // Rótulo con el nombre de la persona/empresa en pantalla
  rotulo: z.string().max(40).optional(),
  // Estilo documental:
  // contador → barra arriba en el gancho con el logo y una cifra que cuenta ("2.850" tiendas)
  contador: z.object({ valor: z.string().max(12), etiqueta: z.string().max(30).optional() }).optional(),
  // segun → etiqueta de fuente al arrancar la escena ("según Forbes")
  segun: z.string().max(40).optional(),
  // fecha → marca en la línea de tiempo que avanza a lo largo del video ("OCT. 2016", "2025")
  fecha: z.string().max(16).optional(),
  // cap → el letrero de arriba en lugar de "Pista 1" o "Respuesta" cuando el video es un recuento ("Adiós 1", "Se salvó")
  cap: z.string().max(14).optional(),
  // Versión motion: 1-3 visuales que se reparten la escena
  motion: z.array(motionSchema).min(1).max(3).optional(),
  // Estilo documental: orden de los planos, "f" = siguiente foto, "p" = siguiente pieza (ej. "pfpf").
  // Si falta, se intercalan foto, pieza, foto… Lo que sobre se agrega al final.
  orden: z.string().regex(/^[fp]+$/).optional(),
  // Plantilla editorial: qué mostrar en esta escena
  editorial: editorialSchema.optional(),
  pro: proSchema.optional(),
  ia: iaSchema.optional(),
  cine: cineSchema.optional(),
});

export const guionSchema = z.object({
  id: z.string().regex(/^\d{4}-\d{2}-\d{2}-[a-z0-9-]+$/),
  /** De qué prueba o grupo es: "IA-cine" (los dos diarios de IA) o "tema" (un tema del momento en cine que no es de IA). */
  experimento: z.string().optional(),
  pilar: z.enum(["negocios", "biografias", "tecnologia"]),
  // Cuenta de ElevenLabs que pone la voz; --narrador o NARRADOR la reemplazan
  narrador: z.enum(["sebas", "john"]).optional(),
  // Modelo de ElevenLabs para este guion (por defecto eleven_v4); ELEVENLABS_MODEL lo reemplaza
  modelo_voz: z.string().optional(),
  // Logo de la empresa protagonista: sale en la portada (primer segundo y medio). Mejor fijarlo con `url`
  // (Special:FilePath del archivo de Commons, SVG o PNG) para no traer el logo equivocado.
  logo: imagenSchema.optional(),
  // Videos para clientes: sus colores (primario reemplaza el rojo, acento el amarillo, tinta = texto sobre el acento)
  // y una tarjeta final con su logo, una llamada (`cierre`) y su contacto, en vez de la del narrador.
  marca: z.object({
    primario: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    acento: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    tinta: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    fondoLogo: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(), // por defecto, el primario (logos blancos)
    cierre: z.string().max(40).optional(),
    contacto: z.string().max(40).optional(),
    detalle: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(), // plantilla editorial: la línea bajo el logo del cierre
  }).optional(),
  // Videos para clientes: enlace de WhatsApp por video con un código para contar los chats (pipeline/seguimiento.ts).
  // Todo es opcional: el número sale de marca.contacto, el producto de la primera línea del caption y el código del id.
  seguimiento: z.object({
    whatsapp: z.string().optional(), // con o sin indicativo; un celular colombiano de 10 dígitos lleva el 57
    producto: z.string().max(60).optional(), // "la BMW X4 2024" → "Vi el video de la BMW X4 2024"
    pregunta: z.string().max(60).optional(), // por defecto "¿Me das más información?"
    codigo: z.string().regex(/^[A-Z0-9-]{3,12}$/).optional(),
  }).optional(),
  // Plantilla del video. "editorial": fondo blanco y diseño de revista (clientes como JJ Autos). Sin plantilla: la del estilo.
  plantilla: z.enum(["editorial", "pro", "ia", "cine"]).optional(),
  // portada = segundo del video que queda de portada (con el título encima, antes del primer corte)
  cine: z.object({ musica: z.enum(["lujo", "cine", "juego", "energia", "tension"]).optional(), portada: z.number().min(0).max(2.4).optional(), entrada: z.enum(["clara", "suave"]).optional(), abre: z.object({ id: z.string(), desde: z.number().min(0).max(8).optional(), zoom: z.number().min(1).max(2).optional(), foco: z.tuple([z.number(), z.number()]).optional() }).optional() }).optional(), // `abre` = la escena de la portada en los de IA (EntradaIA.tsx), si la primera ya trae letras o es oscura
  pro: z.object({
    tema: z.enum(["recorrido", "cine", "juego", "noche"]).default("recorrido"),
    musica: z.enum(["lujo", "cine", "juego", "energia", "tension"]).optional(),
    volumenMusica: z.number().min(0).max(1).optional(),
    subtitulos: z.boolean().default(true),
    sinVoz: z.boolean().default(false),
    marcaAgua: z.string().optional(), // logo blanco con transparencia, abajo al centro (como en sus reels)
  }).optional(),
  // Portada (JPG para la cuadrícula del perfil). Por defecto: título del gancho sobre la primera foto.
  // texto admite [[palabra]] resaltada; foto = "escena.imagen" (ej. "1.1"); dato = franja roja debajo.
  portada: z.object({
    texto: z.string().max(60).optional(),
    dato: z.string().max(30).optional(),
    foco: z.string().regex(/^\d{1,3}% \d{1,3}%$/).optional(), // qué parte de la foto queda en la portada (el aviso de la marca). La guía lo ofrecía desde el 27-dic y hasta el 30 no hacía nada
    // Etiqueta de serie arriba a la derecha (ej. "¿De quién es?"); se repite en todos los videos de la serie
    serie: z.string().max(22).optional(),
    serieY: z.number().int().min(200).max(700).optional(), // altura de esa etiqueta cuando la de siempre (216) tapa el aviso de la marca
    foto: z.string().regex(/^\d+\.\d+$/).optional(),
    // Lo que acompaña a las pistas arriba, si la portada es una afirmación ("Movistar no llega al 2027" → "¿Qué marcas no llegan al 2027?")
    encabezado: z.string().max(40).optional(),
  }).optional(),
  tema: z.string(),
  pregunta_principal: z.string(),
  // Lo que el gancho pregunta y el video revela al final (1-3 palabras clave: dueño, país, giro). John desde el 6-dic:
  // no puede salir en el gancho ni en la primera mitad de las escenas (pipeline/validar.ts).
  respuesta: z.array(z.string().min(2)).min(1).max(3).optional(),
  // Cierre que anuncia un video que viene. Desde el 29-dic, la rivalidad de las 12:30 de ese día, con su título ("D1 contra Olímpica"):
  // "Sígueme, que ya viene D1 contra Olímpica." (antes: "Sígueme: en el próximo, el dueño de X").
  promesa: z.string().min(2).max(40).optional(),
  // E9 (John, 15-dic): serie diaria "Día N hablando de marcas colombianas hasta que una me dé una entrevista". Un video por día,
  // de una marca colombiana; `marca` es la clave en temas/cuentas-marcas.json (de ahí salen sus @ y el collab de
  // Instagram). El render pone "DÍA N" fijo arriba a la derecha; el texto de TikTok e Instagram arranca con el día (desde el
  // Día 21, con la marca: John, 1-ene).
  // tipo (John, 16-dic: "las marcas de Colombia no son solo empresas, también son personas"): "persona" cuando el Día es
  // de una persona que volvió su nombre una marca; sin tipo = empresa. Días 5, 8, 11… de personas; desde el 21, todos menos los múltiplos de 3.
  dia: z.object({ n: z.number().int().min(1).max(999), marca: z.string().min(2).max(40), tipo: z.enum(["empresa", "persona"]).optional() }).optional(),
  // E3 (estrategia.md): en los días "con cara" el Radar pone true y el render abre el video con un clip real de John
  // (caras/indice.json, lo elige pipeline/caras.mjs). Sin clips disponibles, el video sale igual que siempre.
  cara: z.boolean().optional(),
  // Videos de fecha especial (31-dic): cierra John con ESE clip (número de pipeline/caras.mjs, sin apertura) y `despedida` es lo que
  // sale arriba de él, con confeti ("¡Feliz 2027!")
  caraCierre: z.number().int().min(1).max(999).optional(),
  despedida: z.string().min(2).max(24).optional(),
  // Estrategia por red (11-dic): versión para YouTube, cuyo público es 82 % de fuera de Colombia. `titulo` = título del Short;
  // `gancho` = otra narración para la escena del gancho (el render hace una segunda versión, <id>-john-documental-yt.mp4,
  // que es la que sube YouTube); `pantalla` = el título en pantalla de esa escena en la versión de YouTube.
  youtube: z.object({
    titulo: z.string().min(1).max(100).optional(),
    gancho: z.string().min(10).max(260).optional(),
    pantalla: z.string().min(2).max(40).optional(),
  }).optional(),
  // John (21-dic): los videos de IA son educativos y largos ("que la gente entienda el trasfondo"): formato "explicado",
  // hasta 3:00 (Reel y Short en todas las redes), 18-28 escenas. Se producen por tramos en paralelo (producir-largo.yml).
  formato: z.enum(["explicado"]).optional(),
  escenas: z.array(escenaSchema).min(5).max(28), // John (videos de más de 1 min): 12-16 escenas; "explicado": hasta 28
  caption: z.string().max(1800), // + crédito + hashtags debe quedar bajo 2.200 (Instagram)
  // Comentario que la cuenta fija en TikTok (anunciar.mjs): un dato que no cabía en el video o la opinión de John, y una pregunta
  fijado: z.string().max(145).optional(),
  // Mensaje privado de Instagram al que comente la palabra de ESTE video (John, 28-dic: "va a cambiar para todos los videos"; pipeline/mensajes.mjs).
  // Solo si hay algo real que mandar. TikTok no deja mandar privados al que comenta desde Colombia: el video no lo dice en voz alta, va en el texto de Instagram.
  //   palabra: "truco" · promesa: lo que recibe ("las 3 frases para que ChatGPT admita que no sabe") · mensaje: el privado · boton: el enlace
  dm: z.object({
    palabra: z.string().regex(/^[\p{L}\d]{3,14}$/u, "una sola palabra de 3 a 14 letras"),
    promesa: z.string().max(90),
    mensaje: z.string().min(10).max(600),
    boton: z.object({ texto: z.string().max(20), url: z.string().url() }).optional(),
  }).optional(),
  // Texto para publicar, escrito a mano (22-dic): sin la respuesta, que está en el video. Sin `copy`, captions.ts lo arma
  // con el caption quitando las frases que la revelan.
  //   gancho: lo único que se ve antes del "más" (con el nombre de la marca) · cuerpo: 1-3 frases que dan ganas de ver
  //   envio: a quién mandárselo ("al que mercó hoy en el D1"): Instagram reparte por envíos
  //   pregunta: la que cierra el texto; se contesta en una palabra y sale de la vida de la gente ("¿Frío, caliente o del tarro?")
  //   busqueda: la frase que alguien escribiría en el buscador y que el video contesta ("¿Quién es el dueño de D1?")
  copy: z.object({ gancho: z.string().max(125).optional(), cuerpo: z.string().max(360).optional(), envio: z.string().max(90).optional(), pregunta: z.string().max(110).optional(), busqueda: z.string().max(90).optional() }).optional(),
  hashtags: z.array(z.string().regex(/^#\S+$/)).min(3).max(10),
  fuentes: z.array(z.object({ afirmacion: z.string(), url: z.string().url() })),
}).superRefine((g, ctx) => {
  g.escenas.forEach((e, i) => {
    if (!e.imagenes.length && !(g.plantilla === "editorial" && e.editorial) && !(g.plantilla === "pro" && (e.pro?.clips?.length || e.pro?.capa)) && !(g.plantilla === "ia" && e.ia) && !(g.plantilla === "cine" && e.cine) &&
      // Impacto (marcas de John desde el 22-dic): mejor un gráfico a pantalla completa que una foto que no tiene que ver
      !(g.narrador === "john" && !g.plantilla && !g.marca && g.id >= "2026-12-22" && e.motion?.length && e.bloque !== "gancho"))
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["escenas", i, "imagenes"], message: "cada escena necesita al menos 1 imagen" });
  });
});

export type Imagen = z.infer<typeof imagenSchema>;
export type Motion = z.infer<typeof motionSchema>;
export type IAVisual = z.infer<typeof iaSchema>;
export type TomaCine = z.infer<typeof tomaCineSchema>;
export type Vivo = z.infer<typeof vivoSchema>;
export type Escena = z.infer<typeof escenaSchema>;
export type Guion = z.infer<typeof guionSchema>;
export type GuionEntrada = z.input<typeof guionSchema>;

export type Palabra = { texto: string; inicio: number; fin: number };
export type Timing = {
  duracion: number;
  escenas: { inicio: number; fin: number }[];
  palabras: Palabra[];
};

// efectos: hay librería de sonidos en public/sonidos/ (estilo documental)
// Segundos que dura la tarjeta final de "sígueme" (estilo documental) al final del video
export const COLA_TARJETA = 3;
// perfil/usuario: foto (opcional) y @ del narrador para la tarjeta final de "sígueme" (estilo documental)
// apertura: clip de John (2-4 s, en public/) que va antes del video; texto = la frase que dice, como subtítulo
// cierre: clip de John que va después de la tarjeta final (video del Día, E9, desde el 16-dic)
// tras: el clip no abre, entra después de la primera escena (video del Día desde el Día 21: primero la marca, luego la cara)
// caraPortada: un cuadro quieto de un clip de John (en public/), sin retoques, que va en la portada del Día, debajo de la marca
export type CaraPortada = { src: string; segundo: number };
export type Apertura = { src: string; duracion: number; texto: string; tras?: boolean };
export type VideoProps = { cine?: boolean; guion: Guion; timing: Timing; audio: string | null; musica: string | null; efectos?: boolean; perfil?: string | null; usuario?: string | null; apertura?: Apertura | null; cierre?: Apertura | null; seguir?: boolean; caraPortada?: CaraPortada | null };
