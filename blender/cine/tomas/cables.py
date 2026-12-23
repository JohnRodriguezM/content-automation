"""
Internet por dentro: un panel de red de cerca. Una mano mecánica enchufa el cable que falta y todas las luces responden.
"""
import bpy, math, random
from mathutils import Vector
import mat as M, base, sets, arma as A, piezas as Z
from toma import Toma, suave, mix, pulso, lim, sale
from robot_retrato import COL
DUR = 5.0; TC = 1.75
LENTE = dict(resplandor=0.55, umbral=0.9, tam=0.55, dispersion=0.014)
def arma(p):
    T = Toma(); rn = random.Random(11); led, t1, c1 = Z.leds("led", [(0, (0.06, 1.0, 0.30)), (0.62, (0.06, 1.0, 0.30)), (0.74, (1.0, 0.42, 0.04))], 10.0, 7.0, 0.55, 0.0021); led2, t2, c2 = Z.leds("ledo", [(0, (0.10, 0.60, 1.0)), (0.9, (0.10, 0.60, 1.0))], 12.0, 11.0, 0.7, 0.002)
    ch = sets.acero_pintado("chapa", (0.018, 0.019, 0.021), 0.40); mt = dict(c=ch, n=M.simple("hueco", (0.002, 0.002, 0.002), 0.6), m=M.aluminio("blindaje", "Y", (0.62, 0.62, 0.60), 0.28, 0.2), o=M.simple("pin", (0.95, 0.66, 0.25), 0.2, 1.0), l=led, z=led2, s=M.simple("letra", (0.62, 0.63, 0.64), 0.5))
    PX, PZ, NX = 0.0170, 0.0185, 26; j = Z.Junta(mt); W = NX * PX
    # frente: tiras que dejan los huecos de los puertos
    for f in range(-3, 1):
        z0 = f * 0.0480
        j.caja((0, 0.003, z0 - 0.0135), (W + 0.05, 0.006, 0.0105), "c", 0.0006); j.caja((0, 0.003, z0 + 0.0262), (W + 0.05, 0.006, 0.0062), "c", 0.0006); j.caja((0, 0.003, z0 + 0.0068), (W + 0.05, 0.006, 0.0092), "c", 0.0006)
        for q in range(2):
            z = z0 - 0.0030 + q * PZ
            for i in range(NX + 1): j.caja(((i - NX / 2) * PX, 0.003, z), (PX - 0.0121, 0.006, 0.0110), "c", 0.0005)
            for i in range(NX):
                x = (i - NX / 2 + 0.5) * PX; j.caja((x, 0.0165, z), (0.0121, 0.001, 0.0100), "n", 0)
                for s in (-1, 1): j.caja((x + s * 0.0059, 0.0085, z), (0.0005, 0.0165, 0.0092), "m", 0); j.caja((x, 0.0085, z + s * 0.0046), (0.0118, 0.0165, 0.0005), "m", 0); j.caja((x + s * 0.0040, -0.0002, z + (0.0066 if q else -0.0066)), (0.0030, 0.0014, 0.0017), "l", 0.0003)
                for k in range(8): j.caja((x - 0.0036 + k * 0.00102, 0.010, z + 0.0026), (0.00045, 0.011, 0.0005), "o", 0)
        for i in range(0, NX, 2): j.caja(((i - NX / 2 + 0.5) * PX, -0.0001, z0 + 0.0262), (0.004, 0.0004, 0.0012), "s", 0)
    fin_ = sets.acero_pintado("chapa2", (0.014, 0.015, 0.017), 0.36); j.caja((0, 0.003, 0.0560), (W + 0.05, 0.008, 0.0440), "c", 0.0012); j.caja((0, 0.003, 0.1050), (W + 0.05, 0.008, 0.0470), "c", 0.0012)
    for k in range(40): j.caja((-0.18 + k * 0.0092, -0.0014, 0.1050), (0.0044, 0.0010, 0.030), "n", 0.0004)
    for k in range(6): j.caja((-0.150 + k * 0.012, -0.0014, 0.0600), (0.0034, 0.0014, 0.0034), "l", 0.0004)
    j.caja((0.06, -0.0014, 0.0560), (0.110, 0.0010, 0.0016), "z", 0); j.objeto("panel")
    col = [M.goma("c0", (0.010, 0.085, 0.42), 0.36), M.goma("c1", (0.10, 0.10, 0.105), 0.40), M.goma("c2", (0.58, 0.32, 0.01), 0.36), M.goma("c3", (0.012, 0.25, 0.10), 0.36)]; cla = M.simple("clavija", (0.62, 0.66, 0.68), 0.12, 0.0, Transmission_Weight=0.75, IOR=1.5, Coat_Weight=0.5)
    def clavija(mc):
        q = Z.Junta(dict(p=cla, g=mc, o=mt["o"])); q.caja((0, -0.002, 0), (0.0115, 0.0210, 0.0078), "p", 0.0006); q.caja((0, -0.0065, -0.0052), (0.0060, 0.0150, 0.0010), "p", 0.0003, 2, (-0.16, 0, 0)); q.caja((0, -0.0180, 0), (0.0108, 0.0150, 0.0086), "g", 0.0022, 3); q.cil((0, -0.0285, 0), 0.0036, 0.012, "g", "Y", 18, 0.0008)
        for k in range(8): q.caja((-0.0036 + k * 0.00102, 0.0045, 0.0035), (0.00045, 0.006, 0.0009), "o", 0)
        return q.malla("clavija")
    cl = [clavija(m) for m in col]; libre = (13, 0, 1)
    for f in range(-3, 1):
        for q in range(2):
            for i in range(NX):
                if (i, f, q) == libre or (f == 0 and q == 0 and abs(i - libre[0]) < 2) or rn.random() > (0.55 if f == 0 else 0.34): continue
                x = (i - NX / 2 + 0.5) * PX; z = f * 0.048 - 0.003 + q * PZ; k = rn.choice([0, 0, 0, 1, 1, 2, 3]); Z.copia("cl", cl[k], (x, 0, z), (0, 0 if q else math.pi, 0)); a, b = rn.uniform(-.016, .016), rn.uniform(.05, .10)
                sets.cable("cb", [(x, -0.030, z), (x + a * 0.2, -0.043, z - 0.012), (x + a, -0.044 - rn.uniform(0, .012), z - b * 0.7), (x + a * 2.6, -0.040, z - 0.36)], 0.0026, col[k], 8)
    # el cable que falta, con luz por dentro
    xl, zl = (libre[0] - NX / 2 + 0.5) * PX, libre[1] * 0.048 - 0.003 + libre[2] * PZ; gz = M.simple("czul", (0.03, 0.22, 0.60), 0.25, 0.0, Emission_Color=(0.08, 0.50, 1.0), Emission_Strength=0.0, Coat_Weight=0.5); em = gz.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"]
    pie = bpy.data.objects.new("enchufe", None); bpy.context.scene.collection.objects.link(pie); o = Z.copia("cl0", clavija(gz)); o.parent = pie; o = sets.cable("cb0", [(0, -0.030, 0), (0.002, -0.060, -0.004), (0.020, -0.120, -0.060), (0.070, -0.200, -0.240)], 0.0030, gz, 14); o.parent = pie
    r = A.Robot("a", COL[p.get("color", "cian")], cal=1.0, piernas=False, pos=(0.150, -0.340, -0.440), giro=math.pi - 0.35)
    for q in r.ob:
        if any(k in q.name for k in ("cab_", "oreja", "antena", "cuello", "tor_")): q.hide_render = True
    lz = M.luz("luz_puerto", (xl, -0.055, zl + 0.028), (xl, 0, zl), 0.0, (0.03, 0.03), (0.10, 0.55, 1.0)); M.luz("clave", (-0.45, -0.55, 0.55), (0, 0, 0.01), 3.4, (0.35, 0.35), (0.85, 0.92, 1.0)); M.luz("rasante", (0.75, -0.10, 0.20), (0, 0, 0), 4.5, (0.10, 0.6), (1.0, 0.52, 0.22)); M.luz("rasante2", (-0.70, -0.08, -0.15), (0, 0, 0), 3.5, (0.10, 0.6), (0.20, 0.48, 1.0))
    cam = base.camara((0, -0.4, 0), (0, 0, 0), 70, 5.0); mv = T.camara(cam, [(0, (-0.120, -0.345, 0.105), (0.004, 0, 0.016), (0.004, -0.012, 0.012), 62), (1, (-0.045, -0.290, 0.078), (0.007, 0, 0.016), (xl, -0.010, zl), 66)], DUR, temblor=0.0006)
    T.mov += r.huesos() + [pie]; T.props += [(t1, "default_value"), (t2, "default_value"), (em, "default_value"), (lz.data, "energy")]
    def anima(t):
        mv(t); n = pulso(t, 0.0010, 4); k = suave(t / (TC * 0.72)); e = suave((t - TC * 0.80) / (TC * 0.20)); y = mix(mix(-0.120, -0.022, k), 0.0, e); f = 1 - e
        pie.location = (xl + n[0] * f + mix(0.030, 0, k), y, zl + n[1] * f - mix(0.022, 0, k)); pie.rotation_euler = (0, 0, mix(-0.25, 0, k)); s = suave((t - TC - 0.35) / 0.9); w = pie.location + Vector((0.030 + 0.06 * s, -0.090 - 0.10 * s, -0.052 - 0.05 * s))
        r.alcanza(-1, tuple(w), polo=(0.8, -0.4, -0.9), mano=((-0.30, 0.80, 0.52), (-0.80, -0.45, 0.35))); r.cierra(-1, 0.50 - 0.22 * suave((t - TC - 0.25) / 0.35), 0.62 - 0.35 * suave((t - TC - 0.25) / 0.35))
        c = suave((t - TC) / 0.12); t1.default_value = t; t2.default_value = t; em.default_value = c * (1.2 + 0.7 * math.sin((t - TC) * 14) * math.exp(-(t - TC) * 0.9 if t > TC else 0)); lz.data.energy = 0.16 * c + 0.5 * math.exp(-max(0, t - TC) * 7) * c
    T.anima = anima
    return T
