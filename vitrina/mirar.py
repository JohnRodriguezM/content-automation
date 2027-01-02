"""
Vitrina: mira las fotos que se bajaron de cada candidato y arma una tira por cuenta para escoger sin abrir foto por foto.
Por foto mide: caras, texto encima, qué tan limpio sale el recorte, si el producto está cortado por el borde y el tamaño.
Uso: python3 mirar.py <carpeta con una subcarpeta por cuenta> <salida> ; usa $MODELOS (isnet, yunet). Deja tiras <cuenta>.jpg y fotos.json
"""
import json, os, sys, glob
from concurrent.futures import ProcessPoolExecutor
import cv2, numpy as np
M = os.environ.get("MODELOS", ".modelos")
def medir(ruta):
    import onnxruntime as ort
    global _s, _c, _t
    try: _s
    except NameError:
        o = ort.SessionOptions(); o.intra_op_num_threads = 1; _s = ort.InferenceSession(f"{M}/isnet.onnx", o, providers=["CPUExecutionProvider"]); cv2.setNumThreads(1)
        _c = cv2.FaceDetectorYN.create(f"{M}/yunet.onnx", "", (320, 320), .75)
        try:
            from rapidocr_onnxruntime import RapidOCR; _t = RapidOCR(use_cls=False, use_rec=False, det_limit_side_len=640)
        except Exception: _t = None
    im = cv2.imread(ruta)
    if im is None: return None
    H, W = im.shape[:2]; k = 640 / max(H, W); p = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA) if k < 1 else im; h, w = p.shape[:2]; r = {"w": W, "h": H}
    _c.setInputSize((w, h)); ca = _c.detect(p)[1]; r["caras"] = 0 if ca is None else int(sum(1 for x in ca if x[2] > w * .03)); r["cara"] = 0 if ca is None else round(float(max(x[2] for x in ca)) / w, 3)
    x = cv2.resize(cv2.cvtColor(p, cv2.COLOR_BGR2RGB), (1024, 1024)).astype(np.float32); y = np.squeeze(_s.run(None, {_s.get_inputs()[0].name: (x / max(x.max(), 1) - .5).transpose(2, 0, 1)[None].astype(np.float32)})[0]); pico = float(y.max()); y = (y - y.min()) / (y.max() - y.min() + 1e-6); m = cv2.resize(y, (w, h))
    b = (m > .5).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(b, 8)
    if n > 1:
        i = 1 + int(np.argmax(st[1:, 4])); q = (lab == i); x0, y0, bw, bh, a = (int(v) for v in st[i]); r["area"] = round(a / (h * w), 3); r["caja"] = [round(v, 3) for v in (x0 / w, y0 / h, bw / w, bh / h)]
        r["corte"] = "".join(c for c, v in (("I", x0 <= w * .012), ("D", x0 + bw >= w * .988), ("B", y0 + bh >= h * .988), ("A", y0 <= h * .01)) if v); r["duda"] = round(float(((m > .15) & (m < .85)).sum()) / max(a, 1), 3); r["pico"] = round(pico, 2)
    else: q = np.zeros((h, w), bool); r.update(area=0, caja=[0, 0, 1, 1], corte="", duda=1, pico=0)
    r["texto"] = r["encima"] = 0
    if _t is not None:
        try:
            cajas, _ = _t(p); z = np.zeros((h, w), np.uint8)
            for c in cajas or []: cv2.fillPoly(z, [np.array(c if not isinstance(c[0][0], (list, tuple)) else c[0]).astype(np.int32)], 1)
            r["texto"] = round(float(z.mean()), 3); r["encima"] = round(float((z.astype(bool) & q).sum()) / max(int(q.sum()), 1), 3)
        except Exception: pass
    g = cv2.cvtColor(p, cv2.COLOR_BGR2GRAY); r["nitidez"] = int(cv2.Laplacian(g, cv2.CV_64F).var())
    limpio = 1 - min(1, r["duda"] * 2.2); tam = 1 if .14 <= r["area"] <= .62 else .5 if .07 <= r["area"] <= .8 else .1
    r["obj"] = round(limpio * tam * (1 - min(.9, .32 * len(r["corte"].replace("A", "")))) * (1 - min(.9, r["encima"] * 9)) * (.25 if r["caras"] else 1) * min(1, W / 1000), 3)
    r["esp"] = round((1 - min(.95, r["texto"] * 7)) * (.2 if r["caras"] else 1) * min(1, W / 1000) * min(1, r["nitidez"] / 250) * min(1.15, .75 + W / H * .35), 3)
    return r
def colores(ruta):
    """Los dos colores vivos que más pesan en el avatar, del más presente al menos"""
    im = cv2.imread(ruta)
    if im is None: return []
    p = cv2.resize(im, (96, 96), interpolation=cv2.INTER_AREA); hsv = cv2.cvtColor(p, cv2.COLOR_BGR2HSV).reshape(-1, 3).astype(np.float32); bgr = p.reshape(-1, 3).astype(np.float32); v = (hsv[:, 1] > 85) & (hsv[:, 2] > 70)
    if v.sum() < 90: return []
    _, lab, cen = cv2.kmeans(bgr[v], min(4, int(v.sum() // 30)), None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 1.0), 3, cv2.KMEANS_PP_CENTERS); n = np.bincount(lab.ravel(), minlength=len(cen)); out = []
    for i in np.argsort(-n):
        h = "#%02X%02X%02X" % tuple(int(x) for x in cen[i][::-1]); hh = cv2.cvtColor(np.uint8([[cen[i]]]), cv2.COLOR_BGR2HSV)[0, 0, 0]
        if all(min(abs(int(hh) - o[1]), 180 - abs(int(hh) - o[1])) > 14 for o in out): out.append((h, int(hh)))
    return [h for h, _ in out[:2]]
def tira(c, fs, out, modo, n=10):
    orden = sorted(fs, key=lambda f: -f[1][modo])
    if modo == "obj":  # 4 del producto completo y 5 de adentro o de detalles
        buenos = sorted(orden[:4], key=lambda f: f[0]); otros = sorted(orden[4:], key=lambda f: -(f[1]["esp"] + (.4 if f[1]["obj"] < .3 else 0)))[:n - 5]; fs = buenos + sorted(otros, key=lambda f: f[0])
    else: fs = sorted(orden[:n - 1], key=lambda f: f[0])
    av = f"{os.path.dirname(fs[0][2])}/perfil.jpg"; a = cv2.imread(av); col = colores(av); z = np.full((198, 134, 3), 255, np.uint8); z[:134] = cv2.resize(a, (134, 134)) if a is not None else 120
    for j, h in enumerate(col): z[136 + j * 30:164 + j * 30, 2:132] = [int(h[q:q + 2], 16) for q in (5, 3, 1)]; cv2.putText(z, h, (22, 155 + j * 30), cv2.FONT_HERSHEY_SIMPLEX, .5, (255, 255, 255), 3, cv2.LINE_AA); cv2.putText(z, h, (22, 155 + j * 30), cv2.FONT_HERSHEY_SIMPLEX, .5, (0, 0, 0), 1, cv2.LINE_AA)
    T = [z]
    for nom, r, ruta in fs:
        im = cv2.imread(ruta); k = 168 / im.shape[0]; im = cv2.resize(im, (max(60, min(230, int(im.shape[1] * k))), 168), interpolation=cv2.INTER_AREA); im = im[:, max(0, im.shape[1] // 2 - 67):][:, :134]; im = cv2.copyMakeBorder(im, 0, 0, 0, 134 - im.shape[1], cv2.BORDER_CONSTANT, value=(40, 40, 40)) if im.shape[1] < 134 else im
        pie = np.full((30, 134, 3), 255, np.uint8); a, b = nom.rsplit("-", 1); cv2.putText(pie, f"{a[-7:]}-{b}", (2, 12), cv2.FONT_HERSHEY_SIMPLEX, .38, (0, 0, 0), 1, cv2.LINE_AA)
        cv2.putText(pie, f"{int(r[modo]*100)} {r['corte']}{'T' if (r['encima'] if modo=='obj' else r['texto']) > .03 else ''}{'P' if r['caras'] else ''}", (2, 26), cv2.FONT_HERSHEY_SIMPLEX, .38, (0, 130, 0) if r[modo] > .55 else (0, 0, 190), 1, cv2.LINE_AA); T.append(np.vstack([im, pie]))
    while len(T) < n: T.append(np.full((198, 134, 3), 235, np.uint8))
    cab = np.full((20, 134 * n, 3), 30, np.uint8); cv2.putText(cab, c, (6, 15), cv2.FONT_HERSHEY_SIMPLEX, .5, (255, 255, 255), 1, cv2.LINE_AA); cv2.imwrite(f"{out}/{c}.jpg", np.vstack([cab, np.hstack(T)]), [cv2.IMWRITE_JPEG_QUALITY, 74])
if __name__ == "__main__":
    ent, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True); modos = json.load(open(f"{ent}/modos.json")) if os.path.exists(f"{ent}/modos.json") else {}; todo = {}
    rutas = [r for r in sorted(glob.glob(f"{ent}/*/*.jpg")) if not r.endswith("perfil.jpg")]
    with ProcessPoolExecutor(os.cpu_count() or 2) as ex:
        for ruta, r in zip(rutas, ex.map(medir, rutas, chunksize=4)):
            if r: todo.setdefault(os.path.basename(os.path.dirname(ruta)), []).append((os.path.basename(ruta)[:-4], r, ruta))
    for c, fs in todo.items(): tira(c, fs, out, modos.get(c, "obj"))
    json.dump({c: {n: {k: v for k, v in r.items() if k not in ("nitidez", "pico")} for n, r, _ in fs} for c, fs in todo.items()}, open(f"{out}/fotos.json", "w")); print(f"Cuentas {len(todo)}, fotos {sum(map(len, todo.values()))}")
