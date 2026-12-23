"""
Tablero de paletas (como los de los aeropuertos): las letras y los números giran hasta formar el dato. Sirve para años, cifras y nombres.
p.lineas: ["1949"] o ["$14,5", "BILLONES"] (máx. 3 líneas, 9 caracteres c/u); p.lineas2 y p.t2: en el segundo t2 vuelve a girar y forma otro dato; p.paso = segundos por paleta (0.055 = rápido); p.color de las letras: "blanco" | "amarillo".
"""
import bpy, math, random, numpy as np
from PIL import Image, ImageDraw
import mat as M, base, sets, piezas as Z, placa
from toma import Toma, suave, mix, pulso, lim
DUR = 4.5
LENTE = dict(resplandor=0.35, umbral=1.0, tam=0.5, dispersion=0.012)
CAR = " 0123456789ABCDEFGHIJKLMNÑOPQRSTUVWXYZ$.,%+-/¿?ÁÉÍÓÚ"
W, H, G = 0.100, 0.156, 0.0028
def atlas(col):
    n = 8; T = 256; im = Image.new("RGB", (n * T, n * T), (9, 9, 10)); d = ImageDraw.Draw(im); fo = placa.fuente(196, "anton")
    for i, c in enumerate(CAR): b = d.textbbox((0, 0), c, font=fo); x, y = (i % n) * T, (i // n) * T; d.text((x + T / 2 - (b[0] + b[2]) / 2, y + (-2 if c not in "ÁÉÍÓÚÑ" else 6) - 22), c, font=fo, fill=col)
    a = np.ones((n * T, n * T, 4), np.float32); a[..., :3] = np.flipud(np.asarray(im, np.float32) / 255); q = bpy.data.images.new("letras", n * T, n * T); q.pixels.foreach_set(a.ravel()); q.update(); q.pack(); return q
def arma(p):
    T = Toma(); rn = random.Random(3); lin = [str(l).upper() for l in p.get("lineas", ["1949"])][:3]; col = (236, 232, 220) if p.get("color", "blanco") == "blanco" else (250, 196, 30); lin2 = [str(l).upper() for l in p.get("lineas2", [])][:len(lin)]; lin2 += [""] * (len(lin) - len(lin2)) if lin2 else []; t2 = float(p.get("t2", 99)); nc = max(max(len(l) for l in lin + lin2), 4); im = atlas(col)
    m, n, b, _ = M.nuevo("paleta"); co = n("ShaderNodeTexCoord"); tx = n("ShaderNodeTexImage", {"Vector": co.outputs["UV"]}, image=im).outputs[0]; pol = n.rango(n.ruido(co.outputs["Object"], 70, 5, 0.7), 0.48, 0.8, 0, 0.10); n.pon(b, "Base Color", n.mezcla(pol, tx, (0.20, 0.19, 0.18))); n.pon(b, "Roughness", n.m("ADD", 0.42, n.m("MULTIPLY", n.ruido(co.outputs["Object"], 40, 3), 0.2))); n.pon(b, "Specular IOR Level", 0.4)
    ng = sets.acero_pintado("caja_t", (0.012, 0.012, 0.013), 0.36); al = M.aluminio("eje", "X", (0.6, 0.6, 0.62), 0.28, 0.4); mt = dict(p=m, n=ng, a=al)
    def uv(i, mitad): x, y = i % 8, 7 - i // 8; m0 = 0.14; x0, x1 = x + m0, x + 1 - m0; y0, y1 = y, y + 1; ym = (y0 + y1) / 2; return (x0 / 8, (ym if mitad else y0) / 8, x1 / 8, (y1 if mitad else ym) / 8)
    alto = {}; bajo = {}; hoja = {}
    h2 = H / 2 - G / 2
    for i in range(len(CAR)):
        alto[i] = Z.Junta(mt).foto((0, 0, G / 2 + h2 / 2), (W, h2), "p", uv(i, True)).malla(f"al{i}"); bajo[i] = Z.Junta(mt).foto((0, 0, -G / 2 - h2 / 2), (W, h2), "p", uv(i, False)).malla(f"ba{i}")
        for k in range(1): pass
    def mover(i, k):  # la paleta que cae: adelante la mitad de arriba de i, atrás la mitad de abajo de k (de cabeza)
        if (i, k) not in hoja: hoja[(i, k)] = Z.Junta(mt).foto((0, -0.0006, G / 2 + h2 / 2), (W, h2), "p", uv(i, True)).foto((0, 0.0006, G / 2 + h2 / 2), (W, h2), "p", (uv(k, False)[2], uv(k, False)[3], uv(k, False)[0], uv(k, False)[1])[0:4] if False else uv(k, False), (math.pi, 0, 0)).malla(f"ho{i}-{k}")
        return hoja[(i, k)]
    filas = [""] + lin + [""]; filas2 = [""] + (lin2 or lin) + [""]; nf = len(filas); PX, PZ = W + 0.014, H + 0.030; z0 = 1.3; cel = []
    j = Z.Junta(mt); AN = (nc + 2) * PX
    for f in range(nf):
        z = z0 + ((nf - 1) / 2 - f) * PZ
        j.caja((0, 0.030, z), (AN, 0.050, H + 0.004), "n", 0.001); j.caja((0, -0.006, z + PZ / 2), (AN + 0.02, 0.024, PZ - H - 0.004), "n", 0.003)
        t = filas[f]; ini = (nc + 2 - len(t)) // 2; u_ = filas2[f]; ini2 = (nc + 2 - len(u_)) // 2
        for c in range(nc + 2):
            x = (c - (nc + 1) / 2) * PX; ch = t[c - ini] if 0 <= c - ini < len(t) else " "; ch2 = (u_[c - ini2] if 0 <= c - ini2 < len(u_) else " ") if lin2 else ch; dest, dest2 = max(0, CAR.find(ch)), max(0, CAR.find(ch2)); j.caja((x + PX / 2, -0.006, z), (PX - W - 0.003, 0.024, H + 0.03), "n", 0.002); [j.cil((x + s * (W / 2 + 0.0008), -0.0045, z), 0.0036, 0.006, "a", "X", 16, 0.0006) for s in (-1, 1)]
            if ch == " " and ch2 == " ": Z.copia("a0", alto[0], (x, 0.0005, z)); Z.copia("b0", bajo[0], (x, 0.0005, z)); continue
            sec = ([rn.randrange(1, 37) for _ in range(5 + 2 * (c - ini) + rn.randrange(2))] if ch != " " else []) + [dest]; sec2 = [dest] + [rn.randrange(1, 37) for _ in range(3 + abs(c - ini2) + rn.randrange(2))] + [dest2]; q = [Z.copia(k_, me, (x, y, z)) for k_, me, y in (("a", alto[0], 0.0008), ("b", bajo[0], 0.0008), ("h", mover(0, 0), -0.0012))]; cel.append((q, [0] + sec, (0.25 if "paso" not in p else 0.08) + 0.05 * (c - ini) + 0.10 * f, sec2, t2 + 0.03 * max(0, c - ini2) + 0.06 * f)); T.mov.append(q[2])
    j.caja((0, -0.006, z0 - nf * PZ / 2), (AN + 0.02, 0.024, PZ - H - 0.004), "n", 0.003); [j.caja((s * (AN / 2 + 0.03), 0.010, z0), (0.05, 0.10, nf * PZ + 0.10), "n", 0.006) for s in (-1, 1)]; [j.caja((0, 0.010, z0 + s * (nf * PZ / 2 + 0.03)), (AN + 0.11, 0.10, 0.05), "n", 0.006) for s in (-1, 1)]; j.objeto("tablero")
    sets.plano("pared", (0, 0.35, 1.3), (9, 6), sets.concreto("muro", (0.05, 0.05, 0.055), 0.5), (math.pi / 2, 0, 0)); sets.plano("piso", (0, -2, 0), (12, 9), sets.concreto("piso", (0.03, 0.03, 0.033), 0.12))
    an = AN * 0.5; M.luz("clave", (-0.9, -1.5, z0 + 1.2), (0, 0, z0), 62, (0.45, 0.45), M.temp(4000)); M.luz("rasante", (an + 0.7, -0.25, z0 + 0.4), (0, 0, z0), 26, (0.10, 0.9), (0.30, 0.58, 1.0)); M.luz("rasante2", (-an - 0.7, -0.20, z0 - 0.3), (0, 0, z0), 18, (0.10, 0.9), (1.0, 0.50, 0.20))
    d = max(1.05, (nc + 1.1) * PX * 2.52); cam = base.camara((0, -1.4, 1.3), (0, 0, 1.3), 50, 2.8); mv = T.camara(cam, [(0, (0.32 * d, -d * 1.06, z0 - 0.26 * d), (0.02, 0, z0 - 0.03), (0, 0, z0), 50), (1, (0.06 * d, -d * 0.96, z0 - 0.08 * d), (0, 0, z0 - 0.01), (0, 0, z0), 50)], DUR, temblor=0.0018)
    PAS = float(p.get("paso", 0.085))  # segundos por paleta
    def estado(sec, t0, t):
        k = (t - t0) / PAS; i = int(math.floor(k)); u = k - i
        if k < 0: return 0, 0, 0.0
        if i >= len(sec) - 1: return len(sec) - 1, len(sec) - 1, 0.0
        return i, i + 1, u
    def anima(t):
        mv(t)
        for q, sec, t0, sec2, tb in cel: i, k, u = estado(sec, t0, t) if t < tb else estado(sec2, tb, t); q[2].rotation_euler = (math.pi * lim(u) ** 1.6, 0, 0)
    def vivo(t):
        for q, sec, t0, sec2, tb in cel:
            if t >= tb: sec, t0 = sec2, tb
            i, k, u = estado(sec, t0, t); q[0].data = alto[sec[k]]; q[1].data = bajo[sec[i]]; q[2].data = mover(sec[i], sec[k]) if i != k else alto[sec[k]]
    T.anima = anima; T.vivo = vivo
    return T
