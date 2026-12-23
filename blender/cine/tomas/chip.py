"""
Macro de un procesador de IA sobre su tarjeta. La luz barre la tapa y deja leer el grabado (p.texto); los datos salen como pulsos por
las pistas. 1 unidad = 1 cm. p: texto, texto2, color (del pulso), die (true = sin tapa, el silicio a la vista).
"""
import bpy, math, random, numpy as np
import mat as M, base, sets, placa, sdf as S, post
from toma import Toma, suave, mix
DUR = 5.0
LENTE = dict(resplandor=0.5, umbral=1.0, tam=0.55, dispersion=0.014)

def imagen(nombre, *canales, flotante=False):
    N = canales[0].shape[0]; im = bpy.data.images.new(nombre, N, N, float_buffer=flotante, alpha=True); im.colorspace_settings.name = "Non-Color"
    a = np.ones((N, N, 4), np.float32)
    for i, c in enumerate(canales): a[..., i] = np.flipud(c)
    im.pixels.foreach_set(a.ravel()); im.update(); im.pack() if not flotante else None
    return im

def mat_tarjeta(T, lado, color, vel):
    m, n, b, _ = M.nuevo("tarjeta"); tc = n("ShaderNodeTexCoord").outputs["Object"]
    uv = n.v("ADD", n.v("SCALE", tc, esc=1 / lado), (0.5, 0.5, 0))
    a = n("ShaderNodeTexImage", {"Vector": uv}, image=imagen("t1", T["cobre"], T["oro"], T["seda"]), interpolation="Linear"); A = n("ShaderNodeSeparateColor", {"Color": a.outputs[0]})
    d = n("ShaderNodeTexImage", {"Vector": uv}, image=imagen("t2", T["dist"], T["fase"], T["hoyo"], flotante=True), interpolation="Closest"); D = n("ShaderNodeSeparateColor", {"Color": d.outputs[0]})
    cobre, oro, seda = A.outputs[0], A.outputs[1], A.outputs[2]
    gr = n.ruido(tc, 3.0, 4); base_ = n.mezcla(n.rango(gr, 0.3, 0.7), (0.0035, 0.010, 0.0085), (0.0055, 0.0145, 0.012))
    c = n.mezcla(n.m("MULTIPLY", cobre, 0.85), base_, (0.020, 0.052, 0.040)); c = n.mezcla(seda, c, (0.72, 0.74, 0.72)); c = n.mezcla(oro, c, (0.95, 0.66, 0.26)); c = n.mezcla(D.outputs[2], c, (0.002, 0.002, 0.002))
    n.pon(b, "Base Color", c); n.pon(b, "Metallic", n.m("MULTIPLY", oro, n.m("SUBTRACT", 1.0, D.outputs[2])))
    hue = n.rango(n.ruido(tc, 1.4, 6, 0.7), 0.42, 0.7)
    n.pon(b, "Roughness", n.m("ADD", n.m("ADD", 0.26, n.m("MULTIPLY", hue, 0.14)), n.m("MULTIPLY", seda, 0.3))); n.pon(b, "Coat Weight", n.m("SUBTRACT", 0.8, oro, sat=True)); n.pon(b, "Coat Roughness", 0.12)
    alto = n.m("ADD", n.m("ADD", n.m("MULTIPLY", cobre, 0.7), n.m("MULTIPLY", oro, 0.6)), n.m("ADD", n.m("MULTIPLY", seda, 0.35), n.m("MULTIPLY", n.ruido(tc, 260, 2), 0.05)))
    bu = n("ShaderNodeBump", {"Strength": 0.75, "Distance": 0.006, "Height": alto}).outputs[0]; n.pon(b, "Normal", bu); n.pon(b, "Coat Normal", bu)
    # pulsos de datos: un tramo corto encendido que avanza por la pista
    t = n("ShaderNodeValue"); t.outputs[0].default_value = 0.0; hay = n.m("GREATER_THAN", D.outputs[0], 0.02)
    x = n.m("FRACT", n.m("ADD", n.m("SUBTRACT", n.m("MULTIPLY", D.outputs[0], 0.16), n.m("MULTIPLY", t.outputs[0], vel)), D.outputs[1]))
    p = n.m("ADD", n.m("POWER", n.rango(x, 0.86, 0.995, suave=False), 3.0), n.m("MULTIPLY", n.rango(x, 0.0, 0.03, 1.0, 0.0), n.m("LESS_THAN", x, 0.03)))
    on = n.m("GREATER_THAN", D.outputs[1], 0.38); em = n.m("MULTIPLY", n.m("MULTIPLY", p, hay), n.m("MULTIPLY", on, cobre))
    n.pon(b, "Emission Color", color); n.pon(b, "Emission Strength", n.m("MULTIPLY", em, 16.0))
    return m, t.outputs[0]

def mat_tapa(g, tam):
    m, n, b, _ = M.nuevo("tapa"); tc = n("ShaderNodeTexCoord").outputs["Object"]
    uv = n.v("ADD", n.v("SCALE", tc, esc=1 / tam), (0.5, 0.5, 0)); gr = n("ShaderNodeTexImage", {"Vector": uv}, image=imagen("grab", g), interpolation="Linear", extension="CLIP").outputs[0]
    arr = n("ShaderNodeSeparateXYZ", {"Vector": n("ShaderNodeNewGeometry").outputs["Normal"]}).outputs[2]; gr = n.m("MULTIPLY", n("ShaderNodeSeparateColor", {"Color": gr}).outputs[0], n.m("GREATER_THAN", arr, 0.9))
    cep = n("ShaderNodeTexNoise", {"Vector": n("ShaderNodeMapping", {"Vector": tc, "Scale": (260, 3.0, 1)}).outputs[0], "Scale": 1.0, "Detail": 3.0}).outputs[0]
    ray = n("ShaderNodeTexNoise", {"Vector": n("ShaderNodeMapping", {"Vector": tc, "Rotation": (0, 0, 0.6), "Scale": (120, 1.2, 1)}).outputs[0], "Scale": 1.0, "Detail": 1.0}).outputs[0]
    hue = n.rango(n.ruido(tc, 1.5, 6, 0.7, 1.2), 0.45, 0.72)
    n.pon(b, "Metallic", 1.0); n.pon(b, "Base Color", n.mezcla(n.m("MULTIPLY", gr, 0.80), n.mezcla(hue, (0.63, 0.625, 0.62), (0.585, 0.58, 0.57)), (0.045, 0.045, 0.048)))
    n.pon(b, "Roughness", n.m("ADD", n.m("ADD", 0.22, n.m("MULTIPLY", hue, 0.045)), n.m("ADD", n.m("MULTIPLY", n.m("SUBTRACT", cep, 0.5), 0.16), n.m("MULTIPLY", gr, 0.36))))
    n.pon(b, "Anisotropic", 0.55); n.pon(b, "Tangent", n("ShaderNodeCombineXYZ", {"X": 0.0, "Y": 1.0, "Z": 0.0}).outputs[0])
    h = n.m("ADD", n.m("MULTIPLY", cep, 0.10), n.m("ADD", n.m("MULTIPLY", gr, -1.0), n.m("MULTIPLY", n.m("MULTIPLY", n.rango(ray, 0.74, 0.78), n.rango(n.ruido(tc, 2.2, 3), 0.52, 0.66)), -0.05)))
    n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.35, "Distance": 0.004, "Height": h}).outputs[0])
    return m

def mat_silicio(seed=4, N=2048):
    """El silicio a la vista: bloques con rejillas finísimas que descomponen la luz en colores según el ángulo."""
    rnd = random.Random(seed); g = np.zeros((N, N), np.float32); lin = np.zeros((N, N), np.float32); alt = np.zeros((N, N), np.float32)
    def parte(x0, y0, x1, y1, n):
        w, h = x1 - x0, y1 - y0
        if n == 0 or min(w, h) < 46 or (n < 4 and rnd.random() < 0.18):
            v = rnd.random(); g[y0 + 3:y1 - 3, x0 + 3:x1 - 3] = v; k = rnd.choice([3, 4, 6, 9]); z = lin[y0 + 3:y1 - 3, x0 + 3:x1 - 3]; ej = rnd.random() < 0.5
            i = np.arange(z.shape[1 if ej else 0]); f = ((i // k) % 2).astype(np.float32) * rnd.uniform(0.3, 1); z[:] = f[None, :] if ej else f[:, None]; alt[y0 + 3:y1 - 3, x0 + 3:x1 - 3] = 1
            return
        f = rnd.choice([0.5, 0.5, 0.33, 0.25, 0.4])
        if w > h: xm = int(x0 + w * f); parte(x0, y0, xm, y1, n - 1); parte(xm, y0, x1, y1, n - 1)
        else: ym = int(y0 + h * f); parte(x0, y0, x1, ym, n - 1); parte(x0, ym, x1, y1, n - 1)
    # simetría de los chips de IA: columnas de núcleos iguales
    parte(20, 20, N // 4, N - 20, 7)
    for a in (g, lin, alt): a[:, N // 4:N // 2] = a[:, :N // 4][:, ::-1]; a[:, N // 2:] = a[:, :N // 2][:, ::-1]
    m, n, b, _ = M.nuevo("silicio"); tc = n("ShaderNodeTexCoord").outputs["Generated"]
    s = n("ShaderNodeSeparateColor", {"Color": n("ShaderNodeTexImage", {"Vector": tc}, image=imagen("sil", g, lin, alt), interpolation="Linear").outputs[0]})
    v, l, h = s.outputs[0], s.outputs[1], s.outputs[2]
    n.pon(b, "Metallic", 1.0); n.pon(b, "Base Color", n.mezcla(v, (0.20, 0.19, 0.22), (0.46, 0.40, 0.36))); n.pon(b, "Roughness", n.m("ADD", 0.10, n.m("MULTIPLY", l, 0.10)))
    n.pon(b, "Thin Film Thickness", n.m("ADD", 240.0, n.m("MULTIPLY", v, 420.0))); n.pon(b, "Thin Film IOR", 1.9)
    n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.25, "Distance": 0.003, "Height": n.m("ADD", n.m("MULTIPLY", l, 0.5), h)}).outputs[0])
    return m

def arma(p):
    T = Toma(); rnd = random.Random(8); color = tuple(p.get("color", (0.10, 0.62, 1.0))); lado, paq = 18.0, 6.0
    Mp = placa.tarjeta(lado, 4096, paq); mt, reloj = mat_tarjeta(Mp, lado, color, 0.55)
    V, C = [], []; sets.plano("tarjeta", (0, 0, 0), (lado, lado), mt)
    borde = M.simple("sustrato", (0.010, 0.030, 0.022), 0.35, Coat_Weight=0.4); niquel = M.aluminio("niquel", "Z", (0.62, 0.62, 0.61), 0.30, 0.2)
    sets.caja("sustrato", (0, 0, 0.09), (paq, paq, 0.13), borde, 0.012)
    # tapa metálica con el grabado (o el silicio a la vista)
    tam = 4.7
    if not p.get("die"):
        g = placa.grabado([(p.get("texto", "MODEL 8"), 0.23, 0.33, "anton"), (p.get("texto2", "ENGINEERING SAMPLE · 12-03"), 0.040, 0.66, "sans"), ("SN 0412 1612 7788", 0.032, 0.735, "mono")])
        f = lambda P: S.suma(S.caja(P, (0, 0, 0.18), (2.62, 2.62, 0.055), 0.03), S.caja(P, (0, 0, 0.26), (tam / 2, tam / 2, 0.13), 0.045), 0.05)
        V, C, N = S.malla(f, (-2.7, -2.7, 0.08), (2.7, 2.7, 0.45), 0.028); M.malla_obj("tapa", V, C, N, None, mat_tapa(g, tam))
    else:
        sets.caja("marco", (0, 0, 0.17), (paq - 0.15, paq - 0.15, 0.05), niquel, 0.015); si = mat_silicio(); si2 = mat_silicio(9, 1024)
        sets.caja("cavidad", (0, 0, 0.186), (paq - 1.0, paq - 0.8, 0.03), M.simple("resina", (0.012, 0.013, 0.015), 0.30), 0.01)
        sets.caja("die", (0, 0, 0.225), (2.6, 3.25, 0.075), si, 0.006)
        for sx in (-1, 1):
            for k in range(4): sets.caja("hbm", (sx * 1.92, (k - 1.5) * 0.98, 0.225), (0.82, 0.90, 0.075), si2, 0.006)
    # condensadores alrededor
    cer = M.simple("ceramica", (0.17, 0.115, 0.075), 0.42, Coat_Weight=0.2); est = M.simple("estano", (0.72, 0.72, 0.70), 0.30, 1.0); neg = M.simple("epoxi", (0.012, 0.012, 0.013), 0.45); gri = M.simple("ferrita", (0.085, 0.087, 0.092), 0.5)
    def smd(x, y, z, r, w=0.10, l=0.05, h=0.05, cu=cer):
        o = sets.caja("c", (x, y, z + h / 2), (w * 0.62, l, h * 0.96), cu, 0.004, (0, 0, r), 2)
        for s in (-1, 1): sets.caja("p", (x + math.cos(r) * s * w * 0.40, y + math.sin(r) * s * w * 0.40, z + h / 2), (w * 0.22, l * 1.03, h), est, 0.006, (0, 0, r), 2)
    for k in range(-13, 14):
        for s in (-1, 1):
            if rnd.random() < 0.92: smd(k * 0.205, s * 2.82, 0.155, 0.0 if rnd.random() < 0.5 else math.pi / 2, 0.10, 0.052, 0.05)
            if rnd.random() < 0.92: smd(s * 2.82, k * 0.205, 0.155, math.pi / 2 if rnd.random() < 0.5 else 0.0, 0.10, 0.052, 0.05)
    for _ in range(620):
        x, y = rnd.uniform(-8.6, 8.6), rnd.uniform(-8.6, 8.6)
        if max(abs(x), abs(y)) < 3.35 or (4.0 < abs(x) < 6.4 and abs(y) < 5.2): continue
        k = rnd.random(); r = rnd.choice([0, math.pi / 2])
        smd(x, y, 0.004, r, *((0.16, 0.085, 0.075, cer) if k < 0.6 else (0.20, 0.12, 0.05, neg)))
    # etapa de potencia: bobinas y transistores a los dos lados
    for sx in (-1, 1):
        for k in range(7):
            y = (k - 3) * 1.28; sets.caja("bob", (sx * 5.35, y, 0.30), (1.02, 1.02, 0.58), gri, 0.07, seg=4)
            for q in (-1, 1): sets.caja("pata", (sx * 5.35 + q * 0.46, y, 0.05), (0.16, 0.62, 0.10), est, 0.01)
            sets.caja("mos", (sx * 4.30, y, 0.07), (0.62, 0.52, 0.10), neg, 0.012)
            for q in range(5): sets.caja("pin", (sx * 4.30 + sx * 0.34, y - 0.2 + q * 0.1, 0.02), (0.08, 0.05, 0.03), est, 0.004)
        for k in range(6):
            y = (k - 2.5) * 1.35; z = sets.cil("cond", (sx * 7.1, y, 0.42), 0.40, 0.80, M.aluminio("bote", "Z", (0.74, 0.74, 0.76), 0.22, 0.3) if "bote" not in bpy.data.materials else bpy.data.materials["bote"], bis=0.05); sets.caja("tapon", (sx * 7.1, y, 0.03), (0.86, 0.86, 0.10), neg, 0.03)
    # polvo en el aire, cerca del lente
    bpy.context.scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.0015, 0.002, 0.003, 1)
    # luces: una caja grande que barre la tapa, contraluz frío rasante y un toque cálido
    lz = M.luz("barrido", (-6, 9, 8), (0, 0, 0), 520, (7, 2.2), (1.0, 0.97, 0.93)); fr = M.luz("frio", (9, 7, 2.2), (0, 0, 0), 300, (1.2, 6), (0.35, 0.62, 1.0)); ca = M.luz("calido", (-9, 2, 2.0), (0, 0, 0), 170, (1.0, 5), (1.0, 0.50, 0.22)); M.luz("alto", (0, -5, 11), (0, 0, 0), 60, (6, 6), (0.7, 0.82, 1.0))
    ade = float(p.get("adelanto", 0.0))  # 0.35 = la luz ya va por la mitad cuando arranca (tomas cortas)
    cam = base.camara((3.6, -9.5, 3.0), (0, 0, 0.3), 60, 0.13)
    mv = T.camara(cam, [(0, (8.2, -13.0, 3.0), (1.3, -1.4, -0.2), (2.6, -4.6, 0.05), 66), (0.5, (4.4, -14.8, 6.6), (0.3, -0.5, 0.0), (0.2, -1.4, 0.39), 60), (1, (1.0, -14.2, 11.2), (0, -0.25, 0.0), (0, 0.0, 0.39), 55)], DUR, curva=lambda k: ade * 0.55 + (1 - ade * 0.55) * suave(k), temblor=0.014)
    T.mov.append(lz); T.props += [(reloj, "default_value")]
    def anima(t):
        mv(t); reloj.default_value = t; k = suave(ade + (1 - ade) * t / DUR); lz.location = (mix(-15, 3.4, k), 8.5, mix(6.0, 8.8, k)); M.mirar(lz, (0, 0, 0))
    T.anima = anima
    return T
