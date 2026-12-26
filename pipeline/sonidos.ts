/**
 * Genera una sola vez la librería de sonidos del estilo documental (efectos + música de tensión)
 * con ElevenLabs y la guarda en public/sonidos/. Se corre desde GitHub Actions (generar-sonidos.yml),
 * que tiene las claves; los archivos quedan en el repo y los videos los reutilizan sin gastar créditos.
 *
 *   npx tsx pipeline/sonidos.ts [--rehacer]
 */
import { access, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const RAIZ = path.resolve(__dirname, "..");
try { process.loadEnvFile(path.join(RAIZ, ".env")); } catch { /* en Actions vienen del entorno */ }
const DIR = path.join(RAIZ, "public", "sonidos");
const CLAVE = process.env.ELEVENLABS_API_KEY_JOHN ?? process.env.ELEVENLABS_API_KEY_SEBAS;
const rehacer = process.argv.includes("--rehacer");
const existe = (f: string) => access(f).then(() => true, () => false);

const EFECTOS: { archivo: string; texto: string; segundos: number }[] = [
  { archivo: "whoosh.mp3", texto: "Fast cinematic whoosh transition, airy swish passing by, clean, no reverb tail", segundos: 0.8 },
  { archivo: "swish.mp3", texto: "Quick subtle soft swoosh, light air movement, short and clean", segundos: 0.5 },
  { archivo: "impacto.mp3", texto: "Deep cinematic impact hit with a low boom, documentary trailer accent, short decay", segundos: 1.6 },
  { archivo: "papel.mp3", texto: "Newspaper clipping slapped onto a wooden table with a short paper rustle", segundos: 1.0 },
  { archivo: "maquina.mp3", texto: "Old mechanical typewriter typing a few fast keystrokes, close and dry", segundos: 1.2 },
  { archivo: "ping.mp3", texto: "Soft digital map location ping, short sonar blip, clean UI sound", segundos: 0.7 },
  { archivo: "obturador.mp3", texto: "Analog camera shutter click, single, crisp", segundos: 0.5 },
  { archivo: "subida.mp3", texto: "Short tense cinematic riser swelling up and cutting to silence", segundos: 2.0 },
  { archivo: "caja.mp3", texto: "Cash register cha-ching with coins, short, retro", segundos: 1.0 },
  // Videos de carros para clientes (plantilla Pro, 9-dic)
  { archivo: "motor.mp3", texto: "Powerful turbocharged luxury car engine starting and revving twice, close mic, cinematic, clean, no music", segundos: 3.0 },
  { archivo: "puerta.mp3", texto: "Heavy luxury car door closing with a solid deep thud, close, clean", segundos: 1.0 },
  { archivo: "llave.mp3", texto: "Car key fob remote lock chirp, double beep, clean", segundos: 0.8 },
  { archivo: "paso.mp3", texto: "Fast sports car passing by at high speed, doppler whoosh, cinematic", segundos: 2.0 },
  { archivo: "tic.mp3", texto: "Single bright game show countdown tick, short and clean", segundos: 0.5 },
  { archivo: "revelar.mp3", texto: "Bright game show reveal sting, winning chime with a short sparkle, clean", segundos: 1.5 },
  { archivo: "redoble.mp3", texto: "Short snare drum roll building up quickly, ends abruptly", segundos: 2.0 },
  // Plantilla Cine (23-dic): lo que suena en cada escena realista (blender/cine)
  { archivo: "cine-golpe.mp3", texto: "Deep cinematic trailer braam hit, low brass and sub bass, dark, short decay, no music after", segundos: 2.5 },
  { archivo: "cine-chispas.mp3", texto: "Electric soldering sparks crackling very close up, small irregular bursts, workshop", segundos: 2.5 },
  { archivo: "cine-alarma.mp3", texto: "Distant industrial alarm klaxon, two slow pulses, large concrete room reverb", segundos: 3.0 },
  { archivo: "cine-apagon.mp3", texto: "Huge power shutdown, breakers clunking off one after another, electrical hum dropping in pitch to silence", segundos: 3.0 },
  { archivo: "cine-servidores.mp3", texto: "Data center server room ambience, steady fans and low electrical hum, seamless", segundos: 6.0 },
  { archivo: "cine-datos.mp3", texto: "Pulses of energy traveling through optical fiber, soft electronic shimmer sweeps, elegant, no melody", segundos: 3.0 },
  { archivo: "cine-servo.mp3", texto: "Small robot servo motors turning its head, two short precise whirrs, close mic", segundos: 1.5 },
  { archivo: "cine-encendido.mp3", texto: "Small robot powering on, soft rising electronic hum ending in a gentle warm chime", segundos: 2.0 },
  { archivo: "cine-vidrio.mp3", texto: "Heavy glass laboratory door latch click and slow smooth movement, quiet room", segundos: 2.5 },
  { archivo: "cine-oficina.mp3", texto: "Enormous hall with hundreds of keyboards typing softly at the same time, long reverb", segundos: 5.0 },
  { archivo: "cine-monedas.mp3", texto: "Metal coins dropping fast one by one onto a stack on a wooden table, close mic", segundos: 3.0 },
  { archivo: "cine-persiana.mp3", texto: "Metal store roller shutter rolling down and slamming shut at the end, quiet street at night", segundos: 3.5 },
  { archivo: "cine-neon.mp3", texto: "Neon sign electrical buzz flickering twice and switching off with a click", segundos: 1.5 },
  { archivo: "cine-carrito.mp3", texto: "Shopping cart wheels rattling slowly on wet asphalt, approaching and stopping", segundos: 3.0 },
  { archivo: "cine-paletas.mp3", texto: "Airport split-flap board flipping rapidly and settling with a final clack", segundos: 2.2 },
  { archivo: "cine-sello.mp3", texto: "Heavy wooden rubber stamp slamming onto paper on a desk, single hit", segundos: 0.8 },
  { archivo: "cine-balanza.mp3", texto: "Antique brass balance scale tipping, light chain jingle and soft metal creak", segundos: 2.0 },
  { archivo: "cine-espacio.mp3", texto: "Deep space ambience, low warm drone with a faint airy shimmer, no melody", segundos: 5.0 },
  { archivo: "cine-metal.mp3", texto: "Massive steel object landing on wet concrete in a warehouse, deep metallic impact with long reverb", segundos: 2.5 },
  { archivo: "cine-enchufe.mp3", texto: "Network cable clicking firmly into a port followed by a soft electronic power surge", segundos: 1.5 },
  { archivo: "cine-bus.mp3", texto: "City bus approaching on a wet street at night in light rain, engine and tire spray getting louder, then air brakes hissing to a stop", segundos: 4.0 },
  { archivo: "cine-tren.mp3", texto: "Subway train rushing toward the listener inside a tunnel, roar growing fast, steel wheels on rails, then braking", segundos: 3.0 },
  { archivo: "cine-lluvia.mp3", texto: "Steady light rain on asphalt at night, distant city, no thunder, seamless", segundos: 6.0 },
  { archivo: "cine-persianas.mp3", texto: "Several metal store shutters rolling up one right after another along a quiet street, neon signs buzzing on", segundos: 3.5 },
  { archivo: "cine-foto.mp3", texto: "Printed photograph slapped down onto a wooden desk, single short paper hit, close mic", segundos: 0.8 },
  { archivo: "cine-hilo.mp3", texto: "String pulled tight across a corkboard, soft fibrous slide ending with a pushpin pressed in", segundos: 1.8 },
  { archivo: "cine-servir.mp3", texto: "Cold drink poured over ice cubes into a tall glass, ice crackling, very close mic, no music", segundos: 4.0 },
  { archivo: "cine-mezcla.mp3", texto: "Fine powder poured into a glass beaker of water while a magnetic stirrer swirls, quiet laboratory", segundos: 3.0 },
  { archivo: "cine-gotas.mp3", texto: "Slow drops of juice falling into liquid in a glass beaker, close mic, quiet laboratory", segundos: 2.5 },
  { archivo: "cine-costura.mp3", texto: "Sewing machine stitching fabric at medium steady speed, close mic, workshop", segundos: 4.0 },
  // Clima (26-dic): calor, mar y viento
  { archivo: "cine-chicharras.mp3", texto: "Loud cicadas buzzing in scorching midday heat in the dry tropical countryside, steady, no birds, no music", segundos: 6.0 },
  { archivo: "cine-mar.mp3", texto: "Open ocean swell rolling and splashing against a steel buoy, light wind, no seagulls, no music", segundos: 5.0 },
  { archivo: "cine-bote.mp3", texto: "Small wooden rowboat creaking gently on a calm sea at night, water lapping against the hull, close and quiet", segundos: 7.0 },
  { archivo: "cine-viento.mp3", texto: "Dry hot wind blowing over cracked earth, low soft gusts with fine dust, no music", segundos: 6.0 },
  { archivo: "cine-nubes.mp3", texto: "Soft airy vapor dissolving into nothing, gentle rising hiss fading to silence", segundos: 2.5 },
];

const MUSICAS = [{
  archivo: "musica-tension.mp3",
  texto:
    "Instrumental dark investigative documentary underscore for narration. Low pulsing synth bass, " +
    "subtle ticking clock percussion, sparse low piano notes, steady suspense, no melody hooks, no vocals, " +
    "constant energy from start to end, 95 bpm, mixed quietly so a voice can sit on top.",
  ms: 90_000,
},
// Plantilla Pro (videos de carros para clientes): fondos sin voz cantada
{ archivo: "musica-lujo.mp3", ms: 60_000, texto: "Instrumental luxury car commercial: dark cinematic trap beat, deep 808 bass, crisp hi-hats, atmospheric pads, confident and premium, half-time feel, no vocals, steady energy from start to end, mixed so a voice-over can sit on top." },
{ archivo: "musica-cine.mp3", ms: 60_000, texto: "Instrumental cinematic luxury car film score: elegant slow build with warm strings, felt piano and deep pulses, soft percussion swells, emotional and premium, no vocals, rises to a strong ending." },
{ archivo: "musica-juego.mp3", ms: 45_000, texto: "Instrumental upbeat playful game show quiz background: plucky synths, light claps and percussion, suspenseful but fun, 120 bpm, no vocals, steady energy." },
{ archivo: "musica-energia.mp3", ms: 45_000, texto: "Instrumental high energy automotive reel music: punchy four on the floor kick, rolling bass, bright synth stabs, modern house, 124 bpm, no vocals." },
];

async function pedir(url: string, cuerpo: unknown) {
  const r = await fetch(url, {
    method: "POST",
    headers: { "xi-api-key": CLAVE!, "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
  });
  if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 300)}`);
  return Buffer.from(await r.arrayBuffer());
}

async function main() {
  if (!CLAVE) throw new Error("Falta ELEVENLABS_API_KEY_JOHN o ELEVENLABS_API_KEY_SEBAS");
  await mkdir(DIR, { recursive: true });
  for (const e of EFECTOS) {
    const f = path.join(DIR, e.archivo);
    if (!rehacer && (await existe(f))) { console.log(`= ${e.archivo} (ya existe)`); continue; }
    const audio = await pedir("https://api.elevenlabs.io/v1/sound-generation", {
      text: e.texto, duration_seconds: e.segundos, prompt_influence: 0.6,
    });
    await writeFile(f, audio);
    console.log(`✓ ${e.archivo} (${(audio.length / 1024).toFixed(0)} KB)`);
  }
  for (const MUSICA of MUSICAS) {
  const fm = path.join(DIR, MUSICA.archivo);
  if (rehacer || !(await existe(fm))) {
    try {
      const audio = await pedir("https://api.elevenlabs.io/v1/music?output_format=mp3_44100_128", {
        prompt: MUSICA.texto, music_length_ms: MUSICA.ms, force_instrumental: true,
      });
      await writeFile(fm, audio);
      console.log(`✓ ${MUSICA.archivo} con Eleven Music (${(audio.length / 1024).toFixed(0)} KB)`);
    } catch (err) {
      // Sin acceso a la API de música: un fondo de tensión en bucle con efectos de sonido
      console.log(`! Eleven Music no disponible (${(err as Error).message}); uso un bucle de 30 s`);
      const audio = await pedir("https://api.elevenlabs.io/v1/sound-generation", {
        text: "Seamless dark documentary tension underscore loop: low pulsing synth drone with soft ticking clock, steady, no melody",
        duration_seconds: 30, prompt_influence: 0.5, loop: true,
      });
      await writeFile(fm, audio);
      console.log(`✓ ${MUSICA.archivo} en bucle (${(audio.length / 1024).toFixed(0)} KB)`);
    }
  }
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
