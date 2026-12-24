"""
Máquina de coser en primerísimo plano: la aguja sube y baja, la tela corre hacia la cámara y la costura va saliendo. p.tela "flores" (estampado tropical inventado) | "lisa"; p.color [r,g,b] de la tela
lisa o del fondo del estampado; p.hilo [r,g,b]; p.ritmo = puntadas por segundo (5); p.para = segundo en que la máquina se detiene (sin esto, no para).
"""
import bpy, math, random, numpy as np
from mathutils import Vector
from PIL import Image, ImageDraw, ImageFilter
import mat as M, base, sets, piezas as Z
from toma import Toma, suave, mix, pulso, lim
DUR = 4.0; PASO = 0.0032
LENTE = dict(resplandor=0.35, umbral=1.0, tam=0.5, dispersion=0.012)
def estampado(fondo, N=2048, seed=9):
    """Hojas y flores grandes, dibujadas aquí (no copian ningún diseño)."""
    rn = random.Random(seed); s = 2; im = Image.new("RGB", (N * s // 2, N * s // 2), tuple(int(255 * c ** (1 / 2.2)) for c in fondo)); d = ImageDraw.Draw(im); n = im.size[0]
    def hoja(x, y, l, a, col, ner):
        P = []; w = l * rn.uniform(0.20, 0.32)
        for k in range(25): u = k / 24; P.append((u * l, w * math.sin(math.pi * u ** 0.8) * (1 - 0.25 * u)))
        for k in range(24, -1, -1): u = k / 24; P.append((u * l, -w * math.sin(math.pi * u ** 0.8) * (1 - 0.25 * u)))
        R = lambda p: (x + p[0] * math.cos(a) - p[1] * math.sin(a), y + p[0] * math.sin(a) + p[1] * math.cos(a)); d.polygon([R(p) for p in P], fill=col); d.line([R((0, 0)), R((l * .97, 0))], fill=ner, width=max(2, int(l * .018)))
        for k in range(2, 11): u = k / 12; [d.line([R((u * l, 0)), R(((u + .12) * l, q * w * .82 * math.sin(math.pi * min(1, u + .1) ** .8)))], fill=ner, width=max(1, int(l * .008))) for q in (-1, 1)]
    def flor(x, y, r, cols):
        for capa, (f, c) in enumerate(zip((1.0, 0.72, 0.46), cols)):
            m = 6 + capa; a0 = rn.uniform(0, 6)
            for k in range(m): a = a0 + k * 2 * math.pi / m; cx, cy = x + math.cos(a) * r * f * .52, y + math.sin(a) * r * f * .52; q = [(cx + math.cos(t) * r * f * .52 * math.cos(a) - math.sin(t) * r * f * .36 * math.sin(a), cy + math.cos(t) * r * f * .52 * math.sin(a) + math.sin(t) * r * f * .36 * math.cos(a)) for t in np.linspace(0, 6.283, 30)]; d.polygon(q, fill=c, outline=cols[min(2, capa + 1)])
        for _ in range(26): a, u = rn.uniform(0, 6.283), r * .17 * math.sqrt(rn.random()); d.ellipse([x + u * math.cos(a) - r * .022, y + u * math.sin(a) - r * .022, x + u * math.cos(a) + r * .022, y + u * math.sin(a) + r * .022], fill=(246, 196, 62))
    V = [((22, 74, 52), (66, 128, 88)), ((38, 104, 70), (96, 160, 110)), ((14, 52, 46), (52, 104, 86)), ((70, 120, 60), (140, 176, 96))]; F = [((214, 58, 74), (238, 110, 112), (250, 176, 160)), ((236, 122, 64), (248, 168, 100), (253, 214, 160)), ((244, 206, 196), (250, 228, 216), (255, 244, 232)), ((178, 34, 78), (214, 72, 108), (240, 140, 156))]
    for _ in range(95): c = rn.choice(V); hoja(rn.uniform(-.1, 1.1) * n, rn.uniform(-.1, 1.1) * n, rn.uniform(.10, .24) * n, rn.uniform(0, 6.283), *c)
    for _ in range(26): flor(rn.uniform(0, 1) * n, rn.uniform(0, 1) * n, rn.uniform(.055, .115) * n, rn.choice(F))
    im = im.resize((N, N), Image.LANCZOS) if n != N else im; A = np.ones((N, N, 4), np.float32); A[..., :3] = np.flipud(np.asarray(im, np.float32) / 255); i = bpy.data.images.new("estampado", N, N); i.pixels.foreach_set(A.ravel()); i.update(); i.pack(); return i
def tela(p):
    """Tejido con trama y urdimbre; el dibujo corre con la tela (valor `corre`, en metros)."""
    fl = p.get("tela", "flores") == "flores"; col = tuple(p.get("color", (0.030, 0.045, 0.085) if fl else (0.30, 0.012, 0.030))); m, n, b, _ = M.nuevo("tela"); P = n("ShaderNodeSeparateXYZ", {"Vector": n("ShaderNodeNewGeometry").outputs["Position"]}); v = n("ShaderNodeValue"); y = n.m("ADD", P.outputs[1], v.outputs[0]); x = P.outputs[0]; e = 2 * math.pi / 0.00052
    a, c = n.m("SINE", n.m("MULTIPLY", x, e)), n.m("SINE", n.m("MULTIPLY", y, e)); h = n.m("MULTIPLY", n.m("ADD", n.m("MULTIPLY", a, c), 1.0), 0.5); uv = n("ShaderNodeCombineXYZ", {"X": n.m("ADD", n.m("DIVIDE", x, 0.26), 0.43), "Y": n.m("DIVIDE", y, 0.26), "Z": 0.0}).outputs[0]; ba = n("ShaderNodeTexImage", {"Vector": uv}, image=estampado(col), extension="REPEAT").outputs[0] if fl else n.mezcla(0.0, col, col)
    ba = n.mezcla(n.m("MULTIPLY", n.m("SUBTRACT", 1.0, h), 0.42), ba, (0, 0, 0)); n.pon(b, "Base Color", ba); n.pon(b, "Roughness", 0.78); n.pon(b, "Specular IOR Level", 0.25); n.pon(b, "Sheen Weight", 0.35); n.pon(b, "Sheen Roughness", 0.4); n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.55, "Distance": 0.00012, "Height": h}).outputs[0]); return m, v.outputs[0]
def corta_y(m, y0):
    n = M.Nodos(m.node_tree); o = next(x for x in m.node_tree.nodes if x.type == "OUTPUT_MATERIAL"); l = o.inputs["Surface"].links[0].from_socket; y = n("ShaderNodeSeparateXYZ", {"Vector": n("ShaderNodeNewGeometry").outputs["Position"]}).outputs[1]; x = n("ShaderNodeMixShader", {0: n.m("GREATER_THAN", y, y0), 1: l, 2: n("ShaderNodeBsdfTransparent")}); m.node_tree.links.new(x.outputs[0], o.inputs["Surface"])
def arma(p):
    T = Toma(); rn = random.Random(4); F, pa = float(p.get("ritmo", 5)), float(p.get("para", 99)); hc = tuple(p.get("hilo", (0.86, 0.62, 0.22))); mt, corre = tela(p); T.props.append((corre, "default_value")); ZT = 0.0010
    # la tela: sale de debajo del prensatelas, hace una onda y cae hacia la cámara
    X, Y = np.meshgrid(np.linspace(-0.19, 0.19, 190), np.linspace(-0.30, 0.16, 230)); d = np.maximum(0, np.abs(X) - 0.016); f = np.maximum(0, -Y - 0.030); z = ZT + 0.018 * (1 - np.exp(-(d / 0.045) ** 2)) * (0.55 + 0.45 * np.sin(Y * 34 + X * 11)) * np.clip((d) / 0.05, 0, 1) + 0.0060 * np.sin(X * 60 + 1.0) * np.clip(d / 0.06, 0, 1) ** 2 - 0.9 * np.maximum(0, f - 0.085) ** 1.6 + 0.004 * np.sin(f * 40) * np.clip(f / 0.05, 0, 1) * np.clip(1 - f / 0.12, 0, 1)
    ny, nx = X.shape; me = bpy.data.meshes.new("tela"); me.from_pydata([tuple(v) for v in np.stack([X, Y, z], -1).reshape(-1, 3)], [], [(i * nx + k, i * nx + k + 1, (i + 1) * nx + k + 1, (i + 1) * nx + k) for i in range(ny - 1) for k in range(nx - 1)]); [setattr(q, "use_smooth", True) for q in me.polygons]; me.materials.append(mt); te = Z.copia("tela", me); so = te.modifiers.new("grueso", "SOLIDIFY"); so.thickness = 0.0009; so.offset = -1; T.mov.append(te)
    zc = lambda y: ZT + 0.004 * math.sin(max(0, -y - 0.030) * 40) * lim(max(0, -y - 0.030) / 0.05) * lim(1 - max(0, -y - 0.030) / 0.12) - 0.9 * max(0, max(0, -y - 0.030) - 0.085) ** 1.6
    # la costura: puntadas que nacen en la aguja y viajan con la tela. Van sobre la misma onda, así que cada una es un objeto
    hi = M.simple("hilo", hc, 0.42, 0.0, Sheen_Weight=0.5); corta_y(hi, -0.0008); pu = Z.Junta(dict(h=hi)); pu.torno((0, 0, 0), [(0, -PASO * .46), (0.00026, -PASO * .42), (0.00038, -PASO * .15), (0.00038, PASO * .15), (0.00026, PASO * .42), (0, PASO * .46)], "h", 14); mp = pu.malla("puntada"); NP = 60; pun = [Z.copia("puntada", mp) for _ in range(NP)]; T.mov += pun; [setattr(o, "rotation_mode", "XYZ") for o in pun]
    ac = M.aluminio("acero_a", "Z", (0.72, 0.73, 0.75), 0.16, 0.4); cr = M.simple("cromo_a", (0.74, 0.75, 0.77), 0.09, 1.0); es = M.simple("esmalte", (0.62, 0.57, 0.47), 0.16, Coat_Weight=1.0, Coat_Roughness=0.03); ng = M.simple("negro_a", (0.015, 0.015, 0.017), 0.35)
    b = Z.Junta(dict(a=ac, c=cr, e=es, n=ng)); b.caja((0, 0.02, -0.0125), (0.46, 0.34, 0.022), "e", 0.006, 4); b.caja((0, 0.004, -0.0011), (0.058, 0.082, 0.0016), "a", 0.0006); [b.cil((s * 0.022, 0.034, 0.0002), 0.0036, 0.0012, "c", "Z", 28, 0.0003) for s in (-1, 1)]
    b.caja((0, 0.030, 0.205), (0.090, 0.092, 0.200), "e", 0.020, 6); b.caja((0.16, 0.046, 0.262), (0.42, 0.074, 0.086), "e", 0.022, 6); b.cil((0, 0.002, 0.104), 0.0085, 0.012, "a", "Z", 40, 0.001); b.caja((0.0, -0.0175, 0.150), (0.050, 0.004, 0.066), "c", 0.0015); b.cil((0.026, -0.022, 0.172), 0.0085, 0.012, "c", "Y", 40, 0.001); b.cil((-0.020, -0.021, 0.182), 0.0050, 0.009, "a", "Y", 30, 0.0008); b.objeto("maquina")
    pr = Z.Junta(dict(a=ac, c=cr, n=ng)); [pr.caja((s * 0.0052, 0.0035, 0.0022), (0.0056, 0.0290, 0.0021), "c", 0.0007, 3) for s in (-1, 1)]; [pr.caja((s * 0.0052, -0.0125, 0.0034), (0.0056, 0.0060, 0.0018), "c", 0.0007, 3, (-0.42, 0, 0)) for s in (-1, 1)]; pr.caja((0, 0.0120, 0.0046), (0.0160, 0.0110, 0.0040), "c", 0.0012, 3); pr.caja((0, 0.0150, 0.0230), (0.0070, 0.0050, 0.0360), "c", 0.0012, 3); pr.cil((0, 0.0150, 0.078), 0.0032, 0.080, "a", "Z", 30, 0.0005); pr.caja((0, 0.0145, 0.044), (0.0115, 0.0110, 0.0135), "a", 0.0014, 3); pr.cil((0.0095, 0.0145, 0.044), 0.0044, 0.0090, "c", "X", 30, 0.0006); pre = pr.objeto("prensatelas"); T.mov.append(pre)
    hm = M.simple("hilo_v", hc, 0.42, 0.0, Sheen_Weight=0.5); ag = Z.Junta(dict(a=ac, c=cr, h=hm)); ag.cil((0, 0, 0.098), 0.0031, 0.090, "c", "Z", 36, 0.0004); ag.cil((0, 0, 0.0500), 0.0048, 0.0130, "a", "Z", 36, 0.0008); ag.cil((0.0072, 0, 0.0500), 0.0026, 0.0060, "c", "X", 24, 0.0005); ag.cil((0, 0, 0.0350), 0.00082, 0.020, "c", "Z", 20, 0.0001); ag.torno((0, 0, 0), [(0.0, 0.0), (0.00016, 0.0008), (0.00052, 0.0040), (0.00052, 0.0255), (0.00082, 0.0275)], "c", 20); ag.curva([(-0.0006, -0.0010, 0.0052), (-0.0007, -0.0030, 0.018), (-0.0009, -0.0052, 0.045), (-0.0040, -0.0090, 0.090), (-0.0110, -0.0180, 0.180)], 0.00022, "h", 10); ag.curva([(0.0006, 0.0010, 0.0052), (0.0004, 0.0030, -0.001)], 0.00022, "h", 10); agu = ag.objeto("aguja"); T.mov.append(agu)
    # al fondo: conos de hilo y telas dobladas, desenfocados
    co = [(0.62, 0.05, 0.06), (0.86, 0.50, 0.05), (0.05, 0.28, 0.34), (0.70, 0.66, 0.58), (0.35, 0.05, 0.20), (0.05, 0.16, 0.08)]; k = Z.Junta({**{f"c{i}": M.simple(f"cono{i}", c, 0.7) for i, c in enumerate(co)}, "b": M.simple("base_c", (0.5, 0.48, 0.44), 0.5)})
    for i in range(9): x, y = -0.36 + i * 0.088, 0.46 + 0.10 * (i % 2); k.torno((x, y, -0.02), [(0, 0), (0.034, 0), (0.034, 0.006), (0.031, 0.008), (0.016, 0.115), (0.010, 0.122), (0, 0.122)], f"c{i % 6}", 32)
    for i in range(7): k.caja((-0.34 + 0.004 * (i % 2), 0.30, -0.012 + i * 0.013), (0.20, 0.16, 0.012), f"c{(i * 2 + 1) % 6}", 0.005, 3)
    k.objeto("conos"); mm, w, bb, _ = M.nuevo("mesa_c"); q = w("ShaderNodeNewGeometry").outputs["Position"]; w.pon(bb, "Base Color", w.mezcla(w.rango(w.ruido(q, 9, 6), 0.3, 0.7), (0.035, 0.020, 0.012), (0.090, 0.052, 0.028))); w.pon(bb, "Roughness", 0.35); sets.plano("mesa", (0, 0.5, -0.024), (3, 3), mm)
    M.luz("led", (0.030, -0.030, 0.150), (0, -0.010, 0), 0.34, (0.020, 0.020), (1.0, 0.90, 0.74)); M.luz("ventana", (-0.55, -0.10, 0.40), (0, -0.03, 0.01), 5.2, (0.12, 0.40), (0.66, 0.82, 1.0)); M.luz("calida", (0.50, 0.10, 0.32), (0, 0, 0.03), 3.4, (0.10, 0.30), (1.0, 0.66, 0.36)); M.luz("frente", (0.10, -0.60, 0.40), (0, 0, 0), 1.3, (0.3, 0.3), (1.0, 0.96, 0.92)); M.luz("fondo", (0.1, 0.30, 0.55), (0, 0.5, 0), 3.0, (0.6, 0.1), (1.0, 0.80, 0.56))
    for x, y, z_, c in ((-0.55, 1.5, 0.35, (1.0, 0.70, 0.38)), (-0.18, 1.7, 0.52, (1.0, 0.62, 0.30)), (0.30, 1.6, 0.38, (0.75, 0.86, 1.0)), (0.62, 1.8, 0.58, (1.0, 0.72, 0.42))): sets.cil("bk", (x, y, z_), 0.030, 0.006, M.emisor("bk", c, 5.0, lampara=False), "Y")
    cam = base.camara((0, -.2, .1), (0, 0, .01), 70, 5.6); mv = T.camara(cam, [(0, (-0.085, -0.170, 0.072), (0.000, -0.010, 0.021), (0, -0.002, 0.006), 60), (1, (0.034, -0.150, 0.056), (0.000, -0.008, 0.018), (0, -0.002, 0.006), 60)], DUR, temblor=0.0005)
    def anima(t):
        mv(t); te_ = min(t, pa); fa = F * te_ if t < pa else F * pa; s = fa * PASO; corre.default_value = s; vivo = 1.0 if t < pa else math.exp(-(t - pa) * 14); c = math.cos(2 * math.pi * fa); agu.location = (0.00006 * math.sin(t * 190) * vivo, 0, 0.0145 + 0.0150 * c - 0.0065); pre.location = (0, 0, 0.0003 + 0.00022 * (1 + math.sin(2 * math.pi * fa)) * vivo); te.location = (0, 0, 0.00018 * math.sin(2 * math.pi * fa + 1) * vivo)
        for i, o in enumerate(pun): y = -((s % PASO) + i * PASO) + PASO * .5; dz = zc(y - 5e-4) - zc(y + 5e-4); o.location = (0.00006 * math.sin((i - math.floor(s / PASO)) * 2.7), y, zc(y) + 0.00022); o.rotation_euler = (math.pi / 2 - math.atan2(dz, 1e-3) * -1.0, 0, 0.10 * (1 if (i - math.floor(s / PASO)) % 2 else -1))
    T.anima = anima; return T
