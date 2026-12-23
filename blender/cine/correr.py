"""Un trabajo de cine.yml: renderiza el tramo o la foto y la deja lista para subir."""
import json, os, subprocess as sp, sys, glob
AQ = os.path.dirname(os.path.abspath(__file__)); P = json.load(open(os.environ.get("CINE_PLAN") or os.path.join(AQ, "plan.json"))); t = json.loads(os.environ["T"]); x = P[t["nombre"]]; an = int(os.environ["ANCHO"]); al = an * 16 // 9
cmd = [sys.executable, os.path.join(AQ, "render.py"), "--toma", x["toma"], "--salida", "cuadros", "--ancho", str(an), "--alto", str(al // 2 * 2), "--muestras", os.environ["MUESTRAS"], "--dur", str(x.get("dur", 0)), "--p", json.dumps(x.get("p", {}))]
foto = t["fin"] == 0
cmd += ["--foto", str(t["ini"]), "--formato", "jpg"] if foto else ["--ini", str(t["ini"]), "--fin", str(t["fin"])]
p = sp.Popen(cmd, stdout=sp.PIPE, stderr=sp.STDOUT, text=True); cola = []
for l in p.stdout:
    cola = (cola + [l])[-40:]
    if any(k in l for k in ("listo", "armado", "Error:", "Traceback", "dispositivo")): print(l.rstrip(), flush=True)
if p.wait(): print("".join(cola)); sys.exit(1)
if foto:
    f = glob.glob("cuadros/*.jpg")[0]; sp.check_call(["rclone", "copyto", f, f"drive:JOHN/_cine/fotos/{t['nombre']}-{t['ini']:04d}.jpg"]); print("subida", t["nombre"], t["ini"])
else:
    import imageio_ffmpeg
    os.makedirs("tramos", exist_ok=True)
    sp.check_call([imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-y", "-framerate", "24", "-start_number", str(t["ini"]), "-i", "cuadros/%04d.png", "-c:v", "libx264", "-preset", "slow", "-crf", "8", "-pix_fmt", "yuv420p", f"tramos/{t['ini']:05d}.mp4"])
    for j in glob.glob("cuadros/esquinas-*.json"): os.replace(j, os.path.join("tramos", os.path.basename(j)))
