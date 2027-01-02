"""
Vitrina: vista grande de las fotos escogidas, ya recortadas y limpias, para decidir antes de producir.
Uso: python3 ver.py <lista.txt> <carpeta con fotos/<cuenta>/…> <salida> ; cada línea: cuenta/COD-n[|arriba,abajo,izq,der][~x0,y0,x1,y1…] (todo en %)
Deja hojas v-1.jpg, v-2.jpg… de dos filas
"""
import os, re, sys
import cv2, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lista, ent, out = sys.argv[1:4]; os.makedirs(out, exist_ok=True); ALTO, ANCHO = 560, 1560
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "activos.py"), encoding="utf8").read(); ns = {"cv2": cv2, "np": np}; exec(src[src.index("def limpiar("):src.index("def planos(")], ns)
filas, fila, w = [], [], 0
def cerrar():
    global fila, w
    if fila: f = np.hstack(fila); filas.append(np.hstack([f, np.full((f.shape[0], max(0, ANCHO - f.shape[1]), 3), 235, np.uint8)])[:, :ANCHO])
    fila, w = [], 0
for l in (x.strip() for x in open(lista, encoding="utf8")):
    m = re.match(r"^([\w.]+)/([\w-]+-\d+)(?:\|([\d.,]+))?(?:~([\d.,*#]+))?$", l)
    if not m: continue
    im = cv2.imread(f"{ent}/{m[1]}/{m[2]}.jpg")
    if im is None: im = np.full((400, 300, 3), 120, np.uint8)
    H0, W0 = im.shape[:2]
    if m[4]: im = ns["limpiar"](im, [[float(x) for x in z[:4]] + [2 if z[4] == "#" else 1] * bool(z[4]) for z in re.findall(r"([\d.]+),([\d.]+),([\d.]+),([\d.]+)([*#]?)", m[4])])   # con * la zona se rehace siempre
    if m[3]: a, b, c, d = (float(x) for x in m[3].split(",")); h, q = im.shape[:2]; im = im[int(h * a / 100):int(h * (100 - b) / 100), int(q * c / 100):int(q * (100 - d) / 100)]
    k = ALTO / im.shape[0]; im = cv2.resize(im, (min(900, max(90, int(im.shape[1] * k))), ALTO), interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC)
    for t in range(1, 10): cv2.line(im, (0, ALTO * t // 10), (8, ALTO * t // 10), (0, 0, 255), 2); cv2.line(im, (im.shape[1] * t // 10, 0), (im.shape[1] * t // 10, 8), (0, 0, 255), 2)   # marcas de 10 % para medir recortes
    cab = np.full((22, im.shape[1], 3), 30, np.uint8); cv2.putText(cab, f"{m[1][:14]} {m[2][-8:]} {W0}x{H0}", (4, 16), cv2.FONT_HERSHEY_SIMPLEX, .45, (255, 255, 255), 1, cv2.LINE_AA); z = np.hstack([np.vstack([cab, im]), np.full((ALTO + 22, 6, 3), 255, np.uint8)])
    if w + z.shape[1] > ANCHO: cerrar()
    fila.append(z); w += z.shape[1]
cerrar(); n = 0
for i in range(0, len(filas), 3): n += 1; cv2.imwrite(f"{out}/v-{n}.jpg", np.vstack(filas[i:i + 3]), [cv2.IMWRITE_JPEG_QUALITY, 80])
print(f"Hojas {n}")
