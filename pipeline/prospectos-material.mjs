/**
 * Junta en un solo archivo lo que hace falta para escribir los guiones de varios prospectos: los textos de sus
 * publicaciones (perfil.json) y una hoja con las miniaturas de sus fotos. Así no hay que bajar cliente por cliente.
 * Lee drive:clientes/<cliente>/material/instagram y deja drive:clientes/_prospectos/material-<nombre>.zip.
 * El log solo dice cuántas fotos hay por turno: nada de nombres, textos ni enlaces (el repo y sus logs son públicos).
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const CLIENTES = (process.env.CLIENTES || "").split(/[\s,]+/).filter((c) => /^[a-z0-9-]+$/.test(c));
const NOMBRE = (process.env.NOMBRE || new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")).replace(/[^a-z0-9-]/g, "");
mkdirSync(".pm/salida", { recursive: true });
// FOTOS="cliente/archivo cliente/archivo": en vez de las hojas, esas fotos en su tamaño original (para los carruseles)
const FOTOS = (process.env.FOTOS || "").split(/[\s,]+/).filter((f) => /^[a-z0-9-]+\/[A-Za-z0-9_.-]+$/.test(f));
if (FOTOS.length) {
  let n = 0;
  for (const f of FOTOS) {
    const [c, a] = f.split("/"), nombre = a.endsWith(".jpg") ? a : `${a}.jpg`;
    try { execFileSync("rclone", ["copyto", `drive:clientes/${c}/material/instagram/${nombre}`, `.pm/salida/${c}__${nombre}`], { stdio: "ignore" }); n++;
      // Hasta 1600 px: alcanza para una lámina de 1080 y el zip cabe en la descarga
      try { execFileSync("convert", [`.pm/salida/${c}__${nombre}`, "-resize", "1600x1920>", "-quality", "86", `.pm/salida/${c}__${nombre}`], { stdio: "ignore" }); } catch {} } catch { console.log(`una foto no está (${n + 1})`); }
  }
  execFileSync("bash", ["-c", `cd .pm/salida && zip -q ../material-${NOMBRE}.zip *`]);
  execFileSync("rclone", ["copyto", `.pm/material-${NOMBRE}.zip`, `drive:clientes/_prospectos/material-${NOMBRE}.zip`]);
  console.log(`Listo: ${n} de ${FOTOS.length} fotos`);
  process.exit(0);
}
if (!CLIENTES.length) throw new Error("Falta CLIENTES");
const textos = {};
CLIENTES.forEach((c, i) => {
  try {
    const dir = `.pm/${c}`;
    execFileSync("rclone", ["copy", `drive:clientes/${c}/material/instagram`, dir, "--include", "*.jpg", "--include", "perfil.json", "--transfers", "12"], { stdio: "ignore" });
    const p = JSON.parse(readFileSync(`${dir}/perfil.json`, "utf8"));
    textos[c] = { nombre: p.nombre, bio: p.bio, web: p.web, seguidores: p.seguidores, total: p.publicaciones_total, bajado: p.bajado,
      publicaciones: (p.publicaciones || []).map((x) => ({ f: x.fecha, c: (x.url || "").split("/").filter(Boolean).pop(), t: x.tipo, l: x.likes, k: x.comentarios, n: (x.fotos || []).length, x: x.texto })) };
    const fotos = readdirSync(dir).filter((f) => f.endsWith(".jpg") && f !== "perfil.jpg").sort();
    // Primero en chiquito y de a una: con fotos muy grandes montage se queda sin memoria y no sale la hoja
    for (const f of fotos) { try { execFileSync("convert", ["-define", "jpeg:size=600x600", `${dir}/${f}`, "-resize", "420x420", `${dir}/${f}`], { stdio: "ignore" }); } catch {} }
    if (fotos.length) execFileSync("montage", ["-label", "%t", ...fotos.map((f) => `${dir}/${f}`), "-font", "DejaVu-Sans", "-pointsize", "11", "-tile", "8x", "-geometry", "210x210+5+5", "-background", "white", `.pm/salida/${c}.png`]);
    if (fotos.length) execFileSync("convert", [`.pm/salida/${c}.png`, "-resize", "1800x2600>", "-quality", "68", `.pm/salida/${c}.jpg`]);
    execFileSync("cp", [`${dir}/perfil.jpg`, `.pm/salida/logo-${c}.jpg`]);
    console.log(`${i + 1} de ${CLIENTES.length}: ${fotos.length} fotos, ${textos[c].publicaciones.length} publicaciones`);
  } catch (e) { console.log(`${i + 1} de ${CLIENTES.length}: no se pudo`); }
});
writeFileSync(".pm/salida/textos.json", JSON.stringify(textos));
execFileSync("bash", ["-c", `cd .pm/salida && rm -f *.png && zip -q ../material-${NOMBRE}.zip *`]);
execFileSync("rclone", ["copyto", `.pm/material-${NOMBRE}.zip`, `drive:clientes/_prospectos/material-${NOMBRE}.zip`]);
console.log("Listo");
