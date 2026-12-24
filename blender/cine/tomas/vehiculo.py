"""
Lo que mueve a la gente, de frente y a la cámara: p.tipo "bus" (de noche, bajo la lluvia, frena sobre la calle mojada) o "tren" (sale del fondo del túnel).
Genéricos, sin logos de nadie. p.letrero = lo que dice el aviso de luces ("¿DE QUIÉN ES?"); p.color [r,g,b]; p.llega = segundo en que frena (2.3); p.lejos = a cuántos metros empieza (32 el bus, 46 el tren: con 15 ya entra encima); p.sigue: true = no frena, pasa de largo.
"""
import bpy, math, random, numpy as np
from mathutils import Vector
from PIL import Image, ImageDraw
import mat as M, base, sets, piezas as Z, placa
from duelo import asfalto
from toma import Toma, suave, mix, pulso, lim, sale
DUR = 4.0
LENTE = dict(resplandor=0.60, umbral=0.95, tam=0.65, dispersion=0.012, niebla=((0.020, 0.025, 0.036), 8.0, 55.0, 0.80))
def ss(x, a, b): k = np.clip((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k)
class Casco:
    """Carrocería: caja redondeada con el frente abombado e inclinado. El frente queda en y = 0 y mira a -Y."""
    def __init__(s, w, h, l, r, bomba, inclina, zi, punta=0.0): s.w, s.h, s.l, s.r, s.b, s.k, s.zi, s.p = w / 2, h, l, r, bomba, inclina, zi, punta
    def dobla(s, P):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]; q = 1 - ss(y, 0.0, 0.9); q2 = 1 - ss(y, 0.0, 1.8); xn, zn = x / s.w, (z - s.h * 0.42) / (s.h * 0.58)
        Y = y - s.b * (1 - xn ** 2) * q + s.k * np.maximum(0, z - s.zi) * q + s.p * (0.55 * xn ** 2 + 0.45 * np.clip(zn, 0, 2) ** 2) * q2; X = x * (1 - 0.10 * s.p * q2 * np.clip(zn, 0, 1.2)); return np.stack([X, Y, z], -1)
    def frente(s, x, z, sale=0.0): p = s.dobla(np.array([x, 0.0, z], float)); return Vector((p[0], p[1] - sale, p[2]))
    def malla(s, nombre, mat, z0):
        hx, hy, hz = s.w, s.l / 2, (s.h - z0) / 2; R = np.array(s.r, float); inn = np.maximum(np.array([hx, hy, hz]) - R, 1e-3); V, F, n0 = [], [], 0
        def cara(u, v, f):
            nonlocal n0
            U, W = np.meshgrid(u, v); P = f(U, W).reshape(-1, 3); q = np.clip(P, -inn, inn); d = (P - q) / R; l = np.linalg.norm(d, axis=1, keepdims=True); P = q + R * d / np.maximum(l, 1e-9); P = P + np.array([0, hy, z0 + hz]); V.append(s.dobla(P)); a, b = len(u), len(v); i, k = np.meshgrid(np.arange(a - 1), np.arange(b - 1)); g = (k * a + i).ravel() + n0; F.append(np.stack([g, g + 1, g + a + 1, g + a], 1)); n0 += a * b
        X, Zz, Yy = np.linspace(-hx, hx, 61), np.linspace(-hz, hz, 81), np.concatenate([np.linspace(-hy, -hy + 2.0, 50), np.linspace(-hy + 2.2, hy, 20)]); O = np.ones_like
        cara(X, Zz, lambda a, b: np.stack([a, -hy * O(a), b], -1)); cara(X, Zz, lambda a, b: np.stack([-a, hy * O(a), b], -1)); cara(Yy, Zz, lambda a, b: np.stack([hx * O(a), a, b], -1)); cara(Yy, Zz, lambda a, b: np.stack([-hx * O(a), -a, b], -1)); cara(X, Yy, lambda a, b: np.stack([a, b, hz * O(a)], -1)); cara(X, Yy, lambda a, b: np.stack([a, -b, -hz * O(a)], -1))
        me = bpy.data.meshes.new(nombre); me.from_pydata([tuple(v) for v in np.concatenate(V)], [], [tuple(int(i) for i in f) for f in np.concatenate(F)]); import bmesh
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); [setattr(f, "use_smooth", True) for f in me.polygons]; me.materials.append(mat); return me
def caja_sdf(n, x, z, cx, cz, hx, hz, r):
    """Distancia a un rectángulo redondeado (negativa adentro), en el material."""
    a = n.m("MAXIMUM", n.m("SUBTRACT", n.m("ABSOLUTE", n.m("SUBTRACT", x, cx)), hx - r), 0.0); b = n.m("MAXIMUM", n.m("SUBTRACT", n.m("ABSOLUTE", n.m("SUBTRACT", z, cz)), hz - r), 0.0); return n.m("SUBTRACT", n.m("SQRT", n.m("ADD", n.m("MULTIPLY", a, a), n.m("MULTIPLY", b, b))), r)
def lamina(nombre, color, vidrio, ventanas, oscuro, zb, lineas=(), franja=None, tinte=(0.27, 0.30, 0.29)):
    """Pintura con barniz + vidrio que deja ver adentro + ventanas del costado prendidas. vidrio/oscuro: (cx, cz, hx, hz, r) del frente."""
    m, n, b, o = M.nuevo(nombre); tc = n("ShaderNodeTexCoord").outputs["Object"]; s = n("ShaderNodeSeparateXYZ", {"Vector": tc}); x, y, z = s.outputs; fr = n.m("LESS_THAN", y, 0.75); geo = n("ShaderNodeNewGeometry")
    dv = caja_sdf(n, x, z, *vidrio); mv = n.m("MULTIPLY", n.rango(dv, 0.002, -0.002, 0, 1, False), fr); do = caja_sdf(n, x, z, *oscuro); mo = n.m("MULTIPLY", n.rango(do, 0.002, -0.002, 0, 1, False), fr); la = n.m("GREATER_THAN", y, 0.75); z1, z2, paso = ventanas
    vy = n.m("FRACT", n.m("DIVIDE", y, paso)); mw = n.m("MULTIPLY", n.m("MULTIPLY", n.m("GREATER_THAN", z, z1), n.m("LESS_THAN", z, z2)), n.m("MULTIPLY", n.m("MULTIPLY", n.m("GREATER_THAN", vy, 0.05), n.m("LESS_THAN", vy, 0.95)), la))
    c = n.mezcla(n.rango(n.ruido(tc, 2.2, 5, 0.6), 0.45, 0.8, 0, 0.35), color, tuple(k * 0.55 for k in color))
    if franja: c = n.mezcla(n.m("MULTIPLY", n.m("GREATER_THAN", z, franja[1]), n.m("LESS_THAN", z, franja[2])), c, franja[0])
    li = 0.0
    for eje, v in lineas: li = n.m("MAXIMUM", li, n.rango(n.m("ABSOLUTE", n.m("SUBTRACT", x if eje == "x" else z if eje == "z" else n.m("ABSOLUTE", x), v)), 0.0045, 0.0025, 0, 1, False))
    c = n.mezcla(n.m("MULTIPLY", li, 0.9), c, (0.004, 0.004, 0.005)); c = n.mezcla(n.m("MAXIMUM", mo, n.m("LESS_THAN", z, zb)), c, (0.006, 0.006, 0.007)); c = n.mezcla(mw, c, (0.01, 0.01, 0.012)); c = n.mezcla(geo.outputs["Backfacing"], c, (0.30, 0.30, 0.30))
    go = n.rango(n.ruido(tc, 60, 2, 0.5), 0.58, 0.66); n.pon(b, "Base Color", c); n.pon(b, "Roughness", n.mezcla(n.m("LESS_THAN", z, zb), 0.30, 0.55)); n.pon(b, "Coat Weight", 0.9); n.pon(b, "Coat Roughness", 0.03); n.pon(b, "Emission Color", (1.0, 0.86, 0.66)); n.pon(b, "Emission Strength", n.m("MULTIPLY", mw, n.m("MULTIPLY", n.rango(n.ruido(tc, 3.0, 2), 0.3, 0.7, 0.35, 1.0), 1.5)))
    n.pon(b, "Coat Normal", n("ShaderNodeBump", {"Strength": 0.5, "Distance": 0.003, "Height": go}).outputs[0])  # gotas de lluvia sobre la lata
    fre = n("ShaderNodeFresnel", {"IOR": 1.52}).outputs[0]; tr = n("ShaderNodeBsdfTransparent", {"Color": tinte}); gl = n("ShaderNodeBsdfAnisotropic", {"Color": (1, 1, 1), "Roughness": 0.015, "Normal": n("ShaderNodeBump", {"Strength": 0.30, "Distance": 0.002, "Height": go}).outputs[0]})
    vi = n("ShaderNodeMixShader", {0: n.m("ADD", fre, 0.05), 1: tr, 2: gl}); mx = n("ShaderNodeMixShader", {0: n.m("MULTIPLY", mv, n.m("SUBTRACT", 1.0, geo.outputs["Backfacing"])), 1: b, 2: vi}); m.node_tree.links.new(mx.outputs[0], o.inputs["Surface"]); return m
def aviso(txt, col=(1.0, 0.42, 0.03), W=160, H=24, fuerza=9.0):
    """Aviso de matriz de puntos."""
    im = Image.new("L", (W, H), 0); d = ImageDraw.Draw(im); t = 26; f = placa.fuente(t, "sans")
    while t > 8 and (d.textlength(txt, font=f) > W - 8 or f.getbbox(txt)[3] - f.getbbox(txt)[1] > H - 4): t -= 1; f = placa.fuente(t, "sans")
    q = d.textbbox((0, 0), txt, font=f); d.text((W / 2 - (q[0] + q[2]) / 2, H / 2 - (q[1] + q[3]) / 2), txt, font=f, fill=255); a = (np.asarray(im) > 110).astype(np.float32); k = 12; yy, xx = np.mgrid[0:k, 0:k]; pt = np.clip(1.6 - np.hypot(xx - (k - 1) / 2, yy - (k - 1) / 2) / 2.6, 0, 1); g = np.kron(a, pt) + 0.03 * np.kron(np.ones_like(a), pt); g = np.flipud(np.clip(g, 0, 1))
    A = np.ones((*g.shape, 4), np.float32); A[..., :3] = g[..., None]; i = bpy.data.images.new("aviso", g.shape[1], g.shape[0]); i.colorspace_settings.name = "Non-Color"; i.pixels.foreach_set(A.ravel()); i.update(); i.pack()
    m = bpy.data.materials.new("aviso"); m.use_nodes = True; m.node_tree.nodes.clear(); n = M.Nodos(m.node_tree); uv = n("ShaderNodeTexCoord").outputs["UV"]; e = n("ShaderNodeEmission", {"Color": col, "Strength": n.m("MULTIPLY", n("ShaderNodeTexImage", {"Vector": uv}, image=i).outputs[0], fuerza)}); n("ShaderNodeOutputMaterial", {"Surface": e}); return M.sin_muestreo(m)
def faro(j, c, r=0.080):
    x, y, z = c; j.cil((x, y + 0.030, z), r * 1.22, 0.060, "n", "Y", 40, 0.004); j.cil((x, y - 0.002, z), r * 1.10, 0.008, "c", "Y", 40, 0.002); j.cil((x, y - 0.008, z), r * 0.86, 0.008, "f", "Y", 40, 0.001)
def lluvia(rn, caja, n=2600, vz=8.5):
    """Gotas alargadas: un solo objeto que cae. Las ilumina el faro."""
    j = Z.Junta(dict(g=M.simple("gota_ll", (0.75, 0.82, 0.92), 0.12, 0.0, Transmission_Weight=0.0, Specular_IOR_Level=1.0, Emission_Color=(0.7, 0.8, 1.0), Emission_Strength=0.10))); (x0, x1), (y0, y1), alto = caja
    for _ in range(n): x, y, z = rn.uniform(x0, x1), rn.uniform(y0, y1), rn.uniform(0, alto); j.barra((x, y, z), (x + 0.004, y, z + rn.uniform(0.06, 0.13)), 0.0011, "g", 4)
    o = j.objeto("lluvia"); M.sin_muestreo(bpy.data.materials["gota_ll"]); o.visible_shadow = False; return o
def bus(p, T, rn):
    col = tuple(p.get("color", (0.42, 0.012, 0.012))); C = Casco(2.55, 3.18, 11.0, (0.26, 0.20, 0.20), 0.16, 0.13, 1.15); mt = lamina("lata", col, (0, 1.98, 1.185, 0.92, 0.12), (1.20, 2.45, 1.45), (0, 1.98, 1.215, 0.95, 0.14), 0.52, (("z", 0.98), ("ax", 0.62)), ((0.55, 0.40, 0.03), 0.985, 1.03), (0.13, 0.15, 0.15)); r = bpy.data.objects.new("bus", None); sets.enlaza(r); piezas_ = []
    pon = lambda o: (setattr(o, "parent", r), piezas_.append(o), o)[2]; pon(Z.copia("casco", C.malla("casco", mt, 0.33)))
    f = M.emisor("faro_b", (1.0, 0.94, 0.82), 15.0); nr = M.simple("negro_b", (0.008, 0.008, 0.009), 0.35, Coat_Weight=0.4); cr = M.simple("cromo_b", (0.60, 0.61, 0.63), 0.12, 1.0); j = Z.Junta(dict(n=nr, c=cr, f=f, d=M.emisor("dia_b", (0.86, 0.93, 1.0), 7.0), a=M.emisor("dir_b", (1.0, 0.34, 0.02), 2.2), g=M.goma("caucho_b", (0.010, 0.010, 0.011), 0.6)))
    for s in (-1, 1):
        for q, x in enumerate((0.80, 1.005)): faro(j, C.frente(s * x, 0.745, 0.006), 0.078)
        for k in range(12): c = C.frente(s * (0.69 + k * 0.037), 0.888 + 0.0010 * k * k * 0.5, 0.004); j.caja(c, (0.034, 0.012, 0.018), "d", 0.003)
        for k in range(4): c = C.frente(s * (1.105 + k * 0.02), 0.70 + k * 0.03, 0.004); j.caja(c, (0.020, 0.012, 0.026), "a", 0.003)
        j.cil((s * 1.04, 2.55, 0.47), 0.47, 0.29, "g", "X", 48, 0.03)
        # espejos y plumillas
        a = C.frente(s * 1.02, 2.92); b_ = Vector((s * 1.42, a.y - 0.34, 2.72)); j.curva([a, Vector((s * 1.26, a.y - 0.28, 2.96)), b_], 0.020, "n", 14); j.caja((s * 1.42, b_.y, 2.46), (0.20, 0.11, 0.44), "n", 0.04, 4)
        pts = [C.frente(s * (0.10 + 0.95 * k / 8), 1.13 + 0.30 * (k / 8) ** 1.3, 0.020) for k in range(9)]; j.curva(pts, 0.010, "n", 8)
    for k in range(5): z = 0.46 + k * 0.045; j.curva([C.frente(-0.55 + 1.1 * q / 10, z, 0.004) for q in range(11)], 0.0075, "n", 6)
    pon(j.objeto("frente_b")); av = sets.plano("aviso", C.frente(0, 2.70, -0.055), (1.86, 0.27), aviso(p.get("letrero", "¿DE QUIÉN ES?")), (math.pi / 2 - 0.13, 0, 0)); pon(av)
    k = Z.Junta(dict(l=M.emisor("techo_b", (1.0, 0.88, 0.70), 3.2), y=M.simple("tubo_b", (0.62, 0.34, 0.015), 0.3, Coat_Weight=0.6), g=M.simple("silla_b", (0.05, 0.10, 0.26), 0.5), n=nr, c=cr, i=M.simple("tablero_b", (0.020, 0.020, 0.022), 0.6)))
    [k.caja((s * 0.62, 5.6, 2.92), (0.14, 8.0, 0.03), "l", 0.004) for s in (-1, 1)]; k.caja((0, 0.55, 1.02), (2.2, 0.5, 0.22), "i", 0.05, 3); k.caja((0, 5.8, 0.78), (2.3, 9.8, 0.04), "i", 0.004)
    for q in range(7):
        for s in (-1, 1): k.caja((s * 0.78, 2.6 + q * 1.15, 1.45), (0.80, 0.09, 0.80), "g", 0.04, 3); k.barra((s * 0.36, 2.6 + q * 1.15, 0.8), (s * 0.36, 2.6 + q * 1.15, 2.9), 0.018, "y", 10)
    [k.barra((s * 0.42, 1.9, 2.62), (s * 0.42, 9.5, 2.62), 0.016, "y", 10) for s in (-1, 1)]; k.caja((-0.62, 1.42, 1.62), (0.50, 0.13, 0.86), "n", 0.06, 4); k.caja((-0.62, 1.42, 2.16), (0.27, 0.09, 0.20), "n", 0.04, 4); k.cil((-0.62, 0.92, 1.20), 0.225, 0.022, "n", "Z", 40, 0.008, (0.55, 0, 0)); pon(k.objeto("adentro")); return r, C, [Vector((s * 0.90, -0.10, 0.75)) for s in (-1, 1)]
def tren(p, T, rn):
    col = tuple(p.get("color", (0.60, 0.61, 0.62))); C = Casco(2.70, 3.62, 16.0, (0.34, 0.30, 0.34), 0.14, 0.10, 1.35, 0.55); mt = lamina("lata", col, (0, 2.22, 1.02, 0.80, 0.26), (1.55, 2.62, 1.9), (0, 1.98, 1.17, 1.22, 0.36), 0.62, (("z", 0.70), ("ax", 1.24)), (tuple(p.get("franja", (0.02, 0.22, 0.10))), 0.70, 0.76)); r = bpy.data.objects.new("tren", None); sets.enlaza(r)
    pon = lambda o: (setattr(o, "parent", r), o)[1]; pon(Z.copia("casco", C.malla("casco", mt, 0.45))); nr = M.simple("negro_t", (0.008, 0.008, 0.009), 0.4); cr = M.simple("cromo_t", (0.45, 0.46, 0.48), 0.25, 1.0); j = Z.Junta(dict(n=nr, c=cr, f=M.emisor("faro_t", (0.92, 0.96, 1.0), 22.0), d=M.emisor("dia_t", (0.92, 0.96, 1.0), 12.0), a=M.emisor("alto_t", (1.0, 0.9, 0.7), 24.0)))
    for s in (-1, 1):
        for x in (0.70, 0.885): faro(j, C.frente(s * x, 1.10, 0.006), 0.068)
        for k in range(16): j.caja(C.frente(s * (0.58 + k * 0.030), 0.985 + 0.0016 * k * k * 0.35, 0.004), (0.028, 0.012, 0.016), "d", 0.003)
    j.cil(C.frente(0, 3.28, 0.004), 0.060, 0.02, "a", "Y", 32, 0.003); j.caja((0, 0.02, 0.62), (0.34, 0.60, 0.26), "n", 0.04, 3); j.cil((0, -0.34, 0.62), 0.135, 0.16, "c", "Y", 36, 0.02); j.caja((0, -0.44, 0.62), (0.20, 0.08, 0.16), "n", 0.02, 3); j.caja((0, 0.45, 0.40), (2.2, 0.5, 0.22), "n", 0.05, 3)
    j.curva([C.frente(0.05 + 0.75 * k / 8, 1.52 + 0.42 * (k / 8) ** 1.2, 0.020) for k in range(9)], 0.010, "n", 8); [j.cil((s * 0.75, 2.2 + q, 0.44), 0.43, 0.13, "c", "X", 44, 0.01) for s in (-1, 1) for q in (0, 2.2)]; pon(j.objeto("frente_t"))
    pon(sets.plano("aviso", C.frente(0, 2.80, -0.10), (1.30, 0.19), aviso(p.get("letrero", "¿DE QUIÉN ES?")), (math.pi / 2 - 0.30, 0, 0))); k = Z.Junta(dict(l=M.emisor("techo_t", (0.96, 0.98, 1.0), 2.4), i=M.simple("cabina", (0.030, 0.032, 0.036), 0.5), c=cr)); [k.caja((s * 0.55, 7.5, 3.20), (0.16, 11.0, 0.03), "l", 0.004) for s in (-1, 1)]; k.caja((0, 1.15, 1.36), (2.1, 0.7, 0.24), "i", 0.06, 3); k.caja((0, 2.35, 2.0), (2.4, 0.05, 2.6), "i", 0.01); k.caja((0.0, 2.31, 2.45), (0.56, 0.02, 0.60), "i", 0.02); pon(k.objeto("adentro")); return r, C, [Vector((s * 0.80, -0.10, 1.10)) for s in (-1, 1)]
def calle(T, rn):
    from valla import fachada
    sets.plano("calle", (0, 20, 0), (90, 110), asfalto(0.34)); ng = sets.acero_pintado("poste", (0.020, 0.021, 0.024), 0.45); ro, sod, ve = M.emisor("stop", (1.0, 0.05, 0.03), 16.0), M.emisor("sodio", (1.0, 0.60, 0.26), 30.0), M.emisor("verde", (0.10, 1.0, 0.45), 14.0)
    for k, (x, y, w, h) in enumerate(((-9.0, 34, 7, 19), (-13, 20, 8, 13), (9.5, 30, 7, 15), (14, 19, 8, 21), (-4.6, 58, 7, 24), (4.8, 62, 7, 17), (0.0, 84, 9, 30))): sets.caja(f"ed{k}", (x, y, h / 2), (w, 7, h), fachada(f"fach{k}", k * 5 + 2, 0.20 + 0.05 * (k % 3), (0.82, 1.45)), 0)
    for k in range(7):
        for s in (-1, 1): y = 7 + k * 8.5; sets.caja("poste", (s * 4.6, y, 3.6), (0.11, 0.11, 7.2), ng, 0.01); sets.caja("brazo", (s * 3.9, y, 7.1), (1.5, 0.07, 0.07), ng, 0.005); sets.caja("bomb", (s * 3.3, y, 7.02), (0.52, 0.22, 0.07), sod, 0.02)
    for x, y in ((-3.0, 46), (-2.2, 46), (2.6, 52), (3.4, 52), (-3.4, 63), (-2.7, 63)): sets.cil("stop", (x, y, 0.8), 0.10, 0.05, ro, "Y", 20)
    sets.cil("sem", (3.6, 38, 4.4), 0.14, 0.05, ve, "Y", 24); [sets.caja("anden", (s * 6.6, 25, 0.07), (3.8, 90, 0.14), sets.concreto(f"anden{s}", (0.07, 0.07, 0.072), 0.4), 0.02) for s in (-1, 1)]
    ci = M.luz("cielo", (0, -6, 12), (0, 6, 1), 420, (7, 7), (0.32, 0.48, 0.88)); ci.visible_glossy = False; M.luz("sod1", (-3.6, 3.2, 6.6), (0, 4.5, 0.5), 420, (0.6, 0.6), (1.0, 0.60, 0.26)); M.luz("sod2", (3.6, 9.5, 6.8), (0, 5, 0.5), 520, (0.6, 0.6), (1.0, 0.60, 0.26)); ll = lluvia(rn, ((-3.6, 3.6), (-2.4, 11), 44)); T.mov.append(ll); return ll
def tunel(T, rn):
    R, zc = 3.05, 1.95; co = sets.concreto("dovela", (0.115, 0.112, 0.105), 0.45); mt = dict(d=co, n=sets.concreto("losa", (0.060, 0.060, 0.062), 0.25), c=M.goma("cable_t", (0.012, 0.012, 0.014), 0.5), g=M.simple("galv_t", (0.30, 0.31, 0.32), 0.45, 0.85), r=M.simple("riel", (0.42, 0.40, 0.38), 0.16, 1.0), l=M.emisor("tubo_t", (1.0, 0.80, 0.52), 13.0), v=M.emisor("senal_t", (0.08, 1.0, 0.40), 14.0), o=M.simple("oxido", (0.055, 0.030, 0.018), 0.75))
    # dovelas: anillos con junta
    V, F = [], []; seg = 72; L = 1.4; N = 62
    for k in range(N):
        for y, r_ in ((k * L, R + 0.035), (k * L + 0.022, R), ((k + 1) * L - 0.022, R), ((k + 1) * L, R + 0.035)): V += [(r_ * math.cos(a), y - 6, zc + r_ * math.sin(a)) for a in (2 * math.pi * i / seg for i in range(seg))]
    m = 4 * N; F = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(m - 1) for j in range(seg)]; me = bpy.data.meshes.new("tunel"); me.from_pydata(V, [], F); me.materials.append(co); Z.copia("tunel", me)
    j = Z.Junta(mt); j.caja((0, 36, 0.02), (4.6, 90, 0.10), "n", 0.004); [j.caja((s * 1.95, 36, 0.52), (0.85, 90, 1.0), "n", 0.02) for s in (-1, 1)]
    for s in (-1, 1): x = s * 0.7175; j.caja((x, 36, 0.115), (0.135, 90, 0.018), "o", 0.003); j.caja((x, 36, 0.165), (0.020, 90, 0.10), "o", 0.002); j.caja((x, 36, 0.225), (0.068, 90, 0.036), "r", 0.008, 3)
    for k in range(120): [j.caja((s * 0.7175, -5 + k * 0.72, 0.10), (0.30, 0.20, 0.06), "n", 0.008) for s in (-1, 1)]; [j.cil((s * 0.7175 + q * 0.10, -5 + k * 0.72, 0.145), 0.014, 0.05, "g", "Z", 8) for s in (-1, 1) for q in (-1, 1)]
    for s in (-1, 1):
        for q in range(6): a = math.radians(18 + q * 5.2); x, z = s * (R - 0.10) * math.cos(a), zc + (R - 0.10) * math.sin(a); j.barra((x, -6, z), (x, 80, z), 0.022 + 0.006 * (q % 3), "c", 10)
        for k in range(40): a = math.radians(31); j.caja((s * (R - 0.09) * math.cos(a), -5 + k * 2.1, zc + (R - 0.09) * math.sin(a)), (0.05, 0.05, 0.62), "g", 0.004, 2, (0, -s * 0.54, 0))
        for z in (1.45, 1.95): j.barra((s * 1.62, -6, z), (s * 1.62, 80, z), 0.020, "g", 10)
        for k in range(40): j.barra((s * 1.62, -5 + k * 2.1, 1.0), (s * 1.62, -5 + k * 2.1, 1.95), 0.018, "g", 8)
    for k in range(14): a = math.radians(62); s = -1 if k % 2 else 1; j.caja((s * (R - 0.10) * math.cos(a), 3.2 + k * 5.6, zc + (R - 0.10) * math.sin(a)), (0.07, 1.25, 0.05), "l", 0.01)
    for y in (9.0, 21.0, 37.0): j.caja((1.86, y, 2.35), (0.20, 0.10, 0.52), "c", 0.03, 3); j.cil((1.86, y - 0.055, 2.22), 0.062, 0.02, "v", "Y", 28, 0.003)
    j.objeto("via"); M.luz("tubo1", (1.2, 3.2, 4.4), (0, 3.4, 0.6), 52, (0.08, 1.2), (1.0, 0.76, 0.46)); M.luz("tubo2", (-1.2, 8.8, 4.4), (0, 8, 0.6), 52, (0.08, 1.2), (1.0, 0.76, 0.46)); M.luz("borde", (0, -4.5, 3.6), (0, 6, 1.5), 42, (1.5, 0.5), (0.55, 0.72, 1.0)); return None
def arma(p):
    T = Toma(); rn = random.Random(6); tr = p.get("tipo", "bus") == "tren"; tl = float(p.get("llega", 2.3)); sg = bool(p.get("sigue")); r, C, fs = (tren if tr else bus)(p, T, rn); T.mov.append(r); ll = (tunel if tr else calle)(T, rn); T.lente = dict(LENTE, niebla=((0.022, 0.028, 0.036), 5.0, 50.0, 0.85)) if tr else LENTE
    for k, f in enumerate(fs):  # el chorro de cada faro
        l = M.luz(f"chorro{k}", f, f + Vector((0, -10, 0.10 if not tr else -0.10)), 190 if not tr else 420, (0.16, 0.16), (1.0, 0.94, 0.82) if not tr else (0.92, 0.96, 1.0), tipo="SPOT"); l.data.spot_size = math.radians(56); l.data.spot_blend = 0.9; l.data.shadow_soft_size = 0.06; l.parent = r
    yf = 6.0 if not tr else 6.6; ya = float(p.get("lejos", 46 if tr else 32)); h = 0.60 if not tr else 1.05; cam = base.camara((0, -1, h), (0, 6, 1.2), 33, 1.2 if tr else 0.5); off = 0.55 if not tr else 0.0
    mv = T.camara(cam, [(0, (off, -1.0, h), (0.0, 7.0, h + 1.45), (0, yf, 1.2), 33), (1, (off * 0.5, 0.35, h + 0.10), (0, 7.0, h + 1.50), (0, yf, 1.4), 33)], DUR, temblor=0.008)
    def anima(t):
        mv(t)
        if sg: y = ya - (ya + 6) * (t / max(0.5, tl))
        else: k = lim(t / tl); y = yf + (ya - yf) * (1 - k) ** 2.1
        w = t - tl; dip = 0.0 if sg else 0.012 * math.exp(-max(0, w) * 4) * math.cos(max(0, w) * 9) * (1 if w > 0 else lim(1 + w * 2)); r.location = (0, y, 0.004 * math.sin(t * 31)); r.rotation_euler = (dip if not tr else dip * 0.3, 0.0015 * math.sin(t * 13), 0)
        cam.location += Vector((0, 0, 0.010 * math.sin(t * 47) * lim((14 - y) / 10) * lim(1 - max(0, w) * 3))); cam.data.dof.focus_distance = max(3.2, min(11.0, y - cam.location.y))
        if ll: ll.location = (0, 0, -8.5 * t)
    T.anima = anima; return T
