"""
Agua a escala real en una cuchara sopera (15 ml): para decir cuánta es. p.fase "gota": macro de una gota de 0,002 ml al lado de una semilla de ajonjolí; "llena": el agua sube por pasos,
p.ml = [[segundo en que empieza, mililitros a los que llega], …] (por defecto [[0.3, 1], [2.9, 12]]). El nivel sale del volumen de verdad de la cuchara.
"""
import bpy, bmesh, math, random, numpy as np
from mathutils import Vector
import mat as M, base, sets, piezas as Z
from liquido import bebida, vidrio, chorro, corta, esfera, tarjeta_luz
from toma import Toma, suave, mix, pulso, lim
DUR = 4.0; A_, B_, D_ = 0.0310, 0.0220, 0.0110  # semiejes y hondo del cuenco: 15,7 ml
LENTE = dict(resplandor=0.35, umbral=1.0, tam=0.5, dispersion=0.012)
def alto(ml):
    """Altura del agua para un volumen (cuenco = medio elipsoide)."""
    v = max(0.0, ml) * 1e-6; lo, hi = 0.0, D_
    for _ in range(40): h = (lo + hi) / 2; lo, hi = (h, hi) if math.pi * A_ * B_ * h * h * (3 * D_ - h) / (3 * D_ * D_) < v else (lo, h)
    return h
def forma(X, Y): return X, Y * (1 - 0.16 * X / A_)  # la punta es más angosta
def fondo(x, y, e=0.0): y = y / (1 - 0.16 * x / A_); return -D_ * math.sqrt(max(0.0, 1 - (x / A_) ** 2 - (y / B_) ** 2)) + e
def malla_agua(h, nr=26, na=96):
    """Agua entre el cuenco y el nivel -D+h: tapa de arriba y fondo pegado al metal."""
    z = -D_ + h; k = math.sqrt(max(1e-6, 1 - (z / D_) ** 2)); a = np.linspace(0, 2 * np.pi, na, endpoint=False); V = []
    for r in np.linspace(0, 1, nr): X, Y = forma(A_ * k * r * np.cos(a), B_ * k * r * np.sin(a)); m = 0.00055 * np.exp(-((1 - r) * A_ * k) / 0.0011); V.append(np.stack([X, Y, np.full(na, z) + m * min(1.0, h / 0.002)], -1))
    for r in np.linspace(1, 0, nr): X0, Y0 = A_ * k * r * np.cos(a), B_ * k * r * np.sin(a); X, Y = forma(X0, Y0); V.append(np.stack([X, Y, -D_ * np.sqrt(np.maximum(0, 1 - (X0 / A_) ** 2 - (Y0 / B_) ** 2)) - 0.00002], -1))
    return np.concatenate(V)
def arma(p):
    T = Toma(); rn = random.Random(5); c = bpy.context.scene.cycles; c.transmission_bounces, c.max_bounces = 10, 12; gota = p.get("fase", "llena") == "gota"; GI = 0.0 if gota else -math.pi / 2  # llena: la punta mira a la cámara y el mango se va al fondo
    # cuchara: cuenco de doble pared y mango
    ac, k, b, _ = M.nuevo("acero_i"); co = k("ShaderNodeTexCoord").outputs["Object"]; ry = k.ruido(k("ShaderNodeMapping", {"Vector": co, "Scale": (90, 1400, 90)}).outputs[0], 1.0, 4, 0.7); k.pon(b, "Base Color", (0.74, 0.75, 0.77)); k.pon(b, "Metallic", 1.0); k.pon(b, "Roughness", k.m("ADD", 0.10, k.m("MULTIPLY", ry, 0.14))); k.pon(b, "Normal", k("ShaderNodeBump", {"Strength": 0.05, "Distance": 0.0001, "Height": ry}).outputs[0])
    na, nr = 120, 40; a = np.linspace(0, 2 * np.pi, na, endpoint=False); V, F = [], []; G = 0.0011
    anillos = [(r, -D_ * math.sqrt(max(0, 1 - r * r)), 0) for r in np.sin(np.linspace(0, math.pi / 2, nr))] + [(1.012, 0.0004, 1), (1.030, 0.0003, 1), (1.036, -0.0004, 1)] + [(r * 1.036, -(D_ + G) * math.sqrt(max(0, 1 - r * r)) - 0.0004, 1) for r in np.sin(np.linspace(math.pi / 2, 0, nr))]
    for r, z, _ in anillos: X, Y = forma(A_ * r * np.cos(a), B_ * r * np.sin(a)); V.append(np.stack([X, Y, np.full(na, z)], -1))
    F = [(i * na + j, i * na + (j + 1) % na, (i + 1) * na + (j + 1) % na, (i + 1) * na + j) for i in range(len(anillos) - 1) for j in range(na)]; me = bpy.data.meshes.new("cuenco"); me.from_pydata([tuple(v) for v in np.concatenate(V)], [], F); [setattr(f, "use_smooth", True) for f in me.polygons]; me.materials.append(ac)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); Z.copia("cuenco", me, (0, 0, 0), (0, 0, GI))
    S = []; n = 60  # mango: sale de la parte de atrás del cuenco
    for i in range(n):
        u = i / (n - 1); x = -A_ * 0.90 - 0.125 * u; w = 0.0062 - 0.0030 * math.exp(-((u - 0.16) / 0.10) ** 2) + 0.0030 * u; h = 0.0014 + 0.0016 * math.exp(-(u / 0.10) ** 2); z = 0.0002 + 0.0085 * math.sin(math.pi * min(1, u * 1.15) * 0.75) - 0.0045 * u; S.append([(x, w * math.cos(t) * (1 if abs(math.cos(t)) < 1 else 1), z + h * math.copysign(abs(math.sin(t)) ** 0.7, math.sin(t))) for t in np.linspace(0, 2 * math.pi, 28, endpoint=False)])
    me = bpy.data.meshes.new("mango"); q = 28; me.from_pydata([v for s in S for v in s], [], [(i * q + j, i * q + (j + 1) % q, (i + 1) * q + (j + 1) % q, (i + 1) * q + j) for i in range(n - 1) for j in range(q)] + [tuple(range((n - 1) * q, n * q))]); [setattr(f, "use_smooth", True) for f in me.polygons]; me.materials.append(ac); Z.copia("mango", me, (0, 0, 0), (0, 0, GI))
    # mesa de piedra oscura, apenas mojada
    md, k, b, _ = M.nuevo("piedra"); P = k("ShaderNodeNewGeometry").outputs["Position"]; v1, v2 = k.ruido(P, 40, 7, 0.65), k.ruido(P, 9, 5, 0.6); k.pon(b, "Base Color", k.mezcla(v1, (0.010, 0.012, 0.016), (0.040, 0.044, 0.052))); k.pon(b, "Roughness", k.rango(v2, 0.42, 0.60, 0.42, 0.06)); k.pon(b, "Normal", k("ShaderNodeBump", {"Strength": 0.25, "Distance": 0.0006, "Height": v1}).outputs[0]); sets.plano("mesa", (0, 0.4, -D_ - G - 0.0004), (3, 3), md)
    go = esfera(0.001, vidrio("agua_f", (1, 1, 1), 0.0, 1.33), 3, "gm")
    for _ in range(70): x, y = rn.uniform(-0.12, 0.12), rn.uniform(-0.07, 0.16); s = 0.35 + 2.0 * rn.random() ** 3; o = Z.copia("gm", go, (x, y, -D_ - G - 0.0003)); o.scale = (s, s * rn.uniform(.8, 1.1), s * .45)
    M.luz("contra", (-0.16, 0.34, 0.20), (0, 0, 0), 2.6, (0.05, 0.24), (0.42, 0.70, 1.0)); M.luz("clave", (0.20, 0.06, 0.32), (0, 0, 0), 2.4, (0.12, 0.12), (1.0, 0.90, 0.76)); tarjeta_luz("techo", (0.02, 0.10, 0.30), (0.30, 0.10), (0.92, 0.96, 1.0), 2.6, (0.35, 0, 0)); tarjeta_luz("lado", (0.28, -0.02, 0.10), (0.05, 0.26), (1.0, 0.74, 0.44), 5.0, (math.pi / 2, 0, math.pi / 2)); M.luz("frente", (-0.10, -0.40, 0.26), (0, 0, 0), 0.8, (0.2, 0.2), (0.85, 0.92, 1.0))
    for x, y, z, c_ in ((-0.30, 1.2, 0.16, (0.40, 0.66, 1.0)), (-0.06, 1.4, 0.26, (1.0, 0.70, 0.36)), (0.20, 1.3, 0.12, (0.45, 0.70, 1.0)), (0.40, 1.5, 0.30, (1.0, 0.62, 0.28)), (0.02, 1.7, 0.42, (0.5, 0.74, 1.0))): sets.cil("bk", (x, y, z), 0.022, 0.006, M.emisor("bk", c_, 6.0, lampara=False), "Y")
    if gota:
        # semilla de ajonjolí (3,1 × 1,9 × 0,9 mm) y la gota de 0,002 ml: media esfera de 1 mm de radio
        tc = float(p.get("cae", 0.75)); xs, ys = -0.0021, 0.0004; xg, yg = 0.0019, -0.0004; se, k, b, _ = M.nuevo("ajonjoli"); co = k("ShaderNodeTexCoord").outputs["Object"]; k.pon(b, "Base Color", k.mezcla(k.ruido(co, 1500, 4), (0.62, 0.44, 0.22), (0.86, 0.72, 0.48))); k.pon(b, "Roughness", 0.45); k.pon(b, "Subsurface Weight", 0.25); k.pon(b, "Subsurface Radius", (0.0006, 0.0004, 0.0002)); k.pon(b, "Normal", k("ShaderNodeBump", {"Strength": 0.5, "Distance": 0.00008, "Height": k.ruido(co, 2600, 3)}).outputs[0])
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=32, radius=1.0); [setattr(v, "co", Vector((v.co.x * 0.00155, v.co.y * 0.00095 * (1 - 0.48 * v.co.x) * (1 if v.co.x < 0.96 else 0.9), v.co.z * 0.00045 * (1 - 0.25 * v.co.x)))) for v in bm.verts]; me = bpy.data.meshes.new("semilla"); bm.to_mesh(me); bm.free(); [setattr(f, "use_smooth", True) for f in me.polygons]; me.materials.append(se); Z.copia("semilla", me, (xs, ys, fondo(xs, ys) + 0.00042), (0.05, 0.03, 0.75))
        ag = vidrio("agua", (0.97, 0.99, 1.0), 0.0, 1.333); go2 = esfera(0.00078, ag, 4, "gota"); g1 = Z.copia("gota", go2); T.mov.append(g1); zf = fondo(xg, yg); cam = base.camara((0, -.05, .03), (0, 0, -D_), 60, 7.0); f0 = (0.0004, 0, zf + 0.0005); mv = T.camara(cam, [(0, (0.010, -0.047, 0.026), (0.0002, 0, zf + 0.0012), f0, 62), (1, (0.002, -0.039, 0.021), (0.0002, 0, zf + 0.0010), f0, 62)], DUR, temblor=0.00010)
        def anima(t):
            mv(t); w = t - tc
            if w < 0: g1.location = (xg, yg, zf + 0.00078 + 0.5 * 9.8 * 0.10 * w * w * 4 + 0.0); g1.scale = (0.96, 0.96, 1.08)
            else: q = math.exp(-w * 7) * math.cos(w * 48); sz = 0.62 - 0.30 * q; sx = math.sqrt(1.0 / max(0.3, sz)) * 0.98; g1.scale = (sx, sx, sz); g1.location = (xg, yg, zf + 0.00078 * sz * 0.86)
        T.anima = anima; return T
    pasos = [(float(a_), float(b_)) for a_, b_ in p.get("ml", [[0.3, 1], [2.9, 12]])]; ini = float(p.get("ini_ml", 0.002)); vel = [max(0.35, 0.5 * math.sqrt(max(0.2, m)) * 0.62) for _, m in pasos]
    def ml(t):
        x = ini
        for (t0, m), d in zip(pasos, vel): x = mix(x, m, lim((t - t0) / d) ** 0.9) if t > t0 else x
        return x
    li, ond = bebida("agua", (0.58, 0.83, 1.0), 0.9, 0.45); T.props.append((ond, "default_value")); V0 = malla_agua(alto(ini)); nr, na = 26, 96; me = bpy.data.meshes.new("agua"); me.from_pydata([tuple(v) for v in V0], [], [(i * na + j, (i + 1) * na + j, (i + 1) * na + (j + 1) % na, i * na + (j + 1) % na) for i in range(2 * nr - 1) for j in range(na)]); [setattr(f, "use_smooth", True) for f in me.polygons]; me.materials.append(li); ob = Z.copia("agua", me, (0, 0, 0), (0, 0, GI))
    chs = []; xi, yi = 0.004, 0.002
    for q, ((t0, m), d) in enumerate(zip(pasos, vel)):
        mc, o2 = bebida(f"ch{q}", (0.93, 0.98, 1.0), 0.6, 0.95); me2 = chorro(0.0011 if m < 3 else 0.0024, 1.3 * d + 0.02, 18, 0.0012, 4 + q); me2.materials.append(mc); nv = corta(mc); T.props += [(nv, "default_value"), (o2, "default_value")]; o = Z.copia("chorro", me2, (0, 0, 9)); T.mov.append(o); chs.append((o, nv, o2, t0, d))
    cam = base.camara((0, -.12, .08), (0, 0, 0), 58, 5.0); mv = T.camara(cam, [(0, (0.050, -0.178, 0.112), (0.0, 0.010, 0.004), (0, -0.006, -0.004), 58), (1, (0.012, -0.160, 0.108), (0.0, 0.010, 0.004), (0, -0.006, -0.002), 58)], DUR, temblor=0.0003)
    def anima(t):
        mv(t); z = -D_ + alto(ml(t)); ond.default_value = t * 2.0; act = any(t0 < t < t0 + d + 0.35 for t0, d in ((x[3], x[4]) for x in chs))
        for o, nv, o2, t0, d in chs: o.location = (xi, yi, 0.12 - 1.3 * (t - t0 + 0.09)) if t > t0 - 0.10 else (0, 0, 9); nv.default_value = z; o2.default_value = t * 2
    def vivo(t): me.vertices.foreach_set("co", malla_agua(alto(ml(t))).astype(np.float32).ravel()); me.update(); me.update_tag(); ob.update_tag()
    T.anima = anima; T.vivo = vivo; return T
