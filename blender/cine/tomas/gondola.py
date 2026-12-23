"""
Supermercado de noche. p.modo: "etiqueta" (primer plano de una etiqueta de precio, con esquinas para el precio vivo) | "pasillo" (la cámara
avanza entre las góndolas). Productos genéricos, sin marcas. p.tono: luz ("blanca" | "roja" si algo anda mal).
"""
import bpy, math, random
import mat as M, base, sets, piezas as Z, empaques as E
from toma import Toma, suave, mix, pulso, lim
DUR = 5.0
COLO = [(0.62, 0.02, 0.02), (0.75, 0.33, 0.01), (0.80, 0.58, 0.02), (0.02, 0.26, 0.08), (0.01, 0.10, 0.42), (0.20, 0.02, 0.30), (0.62, 0.60, 0.55), (0.02, 0.32, 0.36), (0.36, 0.14, 0.05), (0.75, 0.18, 0.30)]
def productos():
    """Tipos de producto como mallas sueltas que luego se repiten en las tablas."""
    rn = random.Random(5); pa = {f"c{i}": M.simple(f"empaque{i}", tuple((q / 255) ** 2.2 for q in E.PAL[i][0]), 0.34, 0.0, Coat_Weight=0.35, Coat_Roughness=0.12) for i in range(12)}
    pa.update(e=E.material(), m=M.aluminio("lata", "Z", (0.72, 0.72, 0.74), 0.22, 0.4), v=M.simple("vidrio_p", (0.62, 0.74, 0.70), 0.05, 0.0, Transmission_Weight=0.85, IOR=1.45), a=M.simple("ambar", (0.32, 0.10, 0.01), 0.05, 0.0, Transmission_Weight=0.8, IOR=1.45), n=M.simple("tapa_n", (0.02, 0.02, 0.022), 0.4))
    out = []; TIPO = dict(CAFÉ="bolsa", ARROZ="bolsa", LECHE="caja", PANELA="caja", AVENA="caja", GALLETAS="caja", CHOCOLATE="caja", ACEITE="botella", SALSA="botella", JABÓN="bolsa", PASTA="caja", ATÚN="lata", MIEL="frasco", TÉ="caja", JUGO="botella", MAÍZ="lata")
    for i, (nom, *_ ) in enumerate(E.PRO):
        j = Z.Junta(pa); k = TIPO[nom]; c = f"c{i % 12}"
        if k in ("caja", "bolsa"):
            w = rn.uniform(.115, .155); h = w * rn.uniform(1.35, 1.7); p = .050 if k == "caja" else .066; j.caja((0, 0, h / 2), (w, p, h), c, 0.0015 if k == "caja" else 0.022, 2 if k == "caja" else 4); q = w * (0.97 if k == "caja" else 0.80); j.foto((0, -p / 2 - 0.0006, h * 0.50), (q, q), "e", E.uv(i))
        elif k == "botella":
            h = rn.uniform(.24, .30); r = rn.uniform(.033, .040); mt = {"ACEITE": "a", "JUGO": c, "SALSA": c}[nom]; j.torno((0, 0, 0), [(0.0, 0), (r * .92, 0), (r, .006), (r, h * .60), (r * .94, h * .66), (r * .46, h * .81), (r * .36, h * .86), (r * .36, h * .94), (0, h * .94)], mt, 30); j.cil((0, 0, h * .955), r * .42, h * .055, "n" if rn.random() < .5 else "c0", "Z", 24, .001); j.foto((0, 0, h * .33), (r * 2.9, r * 2.6), "e", E.uv(i, corte=0.90), None, r * 1.012); w, p = r * 2.06, r * 2.06
        elif k == "lata":
            r, h = (.043, .058) if nom == "ATÚN" else (.036, .105); j.torno((0, 0, 0), [(0, .003), (r * .80, .003), (r * .84, 0), (r, .006), (r, h - .006), (r * .88, h), (r * .82, h - .003), (0, h - .003)], "m", 32); j.foto((0, 0, h * .5), (r * 3.2, h * .78), "e", E.uv(i, corte=0.55 if nom == "ATÚN" else 0.95), None, r * 1.010, 18); w, p = r * 2.05, r * 2.05
        else:
            h, r = .155, .043; j.torno((0, 0, 0), [(0, 0), (r * .94, 0), (r, .008), (r, h * .74), (r * .90, h * .82), (r * .80, h * .84), (r * .80, h * .86), (0, h * .86)], "a", 32); j.cil((0, 0, h * .92), r * .86, h * .13, c, "Z", 34, .003); j.foto((0, 0, h * .42), (r * 2.4, r * 2.1), "e", E.uv(i, corte=0.92), None, r * 1.012); w, p = r * 2.05, r * 2.05
        out.append((j.malla(f"prod{i}"), w, p, h))
    return out
def arma(p):
    T = Toma(); rn = random.Random(p.get("seed", 8)); et = p.get("modo", "etiqueta") == "etiqueta"; ro = p.get("tono") == "roja"; P = productos()
    piso = sets.concreto("loza", (0.16, 0.16, 0.165), 0.05); sets.plano("piso", (0, 5, 0), (12, 22), piso)
    me = sets.acero_pintado("mueble", (0.42, 0.42, 0.42), 0.36); ri = M.simple("riel", (0.62, 0.62, 0.60), 0.35, Coat_Weight=0.5); tg = M.simple("etiqueta", (0.80, 0.79, 0.74), 0.5); ng = sets.acero_pintado("n", (0.03, 0.03, 0.033), 0.4); NV, AL, L = 5, 0.375, 9.0; X0 = 0.86
    for lado in (-1, 1):
        j = Z.Junta(dict(m=me, r=ri, t=tg, n=ng)); j.caja((lado * (X0 + 0.44), L / 2 - 1.5, 1.02), (0.03, L, 2.04), "m", 0.002); j.caja((lado * (X0 + 0.22), L / 2 - 1.5, 0.06), (0.46, L, 0.12), "n", 0.004)
        for n in range(NV + 1): z = 0.135 + n * AL; j.caja((lado * (X0 + 0.23), L / 2 - 1.5, z - 0.012), (0.44, L, 0.024), "m", 0.002); j.caja((lado * (X0 + 0.004), L / 2 - 1.5, z - 0.016), (0.008, L, 0.040), "r", 0.002)
        o = j.objeto(f"gondola{lado}")
        for n in range(NV):
            y = -1.45; z = 0.135 + n * AL
            while y < L - 1.7:
                me_, w, pr, h = P[rn.randrange(16)]
                if h > AL - 0.05: continue
                k = rn.randint(3, 7)
                for q in range(k):
                    for f in range(3 if y < 2.6 else 1):
                        if rn.random() < 0.05 and f == 0: continue
                        Z.copia("p", me_, (lado * (X0 + 0.045 + pr / 2 + f * (pr + 0.004)), y + w / 2 + q * (w + 0.003), z), (0, 0, (math.pi / 2 if lado < 0 else -math.pi / 2) + rn.uniform(-.035, .035)))
                if not (et and lado == 1 and n == 2 and abs(y + k * w / 2 - 0.75) < 0.42): sets.caja("tag", (lado * (X0 - 0.0015), y + k * w / 2, z - 0.016), (0.002, 0.062, 0.036), tg, 0.0008)
                y += k * (w + 0.003) + 0.006
    # techo y luces
    ltb = M.emisor("fluor", (1.0, 0.12, 0.08) if ro else (0.86, 0.93, 1.0), 7.0); l = Z.Junta(dict(l=ltb, n=ng)); l.caja((0, 0, 0), (0.12, 1.15, 0.03), "l", 0.004).caja((0, 0, 0.028), (0.20, 1.22, 0.03), "n", 0.004); ml = l.malla("fluor")
    for k in range(8): Z.copia("fluor", ml, (0, -0.9 + k * 1.5, 2.95))
    sets.plano("techo", (0, 5, 3.3), (12, 22), M.simple("techo", (0.02, 0.02, 0.022), 0.8), (math.pi, 0, 0)); M.luz("fondo", (0, 7.6, 2.0), (0, 2, 1), 40, (1.5, 1.5), (1.0, 0.10, 0.06) if ro else (0.55, 0.75, 1.0))
    M.luz("calida", (-0.55, 0.1, 1.9), (0.9, 0.8, 0.9), 30 if et else 14, (0.7, 0.9), M.temp(3900)); T.lente = dict(resplandor=0.45, umbral=1.0, tam=0.6, dispersion=0.012, niebla=((0.10, 0.02, 0.015) if ro else (0.045, 0.055, 0.070), 2.5, 13.0, 0.8))
    if et:
        W, H, yt, zt = 0.190, 0.112, 0.75, 0.135 + 2 * AL - 0.030; m = M.simple("tarjeta", (0.88, 0.86, 0.78), 0.45, Coat_Weight=0.25, Coat_Roughness=0.2); j = Z.Junta(dict(t=m, c=M.simple("acrilico", (0.8, 0.85, 0.88), 0.06, 0.0, Transmission_Weight=0.9, IOR=1.45), n=ng)); j.caja((0, 0.0012, 0), (W, 0.0016, H), "t", 0.0004); j.caja((0, 0.004, H / 2 + 0.010), (W * 0.30, 0.010, 0.026), "n", 0.002)
        tar = j.objeto("tarjeta", (X0 - 0.016, yt, zt), (0.04, 0, -math.pi / 2)); T.esquinas = (tar, [(-W / 2, 0, H / 2), (W / 2, 0, H / 2), (W / 2, 0, -H / 2), (-W / 2, 0, -H / 2)]); T.mov.append(tar)
        ruta = [(0, (0.02, 0.02, zt + 0.10), (X0, yt + 0.02, zt + 0.035), (X0 - .02, yt, zt), 40), (1, (0.20, 0.34, zt + 0.055), (X0, yt - 0.005, zt + 0.020), (X0 - .02, yt, zt), 44)]; f = 2.8
    else:
        tar = None
        if p.get("carrito", True):
            import duelo; car = Z.copia("car", duelo.carrito("car", p.get("mango", (0.62, 0.03, 0.02))), (0, 1.6, 0), (0, 0, math.pi / 2)); T.mov.append(car); T.car = car
        ruta = [(0, (-0.16, -1.35, 0.72), (0.05, 4, 1.0), (0.0, 2.2, 1.0), 26), (1, (0.06, 0.55, 0.92), (0.0, 5, 1.05), (0.0, 3.6, 1.0), 26)]; f = 2.8
    cam = base.camara((0, 0, 1), (0, 1, 1), 30, f); mv = T.camara(cam, ruta, DUR, curva=lambda k: lim(k) * .4 + suave(k) * .6, temblor=0.0015 if et else 0.004)
    def anima(t):
        mv(t)
        if getattr(T, "car", None): T.car.location = (0.10 - 0.03 * t, 1.35 + 0.42 * t, 0); T.car.rotation_euler = (0, 0, math.pi / 2 + 0.03 * math.sin(t))
        if tar: tar.rotation_euler = (0.04 + 0.05 * math.sin(t * 2.6) * math.exp(-t * 0.5), 0, -math.pi / 2)
    T.anima = anima
    return T
