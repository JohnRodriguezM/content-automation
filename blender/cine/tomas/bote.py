"""Bote de pescador de madera, pintado y descascarado: lo usan el mar (oceano.py) y la represa seca (suelo.py). No es una toma. 1 unidad = 1 m."""
import bpy, math, random, numpy as np
from mathutils import Vector
import mat as M, sets, piezas as Z
def madera(nombre="madera", viejo=0.5):
    m, n, b, _ = M.nuevo(nombre); P = n("ShaderNodeTexCoord").outputs["Object"]; v = n.ruido(n("ShaderNodeMapping", {"Vector": P, "Scale": (1.6, 26.0, 26.0)}).outputs[0], 2.6, 7, 0.68, 0.5); g = n.ruido(P, 7, 5, 0.6)
    c = n.mezcla(n.rango(v, 0.32, 0.68), (0.060, 0.034, 0.018), (0.230, 0.150, 0.088)); c = n.mezcla(n.rango(g, 0.4, 0.7, 0, viejo), c, (0.250, 0.225, 0.195)); n.pon(b, "Base Color", c); n.pon(b, "Roughness", 0.78); n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.6, "Distance": 0.004, "Height": v}).outputs[0]); return m
def pintura(azul=(0.012, 0.115, 0.250), blanco=(0.62, 0.60, 0.53), gasto=0.5):
    """Azul con franja blanca arriba (atributo v: 0 quilla, 1 borda), tablas marcadas y pintura que se cae."""
    m, n, b, _ = M.nuevo("pintura_bote"); P = n("ShaderNodeTexCoord").outputs["Object"]; at = n("ShaderNodeAttribute", attribute_name="v").outputs["Fac"]; ve = n.ruido(n("ShaderNodeMapping", {"Vector": P, "Scale": (1.6, 26.0, 26.0)}).outputs[0], 2.6, 7, 0.68, 0.5); d = n.ruido(n("ShaderNodeMapping", {"Vector": P, "Scale": (1.0, 2.6, 2.6)}).outputs[0], 4.2, 8, 0.70, 0.7)
    x = n.m("ADD", d, n.m("MULTIPLY", n.m("SUBTRACT", ve, 0.5), 0.22)); pe = n.rango(x, 0.62 - 0.17 * gasto, 0.64 - 0.17 * gasto); pi = n.mezcla(n.m("GREATER_THAN", at, 0.78), azul, blanco); pi = n.mezcla(n.rango(n.ruido(P, 3, 5), 0.35, 0.75, 0, 0.45), pi, n.v("SCALE", pi, esc=0.45)); wo = n.mezcla(n.rango(ve, 0.32, 0.68), (0.075, 0.046, 0.026), (0.260, 0.180, 0.115))
    ju = n.m("FRACT", n.m("MULTIPLY", at, 6.0)); ran = n.rango(n.m("MINIMUM", ju, n.m("SUBTRACT", 1.0, ju)), 0.0, 0.055); c = n.v("SCALE", n.mezcla(pe, pi, wo), esc=n.m("ADD", 0.25, n.m("MULTIPLY", ran, 0.75))); n.pon(b, "Base Color", c); n.pon(b, "Roughness", n.m("ADD", 0.42, n.m("MULTIPLY", pe, 0.4)))
    n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.75, "Distance": 0.006, "Height": n.m("ADD", n.m("MULTIPLY", ran, 1.0), n.m("ADD", n.m("MULTIPLY", pe, -0.22), n.m("MULTIPLY", ve, 0.25)))}).outputs[0]); return m
def casco(L=4.0, B=1.05, D=0.46, gasto=0.5, viejo=0.5):
    """Casco abierto con costillas, bancas y borda. Devuelve un vacío con todo adentro (la quilla en z = 0, la proa hacia +X)."""
    raiz = bpy.data.objects.new("bote", None); bpy.context.scene.collection.objects.link(raiz); md, pt = madera("madera_bote", viejo), pintura(gasto=gasto); nu, nv = 72, 18; U = np.linspace(-1, 1, nu); W = np.linspace(0, 1, nv)
    def sec(u, esp=0.0):
        a = abs(u); b = max(0.004, B / 2 * (1 - a ** 2.5) ** 0.85 - esp); zk = D * 0.62 * a ** 3.4 + esp; zs = D * (1 + 0.42 * a ** 2.1); return b, zk, zs
    def piel(esp, mat, inv):
        V, C, A = [], [], []
        for s in (-1, 1):
            n0 = len(V)
            for u in U:
                b, zk, zs = sec(u, esp)
                for w in W: V.append((u * L / 2 * (1 - (0.012 if esp else 0)), s * b * math.sin(w * math.pi / 2) ** 0.72, zk + (zs - zk) * (1 - math.cos(w * math.pi / 2)) ** 0.88)); A.append(w)
            for i in range(nu - 1):
                for j in range(nv - 1): q = [n0 + i * nv + j, n0 + (i + 1) * nv + j, n0 + (i + 1) * nv + j + 1, n0 + i * nv + j + 1]; C.append(q if (s > 0) == inv else q[::-1])
        o = M.malla_obj("piel", np.array(V), np.array(C), None, dict(v=A), mat); o.parent = raiz
    piel(0.0, pt, False); piel(0.020, md, True); j = Z.Junta(dict(m=md, p=pt))
    for s in (-1, 1): j.curva([(u * L / 2, s * (sec(u)[0] - 0.008), sec(u)[2] + 0.006) for u in np.linspace(-1, 1, 46)], 0.020, "m", 8)
    for u in (-0.72, -0.48, -0.24, 0.0, 0.24, 0.48, 0.72):
        b, zk, zs = sec(u, 0.030)
        for s in (-1, 1): j.curva([(u * L / 2, s * b * math.sin(w * math.pi / 2) ** 0.72, zk + (zs - zk) * (1 - math.cos(w * math.pi / 2)) ** 0.88) for w in np.linspace(0, 0.97, 9)], 0.013, "m", 6)
    for u in (-0.55, -0.08, 0.42): b, zk, zs = sec(u, 0.02); j.caja((u * L / 2, 0, zs - 0.12), (0.21, 2 * b * 0.985, 0.028), "m", 0.004)
    j.caja((0, 0, D * 0.09), (L * 0.60, 0.30, 0.018), "m", 0.003); o = j.objeto("herrajes"); o.parent = raiz; return raiz, sec
