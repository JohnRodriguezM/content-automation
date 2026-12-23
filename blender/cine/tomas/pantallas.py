"""
Superficies donde va el contenido vivo (código, cifras, titulares, chats). Cada una exporta las esquinas de su pantalla por cuadro para que
Remotion pegue el contenido con la perspectiva exacta. p.tipo: "monitor" | "muro" | "telefono"; p.tono: azul | verde | rojo | oro | violeta.
"""
import bpy, math, random
from mathutils import Vector
import mat as M, base, sets, arma as A, piezas as Z
from toma import Toma, suave, mix, pulso, lim
from robot_retrato import COL, parpadeo
DUR = 6.0
LENTE = dict(resplandor=0.40, umbral=1.0, tam=0.6, dispersion=0.010, niebla=((0.010, 0.013, 0.020), 2.5, 11.0, 0.7))
TONO = dict(azul=(0.10, 0.36, 1.0), verde=(0.08, 0.85, 0.36), rojo=(1.0, 0.07, 0.04), oro=(1.0, 0.52, 0.10), violeta=(0.40, 0.16, 1.0), blanco=(0.75, 0.85, 1.0))
def pantalla(nombre, w, h, col, fuerza, loc, rot, padre=None, radio=0.0, ve=0.05):
    """Plano que mira a -Y: ilumina la escena con el tono del contenido y se ve oscuro (encima va lo vivo)."""
    m = bpy.data.materials.new(nombre); m.node_tree.nodes.clear(); n = M.Nodos(m.node_tree); lp = n("ShaderNodeLightPath")
    uv = n("ShaderNodeSeparateXYZ", {"Vector": n("ShaderNodeTexCoord").outputs["UV"]}); d = n.m("SUBTRACT", 1.0, n.m("MULTIPLY", n.m("ABSOLUTE", n.m("SUBTRACT", uv.outputs[1], 0.5)), 0.8))
    e = n("ShaderNodeEmission", {"Color": col, "Strength": n.m("MULTIPLY", d, n.m("ADD", n.m("MULTIPLY", lp.outputs["Is Camera Ray"], fuerza * ve - fuerza), fuerza))}); n("ShaderNodeOutputMaterial", {"Surface": e})
    o = sets.plano(nombre, loc, (w, h), m, (math.radians(90) + rot[0], rot[1], rot[2])); o.parent = padre
    if radio:  # recorta las esquinas con la misma curva del celular
        me = bpy.data.meshes.new(nombre); pts = [(sx * (w / 2 - radio) + radio * math.cos(a), sy * (h / 2 - radio) + radio * math.sin(a), 0) for sx, sy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)) for a in [math.radians(a0 + k * 7.5) for k in range(13)]]
        me.from_pydata(pts, [], [tuple(range(len(pts)))]); uv = me.uv_layers.new(name="UVMap"); [setattr(uv.data[i], "uv", (pts[l.vertex_index][0] / w + 0.5, pts[l.vertex_index][1] / h + 0.5)) for i, l in enumerate(me.loops)]; me.materials.append(m); o.data = me
    return o, [(-w / 2, h / 2, 0), (w / 2, h / 2, 0), (w / 2, -h / 2, 0), (-w / 2, -h / 2, 0)]
def arma(p):
    T = Toma(); rn = random.Random(9); tipo = p.get("tipo", "monitor"); col = TONO[p.get("tono", "azul")]; r = None
    if tipo == "monitor":
        sets.plano("piso", (0, 1, 0), (10, 10), sets.concreto("c", (0.03, 0.03, 0.033), 0.2)); sets.plano("fondo", (0, 2.6, 2), (10, 6), sets.acero_pintado("pared", (0.018, 0.018, 0.021), 0.55), (math.pi / 2, 0, 0))
        for k, x in enumerate((-1.5, -0.95, 1.0, 1.7)): sets.tubo_led((x, 2.4, 1.1), 1.9, (1.0, 0.40, 0.12) if k % 2 == 0 else tuple(col), 2.4, 0.010)
        ng = sets.acero_pintado("n", (0.012, 0.012, 0.013), 0.36); pl = M.simple("plast", (0.018, 0.018, 0.020), 0.42); mt = dict(t=sets.acero_pintado("mesa", (0.030, 0.026, 0.024), 0.36), n=ng, p=pl, a=M.aluminio("al", "Z", (0.6, 0.6, 0.62), 0.3, 0.2), l=M.emisor("tecla", col, 0.9), k=M.simple("teclas", (0.022, 0.022, 0.024), 0.5), g=M.simple("taza", (0.42, 0.40, 0.37), 0.35, Coat_Weight=0.6), c=M.goma("cab", (0.02, 0.02, 0.022), 0.5))
        W, H = 0.60, 0.50; j = Z.Junta(mt); j.caja((0, 0.10, 0.30), (2.2, 0.78, 0.032), "t", 0.004)
        cz = 0.42 + H / 2; j.caja((0, 0.232, cz), (W + 0.030, 0.034, H + 0.030), "p", 0.006); j.caja((0, 0.262, cz), (W * 0.6, 0.05, H * 0.6), "p", 0.01); j.caja((0, 0.27, 0.39), (0.05, 0.03, 0.16), "a", 0.004); j.caja((0, 0.24, 0.322), (0.24, 0.18, 0.010), "a", 0.004)
        for s in (-1, 1): j.caja((s * (W / 2 + 0.0085), 0.2135, cz), (0.013, 0.004, H + 0.030), "p", 0.001)
        for s in (-1, 1): j.caja((0, 0.2135, cz + s * (H / 2 + 0.0085)), (W + 0.030, 0.004, 0.013), "p", 0.001)
        j.caja((0.02, -0.075, 0.322), (0.36, 0.125, 0.012), "n", 0.004)
        for a in range(15):
            for b in range(5): j.caja((0.02 - 0.166 + a * 0.0236, -0.122 + b * 0.0236, 0.3315), (0.0200, 0.0200, 0.008), "k", 0.0025); j.caja((0.02 - 0.166 + a * 0.0236, -0.122 + b * 0.0236, 0.3285), (0.0222, 0.0222, 0.0012), "l", 0)
        j.cil((0.42, 0.00, 0.360), 0.040, 0.088, "g", "Z", 48, 0.004); j.cil((0.42, 0.00, 0.402), 0.035, 0.005, "n", "Z", 40, 0.0005)
        for s in (-1, 1): j.caja((s * 0.56, 0.20, 0.42), (0.12, 0.14, 0.20), "p", 0.012); j.cil((s * 0.56, 0.128, 0.455), 0.026, 0.006, "n", "Y", 40, 0.002); j.cil((s * 0.56, 0.128, 0.375), 0.044, 0.006, "n", "Y", 44, 0.002)
        j.objeto("puesto"); sets.cable("cable1", [(0.05, 0.27, 0.36), (0.25, 0.36, 0.325), (0.6, 0.42, 0.32), (0.9, 0.48, 0.318)], 0.004, mt["c"])
        o, pts = pantalla("pantalla", W, H, col, 3.6, (0, 0.2125, cz), (0, 0, 0), ve=0.012); T.esquinas = (o, pts)
        r = A.Robot("a", COL[p.get("robot", "oro")], cal=1.0, piernas=False, pos=(-0.27, -0.33, -0.10), giro=math.pi - 0.55)
        M.luz("alta", (0.9, -0.5, 1.7), (0, 0, 0.45), 6, (0.4, 0.4), M.temp(3600)); M.luz("contra", (-1.2, 0.7, 1.2), (-0.2, -0.3, 0.5), 9, (0.2, 1.0), tuple(col)); M.luz("borde", (0.9, 0.2, 0.9), (-0.2, -0.35, 0.5), 5, (0.15, 0.9), (1.0, 0.5, 0.2))
        ruta = [(0, (0.24, -1.62, 0.66), (0.0, 0, 0.615), (0, 0.21, 0.67), 47), (1, (0.10, -1.42, 0.655), (0.0, 0, 0.625), (0, 0.21, 0.67), 47)]; f = 2.8
    elif tipo == "muro":
        sets.plano("piso", (0, 2, 0), (16, 16), sets.concreto("pulido", (0.018, 0.018, 0.020), 0.055)); sets.plano("fondo", (0, 5.2, 3), (16, 9), sets.acero_pintado("pared", (0.010, 0.010, 0.012), 0.5), (math.pi / 2, 0, 0))
        W, H = 2.50, 2.75; cz = 0.62 + H / 2; ng = sets.acero_pintado("n", (0.014, 0.014, 0.015), 0.35); j = Z.Junta(dict(n=ng, a=M.simple("ac", (0.4, 0.4, 0.42), 0.3, 1.0)))
        j.caja((0, 3.10, cz), (W + 0.10, 0.12, H + 0.10), "n", 0.008)
        for s in (-1, 1):
            j.caja((s * (W / 2 + 0.24), 3.12, 2.6), (0.12, 0.12, 5.2), "n", 0.006)
            for k in range(17): j.caja((s * (W / 2 + 0.24), 3.05, 0.2 + k * 0.30), (0.20, 0.016, 0.016), "a", 0.002, 2, (0, 0.7 * (1 if k % 2 else -1), 0))
        j.objeto("estructura"); o, pts = pantalla("pantalla", W, H, col, 2.6, (0, 3.035, cz), (0, 0, 0), ve=0.012); T.esquinas = (o, pts)
        for s in (-1, 1): sets.tubo_led((s * 2.15, 4.9, 1.8), 3.4, tuple(col), 2.0, 0.014)
        r = A.Robot("a", COL[p.get("robot", "cian")], cal=1.0, pos=(p.get("rx", 0.34), 1.42, 0), giro=math.pi + 0.25)
        if p.get("grupo"):
            for k, (x, y, c, g) in enumerate(((-0.42, 1.60, "oro", -0.2), (-0.02, 1.86, "coral", 0.1), (0.78, 1.75, "verde", 0.3))): q = A.Robot(f"g{k}", COL[c], cal=1.6, pos=(x, y, 0), giro=math.pi + g); q.cara(0, -0.42, 0.04 * (k - 1))
        M.luz("contra", (-1.6, 0.4, 1.4), (0.3, 1.4, 0.5), 12, (0.2, 1.2), (0.6, 0.75, 1.0)); M.luz("contra2", (1.8, 0.6, 1.4), (0.3, 1.4, 0.5), 10, (0.2, 1.2), (1.0, 0.6, 0.35))
        ruta = [(0, (-0.42, -2.55, 0.74), (0, 3, 1.62), (0, 3, 1.8), 34), (1, (-0.10, -1.85, 0.74), (0, 3, 1.66), (0, 3, 1.8), 34)]; f = 2.8
    else:
        sets.taller(seed=7, cal=2.4); r = A.Robot("a", COL[p.get("robot", "violeta")], cal=1.0, piernas=False, pos=(0.0, 0.10, 0.02)); W, H = 0.150, 0.300
        tel = bpy.data.objects.new("telefono", None); bpy.context.scene.collection.objects.link(tel); mt = dict(m=M.aluminio("tit", "Z", (0.34, 0.34, 0.36), 0.28, 0.2), v=M.simple("vid", (0.003, 0.003, 0.004), 0.04, Coat_Weight=1.0)); j = Z.Junta(mt)
        import sdf as S
        V, C, N = S.malla(lambda P: S.cruza(_red(P, W / 2 + 0.006, H / 2 + 0.006, 0.026), abs_(P[:, 1]) - 0.0055, 0.003), (-.09, -.012, -.17), (.09, .012, .17), 0.0012); q = M.malla_obj("cuerpo", V, C, N, None, mt["m"]); q.parent = tel
        V, C, N = S.malla(lambda P: S.cruza(_red(P, W / 2 + 0.0035, H / 2 + 0.0035, 0.0235), abs_(P[:, 1] + 0.0052) - 0.0012, 0.0008), (-.09, -.012, -.17), (.09, .012, .17), 0.0011); q = M.malla_obj("vidrio", V, C, N, None, mt["v"]); q.parent = tel
        o, pts = pantalla("pantalla", W, H, col, 2.0, (0, -0.0066, 0), (0, 0, 0), tel, 0.0205); T.esquinas = (o, pts)
        M.luz("clave", (-0.75, -1.15, 1.45), (0, 0, 0.58), 14, (0.5, 0.9), M.temp(4000)); M.luz("contra1", (0.75, 0.70, 1.05), (0, 0, 0.55), 24, (0.18, 1.3), (0.30, 0.62, 1.0)); M.luz("contra2", (-0.85, 0.75, 0.9), (0, 0, 0.5), 9, (0.15, 1.2), (1.0, 0.42, 0.20)); T.mov.append(tel)
        ruta = [(0, (0.16, -1.22, 0.60), (0.005, 0, 0.505), (0, -0.30, 0.42), 50), (1, (0.04, -1.10, 0.60), (0.005, 0, 0.500), (0, -0.30, 0.42), 50)]; f = 2.8
    cam = base.camara((0, -1.6, 0.6), (0, 0, 0.6), 45, f); mv = T.camara(cam, ruta, DUR, temblor=0.0014 if tipo != "muro" else 0.004); T.mov += r.huesos()
    def anima(t):
        mv(t); n = pulso(t, 1.0, 6)
        if tipo == "monitor":
            r.cara(-0.12 + 0.10 * math.sin(t * 0.7) + n[0] * 0.01, 0.02 + 0.05 * math.sin(t * 1.1), 0.02); te = lambda k: 0.007 * max(0, math.sin(t * 17 + k * 2.1)) * (1 if math.sin(t * 1.3 + k) > -0.6 else 0)
            for s in (1, -1): r.alcanza(s, (-0.02 - s * 0.085 + 0.02 * math.sin(t * 1.9 + s), -0.150, 0.428 + te(s)), polo=(0.0, -0.6, 0.6), mano=((0.10, 0.62, -0.78), (0, -0.60, -0.80))); r.cierra(s, 0.36 + 0.10 * math.sin(t * 15 + s))
        elif tipo == "muro": r.cara(-0.10 + 0.12 * math.sin(t * 0.55) + n[0] * 0.01, -0.44 + n[1] * 0.01, 0.03); r.brazo(1, 0.12, 0.10, 0.25 + n[2] * 0.03); r.brazo(-1, 0.14, 0.10, 0.30)
        else:
            k = suave(t / 0.7); tel.location = (0.004 + n[0] * 0.0016, -0.300 - 0.02 * k, mix(0.30, 0.400, k) + n[1] * 0.0016); tel.rotation_euler = (-0.05 + n[2] * 0.006, 0.02 * math.sin(t * 0.8), -0.03)
            for s in (1, -1): r.alcanza(s, tuple(tel.location + Vector((s * 0.112, 0.052, -0.045))), polo=(s * 0.7, 0.4, -1.0), mano=((-s * 0.34, -0.62, 0.70), (-s * 0.90, 0.10, -0.34))); r.cierra(s, 0.42, 0.25)
            r.cara(0.0 + n[0] * 0.012, 0.16 + n[1] * 0.01, 0.05 * math.sin(t * 0.6))
    T.anima = anima; T.vivo = lambda t: r.visor.pinta(p.get("ojos", "feliz" if tipo == "telefono" else "normal"), abre=parpadeo(t, (1.6, 4.1)), mira=(0, -0.7 if tipo == "telefono" else 0.4))
    return T
def _red(P, w, h, r):
    import numpy as np
    q = np.abs(np.stack([P[:, 0], P[:, 2]], 1)) - (np.array((w, h), np.float32) - r); return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
def abs_(x):
    import numpy as np
    return np.abs(x)
