"""
Una represa seca: barro cuarteado hasta donde alcanza la vista, un bote varado y el sol de frente. Al comienzo hay sombra de nube; en `sombra` la nube se va
y el sol pega directo. 1 unidad = 1 m.
p: sombra = segundo en que se va la sombra (−9 = ya pega el sol); plano = "bote" | "grieta" (más cerca del suelo).
"""
import bpy, math, random, numpy as np
from mathutils import Vector, noise
import mat as M, base, sets, bote as Bo
from oceano import cielo_tarde
from toma import Toma, suave, mix, lim
DUR = 6.0
def vn(x, y, fr, seed):
    """Ruido suave con numpy (rápido para mallas grandes)."""
    g = np.random.default_rng(seed).random((256, 256)); X, Y = x * fr, y * fr; i, j = np.floor(X).astype(int), np.floor(Y).astype(int); u, v = X - i, Y - j; u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v); q = lambda a, b: g[(i + a) & 255, (j + b) & 255]
    return (q(0, 0) * (1 - u) + q(1, 0) * u) * (1 - v) + (q(0, 1) * (1 - u) + q(1, 1) * u) * v
def barro(x0, x1, y0, y1, paso, lado=0.17, seed=5):
    """Altura y datos del barro cuarteado: placas con los bordes levantados y grietas hondas."""
    xs, ys = np.arange(x0, x1, paso), np.arange(y0, y1, paso); X, Y = np.meshgrid(xs, ys); wx = X + 0.050 * (vn(X, Y, 5, 1) - .5) + 0.018 * (vn(X, Y, 21, 2) - .5); wy = Y + 0.050 * (vn(X, Y, 5, 3) - .5) + 0.018 * (vn(X, Y, 21, 4) - .5); r = np.random.default_rng(seed); J = r.random((512, 512, 2)) * 0.86 + 0.07; Q = r.random((512, 512, 3))
    ci, cj = np.floor(wx / lado).astype(int), np.floor(wy / lado).astype(int); mejor = np.full(X.shape, 9.0); sx = np.zeros(X.shape); sy = np.zeros(X.shape); ki = np.zeros(X.shape, int); kj = np.zeros(X.shape, int); K = [(a, b) for a in range(-2, 3) for b in range(-2, 3)]
    pt = lambda a, b: ((a + J[a & 511, b & 511, 0]) * lado, (b + J[a & 511, b & 511, 1]) * lado)
    for a, b in K: px, py = pt(ci + a, cj + b); d = np.hypot(px - wx, py - wy); m = d < mejor; mejor = np.where(m, d, mejor); sx, sy = np.where(m, px, sx), np.where(m, py, sy); ki, kj = np.where(m, ci + a, ki), np.where(m, cj + b, kj)
    bo = np.full(X.shape, 9.0)
    for a, b in K:
        px, py = pt(ci + a, cj + b); dx, dy = px - sx, py - sy; l = np.hypot(dx, dy); ok = l > 1e-6; l = np.where(ok, l, 1.0); d = (((px + sx) / 2 - wx) * dx + ((py + sy) / 2 - wy) * dy) / l; bo = np.where(ok, np.minimum(bo, d), bo)
    q = Q[ki & 511, kj & 511]; an = 0.0055 + 0.0075 * q[..., 0]; g = np.clip((bo - an * 0.35) / (an * 0.75), 0, 1); g = g * g * (3 - 2 * g); cu = np.exp(-np.maximum(bo - an, 0) / 0.020) * (0.004 + 0.012 * q[..., 1]); inc = ((wx - sx) * (q[..., 2] - .5) + (wy - sy) * (q[..., 0] - .5)) * 0.10; on = 0.10 * (vn(X, Y, 0.55, 7) - .5) + 0.030 * (vn(X, Y, 1.9, 8) - .5)
    H = on + g * (cu + inc + 0.0022 * (vn(X, Y, 70, 9) - .5)) - (1 - g) * 0.052; return X, Y, H, g, q[..., 1], np.clip(np.exp(-np.maximum(bo - an, 0) / 0.016), 0, 1)
def suelo_mat():
    m, n, b, _ = M.nuevo("barro"); P = n("ShaderNodeNewGeometry").outputs["Position"]; at = lambda k: n("ShaderNodeAttribute", attribute_name=k).outputs["Fac"]; g, q, bo = at("placa"), at("cual"), at("borde"); a, f = n.ruido(P, 2.4, 6, 0.62), n.ruido(P, 85, 5, 0.72)
    c = n.mezcla(n.rango(a, 0.32, 0.70), (0.245, 0.158, 0.092), (0.400, 0.285, 0.180)); c = n.mezcla(n.m("MULTIPLY", q, 0.42), c, (0.185, 0.115, 0.066)); c = n.mezcla(n.m("MULTIPLY", bo, 0.40), c, (0.500, 0.385, 0.262)); c = n.mezcla(n.rango(f, 0.35, 0.75, 0, 0.30), c, (0.150, 0.092, 0.054)); n.pon(b, "Base Color", n.mezcla(g, (0.030, 0.017, 0.010), c)); n.pon(b, "Roughness", 0.93); n.pon(b, "Specular IOR Level", 0.22)
    n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.55, "Distance": 0.0035, "Height": n.m("ADD", f, n.m("MULTIPLY", n.ruido(P, 330, 3, 0.6), 0.35))}).outputs[0]); return m
def malla(nombre, args, mat, baja=0.0):
    X, Y, H, g, q, bo = barro(*args); ny, nx = X.shape; i = np.arange(ny - 1)[:, None] * nx; j = np.arange(nx - 1)[None]; C = np.stack([i + j, i + j + 1, i + nx + j + 1, i + nx + j], -1).reshape(-1, 4); return M.malla_obj(nombre, np.stack([X.ravel(), Y.ravel(), H.ravel() - baja], 1), C, None, dict(placa=g.ravel(), cual=q.ravel(), borde=bo.ravel()), mat)
def loma(nombre, y, alto, col, seed, ancho=260, n_=520):
    xs = np.linspace(-ancho / 2, ancho / 2, n_); h = np.array([alto * (0.42 + 0.75 * noise.fractal(Vector((x * 0.028 / (alto / 9), seed * 3.1, 0)), 1.0, 2.1, 6)) for x in xs]); h = np.maximum(h, 0.2); V = np.concatenate([np.stack([xs, np.full(n_, y), np.full(n_, -3.0)], 1), np.stack([xs, np.full(n_, y), h], 1)]); a = np.arange(n_ - 1); C = np.stack([a, a + 1, n_ + a + 1, n_ + a], 1); m = bpy.data.materials.new(nombre); m.node_tree.nodes.clear(); n = M.Nodos(m.node_tree); n("ShaderNodeOutputMaterial", {"Surface": n("ShaderNodeEmission", {"Color": col, "Strength": 1.0})}); o = M.malla_obj(nombre, V, C, None, None, M.sin_muestreo(m)); o.visible_shadow = False; return o
def arma(p):
    T = Toma(); sm = float(p.get("sombra", 1.4)); cerca = p.get("plano") == "grieta"; mt = suelo_mat(); malla("cerca", (-1.9, 1.9, -0.6, 3.4, 0.0062), mt); malla("lejos", (-8, 8, 3.38, 17, 0.026), mt); sets.plano("fondo", (0, 160, -0.03), (420, 290), M.simple("lejos", (0.300, 0.205, 0.128), 0.95))
    s, bg = cielo_tarde(17.0, math.radians(-7), 0.080, 3.2, (1.0, 0.83, 0.60)); s.sun_disc = False
    loma("lomas1", 150, 15, (0.300, 0.205, 0.150), 1); loma("lomas2", 110, 9, (0.205, 0.130, 0.090), 2)
    raiz, _ = Bo.casco(3.0, 0.92, 0.42, 0.95, 0.9); raiz.location = (0.10, 4.05, -0.02); raiz.rotation_euler = (0.30, 0.035, math.radians(52)); cu = M.simple("cuerda", (0.36, 0.28, 0.18), 0.95); sets.cable("amarra", [(-1.05, 3.25, 0.40), (-1.18, 2.85, 0.07), (-0.92, 2.35, 0.03), (-1.10, 1.85, 0.02), (-0.72, 1.55, 0.03)], 0.011, cu)
    d = Vector((-0.20, 0.93, 0.36)).normalized(); l = bpy.data.lights.new("sol", "SUN"); l.energy = 7.5; l.angle = 0.011; l.color = M.temp(4000); so = bpy.data.objects.new("sol", l); bpy.context.scene.collection.objects.link(so); so.rotation_mode = "QUATERNION"; so.rotation_quaternion = d.to_track_quat("Z", "Y")
    # el disco del sol, para el resplandor
    ds = bpy.data.materials.new("disco"); ds.node_tree.nodes.clear(); nd = M.Nodos(ds.node_tree); em = nd("ShaderNodeEmission", {"Color": (1.0, 0.83, 0.56), "Strength": 0.0}); ve = nd("ShaderNodeValue"); nd("ShaderNodeOutputMaterial", {"Surface": nd("ShaderNodeMixShader", {0: ve.outputs[0], 1: nd("ShaderNodeBsdfTransparent"), 2: em})}); bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=4.2); di = bpy.context.active_object; di.location = d * 300; di.data.materials.append(M.sin_muestreo(ds)); di.visible_shadow = False; di.visible_diffuse = False
    # la sombra de la nube: un techo con borde deshilachado que se corre
    mn = bpy.data.materials.new("nube"); mn.node_tree.nodes.clear(); nn = M.Nodos(mn.node_tree); P = nn("ShaderNodeNewGeometry").outputs["Position"]; co = nn("ShaderNodeValue"); X = nn("ShaderNodeSeparateXYZ", {"Vector": P}).outputs[0]; bo = nn.rango(nn.m("ADD", nn.m("SUBTRACT", X, co.outputs[0]), nn.m("MULTIPLY", nn.m("SUBTRACT", nn.ruido(P, 0.35, 6, 0.6), 0.5), 5.5)), -0.9, 0.9); nn("ShaderNodeOutputMaterial", {"Surface": nn("ShaderNodeMixShader", {0: bo, 1: nn("ShaderNodeBsdfTransparent"), 2: nn("ShaderNodeBsdfDiffuse", {"Color": (0, 0, 0)})})}); nu = sets.plano("nube", (d.x * 26, d.y * 26 + 6, d.z * 26), (90, 60), mn); nu.visible_camera = nu.visible_glossy = nu.visible_diffuse = False
    M.luz("rebote", (0.4, -2.2, 1.6), (0, 2.2, 0.2), 26, (2.2, 1.6), (1.0, 0.72, 0.48)); T.lente = dict(resplandor=0.62, umbral=0.90, tam=0.66, dispersion=0.012, niebla=((0.62, 0.40, 0.25), 3.0, 190.0, 0.62)); T.props += [(co.outputs[0], "default_value"), (ve.outputs[0], "default_value"), (em.inputs["Strength"], "default_value"), (bg.inputs["Strength"], "default_value")]
    cam = base.camara((0, -1, 0.4), (0, 3, 0.4), 34, 5.0)
    ruta = [(0, (-0.42, -0.55, 0.20), (0.02, 2.2, 0.42), (0, 1.6, 0.05), 32), (1, (-0.12, 0.35, 0.115), (0.05, 3.2, 0.33), (0, 1.5, 0.0), 32)] if cerca else [(0, (0.55, -0.85, 0.62), (0.08, 3.6, 0.86), (0.1, 3.4, 0.3), 36), (1, (0.12, 0.10, 0.36), (0.06, 3.6, 0.62), (0.1, 3.2, 0.2), 36)]
    mv = T.camara(cam, ruta, DUR, curva=lambda k: lim(k), temblor=0.004)
    def anima(q): mv(q); k = suave((q - sm) / 1.3); co.outputs[0].default_value = d.x * 26 + mix(-16, 13, k); ks = suave((q - sm - 0.35) / 0.8); ve.outputs[0].default_value = ks; em.inputs["Strength"].default_value = 4 + 420 * ks; bg.inputs["Strength"].default_value = mix(0.032, 0.062, k)
    T.anima = anima
    return T
