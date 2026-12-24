"""
Una foto impresa cae sobre el escritorio, encima de otras fotos y papeles. El papel queda en blanco: Remotion le pega la foto real de la marca o del lugar.
p.cae = segundo en que toca la mesa (0.55). p.lado = -1 | 1: hacia dónde queda torcida.
"""
import bpy, math, random
from mathutils import Vector
import mat as M, base, sets, piezas as Z
import tablon as TB
from toma import Toma, suave, mix, pulso, lim
DUR = 4.5; W, H = 0.152, 0.114
LENTE = dict(resplandor=0.32, umbral=1.0, tam=0.5, dispersion=0.012)
def arma(p):
    T = Toma(); rn = random.Random(5); TC = float(p.get("cae", 0.55)); la = float(p.get("lado", -1))
    md, k, b2, _ = M.nuevo("madera3"); co = k("ShaderNodeNewGeometry").outputs["Position"]; v = k("ShaderNodeTexNoise", {"Vector": k("ShaderNodeMapping", {"Vector": co, "Scale": (7, 90, 1), "Rotation": (0, 0, 0.35)}).outputs[0], "Scale": 1.0, "Detail": 7.0, "Roughness": 0.65, "Distortion": 0.6}).outputs[0]; k.pon(b2, "Base Color", k.mezcla(k.rango(v, 0.3, 0.72), (0.022, 0.010, 0.006), (0.105, 0.045, 0.020))); k.pon(b2, "Roughness", k.m("ADD", 0.20, k.m("MULTIPLY", v, 0.16))); k.pon(b2, "Coat Weight", 0.5); k.pon(b2, "Coat Roughness", 0.08); sets.plano("mesa", (0, 0.3, 0), (3, 3), md)
    bo = M.simple("borde", (0.82, 0.81, 0.78), 0.32); fo = M.simple("cara", (0.86, 0.86, 0.85), 0.26, Coat_Weight=0.30, Coat_Roughness=0.10); at = M.simple("atras", (0.60, 0.585, 0.55), 0.55)
    # debajo: fotos boca abajo, hojas con texto y un lápiz
    ma = M.simple("manila", (0.42, 0.245, 0.092), 0.62); ne = M.simple("carpeta_n", (0.020, 0.022, 0.027), 0.45); sets.caja("carpeta", (0.055, -0.045, 0.0008), (0.235, 0.300, 0.0012), ma, 0.0005, (0, 0, 0.16)); sets.caja("carpeta2", (0.060, -0.042, 0.0022), (0.228, 0.292, 0.0008), ma, 0.0004, (0, 0, 0.13)); sets.caja("libreta", (-0.165, -0.085, 0.0060), (0.115, 0.170, 0.0110), ne, 0.0035, (0, 0, -0.24)); sets.caja("fv", (0.150, 0.060, 0.0032), (0.16, 0.12, 0.0005), at, 0.0002, (0, 0, -0.42))
    for k_, (x, y, g) in enumerate(((-0.20, 0.17, 0.25), (0.22, 0.17, -0.12), (0.02, 0.26, 0.06))): o = TB.hoja(f"p{k_}", 0, 0, 0.21, 0.28, 0, TB.papel(f"pp{k_}", (0.78, 0.75, 0.67), TB.renglones(20 + k_)), 0, 0.0); o.rotation_euler = (-math.pi / 2, 0, g); o.location = (x, y, 0.0006 + 0.0004 * k_)
    pl = Z.Junta(dict(m=M.simple("lapiz", (0.60, 0.33, 0.02), 0.35, Coat_Weight=0.6), g=M.simple("grafito", (0.03, 0.03, 0.03), 0.4), w=M.simple("punta", (0.55, 0.38, 0.22), 0.6))); pl.cil((0, 0, 0), 0.0036, 0.13, "m", "X", 6, 0.0003); pl.torno((0.065, 0, 0), [(0.0036, 0), (0.0009, 0.013)], "w", 20, (1, 1, 1)) if False else None; pl.cil((0.069, 0, 0), 0.0026, 0.008, "w", "X", 16, 0.0006); pl.cil((0.0745, 0, 0), 0.0011, 0.004, "g", "X", 12, 0.0004); pl.objeto("lapiz", (0.135, -0.055, 0.0062), (0, 0, 1.15))
    # taza de café, desenfocada
    ce = M.simple("ceramica", (0.035, 0.050, 0.075), 0.16, Coat_Weight=0.8); ta = Z.Junta(dict(c=ce, k=M.simple("cafe", (0.018, 0.008, 0.004), 0.06))); ta.torno((0, 0, 0), [(0, 0.001), (0.030, 0.001), (0.036, 0.006), (0.040, 0.050), (0.041, 0.088), (0.039, 0.090), (0.037, 0.086), (0.036, 0.050), (0.0, 0.048)], "c", 72); ta.torno((0, 0, 0.066), [(0, 0), (0.0365, 0)], "k", 60); ta.objeto("taza", (-0.175, 0.235, 0))
    c = bpy.data.objects.new("foto", None); sets.enlaza(c); b = sets.caja("bordef", (0, 0, 0), (W + 0.012, H + 0.012, 0.0006), bo, 0.0002); q = sets.plano("caraf", (0, 0, 0.00045), (W, H), fo); b.parent = q.parent = c; T.mov.append(c); T.esquinas = (q, [(-W / 2, H / 2, 0), (W / 2, H / 2, 0), (W / 2, -H / 2, 0), (-W / 2, -H / 2, 0)])
    M.luz("lampara", (-0.30, 0.26, 0.42), (0, 0.02, 0), 5.0, (0.09, 0.09), M.temp(3300)); M.luz("ventana", (0.60, 0.35, 0.34), (0, 0, 0), 3.2, (0.10, 0.6), (0.42, 0.66, 1.0)); M.luz("frente", (0.05, -0.6, 0.55), (0, 0, 0), 1.5, (0.4, 0.4), (0.95, 0.96, 1.0))
    cam = base.camara((0, -.4, .4), (0, 0, 0), 52, 5.0); mv = T.camara(cam, [(0, (0.05 * la, -0.300, 0.405), (0.0, 0.006, 0.02), (0, 0, 0.01), 50), (0.25, (0.045 * la, -0.285, 0.390), (0.0, 0.004, 0.0), (0, 0, 0.004), 50), (1, (-0.02 * la, -0.215, 0.345), (0, 0.002, 0.0), (0, 0, 0.004), 50)], DUR, temblor=0.0007)
    z1 = 0.0072; g1 = -0.075 * la
    def anima(t):
        mv(t)
        if t < TC:
            k = lim((t - (TC - 0.50)) / 0.50); e = k * k; c.location = (mix(0.10 * la, 0.012 * la, k), mix(0.13, 0.012, k), mix(0.34, z1, e)); c.rotation_euler = (mix(0.75, 0.02, k), mix(-0.55 * la, 0.0, k), g1 + mix(0.75 * la, 0.10 * la, k))
        else:
            w = t - TC; s = 1 - math.exp(-w * 9); c.location = (mix(0.012 * la, 0.0, s), mix(0.012, 0.0, s), z1 + 0.004 * math.exp(-w * 13) * abs(math.cos(w * 34))); c.rotation_euler = (0.02 * math.exp(-w * 14) * math.cos(w * 40), 0.016 * math.exp(-w * 12) * math.cos(w * 36), g1 + 0.10 * la * (1 - s)); cam.location.z += 0.0012 * math.exp(-w * 18) * math.sin(w * 80)
    T.anima = anima; return T
