"""
La respuesta en letras de acero de un metro, a contraluz en una bodega mojada. p.lineas: ["ALKOSTO"] o ["FAMILIA", "MEJÍA"]; p.metal: acero | oro | rojo;
p.tono: frio | calido.
"""
import bpy, math, random, os
from mathutils import Vector
import mat as M, base, sets, piezas as Z
from duelo import asfalto
from toma import Toma, suave, mix, pulso, lim
DUR = 4.0
def arma(p):
    T = Toma(); rn = random.Random(6); lin = [str(x).upper() for x in p.get("lineas", ["RESPUESTA"])][:3]; ca = p.get("tono", "calido") == "calido"; T.lente = dict(resplandor=0.6, umbral=0.95, tam=0.7, dispersion=0.012, niebla=((0.030, 0.021, 0.014) if ca else (0.013, 0.021, 0.034), 3.0, 15.0, 0.85))
    fo = bpy.data.fonts.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "fuentes", "Anton-Regular.ttf")); met = p.get("metal", "acero")
    m, n, b, _ = M.nuevo("letra"); co = n("ShaderNodeTexCoord").outputs["Object"]; ox = n.rango(n.ruido(co, 3.2, 7, 0.68, 0.5), 0.50, 0.70); c = dict(acero=(0.60, 0.61, 0.63), oro=(0.92, 0.62, 0.20), rojo=(0.62, 0.02, 0.015))[met]; ce = n("ShaderNodeTexNoise", {"Vector": n("ShaderNodeMapping", {"Vector": co, "Scale": (2, 260, 2)}).outputs[0], "Scale": 1.0, "Detail": 3.0}).outputs[0]
    n.pon(b, "Metallic", 1.0 if met != "rojo" else 0.0); n.pon(b, "Base Color", n.mezcla(n.m("MULTIPLY", ox, 0.55), c, tuple(x * 0.35 for x in c))); n.pon(b, "Roughness", n.m("ADD", 0.20 if met != "rojo" else 0.28, n.m("ADD", n.m("MULTIPLY", ox, 0.20), n.m("MULTIPLY", n.m("SUBTRACT", ce, 0.5), 0.18)))); n.pon(b, "Coat Weight", 0.0 if met != "rojo" else 0.8); n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.10, "Distance": 0.002, "Height": n.m("ADD", ce, n.m("MULTIPLY", n.ruido(co, 40, 4, 0.7), 0.8))}).outputs[0])
    AN = 2.5; obs = []; z = 0.0
    for t in reversed(lin):
        cu = bpy.data.curves.new(t, "FONT"); cu.body = t; cu.font = fo; cu.size = 1.0; cu.align_x = "CENTER"; cu.space_character = 1.05; cu.extrude = 0.10; cu.bevel_depth = 0.010; cu.bevel_resolution = 3; cu.resolution_u = 10; o = bpy.data.objects.new(t, cu); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update(); k = min(AN / o.dimensions.x, 1.35); o.scale = (k, k, k); cu.extrude = 0.13 / k; o.rotation_euler = (math.pi / 2, 0, 0); o.data.materials.append(m); bpy.context.view_layer.update(); bb = [o.matrix_world @ Vector(q) for q in o.bound_box]; lo, hi = min(q.z for q in bb), max(q.z for q in bb); o.location = (0, 0, z - lo); z += hi - lo + 0.07; obs.append(o)
    alt = z; sets.plano("piso", (0, 4, 0), (30, 30), asfalto()); sets.plano("fondo", (0, 9.5, 4), (26, 12), sets.acero_pintado("pared", (0.030, 0.030, 0.033), 0.5), (math.pi / 2, 0, 0)); ng = sets.acero_pintado("viga", (0.022, 0.022, 0.024), 0.45); v = Z.Junta(dict(n=ng))
    for s in (-1, 1):
        for k in range(5): v.caja((s * 3.3, k * 2.3 - 0.5, 3.0), (0.20, 0.20, 6.0), "n", 0.006); v.caja((0, k * 2.3 - 0.5, 5.4), (6.8, 0.16, 0.28), "n", 0.006)
    v.objeto("vigas"); cc = (1.0, 0.62, 0.30) if ca else (0.40, 0.66, 1.0)
    for k, x in enumerate((-1.9, -0.65, 0.65, 1.9)): sets.caja("foco", (x, 8.9, 3.4), (0.42, 0.10, 0.42), M.emisor(f"foco{k}", cc, 24.0), 0.03)
    M.luz("contra", (0, 7.5, 3.6), (0, 0, alt * 0.5), 1500, (4.5, 1.2), cc); bpy.data.objects["contra"].visible_glossy = False; bar = M.luz("barrido", (-5, -3.2, 2.6), (0, 0, alt * 0.5), 900, (0.45, 3.2), (1.0, 0.97, 0.92)); fr = M.luz("frente", (0.8, -6, 2.8), (0, 0, alt * 0.5), 160, (3, 1), (0.7, 0.82, 1.0)); M.luz("lado", (3.0, -0.6, 1.4), (0, 0, alt * 0.4), 70, (0.3, 2.0), (0.30, 0.55, 1.0) if ca else (1.0, 0.5, 0.2))
    pol = Z.Junta(dict(p=M.emisor("mota", cc, 1.3, lampara=False))); [pol.caja((rn.uniform(-2.2, 2.2), rn.uniform(-2.0, 4), rn.uniform(0.05, 3.2)), (0.0045,) * 3, "p", 0) for _ in range(210)]; mo = pol.objeto("motas"); T.mov += [bar, mo]; T.props += [(bar.data, "energy"), (fr.data, "energy")]
    d = 5.6 if alt < 1.6 else 5.6 * max(1, alt / 2.0); cam = base.camara((0, -5, 1), (0, 0, 1), 40, 2.8); mv = T.camara(cam, [(0, (-0.75, -d * 1.12, 0.32), (0, 0, alt * 0.50 + 0.10), (0, -0.1, alt * 0.5), 40), (1, (0.12, -d * 0.93, 0.62), (0, 0, alt * 0.50 + 0.06), (0, -0.1, alt * 0.5), 40)], DUR, curva=lambda k: 1 - (1 - lim(k)) ** 2.6, temblor=0.005)
    def anima(t):
        mv(t); k = suave(t / 2.0); bar.location = (mix(-5.5, 4.2, k), -3.2, 2.6); M.mirar(bar, (mix(-1.0, 0.4, k), 0, alt * 0.5)); fr.data.energy = 160 * (0.25 + 0.75 * suave(t / 1.2)); mo.location = (0.06 * math.sin(t * .5), 0, 0.05 * t); bar.data.energy = 900 * (1 - 0.55 * suave((t - 1.6) / 1.0))
    T.anima = anima
    return T
