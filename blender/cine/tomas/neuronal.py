"""
Una red neuronal construida de verdad: esferas de vidrio con un filamento adentro, colgadas en marcos de metal y unidas con fibra óptica.
La información sube capa por capa: el pulso viaja por la fibra y la esfera se enciende cuando le llega.
p: robot (color o null), camara ("orbita" | "dentro"), color (de los pulsos), aprende (true = al principio falla en rojo y termina en verde).
"""
import bpy, math, random, numpy as np
from mathutils import Vector
import mat as M, base, sets, piezas as Z, arma as A, post
from toma import Toma, suave, mix, pulso, lim
from robot_retrato import COL, parpadeo
DUR = 5.0
LENTE = dict(resplandor=0.65, umbral=0.8, tam=0.6, dispersion=0.012, niebla=((0.010, 0.016, 0.030), 2.2, 9.0, 0.8))
CAPAS = [(3, 2, 0.62), (4, 3, 1.02), (5, 3, 1.44), (4, 3, 1.86), (2, 2, 2.26)]; PX, PY = 0.245, 0.235; CICLO = 2.2; PASO = 0.40

def tubos(caminos, r, lados=6):
    """Malla única con todas las fibras; atributos: s (0..1 a lo largo), ini (cuándo sale el pulso), fz (qué tan fuerte)."""
    V, C, S_, I_, F_ = [], [], [], [], []; n0 = 0
    for pts, ini, fz in caminos:
        P = np.asarray(pts, np.float32); k = len(P); d = np.gradient(P, axis=0); d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
        a = np.cross(d, (0.31, 0.95, 0.05)); a /= np.linalg.norm(a, axis=1, keepdims=True); b = np.cross(d, a); an = np.linspace(0, 2 * np.pi, lados, endpoint=False)
        V.append((P[:, None] + r * (np.cos(an)[None, :, None] * a[:, None] + np.sin(an)[None, :, None] * b[:, None])).reshape(-1, 3))
        i = np.arange(k - 1)[:, None] * lados; j = np.arange(lados)[None]; j2 = (j + 1) % lados; q = np.stack([i + j, i + j2, i + lados + j2, i + lados + j], -1).reshape(-1, 4) + n0
        C.append(q); S_.append(np.repeat(np.linspace(0, 1, k), lados)); I_.append(np.full(k * lados, ini)); F_.append(np.full(k * lados, fz)); n0 += k * lados
    return np.concatenate(V), np.concatenate(C), dict(s=np.concatenate(S_), ini=np.concatenate(I_), fz=np.concatenate(F_))

def arma(p):
    T = Toma(); rn = random.Random(p.get("seed", 6)); col = tuple(p.get("color", (0.10, 0.60, 1.0))); apr = bool(p.get("aprende"))
    # ---- nodos
    nodos = [[Vector(((i - (nx - 1) / 2) * PX + rn.uniform(-.02, .02), (j - (ny - 1) / 2) * PY + rn.uniform(-.02, .02), z + rn.uniform(-.015, .015))) for i in range(nx) for j in range(ny)] for nx, ny, z in CAPAS]
    act = [[rn.random() < 0.62 for _ in c] for c in nodos]; act[0] = [True] * len(nodos[0])
    fib = []
    for c in range(len(nodos) - 1):
        for i, a in enumerate(nodos[c]):
            for j, b in enumerate(nodos[c + 1]):
                if rn.random() > (0.62 if len(nodos[c]) * len(nodos[c + 1]) > 80 else 0.85): continue
                k = np.linspace(0, 1, 26)[:, None]; A0, B0 = np.array(a), np.array(b); h = np.array((0, 0, (B0 - A0)[2] * 0.55)); m = rn.uniform(-.03, .03)
                pts = (1 - k) ** 3 * A0 + 3 * (1 - k) ** 2 * k * (A0 + h) + 3 * (1 - k) * k ** 2 * (B0 - h) + k ** 3 * B0 + np.sin(k * np.pi) * np.array((m, m * .7, 0))
                on = act[c][i] and act[c + 1][j]; fib.append((pts, c * PASO + rn.uniform(-.05, .05), rn.uniform(0.6, 1.0) if on else rn.choice([0.0, 0.0, 0.14])))
    V, C, at = tubos(fib, 0.0016)
    m, n, b, _ = M.nuevo("fibra"); t = n("ShaderNodeValue"); s, i, f = [n("ShaderNodeAttribute", attribute_name=x).outputs["Fac"] for x in ("s", "ini", "fz")]
    x = n.m("DIVIDE", n.m("SUBTRACT", n.m("FLOORED_MODULO", n.m("SUBTRACT", t.outputs[0], i), CICLO), n.m("MULTIPLY", s, PASO * 0.92)), 0.10)  # tiempo desde que pasó el pulso por ese punto
    pul = n.m("MULTIPLY", n.m("GREATER_THAN", x, 0.0), n.m("EXPONENT", n.m("MULTIPLY", x, -1.0))); em = n.m("MULTIPLY", n.m("ADD", n.m("MULTIPLY", pul, 20.0), 0.10), n.m("ADD", f, 0.02))
    tono = n("ShaderNodeValue"); tono.outputs[0].default_value = 1.0
    ck = n.mezcla(tono.outputs[0], (1.0, 0.06, 0.03), (0.10, 1.0, 0.35)) if apr else None
    n.pon(b, "Base Color", (0.5, 0.6, 0.7)); n.pon(b, "Roughness", 0.18); n.pon(b, "Transmission Weight", 0.6); n.pon(b, "Emission Color", ck if apr else col); n.pon(b, "Emission Strength", em)
    M.malla_obj("fibras", V, C, None, at, M.sin_muestreo(m))
    # ---- esferas: vidrio, casquillo de metal y filamento
    vid, nv, bv, _ = M.nuevo("vidrio"); nv.pon(bv, "Base Color", (0.95, 0.98, 1.0)); nv.pon(bv, "Roughness", 0.0); nv.pon(bv, "Transmission Weight", 1.0); nv.pon(bv, "IOR", 1.46); nv.pon(bv, "Coat Weight", 0.5); nv.pon(bv, "Coat Roughness", 0.02)
    lat = M.aluminio("laton", "Z", (0.80, 0.55, 0.24), 0.24, 0.5); R0 = 0.052
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=R0); esf = bpy.context.active_object; me = esf.data; bpy.data.objects.remove(esf); [setattr(q, "use_smooth", True) for q in me.polygons]; me.materials.append(vid)
    j = Z.Junta(dict(l=lat)); j.cil((0, 0, -R0 * 0.99), 0.0135, 0.016, "l", "Z", 28, 0.002); j.cil((0, 0, -R0 * 1.22), 0.0085, 0.012, "l", "Z", 22, 0.002); j.cil((0, 0, R0 * 1.02), 0.0085, 0.010, "l", "Z", 22, 0.002); cas = j.malla("casquillo")
    nuc = []
    for c, capa in enumerate(nodos):
        for q, a in enumerate(capa):
            Z.copia("esfera", me, a); Z.copia("casq", cas, a); mm = bpy.data.materials.new(f"nuc{c}-{q}"); mm.node_tree.nodes.clear(); nn = M.Nodos(mm.node_tree); e = nn("ShaderNodeEmission", {"Color": col if not apr else (0.2, 1.0, 0.45), "Strength": 1.0}); nn("ShaderNodeOutputMaterial", {"Surface": e})
            k = Z.Junta(dict(n=mm)); [k.cil((0, 0, -0.014 + w * 0.0040), 0.0062 - 0.0004 * abs(w - 3.5), 0.0016, "n", "Z", 14, 0.0005) for w in range(8)]; k.cil((0, 0, 0), 0.0022, 0.034, "n", "Z", 10, 0.0004); k.objeto("nuc", a)
            nuc.append((e.inputs["Strength"], e.inputs["Color"], c, act[c][q], rn.uniform(-.04, .04), rn.random()))
    # ---- marcos y tensores
    ng = sets.acero_pintado("marco", (0.018, 0.019, 0.021), 0.34); fr = Z.Junta(dict(n=ng, a=M.simple("acero2", (0.4, 0.4, 0.42), 0.25, 1.0))); W, D = 0.66, 0.42
    for nx, ny, z in CAPAS:
        fr.caja((0, D, z - 0.080), (2 * W, 0.010, 0.010), "n", 0.002)
        for k in range(ny): fr.cil((0, (k - (ny - 1) / 2) * PY, z - 0.080), 0.0012, 2 * W, "a", "X", 8, 0)
    for sx in (-1, 1):
        fr.cil((sx * W, D, 1.75), 0.0028, 3.5, "a", "Z", 8, 0)
    fr.objeto("marcos")
    sets.plano("piso", (0, 1, 0), (12, 12), sets.concreto("pulido", (0.020, 0.021, 0.024), 0.10)); sets.plano("fondo", (0, 4.6, 2.4), (12, 6), sets.acero_pintado("pared", (0.012, 0.013, 0.017), 0.5), (math.pi / 2, 0, 0))
    for k, x in enumerate((-2.1, -1.25, 1.2, 2.2)): sets.tubo_led((x, 4.3, 1.6), 2.9, (0.16, 0.38, 1.0) if k % 2 else (1.0, 0.42, 0.14), 3.4, 0.012)
    # motas en el aire
    pol = Z.Junta(dict(p=M.emisor("mota", (0.55, 0.75, 1.0), 0.8, lampara=False)))
    for _ in range(150): pol.caja((rn.uniform(-1.3, 1.3), rn.uniform(-2.2, 1.6), rn.uniform(0.2, 2.7)), (0.0016,) * 3, "p", 0)
    mo = pol.objeto("motas"); T.mov.append(mo)
    M.luz("alta", (-1.3, -1.2, 3.1), (0, 0, 1.4), 26, (0.5, 1.6), (0.75, 0.86, 1.0)); M.luz("contra", (1.8, 1.8, 2.2), (0, 0, 1.4), 40, (0.4, 2.0), (1.0, 0.55, 0.28)); M.luz("contra2", (-1.9, 1.6, 1.6), (0, 0, 1.4), 26, (0.4, 2.0), (0.25, 0.5, 1.0))
    r = None
    if p.get("robot"):
        r = A.Robot("a", COL[p["robot"]], cal=1.0, pos=(-0.255, -0.74, 0.04), giro=math.pi - 0.42); T.mov += r.huesos(); M.luz("borde", (-1.1, -0.2, 1.2), (-0.25, -0.74, 0.5), 16, (0.2, 1.0), (0.4, 0.7, 1.0))
    if p.get("camara") == "dentro": ruta = [(0, (0.42, -1.25, 0.95), (0.02, 0.1, 1.30), (0.10, -0.2, 1.12), 34), (1, (-0.30, -0.92, 1.62), (0.02, 0.2, 1.62), (-0.05, -0.1, 1.62), 34)]; f = 1.5
    elif r: ruta = [(0, (0.70, -3.55, 0.80), (0.0, 0, 1.12), (0.1, -0.2, 1.3), 41), (1, (0.08, -3.05, 0.95), (0.0, 0, 1.18), (0.0, -0.2, 1.4), 42)]; f = 1.6
    else: ruta = [(0, (1.55, -3.0, 1.05), (0, 0, 1.42), (0.1, -0.2, 1.4), 44), (1, (0.35, -3.15, 1.55), (0, 0, 1.46), (0, -0.2, 1.46), 46)]; f = 1.5
    cam = base.camara((0, -3, 1), (0, 0, 1.4), 45, f); mv = T.camara(cam, ruta, DUR, temblor=0.003)
    T.props += [(t.outputs[0], "default_value"), (tono.outputs[0], "default_value")] + [(a, "default_value") for a, *_ in nuc] + ([(q[1], "default_value") for q in nuc] if apr else [])
    def anima(q):
        mv(q); t.outputs[0].default_value = q + 0.55; mo.location = (0.03 * math.sin(q * .5), 0.02 * q, 0.035 * q); k = suave((q - DUR * 0.42) / (DUR * 0.25)); tono.outputs[0].default_value = k
        for a, cc, c, on, d, w in nuc:
            z = (q + 0.55 - (c * PASO + d)) % CICLO; br = math.exp(-z / 0.42) if on else 0.0; a.default_value = 1.1 + 58 * br * (0.6 + 0.4 * w) + 0.25 * math.sin(q * 9 + w * 30)
            if apr: cc.default_value = (*[mix(x, y, k) for x, y in zip((1.0, 0.07, 0.03), (0.12, 1.0, 0.38))], 1)
        if r:
            u = pulso(q, 1.0, 4); r.cara(-0.10 + 0.25 * suave(q / 4) + u[0] * 0.012, -0.34 - 0.10 * suave(q / 3) + u[1] * 0.01, 0.05); r.brazo(1, 0.15, 0.10, 0.3 + u[2] * 0.03); r.brazo(-1, 0.18, 0.10, 0.35)
    T.anima = anima; T.puntos = [tuple(a) for c in nodos for a in c]
    return T
