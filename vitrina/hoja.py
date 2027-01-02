"""Vitrina: hoja de revisión por negocio (cuadros del video + láminas) y paquetes de menos de 9,5 MB para bajarlos.
Uso: python3 hoja.py <carpeta de la tanda> <salida>   ; cada negocio es una subcarpeta con video.mp4, portada/ficha*.jpg y props.json"""
import glob, json, os, re, subprocess, sys, zipfile
import cv2, numpy as np
ent, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True); solo = set(filter(None, os.environ.get("CUALES", "").split(",")))
def lufs(v):
    t = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", v, "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr; m = re.findall(r"I:\s+(-?[\d.]+) LUFS", t); return float(m[-1]) if m else None
def hoja(d, n):
    v = cv2.VideoCapture(f"{d}/video.mp4"); fps = v.get(5) or 30; tot = int(v.get(7)); p = json.load(open(f"{d}/props.json")); es = p.get("escenas") or []
    cu = [10] + [int(e["ini"] + e["dur"] * (.92 if e["t"] in ("gancho", "plano") else .62)) for e in es]; cu = [min(max(0, c), tot - 2) for c in cu]; cs = []
    for c in cu:
        v.set(1, c); ok, f = v.read(); cs.append(cv2.resize(f, (196, 348), interpolation=cv2.INTER_AREA) if ok else np.zeros((348, 196, 3), np.uint8))
    la = [cv2.resize(cv2.imread(x), (228, 285), interpolation=cv2.INTER_AREA) for x in sorted(glob.glob(f"{d}/ficha-*.jpg"))[:6]]
    A = np.hstack(cs); B = np.hstack(la) if la else np.zeros((285, 10, 3), np.uint8); w = max(A.shape[1], B.shape[1]); A, B = (np.hstack([x, np.full((x.shape[0], w - x.shape[1], 3), 40, np.uint8)]) for x in (A, B))
    cab = np.full((22, w, 3), 20, np.uint8); mb = os.path.getsize(f"{d}/video.mp4") / 1e6; L = lufs(f"{d}/video.mp4"); cv2.putText(cab, f"{n}   {tot / fps:.1f} s   {mb:.1f} MB   {L} LUFS", (6, 16), cv2.FONT_HERSHEY_SIMPLEX, .5, (255, 255, 255), 1, cv2.LINE_AA)
    cv2.imwrite(f"{out}/hojas/{n}.jpg", np.vstack([cab, A, B]), [cv2.IMWRITE_JPEG_QUALITY, 78]); return {"s": round(tot / fps, 1), "mb": round(mb, 2), "lufs": L}
os.makedirs(f"{out}/hojas", exist_ok=True); R = {}; grupo, peso, k = [], 0, 0
def liviana(ruta):
    """Las fotos de apoyo viajan más livianas: caben dos negocios por paquete"""
    n = os.path.basename(ruta); b = open(ruta, "rb").read()
    if not n.endswith(".jpg") or len(b) < 120_000: return b
    im = cv2.imread(ruta); w = {"antes.jpg": 1000, "portada.jpg": 720, "avatar.jpg": 480}.get(n); q = 84 if w else 88
    if w and im.shape[1] > w: im = cv2.resize(im, (w, int(im.shape[0] * w / im.shape[1])), interpolation=cv2.INTER_AREA)
    j = cv2.imencode(".jpg", im, [cv2.IMWRITE_JPEG_QUALITY, q])[1].tobytes(); return j if len(j) < len(b) else b
cajon = {}
def cerrar():
    global grupo, peso, k
    if not grupo: return
    k += 1
    with zipfile.ZipFile(f"{out}/pack-{k:02d}.zip", "w", zipfile.ZIP_STORED) as z:
        for n in grupo:
            for f in sorted(os.listdir(f"{ent}/{n}")):
                if (n, f) in cajon: z.writestr(f"{n}/{f}", cajon.pop((n, f)))
    grupo, peso = [], 0
for n in sorted(os.listdir(ent)):
    d = f"{ent}/{n}"
    if not os.path.exists(f"{d}/video.mp4") or (solo and n not in solo): continue
    try: R[n] = hoja(d, n)
    except Exception as e: R[n] = {"falla": str(e)[:90]}
    p = 0
    for f in os.listdir(d):
        if f.endswith((".mp4", ".jpg")): cajon[n, f] = liviana(f"{d}/{f}"); p += len(cajon[n, f])
    if peso + p > 9.85e6: cerrar()
    grupo.append(n); peso += p
cerrar(); json.dump(R, open(f"{out}/hojas/medidas.json", "w"), ensure_ascii=False)
hs = sorted(glob.glob(f"{out}/hojas/*")); z = zipfile.ZipFile(f"{out}/hojas.zip", "w", zipfile.ZIP_STORED); [z.write(h, os.path.basename(h)) for h in hs]; z.close(); print(f"Negocios {len(R)}, paquetes {k}, con falla {sum('falla' in r for r in R.values())}")
