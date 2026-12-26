"""
Termómetro de pared al sol: la columna roja sube hasta la temperatura exacta. 1 unidad = 1 m.
p: desde, hasta (°C, de 0 a 50); t0 = segundo en que empieza a subir, tarda = cuánto se demora; cerca = 1 arranca abierta (con sitio para el título) y termina pegada a la marca; 0 = pegada todo el tiempo.
"""
import bpy, math, random, numpy as np
from PIL import Image, ImageDraw
from mathutils import Vector
import mat as M, base, sets, piezas as Z, placa
from toma import Toma, suave, mix, lim
DUR = 5.0
LENTE = dict(resplandor=0.42, umbral=0.95, tam=0.55, dispersion=0.012)
AN, AL = 0.094, 0.400; Z0, Z50 = -0.128, 0.150  # placa de esmalte; altura de 0° y de 50°
def alt(g): return Z0 + (Z50 - Z0) * g / 50.0
def cara():
    """La placa: números, rayas y °C, dibujados (nada de marcas)."""
    E = 15000; w, h = int(AN * E), int(AL * E); im = Image.new("RGB", (w, h), (226, 219, 200)); d = ImageDraw.Draw(im); ne = (26, 24, 24); ro = (168, 26, 18)
    Y = lambda z: int(h / 2 - z * E); cx = w // 2; fo = placa.fuente(150, "anton"); f2 = placa.fuente(120, "anton")
    d.rounded_rectangle((34, 34, w - 34, h - 34), 70, outline=ne, width=9)
    for g in range(-10, 51):
        y = Y(alt(g)); l, g_ = (170, 11) if g % 10 == 0 else (118, 8) if g % 5 == 0 else (74, 5); c = ro if g >= 38 else ne
        for s in (-1, 1): a = cx + s * 108; d.line((a, y, a + s * l, y), fill=c, width=g_)
        if g % 10 == 0:
            t = str(g); b = d.textbbox((0, 0), t, font=fo)
            for s in (-1, 1): d.text((cx + s * 455 - (b[0] + b[2]) / 2, y - (b[1] + b[3]) / 2), t, font=fo, fill=c)
    b = d.textbbox((0, 0), "°C", font=f2)
    for s in (-1, 1): d.text((cx + s * 455 - (b[0] + b[2]) / 2, Y(0.176) - (b[1] + b[3]) / 2), "°C", font=f2, fill=ne)
    a = np.ones((h, w, 4), np.float32); a[..., :3] = np.flipud((np.asarray(im, np.float32) / 255)); q = bpy.data.images.new("cara", w, h); q.pixels.foreach_set(a.ravel()); q.update(); q.pack(); return q
def pared():
    """Tapia pintada de azul petróleo, descascarada: abajo se ve la cal y el barro."""
    m, n, b, _ = M.nuevo("tapia"); P = n("ShaderNodeNewGeometry").outputs["Position"]; a = n.ruido(P, 5.5, 8, 0.66, 0.6); f = n.ruido(P, 38, 6, 0.7); g = n.ruido(P, 240, 4, 0.7)
    x = n.m("ADD", n.m("MULTIPLY", a, 0.8), n.m("MULTIPLY", f, 0.2)); cal = n.rango(x, 0.552, 0.566); barro = n.rango(x, 0.612, 0.632); ma = n.rango(n.ruido(P, 2.2, 5, 0.6), 0.3, 0.7)
    c = n.mezcla(ma, (0.010, 0.066, 0.078), (0.022, 0.115, 0.125)); c = n.mezcla(n.rango(f, 0.55, 0.8, 0, 0.35), c, (0.10, 0.17, 0.16)); c = n.mezcla(cal, c, (0.46, 0.42, 0.34)); c = n.mezcla(barro, c, (0.20, 0.105, 0.055))
    n.pon(b, "Base Color", c); n.pon(b, "Roughness", n.m("ADD", 0.62, n.m("MULTIPLY", f, 0.3)))
    al = n.m("ADD", n.m("SUBTRACT", n.m("MULTIPLY", g, 0.10), n.m("MULTIPLY", cal, 0.55)), n.m("ADD", n.m("MULTIPLY", barro, -0.5), n.m("MULTIPLY", f, 0.16))); n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.9, "Distance": 0.0042, "Height": al}).outputs[0]); return m
def arma(p):
    T = Toma(); rn = random.Random(4); g0, g1 = float(p.get("desde", 27)), float(p.get("hasta", 42.2)); t0, ta = float(p.get("t0", 0.0)), float(p.get("tarda", 3.0)); cerca = float(p.get("cerca", 1))
    sets.plano("pared", (0, 0.016, 0), (3, 3), pared(), (math.pi / 2, 0, 0))
    # placa de esmalte con golpes y óxido
    m, n, b, _ = M.nuevo("esmalte"); co = n("ShaderNodeTexCoord"); tx = n("ShaderNodeTexImage", {"Vector": co.outputs["UV"]}, image=cara(), interpolation="Cubic").outputs[0]; P = co.outputs["Object"]; X = n("ShaderNodeSeparateXYZ", {"Vector": P})
    bo = n.m("MAXIMUM", n.m("DIVIDE", n.m("ABSOLUTE", X.outputs[0]), AN / 2), n.m("DIVIDE", n.m("ABSOLUTE", X.outputs[2]), AL / 2)); go = n.ruido(P, 60, 6, 0.68, 0.5); ro_ = n.rango(n.m("ADD", go, n.rango(bo, 0.86, 1.0, 0, 0.25)), 0.71, 0.745); mu = n.rango(n.ruido(P, 16, 6, 0.65), 0.42, 0.72, 0, 0.42)
    c = n.mezcla(mu, tx, n.mezcla(0.62, tx, (0.40, 0.27, 0.13))); n.pon(b, "Base Color", n.mezcla(ro_, c, n.mezcla(n.ruido(P, 300, 3), (0.10, 0.032, 0.012), (0.26, 0.10, 0.04)))); n.pon(b, "Roughness", n.m("ADD", 0.20, n.m("ADD", n.m("MULTIPLY", ro_, 0.6), n.m("MULTIPLY", mu, 0.35)))); n.pon(b, "Coat Weight", 0.35)
    n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.35, "Distance": 0.0006, "Height": n.m("SUBTRACT", n.m("MULTIPLY", n.ruido(P, 420, 3), 0.15), ro_)}).outputs[0])
    lat = M.aluminio("laton", "Z", (0.78, 0.52, 0.22), 0.26, 0.4); ox = M.simple("tornillo", (0.16, 0.11, 0.08), 0.5, 0.85); mt = dict(c=m, l=lat, o=ox)
    j = Z.Junta(mt); j.foto((0, -0.0032, 0), (AN, AL), "c"); j.caja((0, 0.0, 0), (AN + 0.0016, 0.0060, AL + 0.0016), "o", 0.0012)
    for z in (0.165, Z0 - 0.020): j.caja((0, -0.0105, z), (0.021, 0.0016, 0.0070), "l", 0.0006); [j.cil((s * 0.0085, -0.0116, z), 0.0019, 0.0012, "l", "Y", 20, 0.0004) for s in (-1, 1)]
    for z in (AL / 2 - 0.012, -AL / 2 + 0.012): j.cil((0, -0.0048, z), 0.0040, 0.0030, "o", "Y", 28, 0.0008); j.caja((0, -0.0065, z), (0.0062, 0.0006, 0.0010), "o", 0.0002, rot=(0, 0.5 + z * 9, 0))
    j.objeto("placa")
    # tubo de vidrio y alcohol rojo
    vi, nv, bv, _ = M.nuevo("vidrio"); nv.pon(bv, "Base Color", (0.97, 0.99, 0.98)); nv.pon(bv, "Transmission Weight", 1.0); nv.pon(bv, "Roughness", 0.015); nv.pon(bv, "IOR", 1.12); nv.pon(bv, "Specular IOR Level", 0.55)
    rj, nr, br, _ = M.nuevo("alcohol"); nr.pon(br, "Base Color", (0.62, 0.002, 0.002)); nr.pon(br, "Roughness", 0.22); nr.pon(br, "Specular IOR Level", 0.25); nr.pon(br, "Emission Color", (1.0, 0.008, 0.004)); nr.pon(br, "Emission Strength", 0.30); zb = Z0 - 0.034
    tb = Z.Junta(dict(v=vi)); tb.torno((0, -0.0105, 0), [(0.0001, zb - 0.0088), (0.0050, zb - 0.0076), (0.0076, zb - 0.002), (0.0076, zb + 0.003), (0.0052, zb + 0.0090), (0.0046, zb + 0.013), (0.0046, 0.172), (0.0040, 0.1755), (0.0001, 0.177)], "v", 40); ob = tb.objeto("tubo"); ob.visible_shadow = False
    bu = Z.Junta(dict(r=rj)); bu.torno((0, -0.0105, 0), [(0.0001, zb - 0.0068), (0.0040, zb - 0.0056), (0.0058, zb - 0.001), (0.0058, zb + 0.002), (0.0036, zb + 0.0078), (0.0024, zb + 0.0110), (0.0024, zb + 0.0125)], "r", 32); bu.objeto("bulbo")
    L0 = zb + 0.012; col = Z.copia("columna", Z.Junta(dict(r=rj)).cil((0, 0, 0.5), 0.0024, 1.0, "r", "Z", 28, 0.0).malla("columna"), (0, -0.0105, L0)); men = Z.copia("menisco", Z.Junta(dict(r=rj)).torno((0, 0, 0), [(0.0024, 0.0), (0.0021, 0.0011), (0.0012, 0.0019), (0.0001, 0.0021)], "r", 28).malla("menisco"), (0, -0.0105, L0)); T.mov += [col, men]
    # sombra de una hoja de palma que se mueve sobre la pared
    ho = M.simple("hoja", (0.03, 0.09, 0.02), 0.6); pal = bpy.data.objects.new("palma", None); bpy.context.scene.collection.objects.link(pal); pal.location = (-0.80, -1.20, 1.44); T.mov.append(pal)
    for k in range(17):
        a = -1.25 + 2.5 * k / 16; l = 0.62 * (1 - 0.35 * abs(a) / 1.25); V, C = [], []
        for i in range(9): u = i / 8; w = 0.021 * math.sin(math.pi * min(1, u * 0.96 + 0.04)) ** 0.8; x, z = math.sin(a) * l * u, -math.cos(a) * l * u + 0.10 * u * u; V += [(x - w * math.cos(a), 0.05 * u * u, z - w * math.sin(a)), (x + w * math.cos(a), 0.05 * u * u, z + w * math.sin(a))]
        C = np.array([(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(8)]); o = M.malla_obj(f"hoja{k}", np.array(V), C, None, None, ho); o.parent = pal
    s = bpy.data.lights.new("sol", "SUN"); s.energy = 6.4; s.angle = 0.012; s.color = M.temp(4300); so = bpy.data.objects.new("sol", s); bpy.context.scene.collection.objects.link(so); so.location = (-1.5, -2.0, 1.7); M.mirar(so, (0, 0, 0))
    M.luz("cielo", (1.3, -1.6, 0.9), (0, 0, 0), 5.5, (1.6, 1.6), (0.36, 0.58, 1.0)); M.luz("filo", (0.55, -0.16, 0.10), (0, 0, 0.02), 1.6, (0.10, 0.7), (1.0, 0.62, 0.30)); M.luz("rebote", (0, -0.9, -1.2), (0, 0, 0), 1.6, (1.4, 0.8), (1.0, 0.66, 0.38))
    cam = base.camara((0, -0.5, 0), (0, 0, 0), 70, 4.5); cam.data.clip_start = 0.004
    def temp(t): k = lim((t - t0) / ta); return mix(g0, g1, 1 - (1 - k) ** 2.2) + 0.05 * math.sin(t * 9) * (1 if 0 < k < 1 else 0)
    from toma import pulso
    def anima(t):
        z = alt(temp(t)); col.scale = (1, 1, z - L0); men.location = (0, -0.0105, z); q = suave(lim((t - 0.35) / (DUR - 0.9))); zs = alt(temp(max(0, t - 0.10))); r = pulso(t, 0.0008, 2.0)
        if cerca: d = mix(0.62, 0.245, q); zc = mix(0.196, zs + 0.012, q)   # arranca abierta (arriba queda la pared oscura para el título) y se acerca a la marca
        else: d = mix(0.235, 0.300, q); zc = zs + 0.010
        cam.location = (mix(0.120, 0.042, q) + r[0], -d, zc - mix(0.085, 0.034, q) + r[1]); M.mirar(cam, (0.004 + r[2], -0.008, zc)); cam.data.lens = 64; cam.data.dof.focus_distance = (Vector((0, -0.012, zs)) - cam.location).length; pal.rotation_euler = (0, 0.10 * math.sin(t * 1.3) + 0.05 * math.sin(t * 2.9), 0.06 * math.sin(t * 0.9))
    T.mov.append(cam); T.props += [(cam.data, "lens"), (cam.data.dof, "focus_distance")]; T.anima = anima
    return T
