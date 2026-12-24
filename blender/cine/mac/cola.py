"""
El computador de John hace las escenas de cine pendientes y las manda al repositorio. Lo instala instalar.sh y lo despierta macOS cada 15 min.

  1. Trae la última versión del repositorio (una copia aparte en ~/cine-mac/repo; nunca toca otras carpetas).
  2. Mira qué falta: primero las escenas de los videos que ya tienen fecha (blender/cine/cola.json), después la biblioteca (plan.json).
  3. Las hace con la tarjeta gráfica y sube cada una a su propia rama (toma/<nombre>). recibir-toma.yml la guarda en Drive y borra la rama.

Si se interrumpe (se durmió el Mac, se desconectó), la próxima vez sigue desde el cuadro en que iba. Solo trabaja conectado a la corriente, y la
biblioteca la hace de 7 p. m. a 8 a. m. para no estorbar. Todo queda escrito en ~/cine-mac/registro.txt.

  python cola.py            → lo normal      python cola.py --prueba   → un cuadro, para medir la velocidad
  python cola.py --ya       → todo lo pendiente ahora mismo, sin importar la hora
"""
import fcntl, glob, hashlib, json, os, platform, re, shutil, subprocess as sp, sys, time
from datetime import datetime
BASE = os.environ.get("CINE_BASE", os.path.expanduser("~/cine-mac")); REPO = os.path.join(BASE, "repo"); AQ = os.path.join(REPO, "blender", "cine"); MAC = platform.system() == "Darwin"
ANCHO, MUESTRAS, FPS = int(os.environ.get("CINE_ANCHO", 720)), int(os.environ.get("CINE_MUESTRAS", 28)), 24
def dice(*a):
    l = f"{datetime.now():%Y-%m-%d %H:%M:%S} " + " ".join(str(x) for x in a); print(l, flush=True)
    with open(os.path.join(BASE, "registro.txt"), "a") as f: f.write(l + "\n")
def git(*a, donde=REPO, **k): return sp.run(["git", "-C", donde, *a], check=True, capture_output=True, text=True, timeout=900, **k).stdout.strip()
def leer(p, si_no): 
    try: return json.load(open(p))
    except (OSError, ValueError): return si_no
def parejo(x):  # 5.0 y 5 son lo mismo (JavaScript no distingue): la huella tiene que dar igual en pipeline/cola-cine.mjs
    if isinstance(x, dict): return {k: parejo(v) for k, v in x.items()}
    if isinstance(x, list): return [parejo(v) for v in x]
    return int(x) if isinstance(x, float) and x.is_integer() else x
def huella(x): return hashlib.sha256(json.dumps(parejo({k: x.get(k) for k in ("toma", "dur", "p")}), sort_keys=True).encode()).hexdigest()[:12]
def conectado():
    if not MAC: return True
    return "AC Power" in sp.run(["pmset", "-g", "batt"], capture_output=True, text=True).stdout
def pendientes(ya):
    """[(nombre, plan)] en orden: lo que tiene fecha primero, la biblioteca al final y solo de noche."""
    cola, plan, hechas, mias = leer(os.path.join(AQ, "cola.json"), {}), leer(os.path.join(AQ, "plan.json"), {}), leer(os.path.join(AQ, "hechas.json"), {}), leer(os.path.join(BASE, "enviadas.json"), {})
    falta = lambda n, x: hechas.get(n) != huella(x) and mias.get(n) != huella(x)
    out = [(n, x) for n, x in sorted(cola.items(), key=lambda k: k[1].get("para", "9")) if falta(n, x)]
    if not os.environ.get("CINE_SOLO_COLA") and (ya or not 8 <= datetime.now().hour < 19): out += [(n, x) for n, x in sorted(plan.items(), key=lambda k: k[1].get("orden", 99)) if x.get("biblioteca") and falta(n, x)]
    return out
def cuadros_de(x):
    if "dur" in x: return round(float(x["dur"]) * FPS)
    for l in open(os.path.join(AQ, "tomas", x["toma"] + ".py")):
        m = re.match(r"DUR\s*=\s*([\d.]+)", l)  # la línea puede traer más cosas después: "DUR = 4.5; W, H = …"
        if m: return round(float(m.group(1)) * FPS)
    raise RuntimeError(f"{x['toma']}: no dice cuánto dura")
def corre(x, sal, ini, fin, foto=0, formato="png"):
    cmd = [sys.executable, os.path.join(AQ, "render.py"), "--toma", x["toma"], "--salida", sal, "--ancho", str(ANCHO), "--alto", str(ANCHO * 16 // 9 // 2 * 2), "--muestras", str(MUESTRAS), "--dur", str(x.get("dur", 0)), "--p", json.dumps(x.get("p", {})), "--formato", formato]
    cmd += ["--foto", str(foto)] if foto else ["--ini", str(ini), "--fin", str(fin)]
    p = sp.Popen(["nice", "-n", "10", *cmd], stdout=sp.PIPE, stderr=sp.STDOUT, text=True, cwd=BASE, env={**os.environ, "CINE_CACHE": os.path.join(BASE, "mallas")}); cola, seg, disp = [], [], ""
    for l in p.stdout:
        cola = (cola + [l.rstrip()])[-25:]
        if l.startswith("dispositivo"):
            dice("  " + l.strip())
            if l.strip().endswith("True"): disp = l.split("dispositivo", 1)[1].strip()[:-5].strip()
        if l.startswith("cuadro"): seg.append(float(l.split()[-2])); 
        if l.startswith("cuadro") and len(seg) % 24 == 0: dice(f"  {l.split()[1]}/{fin}, {sum(seg[-24:]) / 24:.1f} s por cuadro")
        if not foto and len(seg) % 12 == 0 and seg and not conectado(): p.terminate(); p.wait(); raise InterruptedError("se desconectó de la corriente: sigo cuando vuelva")
    if p.wait(): raise RuntimeError("Blender falló:\n    " + "\n    ".join(cola))
    return seg, disp
def subir(n, archivos):
    """Cada toma va en su propia rama (toma/<nombre>), encima de main: así GitHub corre recibir-toma.yml, que la guarda y borra la rama."""
    I = {**os.environ, "GIT_INDEX_FILE": os.path.join(BASE, "indice-envio")}; quien = ["-c", "user.name=cine-mac", "-c", "user.email=cine-mac@users.noreply.github.com", "-c", "commit.gpgsign=false"]
    if os.path.exists(I["GIT_INDEX_FILE"]): os.remove(I["GIT_INDEX_FILE"])
    git("read-tree", "origin/main", env=I)
    for f in archivos: git("update-index", "--add", "--cacheinfo", f"100644,{git('hash-object', '-w', f)},_toma/{os.path.basename(f)}", env=I)
    c = git(*quien, "commit-tree", git("write-tree", env=I), "-p", "origin/main", "-m", f"Toma {n}"); git("push", "-q", "-f", "origin", f"{c}:refs/heads/toma/{n}")
def hacer(n, x):
    T, S = cuadros_de(x), os.path.join(BASE, "cuadros", f"{n}-{huella(x)}"); os.makedirs(S, exist_ok=True); t0 = time.time()
    for f in glob.glob(S + "/[0-9]*.png"):  # un cuadro a medio escribir se repite: todo PNG completo termina en IEND
        with open(f, "rb") as h: h.seek(max(0, os.path.getsize(f) - 8)); fin_ = h.read()
        if not fin_.startswith(b"IEND"): os.remove(f)
    ini = next((k for k in range(1, T + 1) if not os.path.exists(f"{S}/{k:04d}.png")), None); seg = []; disp = ""
    dice(f"{n}: {T} cuadros" + (f", sigo en el {ini}" if ini and ini > 1 else ""))
    if ini: seg, disp = corre(x, S, ini, T)
    malos = [k for k in range(1, T + 1) if not os.path.exists(f"{S}/{k:04d}.png")]
    if malos: raise RuntimeError(f"faltan cuadros: {malos[:8]}")
    import imageio_ffmpeg
    E = os.path.join(BASE, "envio"); shutil.rmtree(E, ignore_errors=True); os.makedirs(E)
    sp.check_call([imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-y", "-framerate", str(FPS), "-i", f"{S}/%04d.png", "-c:v", "libx264", "-preset", "medium", "-crf", "9", "-pix_fmt", "yuv420p", f"{E}/{n}.mp4"])
    esq = {}
    for j in sorted(glob.glob(S + "/esquinas-*.json"), key=os.path.getmtime): esq.update(json.load(open(j)))
    if esq: json.dump(esq, open(f"{E}/{n}.json", "w"))
    json.dump({k: x[k] for k in ("toma", "dur", "p") if k in x}, open(f"{E}/{n}.plan.json", "w"), ensure_ascii=False)
    json.dump(dict(huella=huella(x), cuadros=T, segundos_por_cuadro=round(sum(seg) / max(1, len(seg)), 1), dispositivo=disp), open(f"{E}/{n}.datos.json", "w"), ensure_ascii=False)
    subir(n, sorted(glob.glob(E + "/*")))
    m = leer(os.path.join(BASE, "enviadas.json"), {}); m[n] = huella(x); json.dump(m, open(os.path.join(BASE, "enviadas.json"), "w"), indent=1)
    shutil.rmtree(E, ignore_errors=True); shutil.rmtree(S, ignore_errors=True); dice(f"✓ {n} enviada en {(time.time() - t0) / 60:.0f} min")
def main():
    os.makedirs(BASE, exist_ok=True); candado = open(os.path.join(BASE, "candado"), "w")
    try: fcntl.flock(candado, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError: 
        if "--prueba" in sys.argv: print("Ya está trabajando en otra escena: la medida de velocidad está en registro.txt")
        return
    if "--permiso" in sys.argv:  # sube una rama de prueba con tu sesión de GitHub de siempre, y la borra
        f = os.path.join(BASE, "permiso.txt"); open(f, "w").write("prueba\n"); subir("permiso", [f]); git("push", "-q", "origin", "--delete", "toma/permiso"); return print("PERMISO ok")
    if "--prueba" in sys.argv:
        S = os.path.join(BASE, "prueba"); shutil.rmtree(S, ignore_errors=True); corre(dict(toma="robot_retrato"), S, 0, 0, foto=40, formato="jpg"); t = time.time()
        seg, disp = corre(dict(toma="robot_retrato"), S, 60, 64); print(f"MEDIDA {sum(seg[1:]) / max(1, len(seg) - 1):.1f} segundos por cuadro ({disp or 'procesador'})"); return
    fallas = {}; yo = open(os.path.abspath(__file__), "rb").read()
    while True:
        if not conectado(): return dice("sin corriente: espero a que lo conectes")
        try: git("fetch", "-q", "--depth", "1", "origin", "main"); git("reset", "-q", "--hard", "origin/main")
        except (sp.CalledProcessError, sp.TimeoutExpired) as e: return dice("no pude traer el repositorio (¿sin internet?)", str(getattr(e, "stderr", "") or e)[-200:].strip())
        if open(os.path.abspath(__file__), "rb").read() != yo: os.execv(sys.executable, [sys.executable, os.path.abspath(__file__), *sys.argv[1:]])  # llegó una versión nueva de este programa
        xs = [k for k in pendientes("--ya" in sys.argv) if fallas.get(k[0], 0) < 2]
        if not xs: return
        n, x = xs[0]
        try: hacer(n, x)
        except InterruptedError as e: return dice(e)
        except Exception as e: fallas[n] = fallas.get(n, 0) + 1; dice(f"✘ {n}: {str(getattr(e, 'stderr', '') or e)[-1500:]}")
if __name__ == "__main__": main()
