"""
Pasillo de un centro de datos: racks llenos, luces de estado, bandejas de cable y un robot chiquito mirando hacia arriba.
p: robot (color o null), camara ("avanza" | "alto"), apaga (true = se va apagando desde el fondo), alerta (true = luces rojas), pulso (true = un pulso dorado entra por el cable del techo y alumbra los racks a su paso).
"""
import bpy, math, random
import mat as M, base, sets, piezas as Z, arma as A, post
from toma import Toma, suave, mix, pulso, lim, sale
from robot_retrato import COL, parpadeo
DUR = 5.0
LENTE = dict(resplandor=0.55, umbral=0.9, tam=0.6, dispersion=0.012, niebla=((0.030, 0.052, 0.085), 2.0, 17.0, 0.85))
AN, FO, AL = 0.60, 1.0, 2.12

def racks(alerta=False):
    pal = [(0, (1.0, 0.06, 0.03)), (0.55, (1.0, 0.20, 0.04)), (0.85, (1.0, 0.45, 0.08))] if alerta else [(0, (0.05, 1.0, 0.30)), (0.40, (0.08, 0.45, 1.0)), (0.86, (1.0, 0.42, 0.05))]
    led, t1, c1 = Z.leds("led", pal, 9.0); barra, t2, c2 = Z.leds("barra", [(0, (1.0, 0.05, 0.03)), (0.9, (1.0, 0.3, 0.1))] if alerta else [(0, (0.10, 0.55, 1.0)), (0.9, (0.35, 0.85, 1.0))], 5.0, 0.5, 0.95, 0.05)
    mt = dict(chasis=sets.acero_pintado("chasis", (0.016, 0.017, 0.019), 0.40), marco=sets.acero_pintado("marco", (0.008, 0.008, 0.009), 0.32), panal=Z.rejilla("panal"), fino=Z.rejilla("fino", 0.0032, (0.022, 0.023, 0.026)), plata=M.aluminio("plata", "Z", (0.56, 0.57, 0.60), 0.33, 0.2),
        negro=M.simple("negro", (0.004, 0.004, 0.004), 0.5), led=led, barra=barra, azul=M.goma("cazul", (0.010, 0.060, 0.30), 0.42), amar=M.goma("camar", (0.55, 0.30, 0.01), 0.42), gris=M.goma("cgris", (0.10, 0.10, 0.11), 0.45))
    U = 0.04445; out = []
    for v in range(4):
        rn = random.Random(40 + v); j = Z.Junta(mt); x0 = 0.0
        j.caja((-FO / 2, 0, AL / 2), (FO, AN - 0.05, AL - 0.02), "negro", 0)
        for s in (-1, 1): j.caja((-FO / 2 + 0.012, s * (AN / 2 - 0.022), AL / 2), (FO + 0.02, 0.040, AL), "marco", 0.004)
        j.caja((-FO / 2 + 0.012, 0, AL - 0.03), (FO + 0.02, AN - 0.004, 0.06), "marco", 0.004); j.caja((-FO / 2 + 0.012, 0, 0.04), (FO + 0.02, AN - 0.004, 0.08), "marco", 0.004)
        z = 0.095; W = AN - 0.105
        while z < AL - 0.12:
            k = rn.choices(["gpu", "disco", "uno", "red", "ciego"], [3.2, 2.0, 2.2, 1.1, 0.5])[0]; n = dict(gpu=5, disco=2, uno=1, red=1, ciego=1)[k]; h = n * U
            if z + h > AL - 0.075: break
            c = z + h / 2; px = 0.004
            j.caja((px - 0.02, 0, c), (0.05, W, h - 0.0022), "chasis", 0.0014)
            for s in (-1, 1): j.caja((px + 0.006, s * (W / 2 + 0.010), c), (0.004, 0.024, h - 0.003), "plata" if k != "ciego" else "chasis", 0.0008)
            f = px + 0.0052
            if k == "gpu":
                for q in (-1, 1): j.caja((f, q * W * 0.245, c + 0.012), (0.004, W * 0.44, h * 0.70), "panal", 0.0008)
                j.caja((f + 0.0008, 0, c - h * 0.40), (0.003, W * 0.62, 0.0060), "barra", 0.0006)
                for s in (-1, 1): j.cil((f + 0.022, s * W * 0.475, c), 0.0045, h * 0.56, "plata", "Z", 12); [j.caja((f + 0.011, s * W * 0.475, c + q * h * 0.27), (0.024, 0.009, 0.009), "plata", 0.002) for q in (-1, 1)]
                for q in range(4): j.caja((f + 0.0010, W * 0.36 + q * 0.010, c - h * 0.40), (0.0026, 0.0036, 0.0036), "led", 0)
            elif k == "disco":
                for q in range(24):
                    y = (q - 11.5) * (W * 0.955 / 24); j.caja((f, y, c), (0.006, W * 0.955 / 24 - 0.0022, h * 0.86), "fino", 0.0012); j.caja((f + 0.005, y, c - h * 0.20), (0.005, 0.0070, h * 0.30), "plata", 0.0014)
                    j.caja((f + 0.0038, y - 0.0030, c + h * 0.36), (0.0016, 0.0026, 0.0026), "led", 0); j.caja((f + 0.0038, y + 0.0030, c + h * 0.36), (0.0016, 0.0026, 0.0026), "led", 0)
            elif k == "uno":
                j.caja((f, -W * 0.10, c), (0.004, W * 0.66, h * 0.70), "fino", 0.0008); j.cil((f + 0.001, W * 0.43, c), 0.0062, 0.004, "plata", "X", 18)
                for q in range(3): j.caja((f + 0.0010, W * 0.34 - q * 0.011, c), (0.0026, 0.0040, 0.0040), "led", 0)
            elif k == "red":
                for q in range(24):
                    y = (q - 11.5) * (W * 0.93 / 24); j.caja((f + 0.0006, y, c - 0.004), (0.003, 0.0135, 0.0115), "negro", 0.0006); j.caja((f + 0.0014, y, c + 0.0105), (0.0018, 0.0052, 0.0026), "led", 0)
                    if rn.random() < 0.66:
                        m = rn.choice(["azul", "azul", "amar", "gris"]); a = rn.uniform(0.010, 0.026); L = rn.uniform(0.05, 0.15); j.caja((f + 0.010, y, c - 0.004), (0.022, 0.0108, 0.0090), "gris", 0.0014)
                        j.cil((f + 0.022 + a * 0.3, y, c - 0.004 - 0.014), 0.0029, 0.034, m, "Z", 8, 0, (0, 0.5, 0)); j.cil((f + 0.026 + a * 0.2, y, c - 0.022 - L / 2), 0.0029, L, m, "Z", 8, 0)
            z += h
        out.append(j.malla(f"rack{v}"))
    return out, [t1, t2], [c1, c2]

def piso_tecnico():
    m, n, b, _ = M.nuevo("piso_tec"); P = n("ShaderNodeSeparateXYZ", {"Vector": n("ShaderNodeNewGeometry").outputs["Position"]}); T = 0.6
    fx = n.m("ABSOLUTE", n.m("SUBTRACT", n.m("FLOORED_MODULO", n.m("ADD", P.outputs[0], 0.3), T), T / 2)); fy = n.m("ABSOLUTE", n.m("SUBTRACT", n.m("FLOORED_MODULO", P.outputs[1], T), T / 2)); jta = n.rango(n.m("MAXIMUM", fx, fy), T / 2 - 0.0035, T / 2 - 0.0015)
    a = n.m("SUBTRACT", n.m("FLOORED_MODULO", P.outputs[0], 0.024), 0.012); c = n.m("SUBTRACT", n.m("FLOORED_MODULO", P.outputs[1], 0.024), 0.012); r = n.m("SQRT", n.m("ADD", n.m("MULTIPLY", a, a), n.m("MULTIPLY", c, c)))
    cen = n.m("MULTIPLY", n.m("LESS_THAN", fx, 0.255), n.m("MULTIPLY", n.m("LESS_THAN", n.m("ABSOLUTE", P.outputs[0]), 0.3), n.m("LESS_THAN", fy, 0.255))); hue = n.m("MULTIPLY", n.rango(r, 0.0072, 0.0060), cen)
    co = n("ShaderNodeNewGeometry").outputs["Position"]; mu = n.ruido(co, 2.3, 6, 0.65)
    n.pon(b, "Base Color", n.mezcla(n.m("MAXIMUM", jta, hue), n.mezcla(n.rango(mu, 0.3, 0.7), (0.060, 0.062, 0.068), (0.085, 0.087, 0.093)), (0.002, 0.002, 0.002)))
    n.pon(b, "Roughness", n.m("ADD", 0.13, n.m("ADD", n.m("MULTIPLY", n.rango(mu, 0.4, 0.7), 0.16), n.m("MULTIPLY", hue, 0.6)))); n.pon(b, "Coat Weight", 0.3); n.pon(b, "Coat Roughness", 0.08)
    n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.4, "Distance": 0.002, "Height": n.m("SUBTRACT", 1.0, n.m("MAXIMUM", jta, hue))}).outputs[0])
    return m

def arma(p):
    T = Toma(); rn = random.Random(2); al = bool(p.get("alerta")); T.lente = dict(LENTE, niebla=((0.075, 0.012, 0.010), 2.0, 17.0, 0.85)) if al else None; ap = bool(p.get("apaga")); R, reloj, corte = racks(al); PAS = 0.66; NR = 17
    sets.plano("piso", (0, 5, 0), (9, 18), piso_tecnico())
    for i in range(NR):
        for s in (-1, 1): Z.copia("rack", R[rn.randrange(4)], (s * PAS, -1.6 + i * AN, 0), (0, 0, 0 if s < 0 else math.pi))
    # techo: bandejas, mazos de cable y luces lineales
    ng = sets.acero_pintado("band", (0.05, 0.052, 0.056)); j = Z.Junta(dict(b=ng, a=M.goma("mz_am", (0.62, 0.33, 0.01), 0.4), z=M.goma("mz_az", (0.012, 0.075, 0.36), 0.42), g=M.goma("mz_gr", (0.05, 0.05, 0.055), 0.5), t=sets.acero_pintado("cielo", (0.012, 0.013, 0.015), 0.6)))
    j.caja((0, 4.5, 3.12), (5, 14, 0.04), "t", 0)
    for s in (-1, 1):
        for q in (-1, 1): j.caja((s * 0.62 + q * 0.16, 4.5, 2.42), (0.012, 13, 0.06), "b", 0.002)
        for k in range(42): j.caja((s * 0.62, -1.9 + k * 0.31, 2.40), (0.32, 0.022, 0.012), "b", 0.002)
        for k in range(16): j.cil((s * 0.62 - 0.12 + (k % 8) * 0.034 + rn.uniform(-.006, .006), 4.5, 2.425 + (k // 8) * 0.030 + rn.uniform(0, .008)), 0.0145, 13, rn.choice("azzg"), "Y", 8, 0)
    j.objeto("techo"); luzm, c3 = Z.tubo("lineal", (1.0, 0.10, 0.06) if al else (0.62, 0.80, 1.0), 7.0 if al else 13.0); jl = Z.Junta(dict(l=luzm, b=ng)); jl.caja((0, 0, 0), (0.055, 1.02, 0.020), "l", 0.004).caja((0, 0, 0.022), (0.075, 1.06, 0.024), "b", 0.003); ml = jl.malla("lineal")
    for k in range(9): Z.copia("lineal", ml, (0, -0.9 + k * 1.2, 2.66))
    corte.append(c3)
    # el cable por donde llega la pregunta
    pu = None
    if p.get("pulso"):
        oro = (1.0, 0.50, 0.10); mp_, np_, bp_, _ = M.nuevo("cable_pulso"); Y_ = np_("ShaderNodeSeparateXYZ", {"Vector": np_("ShaderNodeNewGeometry").outputs["Position"]}).outputs[1]; tp = np_("ShaderNodeValue"); x_ = np_.m("FLOORED_MODULO", np_.m("SUBTRACT", Y_, np_.m("SUBTRACT", 9.0, np_.m("MULTIPLY", tp.outputs[0], 6.0))), 8.4)
        np_.pon(bp_, "Base Color", (0.05, 0.035, 0.02)); np_.pon(bp_, "Roughness", 0.35); np_.pon(bp_, "Emission Color", oro); np_.pon(bp_, "Emission Strength", np_.m("ADD", 0.25, np_.m("MULTIPLY", np_.m("EXPONENT", np_.m("MULTIPLY", x_, -1.7)), 60.0))); jp = Z.Junta(dict(p=M.sin_muestreo(mp_)))
        for s in (-1, 1): jp.cil((s * 0.455, 4.5, 2.375), 0.016, 13, "p", "Y", 16, 0)
        jp.objeto("cable_pulso"); pu = [M.luz(f"pulso{k}", (s * 0.40, 0, 2.28), (0, 0, 0), 0.0, (0.1, 0.1), oro, tipo="POINT") for k, s in enumerate((-1, 1, -1, 1))]; [setattr(q.data, "shadow_soft_size", 0.12) for q in pu]; T.mov += pu; T.props += [(q.data, "energy") for q in pu] + [(tp.outputs[0], "default_value")]
    # al fondo, una puerta de vidrio con luz
    pz = M.emisor("puerta", (1.0, 0.20, 0.10) if al else (0.22, 0.50, 1.0), 0.0 if ap else 0.55); sets.plano("puerta", (0, 8.55, 1.10), (0.94, 2.0), pz, (math.pi / 2, 0, 0)); mc = Z.Junta(dict(b=ng))
    for x in (-0.5, 0, 0.5): mc.caja((x, 8.50, 1.1), (0.035, 0.05, 2.2), "b", 0.004)
    for z in (0.06, 1.0, 2.14): mc.caja((0, 8.50, z), (1.04, 0.05, 0.04), "b", 0.004)
    mc.objeto("marco_puerta")
    lk = M.luz("clave", (0.15, -1.0, 2.35), (0.1, 1.7, 0.4), 26, (0.6, 0.6), (1.0, 0.25, 0.15) if al else M.temp(5200)); M.luz("contra", (0.0, 3.6, 2.4), (0.1, 1.6, 0.55), 40, (0.5, 0.8), (1.0, 0.12, 0.06) if al else (0.30, 0.60, 1.0)); lc = bpy.data.objects["contra"]
    r = None
    if p.get("robot", "oro"):
        r = A.Robot("a", COL[p.get("robot", "oro")], cal=1.0, pos=(0.10, 1.55, 0), giro=0.5); T.mov += r.huesos()
    if p.get("camara") == "alto": ruta = [(0, (0.0, -1.7, 2.0), (0, 2.4, 1.05), (0.1, 1.5, 0.6), 24), (1, (0.0, -0.4, 1.55), (0, 3.0, 1.0), (0.1, 1.5, 0.6), 26)]
    else: ruta = [(0, (-0.26, -0.75, 0.42), (0.10, 2.2, 0.98), (0.10, 1.45, 0.6), 27), (1, (-0.12, 0.15, 0.50), (0.09, 2.2, 0.86), (0.10, 1.45, 0.6), 30)]
    cam = base.camara((0, 0, 1), (0, 1, 1), 27, 1.6); mv = T.camara(cam, ruta, DUR, curva=lambda k: lim(k) * 0.55 + suave(k) * 0.45, temblor=0.004)
    T.props += [(x, "default_value") for x in reloj + corte] + [(lk.data, "energy"), (lc.data, "energy")]
    def anima(t):
        mv(t)
        if pu:
            tp.outputs[0].default_value = t
            for k, q in enumerate(pu): y = (9.0 - t * 6.0 + (8.4 if k > 1 else 0)); y = y if y > -2.4 else y + 16.8; q.location.y = y; q.data.energy = 95.0 * lim((y + 2.4) / 1.2) * lim((9.0 - y) / 0.6)
        for x in reloj: x.default_value = t
        y = 1e6
        if ap: y = [8.4, 7.2, 6.0, 4.8, 3.6, 2.4, 1.2, -0.3, -5][min(8, max(0, int((t - 0.7) / 0.36)))] if t > 0.7 else 1e6
        for x in corte: x.default_value = y
        lk.data.energy = 26 if y > 0 else 0.0; lc.data.energy = 40 if y > 3 else 0.0
        if al: lc.data.energy = 60 * (0.25 + 0.75 * max(0, math.sin(t * 5.2)) ** 2)
        if r:
            n = pulso(t, 1.0, 2); k = suave((t - 0.6) / 1.2); r.cara(0.30 * (1 - k) - 0.55 * k + n[0] * 0.015, -0.30 * k + n[1] * 0.012, 0.06 * k); r.torso.rotation_euler = (0, 0, -0.12 * k)
            r.brazo(1, 0.20 + n[0] * 0.02, 0.12, 0.35); r.brazo(-1, 0.16 + n[1] * 0.02, 0.12, 0.30)
    T.anima = anima
    if r: T.vivo = lambda t: r.visor.pinta("alerta" if al else "normal", color=(1.0, 0.07, 0.04) if al else (0.16, 0.80, 1.0), abre=parpadeo(t, (2.4,)), mira=(-0.3, 0.7 * suave((t - .6) / 1)), nivel=1.0)
    return T
