"""
Comparación con monedas de verdad: caen y arman una torre por cada cifra; la altura es proporcional al valor. Moneda genérica, no copia ninguna real.
p.valores: [14.5, 4.4] (2 a 4). p.cae: true = la última torre se derrumba (pérdidas).
"""
import bpy, math, random, numpy as np
from PIL import Image, ImageDraw
from mathutils import Vector
import mat as M, base, sets, piezas as Z, placa
from toma import Toma, suave, mix, pulso, lim
DUR = 5.0
LENTE = dict(resplandor=0.45, umbral=1.0, tam=0.55, dispersion=0.012)
R, E = 0.0130, 0.0023
def moneda():
    N = 1024; im = Image.new("L", (N, N), 0); d = ImageDraw.Draw(im); c = N / 2; f = placa.fuente(470, "anton"); b = d.textbbox((0, 0), "$", font=f); d.text((c - (b[0] + b[2]) / 2, c - (b[1] + b[3]) / 2), "$", font=f, fill=255)
    for k in range(60): a = k * math.pi / 30; q = 0.445 * N; d.ellipse([c + q * math.cos(a) - 9, c + q * math.sin(a) - 9, c + q * math.cos(a) + 9, c + q * math.sin(a) + 9], fill=230)
    for k in range(24): a = k * math.pi / 12; d.line([(c + 0.375 * N * math.cos(a), c + 0.375 * N * math.sin(a)), (c + 0.415 * N * math.cos(a), c + 0.415 * N * math.sin(a))], fill=200, width=12)
    a = np.ones((N, N, 4), np.float32); a[..., :3] = np.flipud(np.asarray(im, np.float32) / 255)[..., None]; i = bpy.data.images.new("relieve", N, N); i.colorspace_settings.name = "Non-Color"; i.pixels.foreach_set(a.ravel()); i.update(); i.pack()
    m, n, b, _ = M.nuevo("moneda"); co = n("ShaderNodeTexCoord").outputs["Object"]; P = n("ShaderNodeSeparateXYZ", {"Vector": co}); rr = n.m("SQRT", n.m("ADD", n.m("MULTIPLY", P.outputs[0], P.outputs[0]), n.m("MULTIPLY", P.outputs[1], P.outputs[1]))); oi = n("ShaderNodeObjectInfo").outputs["Random"]
    uv = n.v("ADD", n.v("SCALE", co, esc=1 / (2 * R)), (0.5, 0.5, 0)); h = n("ShaderNodeSeparateColor", {"Color": n("ShaderNodeTexImage", {"Vector": uv}, image=i, extension="CLIP").outputs[0]}).outputs[0]; anillo = n.rango(rr, R * 0.655, R * 0.665); us = n.rango(n.ruido(n.v("ADD", co, n.v("SCALE", (1, 1, 1), esc=oi)), 380, 6, 0.7), 0.46, 0.70); at = n.m("ARCTAN2", P.outputs[1], P.outputs[0]); est = n.m("MULTIPLY", n.m("GREATER_THAN", rr, R * 0.985), n.m("SINE", n.m("MULTIPLY", at, 120)))
    n.pon(b, "Metallic", 1.0); c = n.mezcla(anillo, (0.62, 0.61, 0.58), (0.86, 0.60, 0.22)); n.pon(b, "Base Color", n.mezcla(n.m("MULTIPLY", us, 0.55), c, n.v("SCALE", c, esc=0.35))); n.pon(b, "Roughness", n.m("ADD", 0.17, n.m("MULTIPLY", us, 0.24)))
    al = n.m("ADD", n.m("MULTIPLY", h, 1.0), n.m("ADD", n.m("MULTIPLY", est, 0.5), n.m("MULTIPLY", n.rango(n.m("ABSOLUTE", n.m("SUBTRACT", rr, R * 0.66)), 0.0002, 0.0), -0.5))); n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.8, "Distance": 0.0004, "Height": al}).outputs[0])
    j = Z.Junta(dict(m=m)); e = E / 2; j.torno((0, 0, 0), [(0, -e * .80), (R * .905, -e * .80), (R * .925, -e), (R * .975, -e), (R, -e * .82), (R, e * .82), (R * .975, e), (R * .925, e), (R * .905, e * .80), (0, e * .80)], "m", 72); return j.malla("moneda")
def arma(p):
    T = Toma(); rn = random.Random(9); val = [max(0.0, float(v)) for v in p.get("valores", [14.5, 4.4])][:4]; mx = max(val); MAXN = 34; nn = [max(1, round(MAXN * v / mx)) for v in val]; me = moneda(); n = len(val); SX = 0.046 if n < 3 else 0.036
    md, k, b, _ = M.nuevo("madera"); co = k("ShaderNodeNewGeometry").outputs["Position"]; v = k("ShaderNodeTexNoise", {"Vector": k("ShaderNodeMapping", {"Vector": co, "Scale": (90, 5, 1)}).outputs[0], "Scale": 1.0, "Detail": 7.0, "Roughness": 0.65, "Distortion": 0.6}).outputs[0]; k.pon(b, "Base Color", k.mezcla(k.rango(v, 0.3, 0.72), (0.012, 0.007, 0.005), (0.060, 0.030, 0.016))); k.pon(b, "Roughness", k.m("ADD", 0.22, k.m("MULTIPLY", v, 0.16))); k.pon(b, "Coat Weight", 0.35); k.pon(b, "Coat Roughness", 0.10); k.pon(b, "Normal", k("ShaderNodeBump", {"Strength": 0.12, "Distance": 0.0006, "Height": v}).outputs[0])
    sets.plano("mesa", (0, 0.3, 0), (2.4, 2.4), md); cae = p.get("cae"); ob = []
    for i, q in enumerate(nn):
        x = (i - (n - 1) / 2) * SX * 1.15
        for h in range(q):
            o = Z.copia("m", me, (x + rn.gauss(0, .00045), rn.gauss(0, .00045), E * (h + 0.5) + 0.0001), (0, 0, rn.uniform(0, 6.28))); ob.append((o, Vector(o.location), i, h, 0.25 + 1.9 * h / MAXN + 0.04 * i, rn.uniform(-9, 9), Vector((rn.gauss(0.10 if i == n - 1 else 0, .10), rn.gauss(-.06, .08), 0)), rn.uniform(.6, 1)))
    T.mov += [o[0] for o in ob]
    for _ in range(46):  # regadas alrededor
        a, d = rn.uniform(0, 6.28), rn.uniform(0.055, 0.26); x, y = d * math.cos(a), d * math.sin(a) * 0.9 + 0.05
        if abs(x) < SX * n * 0.62 and -0.03 < y < 0.03: continue
        Z.copia("s", me, (x, y, E / 2 + (rn.random() < .22) * E), (rn.uniform(-.02, .02), rn.uniform(-.02, .02), rn.uniform(0, 6.28)))
    al = nn and max(nn) * E; M.luz("clave", (-0.28, -0.22, 0.34), (0, 0, 0.03), 1.5, (0.10, 0.16), M.temp(3300)); M.luz("contra", (0.26, 0.34, 0.20), (0, 0, 0.04), 2.2, (0.05, 0.26), (0.35, 0.62, 1.0)); M.luz("contra2", (-0.24, 0.30, 0.12), (0, 0, 0.03), 1.3, (0.05, 0.22), (1.0, 0.55, 0.22)); M.luz("alto", (0.05, -0.10, 0.46), (0, 0, 0), 0.5, (0.2, 0.2), (1, 0.95, 0.9))
    for x, y, c in ((-0.32, 0.9, (1.0, 0.55, 0.2)), (-0.10, 1.05, (0.4, 0.6, 1.0)), (0.16, 0.95, (1.0, 0.6, 0.25)), (0.36, 1.1, (0.35, 0.6, 1.0)), (0.02, 1.25, (1.0, 0.7, 0.4))): sets.caja("bk", (x, y, 0.16 + 0.05 * math.sin(x * 9)), (0.018, 0.004, 0.018), M.emisor("bk", c, 14.0, lampara=False), 0.004)
    cam = base.camara((0, -0.3, 0.05), (0, 0, 0.04), 70, 5.6); D = 0.205 + 0.030 * (n - 2); mv = T.camara(cam, [(0, (0.055, -D * 1.10, 0.020), (0, 0, al * 0.40), (0, -R, al * 0.4), 48), (1, (-0.030, -D * 1.02, 0.062), (0, 0, al * 0.47), (0, -R, al * 0.5), 48)], DUR, temblor=0.0004)
    tc = DUR * 0.62
    def anima(t):
        mv(t)
        for o, fin, i, h, t0, g, dv, u in ob:
            q = t - t0; cd = 0.20
            if q < 0: o.location = fin + Vector((0, 0, 0.30)); o.rotation_euler = (0, 0, g * 0.1); o.hide_render = False
            elif q < cd: k = q / cd; o.location = fin + Vector((0, 0, 0.30 * (1 - k * k))); o.rotation_euler = (0.35 * (1 - k), 0.2 * (1 - k), g * 0.1 * k)
            else: r = 0.0022 * math.exp(-(q - cd) * 22) * abs(math.sin((q - cd) * 60)); o.location = fin + Vector((0, 0, r)); o.rotation_euler = (0, 0, g * 0.1)
            if cae and i == n - 1 and t > tc + 0.012 * h * 0.3:
                w = t - tc; s = min(w, 0.55 * u + 0.12 * h / MAXN); z = max(E / 2, fin.z - 4.9 * w * w); o.location = Vector((fin.x + dv.x * s * (0.4 + 1.2 * h / 12), fin.y + dv.y * s * (0.4 + 1.2 * h / 12), z)); o.rotation_euler = (g * 0.35 * s if z > E else 0.0, g * 0.2 * s if z > E else 0.0, g * 0.1)
    T.anima = anima
    return T
