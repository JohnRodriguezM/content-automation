"""
Vitrina: prepara las piezas de cada foto para el video y el carrusel de un cliente.
  objeto  (carro, moto, mueble): saca el producto de la foto (recorte con transparencia) + sombra, reflejo, filo de luz y versión con barrido
  espacio (cocina, sala, obra): mapa de profundidad para mover la cámara dentro de la foto + su dibujo a línea
  foto    la foto mejorada, con su mapa de profundidad
Uso: python3 -I activos.py <carpeta con spec.json y fotos> <carpeta de salida>
Los modelos (ONNX, en CPU) se buscan en $MODELOS: birefnet-lite (si está y hay memoria), isnet y midas-small.
"""
import json, os, sys
import cv2, numpy as np, onnxruntime as ort

MODELOS = os.environ.get("MODELOS", "/home/claude/modelos")
_ses = {}
def sesion(n):
    if n not in _ses:
        o = ort.SessionOptions(); o.intra_op_num_threads = os.cpu_count() or 2; o.enable_cpu_mem_arena = False
        _ses[n] = ort.InferenceSession(f"{MODELOS}/{n}.onnx", o, providers=["CPUExecutionProvider"])
    return _ses[n]
MEDIA, DESV = np.array([.485, .456, .406], np.float32), np.array([.229, .224, .225], np.float32)

def mascara(img):
    h, w = img.shape[:2]; rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB); x = cv2.resize(rgb, (1024, 1024), interpolation=cv2.INTER_AREA).astype(np.float32)
    grande = os.environ.get("RECORTE", "birefnet") == "birefnet" and os.path.exists(f"{MODELOS}/birefnet-lite.onnx")
    if grande:
        s = sesion("birefnet-lite"); y = s.run(None, {s.get_inputs()[0].name: ((x / 255 - MEDIA) / DESV).transpose(2, 0, 1)[None].astype(np.float32)})[-1]; y = 1 / (1 + np.exp(-np.squeeze(y)))
    else:
        s = sesion("isnet"); y = np.squeeze(s.run(None, {s.get_inputs()[0].name: (x / max(x.max(), 1e-6) - 0.5).transpose(2, 0, 1)[None].astype(np.float32)})[0]); y = (y - y.min()) / (y.max() - y.min() + 1e-6)
    m = cv2.resize(y.astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC).clip(0, 1)
    m = ((m - .12) / .76).clip(0, 1)
    # Solo el producto: la mancha más grande y las que le quedan cerca en tamaño (fuera letreros y personas sueltas del fondo)
    b = (m > .5).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(b, 8)
    if n > 2:
        a = st[1:, cv2.CC_STAT_AREA]; ok = np.zeros(n, bool); ok[1:] = a > a.max() * .06
        m = m * cv2.dilate(ok[lab].astype(np.uint8), np.ones((9, 9), np.uint8))
    return m

def profundidad(img):
    """0 lejos .. 1 cerca"""
    h, w = img.shape[:2]; s = sesion("midas-small"); i = s.get_inputs()[0]
    x = ((cv2.resize(cv2.cvtColor(img, cv2.COLOR_BGR2RGB), (256, 256), interpolation=cv2.INTER_AREA).astype(np.float32) / 255 - MEDIA) / DESV).astype(np.float32)
    y = np.squeeze(s.run(None, {i.name: x.transpose(2, 0, 1)[None] if i.shape[1] in (3, "3") else x[None]})[0]); lo, hi = np.percentile(y, 1), np.percentile(y, 99)
    d = cv2.resize(((y - lo) / (hi - lo + 1e-6)).clip(0, 1).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC).clip(0, 1)
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255  # los bordes de la profundidad siguen los de la foto
    return guiado(g, d, max(8, w // 60), 1e-3).clip(0, 1)
def guiado(I, p, r, eps):
    c = lambda x: cv2.boxFilter(x, -1, (2 * r + 1, 2 * r + 1)); mI, mp = c(I), c(p); a = (c(I * p) - mI * mp) / (c(I * I) - mI * mI + eps); b = mp - a * mI
    return c(a) * I + c(b)

def mejorar(img, f=1.0):
    """Foto de celular → foto de catálogo: luz pareja, contraste suave, color más vivo y nitidez"""
    x = img.astype(np.float32) / 255; lo, hi = np.percentile(x, .6), np.percentile(x, 99.4); x = ((x - lo * .8) / max(hi - lo * .8, .2)).clip(0, 1)
    lab = cv2.cvtColor((x * 255).astype(np.uint8), cv2.COLOR_BGR2LAB); L = cv2.createCLAHE(1.4, (8, 8)).apply(lab[..., 0]); lab[..., 0] = cv2.addWeighted(lab[..., 0], 1 - .55 * f, L, .55 * f, 0)
    y = cv2.cvtColor(lab, cv2.COLOR_LAB2BGR).astype(np.float32) / 255; y = y + (y - y * y) * (y - .5) * .5 * f
    hsv = cv2.cvtColor(y.clip(0, 1), cv2.COLOR_BGR2HSV); s = hsv[..., 1]; hsv[..., 1] = (s * (1 + .16 * f * (1 - s))).clip(0, 1); y = cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR)
    y = y + (y - cv2.GaussianBlur(y, (0, 0), 1.6)) * .55 * f
    return (y.clip(0, 1) * 255).astype(np.uint8)

def webp(ruta, img, q=88): cv2.imwrite(ruta, img, [cv2.IMWRITE_WEBP_QUALITY, q])
def rgba(bgr, a): return np.dstack([bgr, (a.clip(0, 1) * 255).astype(np.uint8)])

def objeto(img, n, out, borra=()):
    h, w = img.shape[:2]; m = mascara(img)
    for x0, y0, x1, y1 in borra: m[int(h * y0 / 100):int(h * y1 / 100), int(w * x0 / 100):int(w * x1 / 100)] = 0  # logos o letreros pegados al producto
    ys, xs = np.where(m > .35)
    if len(xs) < .03 * h * w: return None
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    # Color de los bordes limpio: el contorno toma el color de adentro para que no quede halo del fondo
    dentro = (m > .92).astype(np.uint8); k = 9
    pes = cv2.GaussianBlur(dentro.astype(np.float32), (0, 0), k); col = cv2.GaussianBlur(img.astype(np.float32) * dentro[..., None], (0, 0), k) / np.maximum(pes, 1e-3)[..., None]
    borde = ((m < .98) & (pes > 1e-3)).astype(np.float32); borde = cv2.GaussianBlur(borde, (0, 0), 1.2)[..., None]; c = (img * (1 - borde) + col * borde).clip(0, 255).astype(np.uint8)
    p = 6; X0, X1, Y0, Y1 = max(0, x0 - p), min(w, x1 + p), max(0, y0 - p), min(h, y1 + p)
    S, A = c[Y0:Y1, X0:X1], m[Y0:Y1, X0:X1]; sh, sw = A.shape; e = 1500 / max(sh, sw)
    if e > 1: S = cv2.resize(S, None, fx=min(e, 1.6), fy=min(e, 1.6), interpolation=cv2.INTER_LANCZOS4); A = cv2.resize(A, (S.shape[1], S.shape[0]), interpolation=cv2.INTER_CUBIC).clip(0, 1); sh, sw = A.shape
    # Luz de estudio: más clara arriba, más oscura abajo
    g = np.linspace(1.10, .84, sh, dtype=np.float32)[:, None, None]; S = (S.astype(np.float32) * g).clip(0, 255).astype(np.uint8)
    webp(f"{out}/{n}-sujeto.webp", rgba(S, A), 90)
    original = cv2.imread(f"{out}/{n}-original.jpg"); webp(f"{out}/{n}-hueco.webp", rgba(original, 1 - cv2.GaussianBlur(m, (0, 0), 1.2)), 70)
    # Barrido horizontal para los pases rápidos
    kx = max(31, int(sw * .09) | 1); pm = cv2.blur((S.astype(np.float32) * A[..., None]), (kx, 1)); am = cv2.blur(A, (kx, 1))
    webp(f"{out}/{n}-barrido.webp", rgba((pm / np.maximum(am, 1e-3)[..., None]).clip(0, 255).astype(np.uint8), am), 70)
    # Filo de luz: por dentro del contorno, del lado de arriba y de los costados
    f = max(3, sw / 260); dx = np.roll(A, int(f * 1.6), 1); dy = np.roll(A, int(f * 1.6), 0); fi = (A * (1 - np.minimum(dx, dy))); fd = A * (1 - np.roll(A, -int(f * 1.6), 1))
    filo = cv2.GaussianBlur(np.maximum(fi, fd * .9), (0, 0), f * .8) * A; webp(f"{out}/{n}-filo.webp", rgba(np.full((sh, sw, 3), 255, np.uint8), filo * 1.5), 70)
    # Reflejo en el piso y sombra de contacto
    R = S[::-1][: int(sh * .42)]; RA = A[::-1][: int(sh * .42)]; gr = np.linspace(1, 0, len(R), dtype=np.float32)[:, None] ** 1.5
    RB = cv2.GaussianBlur(R, (0, 0), max(1.5, sw / 420)); webp(f"{out}/{n}-reflejo.webp", rgba(RB, cv2.GaussianBlur(RA, (0, 0), 2) * gr), 70)
    pw = int(sw * 1.3); ph = int(sh * .34); z = np.zeros((ph, pw), np.float32); col_b = (A > .5); bajo = np.where(col_b.any(0), sh - 1 - np.argmax(col_b[::-1], 0), -1)
    ox = (pw - sw) // 2; base = int(ph * .45)
    for i in range(sw):
        if bajo[i] < 0: continue
        sube = (sh - 1 - bajo[i]) / sh; fz = max(0, 1 - sube * 2.4); yy = base - int(sube * sh * .28); cv2.line(z, (ox + i, max(0, yy - int(ph * .06))), (ox + i, min(ph - 1, yy + int(ph * .05))), float(fz), 1)
    so = cv2.GaussianBlur(z, (0, 0), ph * .05) * .95 + cv2.GaussianBlur(z, (0, 0), ph * .16) * .9; webp(f"{out}/{n}-sombra.webp", rgba(np.zeros((ph, pw, 3), np.uint8), so.clip(0, .95)), 70)
    return {"w": int(sw), "h": int(sh), "caja": [round(X0 / w, 4), round(Y0 / h, 4), round((X1 - X0) / w, 4), round((Y1 - Y0) / h, 4)],
            "cortado": {"izq": bool(x0 <= w * .012), "der": bool(x1 >= w * .988), "aba": bool(y1 >= h * .988), "arr": bool(y0 <= h * .012)}}

def limpiar(img, zonas):
    """Borra letreros puestos encima de la foto (zonas x0,y0,x1,y1 en %). Casi siempre la letra es blanca; si no, la encuentra por contraste con lo que la rodea. Rellena con el fondo"""
    for z in zonas:
        if len(z) > 4 and z[4] == 2: img = ramas(img, z)
    zonas = [z for z in zonas if not (len(z) > 4 and z[4] == 2)]
    if not zonas: return img
    h, w = img.shape[:2]; g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY); k = min(255, max(31, int(min(h, w) * .07) | 1)); med = cv2.medianBlur(g, k).astype(np.float32); g = g.astype(np.float32); blanco = (img.min(2) > 212) & (g - med > 10); puro = img.min(2) > 242; m = np.zeros((h, w), np.uint8)
    for x0, y0, x1, y1 in (z[:4] for z in zonas):
        a, b, c, d = int(h * y0 / 100), int(h * y1 / 100), int(w * x0 / 100), int(w * x1 / 100); z = blanco[a:b, c:d] | (puro[a:b, c:d] if puro[a:b, c:d].mean() < .2 else False); m[a:b, c:d] = (z if z.mean() > .004 else np.abs(g - med)[a:b, c:d] > 16).astype(np.uint8) * 255
    r = max(3, int(w / 210)); m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))); out = cv2.inpaint(img, m, max(4, r), cv2.INPAINT_TELEA)
    for x0, y0, x1, y1, fijo in ((*z[:4], len(z) > 4 and z[4]) for z in zonas):   # sobre cielo o pared lisa la letra suele traer sombra: ahí se rehace la zona entera a partir de sus bordes
        a, b, c, d = max(1, int(h * y0 / 100)), min(h - 1, int(h * y1 / 100)), max(1, int(w * x0 / 100)), min(w - 1, int(w * x1 / 100)); an = max(6, w // 90); R = np.zeros((h, w), bool); R[max(0, a - an):b + an, max(0, c - an):d + an] = True; R[a:b, c:d] = False
        if not fijo and np.abs(g - cv2.GaussianBlur(g, (0, 0), 4))[R].mean() > 1.6: continue   # con un quinto valor (1) se rehace siempre
        t = img[a - 1:b + 1, c - 1:d + 1].astype(np.float32); H, W = t.shape[:2]; k = min(1.0, 160 / max(H, W)); borde = np.ones((H, W), np.uint8); borde[1:-1, 1:-1] = 0; s = cv2.resize(cv2.GaussianBlur(t, (0, 0), 3), (max(8, int(W * k)), max(8, int(H * k))), interpolation=cv2.INTER_AREA); u = s.copy(); li, ld, la, lb = x0 <= .5, x1 >= 99.5, y0 <= .5, y1 >= 99.5; u[1:-1, 1:-1] = np.concatenate([x for x, q in ((s[0], la), (s[-1], lb), (s[:, 0], li), (s[:, -1], ld)) if not q] or [s[0]]).mean(0)
        for _ in range(4000):
            if li: u[:, 0] = u[:, 1]   # el lado que toca el borde de la foto no sirve de referencia
            if ld: u[:, -1] = u[:, -2]
            if la: u[0] = u[1]
            if lb: u[-1] = u[-2]
            u[1:-1, 1:-1] = (u[:-2, 1:-1] + u[2:, 1:-1] + u[1:-1, :-2] + u[1:-1, 2:]) / 4
        u = cv2.resize(u, (W, H), interpolation=cv2.INTER_CUBIC); q = np.zeros((H, W), np.float32); f = max(3, min(H, W) // (26 if fijo else 14)); q[0 if la else f:H if lb else -f, 0 if li else f:W if ld else -f] = 1; q = cv2.GaussianBlur(q, (0, 0), f / 2)[..., None]; u += np.random.default_rng(7).normal(0, .9, (H, W, 1)); out[a - 1:b + 1, c - 1:d + 1] = (t * (1 - q) + u * q).clip(0, 255).astype(np.uint8)
    return out

def ramas(img, z):
    """Quita hojas o ramas oscuras que tapan el producto (zona en %): rellena con lo de alrededor y le devuelve el grano de la tela"""
    h, w = img.shape[:2]; a, b, c, d = (int(v) for v in (h * z[1] / 100, h * z[3] / 100, w * z[0] / 100, w * z[2] / 100)); t = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)[a:b, c:d]; m = np.zeros((h, w), np.uint8); m[a:b, c:d] = (t < np.percentile(t, 70) - 26).astype(np.uint8) * 255
    r = max(2, w // 330); m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))); out = cv2.inpaint(img, m, max(4, w // 200), cv2.INPAINT_TELEA); f = img.astype(np.float32); grano = (f - cv2.GaussianBlur(f, (0, 0), 3))[a:b, d:min(w, 2 * d - c)][:, ::-1]; n = grano.shape[1]
    q = cv2.GaussianBlur((m[a:b, c:d] > 0).astype(np.float32), (0, 0), 1.2)[:, :n, None]; out[a:b, c:c + n] = (out[a:b, c:c + n].astype(np.float32) + grano * q).clip(0, 255).astype(np.uint8); return out

def planos(img, n, out):
    """Mapa de profundidad suave (claro = cerca), para que la cámara se mueva dentro de la foto"""
    h, w = img.shape[:2]; k = 640 / max(h, w); d = cv2.resize(profundidad(img), None, fx=k, fy=k, interpolation=cv2.INTER_AREA); d = cv2.dilate(d, np.ones((3, 3), np.uint8))
    cv2.imwrite(f"{out}/{n}-prof.png", (cv2.GaussianBlur(d, (0, 0), 2.2).clip(0, 1) * 255).astype(np.uint8))

def dibujo(img, n, out):
    """La foto como dibujo a línea (plano), en blanco con transparencia"""
    h, w = img.shape[:2]; g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY); g = cv2.bilateralFilter(g, 9, 42, 9); g = g.astype(np.float32) / 255
    s = max(1.0, w / 1300); a = cv2.GaussianBlur(g, (0, 0), 1.0 * s); b = cv2.GaussianBlur(g, (0, 0), 1.0 * s * 1.9); l = np.abs(a - b); l = (l / (np.percentile(l, 98.2) + 1e-6)).clip(0, 1); l = ((l - .17) / .55).clip(0, 1)
    c = cv2.Canny((g * 255).astype(np.uint8), 40, 120).astype(np.float32) / 255; l = np.maximum(l * .85, cv2.GaussianBlur(c, (0, 0), .8 * s) * 1.15)
    webp(f"{out}/{n}-plano.webp", rgba(np.full((h, w, 3), 255, np.uint8), l), 78)

def main(ent, out):
    os.makedirs(out, exist_ok=True); sp = json.load(open(f"{ent}/spec.json", encoding="utf8")); res = []
    for i, f in enumerate(sp["fotos"]):
        f = {"archivo": f} if isinstance(f, str) else f; img = cv2.imread(f"{ent}/{f['archivo']}"); n = f"f{i}"
        if img is None: raise SystemExit(f"no se pudo leer la foto {i + 1}")
        if f.get("limpia"): img = limpiar(img, f["limpia"])
        if f.get("recorte"): a, b, c, d = f["recorte"]; h, w = img.shape[:2]; img = img[int(h * a / 100):int(h * (100 - b) / 100), int(w * c / 100):int(w * (100 - d) / 100)]
        h, w = img.shape[:2]; k = 1440 / w if w < 1440 else min(1, 1800 / max(h, w)); img = cv2.resize(img, None, fx=min(k, 2), fy=min(k, 2), interpolation=cv2.INTER_LANCZOS4 if k > 1 else cv2.INTER_AREA)
        h, w = img.shape[:2]; cv2.imwrite(f"{out}/{n}-original.jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 88]); me = mejorar(img, f.get("mejora", 1)); cv2.imwrite(f"{out}/{n}.jpg", me, [cv2.IMWRITE_JPEG_QUALITY, 90])
        r = {"w": w, "h": h, "modo": f.get("modo", "foto")}
        if r["modo"] == "objeto":
            o = objeto(me, n, out, f.get("borra", ()))
            if o: r["sujeto"] = o
            else: r["modo"] = "foto"
        if r["modo"] != "objeto" or f.get("planos"): planos(me, n, out); r["prof"] = True
        if r["modo"] == "espacio": dibujo(me, n, out); r["plano"] = True
        res.append(r); print(f"foto {i + 1}: {r['modo']}")
    json.dump({"fotos": res}, open(f"{out}/activos.json", "w"))
if __name__ == "__main__": main(sys.argv[1], sys.argv[2])
