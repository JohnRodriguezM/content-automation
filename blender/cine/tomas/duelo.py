"""
Guerra de marcas: dos carritos de mercado frente a frente en un parqueadero mojado, con las luces en contra. p: a, b (color [r,g,b] del mango de cada uno).
"""
import bpy, math, random
from mathutils import Vector
import mat as M, base, sets, piezas as Z
from toma import Toma, suave, mix, pulso, lim
DUR = 5.0
LENTE = dict(resplandor=0.65, umbral=0.9, tam=0.7, dispersion=0.012, niebla=((0.050, 0.046, 0.050), 2.0, 13.0, 0.85))
def asfalto():
    m, n, b, _ = M.nuevo("asfalto"); co = n("ShaderNodeNewGeometry").outputs["Position"]; ch = n.rango(n.ruido(co, 0.9, 5, 0.6, 0.6), 0.46, 0.56); gr = n.ruido(co, 190, 3, 0.8)
    n.pon(b, "Base Color", n.mezcla(ch, (0.020, 0.020, 0.022), (0.006, 0.006, 0.007))); n.pon(b, "Roughness", n.m("SUBTRACT", 0.62, n.m("MULTIPLY", ch, 0.59))); n.pon(b, "Specular IOR Level", 0.55)
    n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": n.m("SUBTRACT", 0.75, n.m("MULTIPLY", ch, 0.73)), "Distance": 0.004, "Height": gr}).outputs[0]); return m
def carrito(nombre, color):
    """Canasta de alambre de verdad: marcos, varillas, silla, mango y rodachinas. Mira hacia +X. Largo ~0,95 m."""
    mt = dict(a=M.simple("cromo", (0.62, 0.63, 0.65), 0.20, 1.0), p=M.simple(f"plast_{nombre}", tuple(color), 0.32, Coat_Weight=0.6), n=M.goma("rueda", (0.02, 0.02, 0.022), 0.55), g=M.simple("gris_r", (0.25, 0.25, 0.26), 0.4)); j = Z.Junta(mt); r = 0.0021
    # esquinas de la canasta: atrás (x=-0.38) más alta y ancha que adelante (x=0.46)
    sup = [(-0.38, -0.27, 0.98), (0.48, -0.205, 0.90), (0.48, 0.205, 0.90), (-0.38, 0.27, 0.98)]; inf = [(-0.34, -0.215, 0.46), (0.38, -0.165, 0.53), (0.38, 0.165, 0.53), (-0.34, 0.215, 0.46)]; L = lambda a, b, k: tuple(x + (y - x) * k for x, y in zip(a, b))
    for q in (sup, inf): [j.barra(q[i], q[(i + 1) % 4], 0.0048, "a") for i in range(4)]
    for i in range(4): j.barra(sup[i], inf[i], 0.0045, "a")
    for (i, k), n in (((0, 1), 25), ((3, 2), 25), ((1, 2), 13), ((0, 3), 15)):
        for q in range(1, n): j.barra(L(sup[i], sup[k], q / n), L(inf[i], inf[k], q / n), r, "a", 6)
        for q in range(1, 5): j.barra(L(sup[i], inf[i], q / 5), L(sup[k], inf[k], q / 5), r * 1.15, "a", 6)
    for q in range(1, 13): j.barra(L(inf[0], inf[3], q / 13), L(inf[1], inf[2], q / 13), r, "a", 6)
    for q in range(1, 22): j.barra(L(inf[0], inf[1], q / 22), L(inf[3], inf[2], q / 22), r, "a", 6)
    # mango, silla plástica y parachoques
    j.barra((-0.47, -0.27, 1.02), (-0.47, 0.27, 1.02), 0.0155, "p", 22); [j.curva([(-0.47, s * 0.272, 1.02), (-0.43, s * 0.272, 1.005), (-0.38, s * 0.27, 0.98)], 0.0085, "a", 14) for s in (-1, 1)]; j.caja((-0.305, 0, 0.80), (0.010, 0.36, 0.17), "p", 0.004, 3, (0, 0.28, 0)); j.caja((-0.30, 0, 0.715), (0.14, 0.36, 0.008), "p", 0.003)
    for i in range(4): j.caja(L(sup[i], sup[i], 0), (0.026, 0.026, 0.026), "p", 0.008, 3)
    j.caja((0.462, 0, 0.735), (0.010, 0.30, 0.20), "p", 0.004, 3, (0, 0.27, 0)); j.caja((-0.392, 0, 0.60), (0.010, 0.34, 0.15), "p", 0.004, 3, (0, -0.10, 0))
    # chasis y rodachinas
    ch = [(-0.42, -0.235, 0.17), (0.40, -0.15, 0.17), (0.40, 0.15, 0.17), (-0.42, 0.235, 0.17)]; [j.barra(ch[i], ch[(i + 1) % 4], 0.0105, "a", 16) for i in range(4)]; [j.curva([ch[i], (ch[i][0] + 0.02, ch[i][1], 0.30), inf[i]], 0.0098, "a", 16) for i in (0, 3)]; [j.curva([(-0.10, s * 0.19, 0.17), (0.18, s * 0.185, 0.36), (0.30, s * 0.17, 0.525)], 0.0088, "a", 14) for s in (-1, 1)]
    for q in range(1, 9): j.barra(L(ch[0], ch[3], q / 9), L(ch[1], ch[2], q / 9), 0.0028, "a", 6)
    for x, y in ((-0.40, -0.225), (-0.40, 0.225), (0.38, -0.145), (0.38, 0.145)): j.cil((x, y, 0.0625), 0.0625, 0.026, "n", "Y", 40, 0.006); j.cil((x, y, 0.0625), 0.034, 0.030, "g", "Y", 32, 0.002); [j.caja((x + 0.008, y + s * 0.020, 0.095), (0.030, 0.003, 0.085), "a", 0.0008) for s in (-1, 1)]; j.cil((x + 0.010, y, 0.142), 0.014, 0.030, "a", "Z", 20, 0.002)
    return j.malla(nombre)
def arma(p):
    T = Toma(); rn = random.Random(4); sets.plano("piso", (0, 4, 0), (40, 40), asfalto()); ln = M.simple("linea", (0.55, 0.52, 0.42), 0.6)
    for k in range(-4, 5): sets.caja("raya", (k * 1.55 + 0.77, 1.9, 0.002), (0.09, 4.4, 0.003), ln, 0)
    a = Z.copia("a", carrito("ca", p.get("a", (0.75, 0.05, 0.02))), (-0.12, -0.30, 0), (0, 0, math.pi / 2)); b = Z.copia("b", carrito("cb", p.get("b", (0.80, 0.42, 0.01))), (0.20, 3.2, 0), (0, 0, -math.pi / 2)); T.mov += [a, b]
    # postes de luz y faros lejanos: el contraluz que arma la silueta
    fa = M.emisor("faro", (1.0, 0.86, 0.62), 60.0); po = sets.acero_pintado("poste", (0.02, 0.02, 0.022), 0.5)
    for x in (-3.9, -1.3, 1.5, 4.2): sets.cil("poste", (x, 9.5, 2.6), 0.05, 5.2, po); sets.caja("lampara", (x, 9.2, 5.2), (0.5, 0.25, 0.07), fa, 0.01)
    for x, y in ((-2.6, 13), (-2.0, 13), (2.4, 15), (3.0, 15), (0.3, 18), (0.9, 18)): sets.caja("faro", (x, y, 0.65), (0.16, 0.05, 0.10), fa, 0.02)
    M.luz("contra", (0, 8.5, 3.6), (0, 0.6, 0.5), 760, (3.5, 0.6), (1.0, 0.84, 0.62)); bpy.data.objects["contra"].visible_glossy = False; M.luz("la", (-2.6, -1.4, 1.5), (-0.2, 0, 0.6), 60, (0.3, 1.6), tuple(mix(c, 1, 0.12) for c in p.get("la", (0.15, 0.45, 1.0)))); M.luz("lb", (2.6, 0.6, 1.5), (0.2, 2.2, 0.6), 90, (0.3, 1.6), tuple(mix(c, 1, 0.12) for c in p.get("lb", (1.0, 0.38, 0.10)))); M.luz("frente", (0.6, -4.5, 2.6), (0.1, 1.5, 0.5), 110, (3.0, 1.0), (0.75, 0.85, 1.0))
    # vapor bajo: gotas y polvo a contraluz
    pol = Z.Junta(dict(p=M.emisor("mota", (1.0, 0.85, 0.65), 1.2, lampara=False)))
    for _ in range(170): pol.caja((rn.uniform(-1.8, 1.8), rn.uniform(-1.4, 3), rn.uniform(0.05, 2.2)), (0.0035,) * 3, "p", 0)
    mo = pol.objeto("motas"); T.mov.append(mo); cam = base.camara((0, -3, 0.5), (0, 0, 0.6), 50, 2.0); mv = T.camara(cam, [(0, (0.82, -2.45, 0.30), (0.10, 1.2, 0.84), (0.2, 2.6, 0.7), 32), (1, (0.62, -2.15, 0.66), (0.12, 1.4, 0.80), (0.16, 1.6, 0.7), 33)], DUR, temblor=0.004)
    def anima(t):
        mv(t); k = suave((t - 0.4) / 3.4); mo.location = (0.05 * math.sin(t * .4), 0, 0.05 * t); v = 0.004 * math.sin(t * 38) * lim((t - 3.4) * 4) * math.exp(-max(0, t - 3.5) * 5)
        a.location.y = mix(-0.55, -0.20, k); b.location = (mix(0.34, 0.16, k), mix(4.4, 1.75, k), 0); a.rotation_euler = (0, 0, math.pi / 2 + 0.02 * math.sin(t * 1.3)); b.rotation_euler = (0, 0, -math.pi / 2 - 0.03 * math.sin(t * 1.5) * (1 - k) - 0.06)
    T.anima = anima
    return T
