"""
Balanza antigua de bronce que se inclina hacia el que pesa más. p.gana: "izq" | "der" | "empate" (se mece y queda nivelada); p.pesos: [a, b] (cuántas monedas a cada lado).
"""
import bpy, math, random
from mathutils import Vector
import mat as M, base, sets, piezas as Z, monedas as MO
from toma import Toma, suave, mix, pulso, lim
DUR = 5.0
LENTE = dict(resplandor=0.45, umbral=1.0, tam=0.55, dispersion=0.012)
def arma(p):
    T = Toma(); rn = random.Random(5); br = M.aluminio("bronce_b", "Z", (0.84, 0.58, 0.25), 0.22, 0.35); md = M.simple("base_b", (0.060, 0.018, 0.008), 0.22, Coat_Weight=0.8, Coat_Roughness=0.06); mt = dict(b=br, w=md); B, ZP = 0.150, 0.330
    j = Z.Junta(mt); j.caja((0, 0, 0.012), (0.24, 0.13, 0.024), "w", 0.006, 4); j.caja((0, 0, 0.030), (0.19, 0.10, 0.014), "w", 0.004, 4); j.torno((0, 0, 0.037), [(0, 0), (0.036, 0), (0.036, 0.004), (0.022, 0.012), (0.012, 0.030), (0.0085, 0.060), (0.0105, 0.090), (0.0080, 0.110), (0.0070, 0.200), (0.0095, 0.245), (0.0125, 0.262), (0.0085, 0.276), (0.0060, 0.300), (0.0100, 0.316), (0.0060, 0.330), (0, 0.334)], "b", 56); j.objeto("columna")
    v = Z.Junta(mt); n = 16; pts = [(-B + 2 * B * k / n, 0, 0.016 * (1 - (2 * k / n - 1) ** 2)) for k in range(n + 1)]; v.curva(pts, 0.0046, "b", 18); v.curva([(x, 0, z - 0.020 * (1 - abs(x) / B)) for x, _, z in pts], 0.0022, "b", 12); v.cil((0, 0, 0.010), 0.014, 0.012, "b", "Y", 44, 0.002); [v.cil((s * B, 0, 0), 0.0070, 0.010, "b", "Y", 30, 0.0015) for s in (-1, 1)]; v.barra((0, -0.006, 0.0), (0, -0.006, -0.105), 0.0014, "b", 10); viga = v.objeto("viga", (0, 0, ZP)); T.mov.append(viga)
    pl = Z.Junta(mt); L = 0.150; RP = 0.062; pl.torno((0, 0, -L), [(0, 0), (RP * .6, 0.0015), (RP * .9, 0.009), (RP, 0.016), (RP * 1.03, 0.0165), (RP * 1.0, 0.0180), (RP * .88, 0.0110), (RP * .58, 0.0036), (0, 0.0022)], "b", 72)
    for k in range(3):
        a = k * 2 * math.pi / 3 + 0.5; q = Vector((RP * math.cos(a), RP * math.sin(a), -L + 0.0170)); N = 26
        for i in range(N): u, w = q * (1 - i / N) , q * (1 - (i + 1) / N); pl.barra(tuple(u), tuple(w), 0.00085 if i % 2 else 0.0014, "b", 6)
    pl.cil((0, 0, 0.0), 0.0045, 0.008, "b", "Z", 20, 0.001); mp = pl.malla("plato"); pa = [Z.copia(f"plato{s}", mp) for s in (-1, 1)]; T.mov += pa; me = MO.moneda(); pes = p.get("pesos", [18, 18] if p.get("gana") == "empate" else [4, 27]); mon = []
    for i in range(2):
        for k in range(int(pes[i])): c = k // 9; a = c * 2.4 + 0.7; d = 0 if c == 0 else 0.029; o = Z.copia("m", me, (d * math.cos(a) + rn.gauss(0, .0008), d * math.sin(a) + rn.gauss(0, .0008), -L + 0.0048 + MO.E * (k % 9 + .5)), (0, 0, rn.uniform(0, 6))); o.parent = pa[i]
    m2 = bpy.data.materials.new("x"); w, k, b2, _ = M.nuevo("madera3"); co = k("ShaderNodeNewGeometry").outputs["Position"]; t_ = k("ShaderNodeTexNoise", {"Vector": k("ShaderNodeMapping", {"Vector": co, "Scale": (7, 70, 1)}).outputs[0], "Scale": 1.0, "Detail": 7.0, "Roughness": 0.65, "Distortion": 0.6}).outputs[0]; k.pon(b2, "Base Color", k.mezcla(k.rango(t_, 0.3, 0.72), (0.012, 0.007, 0.005), (0.055, 0.028, 0.015))); k.pon(b2, "Roughness", 0.26); k.pon(b2, "Coat Weight", 0.4); k.pon(b2, "Coat Roughness", 0.10); sets.plano("mesa", (0, 0.5, 0), (4, 4), w)
    M.luz("clave", (-0.45, -0.40, 0.75), (0, 0, 0.22), 7.5, (0.20, 0.30), M.temp(3300)); M.luz("contra", (0.50, 0.55, 0.45), (0, 0, 0.22), 11, (0.08, 0.55), (0.35, 0.62, 1.0)); M.luz("contra2", (-0.52, 0.45, 0.30), (0, 0, 0.2), 6, (0.08, 0.5), (1.0, 0.55, 0.22)); M.luz("frente", (0.25, -0.9, 0.35), (0, 0, 0.2), 1.6, (0.4, 0.4), (0.9, 0.94, 1.0))
    for x, y, z, c in ((-0.55, 2.0, 0.55, (1.0, 0.55, 0.2)), (-0.20, 2.3, 0.30, (0.4, 0.6, 1.0)), (0.30, 2.1, 0.62, (1.0, 0.6, 0.25)), (0.62, 2.4, 0.36, (0.35, 0.6, 1.0)), (0.05, 2.7, 0.80, (1.0, 0.7, 0.4))): sets.cil("bk", (x, y, z), 0.019, 0.006, M.emisor("bk", c, 12.0, lampara=False), "Y")
    em = p.get("gana") == "empate"; g = 1 if p.get("gana", "der") == "der" else -1; cam = base.camara((0, -0.9, 0.3), (0, 0, 0.2), 50, 5.0); mv = T.camara(cam, [(0, (0.24, -1.20, 0.235), (0, 0, 0.200), (0, -0.05, 0.25), 47), (1, (-0.10, -1.10, 0.330), (0, 0, 0.205), (0, -0.05, 0.25), 47)], DUR, temblor=0.0010)
    def anima(t):
        mv(t); q = max(0, t - 0.7); a = -g * 0.27 * (1 - math.exp(-1.5 * q) * math.cos(4.4 * q)) + 0.02 * math.sin(t * 5) * math.exp(-t * 2); a = 0.25 * math.exp(-1.15 * t) * math.cos(3.9 * t) if em else a; viga.rotation_euler = (0, -a, 0)
        for i, s in enumerate((-1, 1)): x, z = s * B * math.cos(a), s * B * math.sin(a); pa[i].location = (x, 0, ZP + z); pa[i].rotation_euler = (0.015 * math.sin(t * 3.1 + s), 0.06 * math.exp(-0.9 * q) * math.sin(5.1 * q + s) + 0.01 * math.sin(t * 1.7), 0.05 * math.sin(t * 0.8 + s))
    T.anima = anima
    return T
