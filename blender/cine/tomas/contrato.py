"""
El negocio se cierra: un sello cae sobre el contrato. p.sello: "VENDIDO" | "COMPRADO" | "APROBADO" | "NEGADO"…; p.titulo del documento; p.lineas (partes); p.tc = segundo en que cae.
"""
import bpy, math, random, numpy as np
from PIL import Image, ImageDraw, ImageFilter
import mat as M, base, sets, piezas as Z, placa
from toma import Toma, suave, mix, pulso, lim
DUR = 4.0; TC = 1.30
LENTE = dict(resplandor=0.35, umbral=1.0, tam=0.5, dispersion=0.012)
def hoja(p, W=1536, H=2048):
    rn = random.Random(2); im = Image.new("RGB", (W, H), (236, 230, 214)); d = ImageDraw.Draw(im); t = p.get("titulo", "CONTRATO DE COMPRAVENTA"); f = placa.fuente(84, "sans")
    while d.textlength(t, font=f) > W - 240: f = placa.fuente(f.size - 4, "sans")
    d.text((W / 2 - d.textlength(t, font=f) / 2, 170), t, font=f, fill=(28, 26, 24)); d.line([(180, 300), (W - 180, 300)], fill=(40, 36, 32), width=5); y = 370; f2 = placa.fuente(58, "sans")
    for q in p.get("lineas", ["Vendedor: la compañía", "Comprador: el grupo"]): d.text((180, y), q, font=f2, fill=(30, 28, 26)); y += 96
    y += 40
    while y < H - 480:
        x = 180; fin = W - 180 - (rn.randint(200, 700) if rn.random() < 0.16 else 0)
        while x < fin: w = rn.randint(26, 150); d.rounded_rectangle([x, y, min(x + w, fin), y + 15], 5, fill=(92, 86, 78)); x += w + 18
        y += 44 if rn.random() > 0.16 else 82
    for x in (220, W / 2 + 90): d.line([(x, H - 260), (x + 480, H - 260)], fill=(40, 36, 32), width=5); d.text((x + 150, H - 240), "Firma", font=placa.fuente(38, "sans"), fill=(70, 64, 58))
    rf = [(260 + k * 7, H - 300 - 60 * math.sin(k * 0.33) * math.cos(k * 0.09) - 18 * math.sin(k * 0.9)) for k in range(56)]; d.line(rf, fill=(18, 30, 92), width=8, joint="curve"); return im
def tinta(txt, W=1536, H=2048, col=(176, 18, 22)):
    S = Image.new("L", (1300, 420), 0); d = ImageDraw.Draw(S); f = placa.fuente(250, "anton")
    while d.textlength(txt, font=f) > 1120: f = placa.fuente(f.size - 6, "anton")
    b = d.textbbox((0, 0), txt, font=f); d.text((650 - (b[0] + b[2]) / 2, 210 - (b[1] + b[3]) / 2), txt, font=f, fill=255); d.rounded_rectangle([24, 24, 1276, 396], 34, outline=255, width=20); d.rounded_rectangle([56, 56, 1244, 364], 22, outline=255, width=7)
    a = np.asarray(S, np.float32) / 255; g = np.random.default_rng(4); n = Image.fromarray((g.random((106, 326)) * 255).astype(np.uint8)).resize((1300, 424), Image.BICUBIC).crop((0, 0, 1300, 420)); n2 = Image.fromarray((g.random((420, 1300)) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)); a = a * np.clip(1.55 - 1.0 * np.asarray(n, np.float32) / 255, 0.35, 1) * np.clip(2.1 - 2.2 * np.asarray(n2, np.float32) / 255, 0.35, 1)
    r = Image.fromarray((np.clip(a, 0, 1) * 235).astype(np.uint8)).rotate(11, expand=True, resample=Image.BICUBIC); m = Image.new("L", (W, H), 0); m.paste(r, (int(W / 2 - r.size[0] / 2), int(H * 0.52 - r.size[1] / 2))); return m
def arma(p):
    global TC
    TC = float(p.get("tc", 1.30)); T = Toma(); rn = random.Random(3); W, H = 0.216, 0.288; A = hoja(p); K = tinta(str(p.get("sello", "VENDIDO")).upper())
    def im(n, q, nc=False): q = q.convert("RGB"); w, h = q.size; a = np.ones((h, w, 4), np.float32); a[..., :3] = np.flipud(np.asarray(q, np.float32) / 255); i = bpy.data.images.new(n, w, h); i.colorspace_settings.name = "Non-Color" if nc else "sRGB"; i.pixels.foreach_set(a.ravel()); i.update(); i.pack(); return i
    m, n, b, _ = M.nuevo("papel"); uv = n("ShaderNodeTexCoord").outputs["UV"]; co = n("ShaderNodeTexCoord").outputs["Object"]; pa = n("ShaderNodeTexImage", {"Vector": uv}, image=im("hoja", A)).outputs[0]; ti = n("ShaderNodeSeparateColor", {"Color": n("ShaderNodeTexImage", {"Vector": uv}, image=im("tinta", K, True)).outputs[0]}).outputs[0]; pu = n("ShaderNodeValue"); on = n.m("MULTIPLY", ti, pu.outputs[0]); fi = n.ruido(co, 1500, 3, 0.7)
    n.pon(b, "Base Color", n.mezcla(n.m("MULTIPLY", on, 0.93), n.mezcla(n.rango(n.ruido(co, 18, 5), 0.4, 0.75, 0, 0.12), pa, (0.42, 0.33, 0.20)), (0.36, 0.006, 0.010))); n.pon(b, "Roughness", n.m("SUBTRACT", 0.72, n.m("MULTIPLY", on, 0.30))); n.pon(b, "Specular IOR Level", 0.35); n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.22, "Distance": 0.0002, "Height": n.m("ADD", fi, n.m("MULTIPLY", n.ruido(co, 60, 2), 1.4))}).outputs[0])
    # hoja con una leve curva, más hojas debajo y carpeta
    g = 40; xs = np.linspace(-.5, .5, g + 1); X, Y = np.meshgrid(xs, xs); zc = 0.0016 + 0.0030 * np.maximum(0, np.abs(X) - .36) ** 1.5 * 6 + 0.0012 * np.sin(Y * 5 + X * 2) * .5 + 0.010 * np.maximum(0, X + Y - .78) ** 1.4 * 4; V = np.stack([X * W, Y * H, zc], -1).reshape(-1, 3); me = bpy.data.meshes.new("hoja"); F_ = [(i * (g + 1) + k, i * (g + 1) + k + 1, (i + 1) * (g + 1) + k + 1, (i + 1) * (g + 1) + k) for i in range(g) for k in range(g)]; me.from_pydata([tuple(v) for v in V], [], F_); u = me.uv_layers.new(name="UVMap"); q = np.stack([X + .5, Y + .5], -1).reshape(-1, 2); [setattr(u.data[l.index], "uv", tuple(q[l.vertex_index])) for l in me.loops]; [setattr(f, "use_smooth", True) for f in me.polygons]; me.materials.append(m); o = Z.copia("hoja", me, (0, 0, 0.0035), (0, 0, 0.05)); bl = M.simple("papel2", (0.70, 0.67, 0.60), 0.7); cu = M.simple("cuero", (0.016, 0.010, 0.008), 0.42, Coat_Weight=0.15)
    [sets.caja("h", (rn.uniform(-.003, .003), rn.uniform(-.003, .003), 0.0006 + k * 0.0006), (W, H, 0.0004), bl, 0, (0, 0, 0.05 + rn.uniform(-.025, .025))) for k in range(5)]; sets.caja("vade", (0, 0.02, -0.0025), (0.62, 0.44, 0.005), cu, 0.002)
    import monedas as MO
    md, k, b2, _ = M.nuevo("madera2"); co = k("ShaderNodeNewGeometry").outputs["Position"]; v = k("ShaderNodeTexNoise", {"Vector": k("ShaderNodeMapping", {"Vector": co, "Scale": (7, 90, 1)}).outputs[0], "Scale": 1.0, "Detail": 7.0, "Roughness": 0.65, "Distortion": 0.6}).outputs[0]; k.pon(b2, "Base Color", k.mezcla(k.rango(v, 0.3, 0.72), (0.020, 0.009, 0.005), (0.095, 0.040, 0.018))); k.pon(b2, "Roughness", k.m("ADD", 0.20, k.m("MULTIPLY", v, 0.16))); k.pon(b2, "Coat Weight", 0.5); k.pon(b2, "Coat Roughness", 0.08); sets.plano("mesa", (0, 0.3, -0.005), (3, 3), md)
    # sello de madera y bronce
    st = Z.Junta(dict(w=M.simple("mango_s", (0.090, 0.022, 0.010), 0.22, Coat_Weight=0.9, Coat_Roughness=0.05), l=M.aluminio("bronce", "Z", (0.86, 0.60, 0.26), 0.20, 0.5), g=M.goma("caucho", (0.10, 0.008, 0.008), 0.5))); st.caja((0, 0, 0.0030), (0.176, 0.054, 0.006), "g", 0.0015).caja((0, 0, 0.014), (0.182, 0.060, 0.016), "w", 0.004, 4); st.torno((0, 0, 0.022), [(0.0, 0), (0.021, 0), (0.021, 0.004), (0.016, 0.007), (0.012, 0.012), (0.011, 0.012)], "l", 60); st.torno((0, 0, 0.034), [(0.011, 0), (0.0105, 0.008), (0.012, 0.018), (0.017, 0.032), (0.0205, 0.046), (0.0205, 0.056), (0.017, 0.066), (0.009, 0.072), (0, 0.0735)], "w", 60); se = st.objeto("sello")
    pl = Z.Junta(dict(n=M.simple("pluma", (0.006, 0.006, 0.008), 0.10, Coat_Weight=1.0), l=bpy.data.materials["bronce"])); pl.cil((0, 0, 0), 0.0058, 0.074, "n", "X", 40, 0.002); pl.cil((0.054, 0, 0), 0.0064, 0.034, "n", "X", 40, 0.002); pl.cil((0.0365, 0, 0), 0.0067, 0.004, "l", "X", 40, 0.0008); pl.cil((-0.040, 0, 0), 0.0040, 0.010, "l", "X", 30, 0.001); pl.cil((-0.050, 0, 0), 0.0016, 0.012, "l", "X", 20, 0.0004); pl.caja((0.054, 0, 0.0072), (0.032, 0.0030, 0.0012), "l", 0.0004); pl.objeto("pluma", (0.160, -0.040, 0.0045), (0, 0, 1.25))
    M.luz("lampara", (-0.30, 0.20, 0.42), (0, 0, 0), 4.2, (0.10, 0.10), M.temp(3100)); M.luz("ventana", (0.55, 0.45, 0.40), (0, 0, 0), 3.0, (0.10, 0.6), (0.40, 0.64, 1.0)); M.luz("frente", (0.1, -0.7, 0.5), (0, 0, 0), 0.9, (0.4, 0.4), (0.9, 0.93, 1.0))
    T.mov.append(se); T.props.append((pu.outputs[0], "default_value")); cam = base.camara((0, -.4, .3), (0, 0, 0), 60, 6.3); mv = T.camara(cam, [(0, (0.10, -0.42, 0.20), (0.0, 0.008, 0.018), (0, -0.01, 0.006), 52), (0.42, (0.06, -0.38, 0.235), (0.0, 0.004, 0.010), (0, -0.006, 0.004), 52), (1, (0.0, -0.300, 0.330), (0, 0.004, 0.0), (0, 0, 0.004), 52)], DUR, temblor=0.0006); g0 = cam
    def anima(t):
        mv(t); y0 = -0.0058 * 1.0; z1 = 0.0055
        if t < TC: k = lim((t - (TC - 0.34)) / 0.34); z = mix(0.150 + 0.004 * math.sin(t * 3), z1, k ** 3); se.location = (mix(0.012, 0, k), y0 + 0.02 * (1 - k), z); se.rotation_euler = (0.10 * (1 - k), 0.05 * (1 - k), 0.05 + math.radians(11))
        else: w = t - TC; s = suave((w - 0.42) / 0.55); se.location = (0.20 * s, y0 + 0.16 * s, z1 + 0.16 * s - 0.0012 * math.exp(-w * 20)); se.rotation_euler = (0.06 * s, -0.35 * s, 0.05 + math.radians(11) + 0.3 * s); g0.location.z += 0.0035 * math.exp(-w * 16) * math.sin(w * 90)
        pu.outputs[0].default_value = 1.0 if t >= TC else 0.0
    T.anima = anima
    return T
