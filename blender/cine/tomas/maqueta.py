"""
Maqueta de museo: un corte del Pacífico (agua caliente arriba, fría abajo) al lado de las montañas de Colombia, con nubes de algodón.
Las nubes de la tierra se deshacen en `nubes` y el aire sale en `aire`: sube del agua caliente, cruza y baja seco sobre las montañas. 1 unidad = 1 m.
p: nubes, aire (segundos; 99 = no pasa); abre = segundo en que la cámara ya muestra la maqueta entera; vista = "tierra" (arranca cerca de las montañas) | "entera".
"""
import bpy, math, random, numpy as np
from mathutils import Vector, noise
import mat as M, base, sets, piezas as Z
from neuronal import tubos
from toma import Toma, suave, mix, lim
DUR = 9.0
LENTE = dict(resplandor=0.55, umbral=0.85, tam=0.55, dispersion=0.012)
X0, XM, X1, Y0, Y1, F = -0.30, 0.0, 0.30, -0.19, 0.19, -0.125   # agua de X0 a XM, tierra de XM a X1; F = fondo del corte
def ola(x, y, t=0.0): return 0.0045 * math.sin(x * 46 + y * 17 + t) + 0.0032 * math.sin(x * 27 - y * 39 + 1.3 * t) + 0.0040 * noise.noise((x * 24, y * 24, 0.4 * t))
def sierra(x, y):
    """Tres cordilleras: altura del terreno sobre el nivel del mar."""
    u = (x - XM) / (X1 - XM); w0 = 0.085 * noise.noise((y * 7.0, x * 2.0, 2.0)) + 0.030 * noise.noise((y * 23.0, x * 9.0, 4.0)); h = 0.0035 + 0.006 * lim(u * 7)
    for c, a, w in ((0.27, 0.040, 0.105), (0.56, 0.056, 0.115), (0.84, 0.062, 0.120)): h += a * math.exp(-((u - c - w0) / w) ** 2) * (0.62 + 0.75 * (0.5 + 0.5 * noise.noise((y * 8.5, c * 31, 5.0))))
    f = 0; am = 1.0; fr = 13
    for _ in range(6): f += am * (1 - 2 * abs(noise.noise((x * fr + 3.1, y * fr, 7.7)))); am *= 0.50; fr *= 2.03
    return h + 0.0165 * f * lim((h - 0.004) * 24, 0.05, 1.0)
def bloque(nombre, alt, x0, x1, nx, ny, mat):
    """Cubo con la cara de arriba en relieve y los cuatro lados cortados a plomo."""
    xs, ys = np.linspace(x0, x1, nx), np.linspace(Y0, Y1, ny); H = np.array([[alt(float(x), float(y)) for x in xs] for y in ys]); V = [np.stack([np.tile(xs, ny), np.repeat(ys, nx), H.ravel()], 1)]; i = np.arange(ny - 1)[:, None] * nx; j = np.arange(nx - 1)[None]; C = [np.stack([i + j, i + j + 1, i + nx + j + 1, i + nx + j], -1).reshape(-1, 4)]; n0 = nx * ny
    def lado(ix, inv):
        nonlocal n0
        P = V[0][ix]; k = len(P); B = P.copy(); B[:, 2] = F; V.append(P.copy()); V.append(B); a = np.arange(k - 1); q = np.stack([a, a + 1, k + a + 1, k + a], -1) + n0; C.append(q[:, ::-1] if inv else q); n0 += 2 * k
    lado(np.arange(nx), True); lado(np.arange(nx) + (ny - 1) * nx, False); lado(np.arange(ny) * nx, False); lado(np.arange(ny) * nx + nx - 1, True)
    V, C = np.concatenate(V), np.concatenate(C); me = M.malla_obj(nombre, V, C, None, None, mat, enlazar=False); s = np.ones(len(C), bool); s[(nx - 1) * (ny - 1):] = False; me.polygons.foreach_set("use_smooth", s); return Z.copia(nombre, me)
def agua():
    m, n, b, _ = M.nuevo("resina"); P = n("ShaderNodeNewGeometry").outputs["Position"]; S = n("ShaderNodeSeparateXYZ", {"Vector": P}); r = n.ruido(P, 15, 5, 0.6, 0.8); t = n("ShaderNodeValue")
    # capa caliente: gruesa hacia la costa, delgada mar adentro
    z = n.m("ADD", S.outputs[2], n.m("ADD", n.m("MULTIPLY", n.m("SUBTRACT", r, 0.5), 0.030), n.m("MULTIPLY", S.outputs[0], 0.10))); k = n.rango(z, -0.088, 0.004); rp = n("ShaderNodeValToRGB", {"Fac": k}); e = rp.color_ramp.elements
    e[0].position = 0.0; e[0].color = (0.003, 0.022, 0.085, 1); e[1].position = 1.0; e[1].color = (1.0, 0.13, 0.010, 1)
    for q, c in ((0.30, (0.006, 0.085, 0.210)), (0.50, (0.10, 0.09, 0.09)), (0.66, (0.62, 0.075, 0.012)), (0.84, (0.95, 0.10, 0.008))): x = e.new(q); x.color = (*c, 1)
    up = n.rango(n.v("DOT_PRODUCT", n("ShaderNodeNewGeometry").outputs["Normal"], (0, 0, 1)), 0.4, 0.8); c = n.mezcla(up, rp.outputs[0], n.mezcla(n.rango(r, 0.35, 0.70), (0.62, 0.060, 0.008), (0.90, 0.17, 0.015)))
    n.pon(b, "Base Color", c); n.pon(b, "Roughness", 0.07); n.pon(b, "Coat Weight", 1.0); n.pon(b, "Coat Roughness", 0.03); n.pon(b, "Emission Color", c); n.pon(b, "Emission Strength", n.m("MULTIPLY", n.m("MAXIMUM", up, n.rango(k, 0.45, 0.95)), 0.55))
    n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.20, "Distance": 0.002, "Height": n.ruido(n.v("ADD", P, n("ShaderNodeCombineXYZ", {"X": 0.0, "Y": 0.0, "Z": n.m("MULTIPLY", t.outputs[0], 0.04)}).outputs[0]), 95, 3, 0.55)}).outputs[0]); return m, t.outputs[0]
def tierra():
    m, n, b, _ = M.nuevo("monte"); g = n("ShaderNodeNewGeometry"); P = g.outputs["Position"]; z = n("ShaderNodeSeparateXYZ", {"Vector": P}).outputs[2]; up = n.v("DOT_PRODUCT", g.outputs["Normal"], (0, 0, 1)); r = n.ruido(P, 55, 6, 0.68); s = n("ShaderNodeValue"); ba = n.ruido(n("ShaderNodeMapping", {"Vector": P, "Scale": (5.0, 5.0, 62.0)}).outputs[0], 1.3, 6, 0.70, 0.9)
    bos = n.mezcla(n.rango(r, 0.35, 0.65), (0.016, 0.060, 0.012), (0.050, 0.120, 0.020)); seco = n.mezcla(n.rango(r, 0.35, 0.65), (0.240, 0.140, 0.052), (0.420, 0.270, 0.105)); ve = n.mezcla(n.m("MULTIPLY", s.outputs[0], n.rango(n.ruido(P, 9, 4), 0.25, 0.62, 0.72, 1.0)), bos, seco); ro = n.mezcla(n.rango(r, 0.3, 0.7), (0.080, 0.066, 0.055), (0.190, 0.160, 0.130)); c = n.mezcla(n.rango(up, 0.80, 0.55), ve, ro); c = n.mezcla(n.rango(n.m("ADD", z, n.m("MULTIPLY", r, 0.03)), 0.128, 0.146), c, (0.72, 0.74, 0.78))
    zz = n.m("ADD", z, n.m("ADD", n.m("MULTIPLY", n.m("SUBTRACT", n.ruido(P, 11, 5, 0.6, 0.4), 0.5), 0.040), n.m("MULTIPLY", n.m("SUBTRACT", ba, 0.5), 0.022))); rc = n("ShaderNodeValToRGB", {"Fac": n.rango(zz, F, 0.045, suave=False)}); q_ = rc.color_ramp.elements; q_[0].color = (0.050, 0.047, 0.045, 1); q_[1].color = (0.040, 0.024, 0.014, 1)
    for a_, c_ in ((0.20, (0.105, 0.098, 0.090)), (0.27, (0.060, 0.050, 0.043)), (0.40, (0.205, 0.128, 0.066)), (0.52, (0.270, 0.175, 0.092)), (0.57, (0.165, 0.062, 0.030)), (0.70, (0.215, 0.082, 0.038)), (0.76, (0.052, 0.031, 0.019))): y_ = q_.new(a_); y_.color = (*c_, 1)
    pi = n.rango(n.ruido(P, 120, 3, 0.75), 0.60, 0.68); cor = n.mezcla(n.m("MULTIPLY", pi, 0.6), n.v("SCALE", rc.outputs[0], esc=n.rango(n.ruido(P, 60, 6, 0.7), 0.25, 0.75, 0.62, 1.35)), (0.25, 0.225, 0.195)); n.pon(b, "Base Color", n.mezcla(n.rango(up, 0.22, 0.10), c, cor)); n.pon(b, "Roughness", 0.86); n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.7, "Distance": 0.0030, "Height": n.ruido(P, 210, 5, 0.7)}).outputs[0]); return m, s.outputs[0]
def algodon(seed):
    """Un copo: esfera deformada, con pelusa."""
    import bmesh
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1.0)
    for v in bm.verts: q = v.co.normalized(); k = 1 + 0.30 * noise.noise(q * 1.7 + Vector((seed * 7, 0, 0))) + 0.13 * noise.noise(q * 4.6 + Vector((0, seed * 3, 0))) + 0.055 * noise.noise(q * 11 + Vector((0, 0, seed * 5))); v.co = q * k
    me = bpy.data.meshes.new(f"copo{seed}"); bm.to_mesh(me); bm.free(); [setattr(f, "use_smooth", True) for f in me.polygons]; return me
def arma(p):
    T = Toma(); rn = random.Random(11); tn, ta = float(p.get("nubes", 1.6)), float(p.get("aire", 4.2)); tier = p.get("vista", "tierra") == "tierra"; ab = float(p.get("abre", 0.62 * DUR)); k2 = lim(ab / DUR, 0.05, 0.98); k1 = lim(min((tn + 1.1) / DUR, k2 - 0.12), 0.02, 0.9)
    ma, ra = agua(); mt, sec = tierra(); bloque("mar", ola, X0, XM, 170, 180, ma); bloque("montes", sierra, XM, X1, 230, 250, mt)
    # base de madera oscura con filo de latón, sobre una mesa negra
    md, nd, bd, _ = M.nuevo("nogal"); co = nd("ShaderNodeTexCoord").outputs["Object"]; ve = nd.ruido(nd("ShaderNodeMapping", {"Vector": co, "Scale": (3.0, 40.0, 40.0)}).outputs[0], 2.4, 6, 0.6, 0.6); nd.pon(bd, "Base Color", nd.mezcla(nd.rango(ve, 0.3, 0.7), (0.020, 0.009, 0.005), (0.075, 0.034, 0.016))); nd.pon(bd, "Roughness", 0.30); nd.pon(bd, "Coat Weight", 0.5)
    la = M.aluminio("laton", "X", (0.80, 0.55, 0.24), 0.22, 0.4); sets.caja("base", (0, 0, F - 0.028), (X1 - X0 + 0.07, Y1 - Y0 + 0.07, 0.050), md, 0.004); sets.caja("filo", (0, 0, F - 0.0015), (X1 - X0 + 0.022, Y1 - Y0 + 0.022, 0.0036), la, 0.0010)
    sets.plano("mesa", (0, 0, F - 0.0535), (6, 6), M.simple("mesa", (0.006, 0.006, 0.007), 0.16)); sets.plano("fondo", (0, 1.9, 0.6), (7, 5), M.simple("telon", (0.010, 0.013, 0.018), 0.9), (math.pi / 2, 0, 0))
    # nubes: copos sueltos, cada uno con su momento de irse
    al, na, ba, _ = M.nuevo("algodon"); Q = na("ShaderNodeTexCoord").outputs["Object"]; na.pon(ba, "Base Color", (0.93, 0.94, 0.95)); na.pon(ba, "Roughness", 1.0); na.pon(ba, "Specular IOR Level", 0.0); na.pon(ba, "Emission Color", (0.80, 0.88, 1.0)); na.pon(ba, "Emission Strength", 0.055); na.pon(ba, "Normal", na("ShaderNodeBump", {"Strength": 0.45, "Distance": 0.03, "Height": na.ruido(Q, 9.0, 7, 0.72)}).outputs[0])
    me = [algodon(k) for k in range(5)]; [q.materials.append(al) for q in me]; copos = []
    def nube(c, l, k0, tierra_):
        n_ = 15
        for k in range(n_):
            u = (k + 0.5) / n_ * 2 - 1; r = l * (0.17 + 0.20 * (1 - u * u)) * rn.uniform(0.75, 1.2); d = Vector((u * l * 0.60 + rn.uniform(-.08, .08) * l, rn.uniform(-0.24, 0.24) * l, r * 0.55 + rn.uniform(0, 0.20) * l * (1 - u * u))); o = Z.copia("copo", me[rn.randrange(5)], tuple(Vector(c) + d), (rn.uniform(0, 6), rn.uniform(0, 6), rn.uniform(0, 6))); copos.append((o, Vector(c) + d, r, tn + 0.7 * k0 + rn.uniform(0, 0.42) if tierra_ else 99, rn.uniform(0, 6))); T.mov.append(o)
    for c, l, k0 in (((0.070, -0.110, 0.150), 0.092, 0.00), ((0.185, -0.090, 0.182), 0.110, 0.14), ((0.262, 0.030, 0.205), 0.104, 0.34), ((0.120, 0.045, 0.176), 0.108, 0.22), ((0.035, 0.105, 0.150), 0.080, 0.10), ((0.245, -0.150, 0.168), 0.076, 0.30), ((0.215, 0.140, 0.212), 0.090, 0.42)): nube(c, l, k0, True)
    for c, l in (((-0.190, 0.050, 0.275), 0.135), ((-0.095, -0.055, 0.292), 0.112), ((-0.245, -0.085, 0.262), 0.095)): nube(c, l, 0, False)
    # el aire: hilos de luz, naranja al subir y azul al bajar
    cam_ = []
    for k in range(34):
        y = rn.uniform(Y0 + 0.03, Y1 - 0.03); a = rn.uniform(0.0, 1.0); xa, xb = mix(-0.265, -0.055, a), mix(0.275, 0.065, a); top = mix(0.440, 0.285, a) + rn.uniform(-.012, .012); zb = sierra(xb, y) + 0.012; pts = []
        for i in range(90):
            u = i / 89; th = math.pi * (1 - u); cx, rx = (xa + xb) / 2, (xb - xa) / 2; e = 0.62; x = cx + rx * math.copysign(abs(math.cos(th)) ** e, math.cos(th)); z = mix(0.012, zb, lim((u - 0.5) * 2)) + (top - 0.012) * math.sin(th) ** e; w = 0.006 * math.sin(u * 19 + k); pts.append((x + w * math.sin(th), y + 0.7 * w, z))
        cam_.append((np.array(pts), rn.uniform(0, 0.9), rn.uniform(.55, 1.0)))
    V, C, at = tubos(cam_, 0.00115); mf = bpy.data.materials.new("aire"); mf.node_tree.nodes.clear(); nf = M.Nodos(mf.node_tree); t = nf("ShaderNodeValue"); s, i, fz = [nf("ShaderNodeAttribute", attribute_name=x).outputs["Fac"] for x in ("s", "ini", "fz")]; q = nf.m("SUBTRACT", nf.m("SUBTRACT", t.outputs[0], ta), i)
    fr = nf.rango(nf.m("SUBTRACT", nf.m("MULTIPLY", q, 0.62), s), 0.0, 0.05); on = nf.m("FLOORED_MODULO", nf.m("SUBTRACT", nf.m("MULTIPLY", s, 3.0), nf.m("ADD", nf.m("MULTIPLY", t.outputs[0], 1.15), nf.m("MULTIPLY", i, 3.7))), 1.0); pu = nf.m("POWER", on, 3.2); rp = nf("ShaderNodeValToRGB", {"Fac": s}); e = rp.color_ramp.elements; e[0].color = (1.0, 0.16, 0.012, 1); e[1].color = (0.10, 0.46, 1.0, 1)
    for a_, c_ in ((0.30, (1.0, 0.34, 0.06)), (0.52, (0.85, 0.80, 0.75)), (0.72, (0.24, 0.62, 1.0))): x = e.new(a_); x.color = (*c_, 1)
    vis = nf.m("MULTIPLY", fr, nf.m("MULTIPLY", fz, nf.m("ADD", 0.10, nf.m("MULTIPLY", pu, 0.90)))); em = nf("ShaderNodeEmission", {"Color": rp.outputs[0], "Strength": 7.0}); nf("ShaderNodeOutputMaterial", {"Surface": nf("ShaderNodeMixShader", {0: nf.m("MINIMUM", vis, 1.0), 1: nf("ShaderNodeBsdfTransparent"), 2: em})}); hi = M.malla_obj("aire", V, C, None, at, M.sin_muestreo(mf)); hi.visible_shadow = False
    T.props += [(t.outputs[0], "default_value"), (sec, "default_value"), (ra, "default_value")]
    # luces: foco de museo, contraluz frío; al irse las nubes entra el sol
    M.luz("museo", (-0.60, -1.05, 1.15), (0.0, 0, 0.08), 30, (0.34, 0.34), M.temp(5000)); M.luz("techo", (0.1, -0.1, 1.5), (0.1, 0, 0), 14, (0.9, 0.7), (0.72, 0.84, 1.0)); M.luz("contra", (0.95, 0.95, 0.75), (0.05, 0, 0.08), 16, (0.45, 0.45), (0.42, 0.66, 1.0)); M.luz("lado", (-1.1, 0.35, 0.35), (-0.1, 0, 0.0), 6, (0.3, 0.7), (1.0, 0.42, 0.16))
    so = M.luz("sol", (0.70, -0.55, 1.10), (0.15, 0, 0.03), 0.0, (0.03, 0.03), M.temp(3900), tipo="SPOT", dispersion=0.52); T.props.append((so.data, "energy"))
    cam = base.camara((0, -1.4, 0.4), (0, 0, 0.1), 50, 5.6)
    ruta = [(0, (0.46, -1.02, 0.395), (0.150, 0.0, 0.070), (0.16, -0.06, 0.14), 50), (k1, (0.36, -1.08, 0.385), (0.145, 0.0, 0.055), (0.16, -0.06, 0.10), 50), (k2, (0.16, -1.70, 0.430), (0.0, 0.0, 0.085), (0.0, -0.14, 0.10), 50), (1, (-0.12, -1.64, 0.380), (0.0, 0.0, 0.090), (0.0, -0.14, 0.10), 50)] if tier else [(0, (0.30, -1.72, 0.44), (0, 0, 0.085), (0, -0.14, 0.10), 50), (1, (-0.22, -1.62, 0.36), (0, 0, 0.090), (0, -0.14, 0.10), 50)]
    mv = T.camara(cam, ruta, DUR, curva=lambda k: lim(k), temblor=0.0020)
    def anima(q):
        mv(q); t.outputs[0].default_value = q; ra.default_value = q; k = suave((q - tn) / 2.4); sec.default_value = k; so.data.energy = 95 * suave((q - tn - 0.15) / 1.0)
        for o, c, r, ti, f in copos: u = lim((q - ti) / 0.72); v = r * (1 - u) ** 0.75 * (1 + 0.10 * math.sin(math.pi * u)); o.scale = (max(v, 1e-5),) * 3; o.location = c + Vector((0.004 * math.sin(q * .5 + f), 0.003 * math.sin(q * .4 + f * 2), 0.004 * math.sin(q * .6 + f) + 0.045 * u * u))
    T.anima = anima
    return T
