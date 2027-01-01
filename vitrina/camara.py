"""
Vitrina: mueve la cámara dentro de una foto con su mapa de profundidad (lo cercano se corre más que lo lejano).
Uso: python3 -I camara.py <activos> <plan.json> ; plan: [{"k":3,"foto":1,"n":54,"ancho":1080,"alto":1920,"z0":1.04,"z1":1.14,"pan":1,"foco":0.5}]
Deja <activos>/cam-<k>/0000.jpg … a 2/3 del tamaño, que es como se renderiza.
"""
import json, os, sys
from concurrent.futures import ThreadPoolExecutor
import cv2, numpy as np
cv2.setNumThreads(1)
def mover(act, q):
    f = cv2.imread(f"{act}/f{q['foto']}.jpg"); d = cv2.imread(f"{act}/f{q['foto']}-prof.png", 0); H, W = f.shape[:2]; n = max(2, int(q["n"])); ow, oh = round(q["ancho"] * 2 / 3), round(q["alto"] * 2 / 3)
    d = (np.full((8, 8), .45, np.float32) if d is None else d.astype(np.float32) / 255); dh, dw = d.shape; out = f"{act}/cam-{q['k']}"; os.makedirs(out, exist_ok=True)
    k = max(q["ancho"] / W, q["alto"] / H); gw, gh = ow // 3, oh // 3; X, Y = np.meshgrid((np.arange(gw) + .5) / gw, (np.arange(gh) + .5) / gh); X, Y = X.astype(np.float32), Y.astype(np.float32); pan = q.get("pan", 1)
    if ow / (q["ancho"] / (W * k)) < W * .8: f = cv2.resize(f, None, fx=max(.5, min(1, ow * 1.35 / (q["ancho"] / k))), fy=max(.5, min(1, ow * 1.35 / (q["ancho"] / k))), interpolation=cv2.INTER_AREA)
    FH, FW = f.shape[:2]
    for i in range(n):
        t = i / (n - 1); z = q["z0"] + (q["z1"] - q["z0"]) * t; vw, vh = q["ancho"] / (W * k) / z, q["alto"] / (H * k) / z; sobra = 1 - vw; rec = min(sobra, .34 * vw) * pan
        x = min(sobra, max(0, sobra * q.get("foco", .5) + rec * (t - .5))); y = min(1 - vh, max(0, (1 - vh) * q.get("focoY", .5))); a = min(.05, .062 * vw); mx = (t - .5) * a * (1 if pan >= 0 else -1); zz = -.1 * t; cx, cy = x + vw / 2, y + vh * .55
        px, py = x + X * vw, y + Y * vh; u, v = px.copy(), py.copy()
        for _ in range(9):
            h = cv2.remap(d, u * dw - .5, v * dh - .5, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) - .45; u = u + .75 * (px - mx * h - (px - cx) * zz * h - u); v = v + .75 * (py - (py - cy) * zz * h - v)
        u, v = (cv2.resize(m, (ow, oh), interpolation=cv2.INTER_CUBIC) for m in (u, v))
        cv2.imwrite(f"{out}/{i:04d}.jpg", cv2.remap(f, u.clip(0, 1) * FW - .5, v.clip(0, 1) * FH - .5, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE), [cv2.IMWRITE_JPEG_QUALITY, 88])
if __name__ == "__main__":
    act = sys.argv[1]; plan = json.load(open(sys.argv[2]))
    with ThreadPoolExecutor(os.cpu_count() or 2) as e: list(e.map(lambda q: mover(act, q), plan))
