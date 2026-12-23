"""
El internet cruza el océano: un cable submarino sobre la arena, con el pulso de luz que se va hacia lo oscuro. 1 unidad = 1 m.
p: color (del pulso, por defecto dorado), peces (cuántos pasan al fondo).
"""
import bpy, math, random, numpy as np
from mathutils import Vector, noise
import mat as M, base, sets, piezas as Z
from toma import Toma, suave, mix, pulso, lim
DUR = 4.0; VEL = 5.2; CADA = 1.35  # el pulso avanza a VEL m/s y sale uno cada CADA segundos
LENTE = dict(resplandor=0.60, umbral=0.75, tam=0.62, dispersion=0.016, niebla=((0.006, 0.052, 0.082), 0.35, 6.6, 0.96))
def fondo(x, y):
    """Altura de la arena: dunas suaves y las ondas que deja la corriente."""
    d = 0.050 * noise.noise((x * 0.8, y * 0.55, 3.1)) + 0.022 * noise.noise((x * 2.3, y * 1.7, 7.7)); o = 0.010 * math.sin((y + 0.35 * noise.noise((x * 1.1, y * 0.6, 1.0))) * 34 + 1.6 * math.sin(x * 1.7))
    return d + o * (0.55 + 0.45 * noise.noise((x * 0.9, y * 0.9, 5.5)))
def eje(y): return 0.16 * math.sin(y * 0.42) + 0.05 * math.sin(y * 1.1 + 0.6)
def arena():
    m, n, b, _ = M.nuevo("arena"); P = n("ShaderNodeNewGeometry").outputs["Position"]; a = n.ruido(P, 2.2, 6, 0.62); g = n.ruido(P, 260, 3, 0.75); pi = n.rango(n.ruido(P, 46, 3, 0.7), 0.60, 0.70)
    c = n.mezcla(n.rango(a, 0.3, 0.7), (0.105, 0.088, 0.064), (0.215, 0.185, 0.135)); n.pon(b, "Base Color", n.mezcla(n.m("MULTIPLY", pi, 0.65), c, (0.035, 0.034, 0.032))); n.pon(b, "Roughness", 0.88)
    n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.55, "Distance": 0.004, "Height": n.m("ADD", n.m("MULTIPLY", g, 0.7), pi)}).outputs[0]); return m
def causticas(nombre, energia, color):
    """Luz del sol que llega desde la superficie: la red de líneas brillantes que hacen las olas."""
    l = M.luz(nombre, (0.4, 2.2, 4.6), (0, 2.4, 0), energia, (0.05, 0.05), color, tipo="SPOT"); d = l.data; d.spot_size = math.radians(96); d.spot_blend = 1.0; d.shadow_soft_size = 0.05; d.use_nodes = True; n = M.Nodos(d.node_tree); e = [q for q in d.node_tree.nodes if q.type == "EMISSION"][0]
    w = n("ShaderNodeValue"); no = n("ShaderNodeTexCoord").outputs["Normal"]; s = n("ShaderNodeSeparateXYZ", {"Vector": no}); u = n("ShaderNodeCombineXYZ", {"X": n.m("DIVIDE", s.outputs[0], s.outputs[2]), "Y": n.m("DIVIDE", s.outputs[1], s.outputs[2]), "Z": 0.0}).outputs[0]
    q = n.v("ADD", n.v("ADD", u, n.v("SCALE", n("ShaderNodeTexNoise", {"Vector": u, "Scale": 3.0, "Detail": 1.0}).outputs["Color"], esc=0.22)), n("ShaderNodeCombineXYZ", {"X": 0.0, "Y": 0.0, "Z": n.m("MULTIPLY", w.outputs[0], 0.11)}).outputs[0]); x = None
    for k, es in enumerate((5.2, 7.9)):
        v = n("ShaderNodeTexVoronoi", {"Vector": q, "Scale": es, }, voronoi_dimensions="3D", feature="F1"); r = n.m("POWER", n.m("MULTIPLY", v.outputs["Distance"], 1.55), 4.2); x = r if x is None else n.m("ADD", x, r)
    e.inputs["Strength"].default_value = 1.0; d.node_tree.links.new(n.m("ADD", n.m("MULTIPLY", x, 3.4), 0.10), e.inputs["Strength"]); return w
def cable_mar(color):
    """Cable armado: hilos trenzados con brea y la franja amarilla; deja ver el pulso por dentro."""
    r, NA, ys = 0.030, 48, np.linspace(-1.6, 9.0, 620); C = np.array([(eje(y), y, fondo(eje(y), y) + r * (0.62 + 0.30 * math.sin(y * 1.9 + 1.0))) for y in ys]); d = np.gradient(C, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); a = np.cross(d, (0, 0, 1.0)); a /= np.linalg.norm(a, axis=1, keepdims=True); b_ = np.cross(a, d)
    an = np.linspace(0, 2 * np.pi, NA, endpoint=False); S = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); hi = 26; f = np.abs(np.sin((an[None] * hi / 2 + S[:, None] * 40))) ** 0.55; R_ = r * (0.93 + 0.07 * f)
    V = (C[:, None] + R_[..., None] * (np.cos(an)[None, :, None] * a[:, None] + np.sin(an)[None, :, None] * b_[:, None])).reshape(-1, 3); i = np.arange(len(ys) - 1)[:, None] * NA; j = np.arange(NA)[None]; q = np.stack([i + j, i + (j + 1) % NA, i + NA + (j + 1) % NA, i + NA + j], -1).reshape(-1, 4)[:, ::-1]
    m, n, b, _ = M.nuevo("cable_mar"); at = lambda k: n("ShaderNodeAttribute", attribute_name=k).outputs["Fac"]; s, fr, y = at("s"), at("franja"), at("y"); P = n("ShaderNodeNewGeometry").outputs["Position"]; mu = n.rango(n.ruido(P, 11, 5, 0.7), 0.50, 0.70); t = n("ShaderNodeValue")
    n.pon(b, "Base Color", n.mezcla(n.m("MULTIPLY", mu, 0.75), n.mezcla(fr, (0.012, 0.012, 0.013), (0.42, 0.26, 0.015)), (0.10, 0.095, 0.070))); n.pon(b, "Roughness", n.m("ADD", 0.42, n.m("MULTIPLY", mu, 0.4))); n.pon(b, "Coat Weight", 0.25)
    # cuánto hace que pasó el pulso por este punto: cabeza corta y cola larga
    x = n.m("SUBTRACT", n.m("MULTIPLY", t.outputs[0], VEL), n.m("ADD", y, 2.2)); x = n.m("FLOORED_MODULO", x, VEL * CADA); p_ = n.m("MULTIPLY", n.m("EXPONENT", n.m("MULTIPLY", x, -2.3)), n.rango(x, 0.0, 0.05)); hu = n.m("ADD", 0.25, n.m("MULTIPLY", at("hueco"), 0.75))
    n.pon(b, "Emission Color", color); n.pon(b, "Emission Strength", n.m("MULTIPLY", n.m("MULTIPLY", p_, hu), 62.0))
    k = np.repeat(np.arange(len(ys)), NA); A = np.tile(an, len(ys)); fase = (A * hi / 2 + S[k] * 40) / np.pi; M.malla_obj("cable", V, q, None, dict(s=S[k], y=C[k, 1], franja=((np.floor(fase) % hi) < 3).astype(np.float32), hueco=(1 - np.clip(f.reshape(-1), 0, 1)) ** 1.2), M.sin_muestreo(m)); return t.outputs[0]
def roca(nombre, r, seed, mat):
    import bmesh
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1.0); rn = random.Random(seed); o = Vector((rn.uniform(0, 90), rn.uniform(0, 90), rn.uniform(0, 90))); e = (rn.uniform(.8, 1.3), rn.uniform(.7, 1.1), rn.uniform(.45, .75))
    for v in bm.verts:
        q = v.co.copy(); h = 1 + 0.42 * noise.noise(q * 1.1 + o) + 0.20 * noise.noise(q * 2.6 + o) + 0.07 * noise.noise(q * 7 + o) + 0.03 * noise.noise(q * 17 + o); v.co = Vector((q.x * h * e[0], q.y * h * e[1], q.z * h * e[2])) * r
    me = bpy.data.meshes.new(nombre); bm.to_mesh(me); bm.free(); me.materials.append(mat); [setattr(f, "use_smooth", True) for f in me.polygons]; return me
def pez(mat):
    import bmesh
    N, K = 22, 14; V, F = [], []
    for i in range(N):
        u = i / (N - 1); x = 0.5 - u; g = math.sin(math.pi * min(1, u * 0.93 + 0.02)) ** 0.75; al, an = 0.150 * g * (1 - 0.35 * u), 0.062 * g * (1 - 0.45 * u); V += [(x, an * math.cos(a), al * math.sin(a)) for a in [2 * math.pi * k / K for k in range(K)]]
    F = [(i * K + k, i * K + (k + 1) % K, (i + 1) * K + (k + 1) % K, (i + 1) * K + k) for i in range(N - 1) for k in range(K)]; b = len(V); V += [(-0.44, 0, 0.020), (-0.44, 0, -0.020), (-0.68, 0, 0.155), (-0.60, 0, 0), (-0.68, 0, -0.155), (0.12, 0, 0.135), (-0.20, 0, 0.105), (-0.10, 0, 0.205), (0.02, 0, -0.130), (-0.18, 0, -0.100), (-0.14, 0, -0.180)]; F += [(b, b + 2, b + 3), (b, b + 3, b + 1), (b + 1, b + 3, b + 4), (b + 5, b + 7, b + 6), (b + 8, b + 9, b + 10)]
    me = bpy.data.meshes.new("pez"); me.from_pydata(V, [], F); me.materials.append(mat); [setattr(f, "use_smooth", True) for f in me.polygons]; return me
def arma(p):
    T = Toma(); rn = random.Random(4); oro = tuple(p.get("color", (1.0, 0.50, 0.10)))
    # arena: malla fina cerca de la cámara
    nx, ny = 260, 520; X, Y = np.meshgrid(np.sign(np.linspace(-1, 1, nx)) * np.abs(np.linspace(-1, 1, nx)) ** 1.7 * 5.5, -1.8 + np.linspace(0, 1, ny) ** 1.6 * 12); Zz = np.array([[fondo(x, y) for x in X[0]] for y in Y[:, 0]]); ex = np.array([eje(y) for y in Y[:, 0]])[:, None]; Zz += 0.020 * np.exp(-((np.abs(X - ex) - 0.055) / 0.030) ** 2)
    V = np.stack([X, Y, Zz], -1).reshape(-1, 3); i = np.arange(ny - 1)[:, None] * nx; j = np.arange(nx - 1)[None]; M.malla_obj("arena", V, np.stack([i + j, i + j + 1, i + nx + j + 1, i + nx + j], -1).reshape(-1, 4), None, None, arena()); tc = cable_mar(oro)
    mr, n, b, _ = M.nuevo("roca"); P = n("ShaderNodeTexCoord").outputs["Object"]; a = n.ruido(P, 6, 7, 0.7); up = n.rango(n.v("DOT_PRODUCT", n("ShaderNodeNewGeometry").outputs["Normal"], (0, 0, 1)), 0.35, 0.95); n.pon(b, "Base Color", n.mezcla(n.m("MULTIPLY", up, 0.75), n.mezcla(a, (0.022, 0.024, 0.024), (0.085, 0.080, 0.070)), (0.17, 0.15, 0.115))); n.pon(b, "Roughness", 0.85); n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.6, "Distance": 0.02, "Height": n.ruido(P, 24, 6, 0.72)}).outputs[0])
    for k, (x, y, r) in enumerate(((-0.62, 0.95, 0.17), (0.78, 1.55, 0.24), (0.50, 1.10, 0.075), (-0.95, 2.2, 0.34), (1.45, 3.1, 0.55), (-1.7, 3.9, 0.7), (0.45, 3.0, 0.12), (-0.42, 0.42, 0.045), (-0.50, 2.9, 0.10), (2.6, 5.6, 1.0), (-2.9, 6.6, 1.1), (0.34, 0.60, 0.030))): Z.copia("roca", roca(f"roca{k}", r, k, mr), (x, y, fondo(x, y) + r * 0.12), (0, 0, k * 1.3))
    pd = [roca(f"pd{k}", 1.0, 40 + k, mr) for k in range(3)]
    for k in range(130): y = -0.9 + 5.5 * rn.random() ** 1.5; x = rn.uniform(-1.6, 1.6); r = rn.uniform(0.004, 0.016); o = Z.copia("piedra", pd[k % 3], (x, y, fondo(x, y) + r * 0.2), (0, 0, rn.uniform(0, 6))); o.scale = (r, r, r)
    # nieve marina y burbujas: puntos que flotan
    import bmesh
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0); mo = bpy.data.meshes.new("mota"); bm.to_mesh(mo); bm.free(); mo.materials.append(M.emisor("mota", (0.45, 0.85, 1.0), 0.55, lampara=False)); motas = bpy.data.objects.new("motas", None); bpy.context.scene.collection.objects.link(motas); T.mov.append(motas)
    for k in range(230): r = rn.uniform(0.0010, 0.0034); o = Z.copia("m", mo, (rn.uniform(-1.3, 1.3), rn.uniform(-0.7, 4.2), rn.uniform(0.05, 1.5))); o.scale = (r, r, r); o.parent = motas
    # rayos de luz que bajan de la superficie
    mr2 = bpy.data.materials.new("rayo"); mr2.node_tree.nodes.clear(); nr = M.Nodos(mr2.node_tree); uv = nr("ShaderNodeSeparateXYZ", {"Vector": nr("ShaderNodeTexCoord").outputs["UV"]}); bo = nr.m("MULTIPLY", nr.rango(uv.outputs[0], 0.0, 0.5), nr.rango(uv.outputs[0], 1.0, 0.5)); fa = nr.m("MULTIPLY", bo, nr.rango(uv.outputs[1], 0.05, 1.0)); fz = nr("ShaderNodeValue"); fz.outputs[0].default_value = 0.30
    nr("ShaderNodeOutputMaterial", {"Surface": nr("ShaderNodeAddShader", {0: nr("ShaderNodeBsdfTransparent"), 1: nr("ShaderNodeEmission", {"Color": (0.16, 0.62, 0.85), "Strength": nr.m("MULTIPLY", fa, fz.outputs[0])})})}); M.sin_muestreo(mr2); ry = []
    for k, (x, y, w, g) in enumerate(((-1.9, 4.6, 0.8, 0.26), (-0.7, 5.4, 0.5, 0.20), (0.5, 5.0, 0.9, 0.16), (1.6, 5.8, 0.6, 0.10), (2.7, 6.4, 1.0, 0.05))): o = sets.plano("rayo", (x, y, 2.2), (w, 5.6), mr2, (math.pi / 2, g, 0)); o.visible_shadow = False; o.visible_glossy = False; o.visible_diffuse = False; ry.append((o, x)); T.mov.append(o)
    # peces al fondo
    mp = pez(M.simple("pez", (0.10, 0.13, 0.15), 0.35, 0.4)); pe = []
    for k in range(int(p.get("peces", 9))): o = Z.copia("pez", mp); s = rn.uniform(0.17, 0.27); o.scale = (s, s, s); pe.append((o, rn.uniform(-0.6, 1.9), rn.uniform(2.3, 3.8), rn.uniform(0.72, 1.35), rn.uniform(0, 6), rn.uniform(0.30, 0.42))); T.mov.append(o)
    w = causticas("sol", 640, (0.42, 0.86, 1.0)); M.luz("superficie", (0, 2.0, 5.0), (0, 2.0, 0), 130, (5, 5), (0.16, 0.55, 0.80)); M.luz("contra", (-1.8, 4.6, 1.3), (0, 1.0, 0.1), 34, (0.6, 1.6), (0.12, 0.60, 0.90)); pl = [M.luz(f"pulso{k}", (0, 0, 0.1), (0, 0, 0), 0.0, (0.06, 0.06), oro, tipo="POINT") for k in range(2)]; [setattr(q.data, "shadow_soft_size", 0.05) for q in pl]
    T.mov += pl; T.props += [(q.data, "energy") for q in pl] + [(tc, "default_value"), (w.outputs[0], "default_value"), (fz.outputs[0], "default_value")]
    cam = base.camara((0, -1, 0.3), (0, 0, 0), 32, 2.6); mv = T.camara(cam, [(0, (-0.17, -0.62, 0.205), (0.05, 0.85, 0.150), (0.05, 0.25, 0.05), 30), (1, (-0.02, 0.30, 0.255), (0.16, 1.95, 0.185), (0.12, 1.15, 0.05), 31)], DUR, curva=lambda k: lim(k), temblor=0.006)
    def anima(t):
        mv(t); tc.default_value = t; w.outputs[0].default_value = t; motas.location = (0.05 * math.sin(t * .5), -0.05 * t, 0.018 * t + 0.02 * math.sin(t * .8)); fz.outputs[0].default_value = 0.30 + 0.08 * math.sin(t * 0.9)
        for o, x in ry: o.location.x = x + 0.12 * math.sin(t * 0.35 + x)
        for o, x, y, z, f, v in pe: o.location = (x - v * t, y + 0.05 * math.sin(t + f), z + 0.03 * math.sin(t * 1.4 + f)); o.rotation_euler = (0, 0.05 * math.sin(t * 1.1 + f), math.pi + 0.10 * math.sin(t * 7.5 + f))
        for k, q in enumerate(pl): x = (t * VEL - k * VEL * CADA) % (2 * VEL * CADA); y = x - 2.2; q.location = (eje(y), y - 0.10, fondo(eje(y), y) + 0.115); q.data.energy = 15.0 * lim((y + 1.7) / 0.5) * lim((8.5 - y) / 2.0)
    T.anima = anima
    return T
