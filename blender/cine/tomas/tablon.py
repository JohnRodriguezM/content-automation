"""
Tablón de investigación: dos fotos clavadas en el corcho y un hilo rojo que sale de la primera y llega a la segunda. Para "¿de quién es?": la marca y su dueño.
Las dos quedan en blanco: Remotion pega encima la foto real (e) y otra foto o una nota escrita (e2). p.llega = segundo en que el hilo llega a la segunda (2.5).
"""
import bpy, math, random, numpy as np
from mathutils import Vector
import mat as M, base, sets, piezas as Z, placa
from PIL import Image, ImageDraw
from toma import Toma, suave, mix, pulso, lim, mezv
DUR = 5.0; W, H = 0.420, 0.315; A, B = (-0.235, 0.300, -0.075), (0.225, -0.390, 0.060)  # x, z, giro
LENTE = dict(resplandor=0.30, umbral=1.0, tam=0.5, dispersion=0.012)
def corcho():
    m, n, b, _ = M.nuevo("corcho"); P = n("ShaderNodeNewGeometry").outputs["Position"]; v = n("ShaderNodeTexVoronoi", {"Vector": P, "Scale": 210.0}, feature="F1"); g = n("ShaderNodeSeparateColor", {"Color": v.outputs["Color"]}).outputs[0]; r = n.ruido(P, 34, 6, 0.7); f = n.ruido(P, 420, 3, 0.6)
    c = n.mezcla(n.rango(g, 0.10, 0.95), (0.150, 0.075, 0.032), (0.420, 0.245, 0.115)); c = n.mezcla(n.rango(g, 0.86, 0.94), c, (0.055, 0.024, 0.011)); c = n.mezcla(n.rango(r, 0.35, 0.75, 0, 0.45), c, (0.120, 0.058, 0.026)); n.pon(b, "Base Color", c); n.pon(b, "Roughness", 0.86); n.pon(b, "Specular IOR Level", 0.25)
    n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.55, "Distance": 0.0016, "Height": n.m("ADD", n.m("MULTIPLY", v.outputs["Distance"], 1.2), n.m("MULTIPLY", f, 0.6))}).outputs[0]); return m
def papel(nombre, col=(0.80, 0.77, 0.69), im=None, brillo=0.72):
    m, n, b, _ = M.nuevo(nombre); co = n("ShaderNodeTexCoord"); r = n.ruido(co.outputs["Object"], 14, 5); c = n.mezcla(n.rango(r, 0.40, 0.78, 0, 0.16), col, tuple(x * 0.62 for x in col))
    if im is not None: c = n.mezcla(1.0, c, n("ShaderNodeTexImage", {"Vector": co.outputs["UV"]}, image=im).outputs[0], "MULTIPLY")
    n.pon(b, "Base Color", c); n.pon(b, "Roughness", brillo); n.pon(b, "Specular IOR Level", 0.35); n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.20, "Distance": 0.0004, "Height": n.ruido(co.outputs["Object"], 900, 2)}).outputs[0]); return m
def renglones(seed, titulo=True):
    """Hoja impresa de relleno: párrafos grises que no dicen nada."""
    rn = random.Random(seed); w, h = 600, 800; im = Image.new("RGB", (w, h), (255, 255, 255)); d = ImageDraw.Draw(im); y = 60
    if titulo: d.rounded_rectangle([60, y, 60 + rn.randint(260, 440), y + 26], 6, fill=(70, 66, 60)); y += 70
    while y < h - 60:
        if rn.random() < 0.10: y += 26; continue
        x = 60; fin = w - 60 - (rn.randint(80, 260) if rn.random() < 0.2 else 0)
        while x < fin: q = rn.randint(14, 74); d.rounded_rectangle([x, y, min(x + q, fin), y + 9], 3, fill=(120, 115, 106)); x += q + 9
        y += 22
    a = np.ones((h, w, 4), np.float32); a[..., :3] = np.flipud(np.asarray(im, np.float32) / 255); i = bpy.data.images.new(f"reng{seed}", w, h); i.pixels.foreach_set(a.ravel()); i.update(); i.pack(); return i
def hoja(nombre, x, z, w, h, giro, mat, y=-0.004, comba=0.006):
    """Papel clavado arriba: abajo se despega un poquito del corcho."""
    g = 14; xs = np.linspace(-.5, .5, g + 1); X, Q = np.meshgrid(xs, xs); yy = -comba * np.maximum(0, .5 - Q) ** 2 - 0.0012 * np.sin(X * 5 + z * 20); V = np.stack([X * w, yy, Q * h], -1).reshape(-1, 3); me = bpy.data.meshes.new(nombre); F = [(i * (g + 1) + k, i * (g + 1) + k + 1, (i + 1) * (g + 1) + k + 1, (i + 1) * (g + 1) + k) for i in range(g) for k in range(g)]
    me.from_pydata([tuple(v) for v in V], [], F); u = me.uv_layers.new(name="UVMap"); q = np.stack([X + .5, Q + .5], -1).reshape(-1, 2); [setattr(u.data[l.index], "uv", tuple(q[l.vertex_index])) for l in me.loops]; [setattr(f, "use_smooth", True) for f in me.polygons]; me.materials.append(mat); return Z.copia(nombre, me, (x, y, z), (0, giro, 0))
def chinche(nombre, x, z, col, y=-0.006):
    m = M.simple(f"ch{nombre}", col, 0.22, Coat_Weight=0.8, Coat_Roughness=0.06); j = Z.Junta(dict(c=m, a=M.aluminio("agj", "Z", (0.8, 0.8, 0.82), 0.2, 0.3))); j.torno((0, 0, 0), [(0, 0), (0.0062, 0), (0.0066, 0.0012), (0.0042, 0.0030), (0.0038, 0.0085), (0.0056, 0.0105), (0.0058, 0.0120), (0.0040, 0.0132), (0, 0.0134)], "c", 28); o = j.objeto(f"chinche{nombre}", (x, y, z), (math.pi / 2 + 0.16, 0.10, 0)); return o
def arma(p):
    T = Toma(); rn = random.Random(11); LL = float(p.get("llega", 2.5)); sets.plano("corcho", (0, 0, 0), (3.2, 3.6), corcho(), (math.pi / 2, 0, 0)); bl = papel("hoja_b"); am = papel("hoja_a", (0.78, 0.66, 0.36)); fo = M.simple("foto_blanca", (0.84, 0.84, 0.83), 0.30, Coat_Weight=0.35, Coat_Roughness=0.12); bo = M.simple("foto_borde", (0.80, 0.79, 0.76), 0.34)
    # relleno: hojas impresas, notas y tarjetas, medio tapadas unas con otras
    for k, (x, z, w, h, g, t) in enumerate(((-0.66, 0.62, 0.24, 0.32, 0.10, 0), (-0.10, 0.74, 0.21, 0.28, -0.06, 1), (0.42, 0.56, 0.25, 0.33, 0.07, 0), (0.70, 0.18, 0.21, 0.28, -0.09, 1), (-0.66, 0.05, 0.20, 0.27, -0.05, 1), (-0.50, -0.44, 0.24, 0.32, 0.08, 0), (-0.14, -0.78, 0.22, 0.29, -0.10, 1), (0.40, -0.86, 0.24, 0.32, 0.05, 0), (0.76, -0.50, 0.21, 0.28, 0.12, 0), (0.28, 0.06, 0.15, 0.20, 0.13, 1), (-0.30, -0.13, 0.14, 0.19, -0.12, 0))):
        hoja(f"h{k}", x, z, w, h, g, papel(f"imp{k}", (0.80, 0.77, 0.69) if t == 0 else (0.76, 0.74, 0.70), renglones(k + 1, t == 0)), -0.003 - 0.0012 * (k % 3)); chinche(f"h{k}", x + w * 0.04, z + h * 0.43, ((0.02, 0.10, 0.30), (0.45, 0.30, 0.02), (0.05, 0.05, 0.05))[k % 3], -0.007)
    for k, (x, z, g) in enumerate(((0.07, 0.26, 0.10), (-0.52, 0.34, -0.14), (0.56, -0.20, 0.08), (-0.13, -0.60, -0.09))): hoja(f"n{k}", x, z, 0.085, 0.085, g, am, -0.006, 0.05)
    sup = []
    for k, (x, z, g) in enumerate((A, B)):
        c = bpy.data.objects.new(f"foto{k}", None); sets.enlaza(c); c.location = (x, -0.0125, z); c.rotation_euler = (0, g, 0)
        b = sets.caja(f"borde{k}", (0, 0.0006, 0), (W + 0.032, 0.0011, H + 0.032), bo, 0.0004); q = sets.plano(f"cara{k}", (0, -0.0004, 0), (W, H), fo, (math.pi / 2, 0, 0)); b.parent = q.parent = c; sup.append((q, [(-W / 2, H / 2, 0), (W / 2, H / 2, 0), (W / 2, -H / 2, 0), (-W / 2, -H / 2, 0)])); chinche(f"f{k}", x + math.sin(g) * (H / 2 + 0.004), z + math.cos(g) * (H / 2 + 0.004), (0.52, 0.010, 0.012), -0.0140)
    T.esquinas = sup
    hr = M.simple("hilo", (0.52, 0.006, 0.010), 0.62)
    def hilo(nombre, a, b_, r=0.0021, comba=0.018):
        cu = bpy.data.curves.new(nombre, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 4; cu.use_fill_caps = True; sp = cu.splines.new("POLY"); N = 60; sp.points.add(N)
        for i in range(N + 1): k = i / N; v = Vector(a).lerp(Vector(b_), k); v.z -= comba * 4 * k * (1 - k); v.x += 0.0007 * math.sin(k * 90); sp.points[i].co = (*v, 1)
        cu.materials.append(hr); o = bpy.data.objects.new(nombre, cu); sets.enlaza(o); return o
    pa, pb = [(x + math.sin(g) * (H / 2 + 0.004), -0.0225, z + math.cos(g) * (H / 2 + 0.004)) for x, z, g in (A, B)]; hi = hilo("hilo", pa, pb); T.props.append((hi.data, "bevel_factor_end"))
    for k, (a, b_) in enumerate((((-0.65, -0.016, 0.75), pa), ((0.43, -0.016, 0.70), (0.71, -0.016, 0.30)), ((-0.49, -0.016, -0.30), (-0.65, -0.016, 0.165)), ((0.41, -0.016, -0.72), (0.77, -0.016, -0.38)))): hilo(f"hv{k}", a, b_, 0.0016, 0.012)
    M.luz("lampara", (-0.55, -0.95, 1.05), (-0.1, 0, 0.12), 14, (0.16, 0.16), M.temp(3300)); M.luz("lampara2", (0.62, -1.05, 0.16), (0.24, 0, -0.40), 12, (0.14, 0.14), M.temp(3700)); fr = M.luz("fria", (1.25, -0.55, -0.1), (0, 0, 0), 5.5, (0.12, 1.2), (0.38, 0.62, 1.0)); M.luz("relleno", (0.2, -1.8, 0.1), (0, 0, 0), 2.2, (1.0, 1.0), (0.95, 0.95, 1.0))
    ca = lambda x, z, d, l=0.0: (x + l, -d, z - 0.10); cam = base.camara((0, -1.5, 0), (0, 0, 0), 50, 3.2)
    mv = T.camara(cam, [(0, ca(A[0], A[1], 1.44, 0.16), (A[0], 0, A[1] - 0.05), (A[0], -0.012, A[1]), 50), (0.30, ca(A[0], A[1], 1.30, 0.10), (A[0] + 0.01, 0, A[1] - 0.05), (A[0], -0.012, A[1]), 50), (0.60, ca(B[0], B[1], 1.34, -0.13), (B[0], 0, B[1] - 0.04), (B[0], -0.012, B[1]), 50), (1, ca(B[0], B[1], 1.16, -0.05), (B[0], 0, B[1] - 0.05), (B[0], -0.012, B[1]), 50)], DUR, None, temblor=0.0022)
    def anima(t):
        # la cámara mira la primera, viaja con el hilo y se queda con la segunda
        k = 0.30 * suave(t / 1.4) * 0.6 if t < 1.0 else mix(0.30 * suave(1.0 / 1.4) * 0.6, 0.60, suave((t - 1.0) / (LL - 0.75))); k = k if t < LL + 0.25 else 0.60 + 0.40 * suave((t - LL - 0.25) / max(0.5, DUR - LL - 0.25)); mv(k * DUR); q = pulso(t, 0.0020, 2.0); cam.location += Vector(q); hi.data.bevel_factor_end = lim((t - 0.95) / (LL - 0.95)) ** 0.9 if t > 0.95 else 0.0001
    T.anima = anima; return T
