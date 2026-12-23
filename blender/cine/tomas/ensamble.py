"""
Un robot arma a otro en su mesa de trabajo. Al de la mesa le falta la carcasa: se ven la placa, los cables y los motores.
p: color, fin = "despierta" (el nuevo abre los ojos) | "alarma" (luz roja y se detiene) | "sigue"; camara = "medio" | "manos".
"""
import bpy, math, random, numpy as np
from mathutils import Vector
import mat as M, base, sets, piezas as Z, arma as A, post, sdf as S, robot as RB
from toma import Toma, suave, mix, pulso, lim, sale
from robot_retrato import COL, parpadeo
DUR = 6.0
LENTE = dict(resplandor=0.45, umbral=1.0, tam=0.55, dispersion=0.012)

class Desnudo:
    """El robot sin terminar: visor, chasis de aluminio, placa y cables."""
    def __init__(s, pos, giro, rn):
        s.raiz = bpy.data.objects.new("nuevo", None); bpy.context.scene.collection.objects.link(s.raiz); s.raiz.location = pos; s.raiz.rotation_euler = (0, 0, giro)
        s.cab = bpy.data.objects.new("nuevo.cab", None); bpy.context.scene.collection.objects.link(s.cab); s.cab.parent = s.raiz; s.cab.location = (0, 0, 0.280)
        mt = A.materiales(); ac = M.aluminio("cepillado", "X", (0.60, 0.61, 0.63), 0.30, 0.4) if "cepillado" not in bpy.data.materials else bpy.data.materials["cepillado"]
        pcb = M.simple("pcb", (0.004, 0.030, 0.018), 0.30, Coat_Weight=0.5); neg = M.simple("neg2", (0.010, 0.010, 0.011), 0.42); oro = M.simple("oro2", (0.90, 0.60, 0.22), 0.25, 1.0); col = [M.goma(f"cb{k}", c, 0.42) for k, c in enumerate(((0.50, 0.02, 0.015), (0.012, 0.09, 0.40), (0.55, 0.33, 0.01), (0.02, 0.02, 0.022), (0.35, 0.35, 0.35)))]
        def cuelga(o, p): o.parent = p; return o
        s.visor = M.Visor("nuevo", 3.2); v = bpy.data.objects.new("nv", A.pieza("cab_visor", 1.0)); bpy.context.scene.collection.objects.link(v); cuelga(v, s.cab); v.material_slots[0].link = "OBJECT"; v.material_slots[0].material = s.visor.m
        cuelga(Z.copia("nj", A.pieza("cab_junta", 1.0)), s.cab)
        j = Z.Junta(dict(a=ac, p=pcb, n=neg, o=oro, t=mt["acero"]))
        # marco de la cabeza
        for z in (-0.080, 0.080): j.caja((0, -0.052, z), (0.196, 0.030, 0.006), "a", 0.0015); j.caja((0, 0.030, z * 0.93), (0.170, 0.110, 0.004), "a", 0.0015)
        for x in (-0.106, 0.106): j.caja((x, -0.052, 0), (0.006, 0.030, 0.150), "a", 0.0015); j.caja((x * 0.93, 0.025, 0), (0.004, 0.100, 0.130), "a", 0.0015)
        for x in (-0.085, 0.085):
            for z in (-0.066, 0.066): j.cil((x, 0.02, z), 0.0035, 0.120, "t", "Y", 12)
        j.caja((0, -0.026, 0), (0.176, 0.0025, 0.128), "p", 0.0006); j.caja((0, 0.030, 0.004), (0.150, 0.0025, 0.104), "p", 0.0006)
        for _ in range(60): j.caja((rn.uniform(-.070, .070), 0.0335, rn.uniform(-.044, .052)), (rn.choice([.003, .005, .009]), 0.0035, rn.choice([.002, .004, .008])), rn.choice("nnnto"), 0.0004)
        j.caja((-0.028, 0.036, 0.012), (0.034, 0.008, 0.034), "n", 0.001); [j.caja((-0.028 - 0.015 + k * 0.0050, 0.046, 0.012), (0.0016, 0.016, 0.034), "a", 0.0003) for k in range(7)]
        for sx in (-1, 1): j.cil((sx * 0.116, 0, 0), 0.026, 0.014, "n", "X", 40, 0.002); j.cil((sx * 0.124, 0, 0), 0.0175, 0.006, "a", "X", 40, 0.001)
        cuelga(j.objeto("nmarco"), s.cab)
        # torso
        t = Z.Junta(dict(a=ac, p=pcb, n=neg, o=oro, t=mt["acero"]))
        for z in (0.012, 0.105, 0.196): t.caja((0, 0.004, z), (0.170 - abs(z - 0.105) * 0.25, 0.118, 0.005), "a", 0.0015)
        for sx in (-1, 1):
            for y in (-0.046, 0.054): t.cil((sx * 0.066, y, 0.105), 0.0042, 0.190, "t", "Z", 14)
        t.caja((0, -0.052, 0.150), (0.118, 0.0025, 0.076), "p", 0.0006); t.cil((-0.030, 0.004, 0.058), 0.022, 0.074, "n", "Z", 30, 0.002); t.cil((0.030, 0.004, 0.058), 0.022, 0.074, "o", "Z", 30, 0.002)
        for _ in range(46): t.caja((rn.uniform(-.054, .054), -0.0545, rn.uniform(.118, .184)), (rn.choice([.003, .006, .010]), 0.004, rn.choice([.002, .005, .009])), rn.choice("nnnto"), 0.0004)
        for sx in (-1, 1): t.cil((sx * 0.098, 0.004, 0.170), 0.030, 0.030, "a", "X", 40, 0.002); t.cil((sx * 0.116, 0.004, 0.170), 0.016, 0.012, "n", "X", 30, 0.001)
        t.cil((0, 0.004, 0.214), 0.034, 0.012, "a", "Z", 44, 0.0015)
        cuelga(t.objeto("ntorso"), s.raiz)
        for p, m_ in (("cuello_fuelle", None),): o = cuelga(Z.copia("nc", A.pieza(p, 1.0)), s.raiz); o.location = (0, 0.004, 0.256); o.scale = (0.72, 0.72, 0.80)
        for k in range(15):  # cables que cuelgan de la cabeza al torso
            x = rn.uniform(-.07, .07); a = Vector((x, 0.040, -0.040 + 0.280)); b = Vector((rn.uniform(-.05, .05), rn.choice([-0.056, 0.062]), rn.uniform(.13, .185))); c = (a + b) / 2 + Vector((rn.uniform(-.045, .045), 0.05 * (1 if b.y > 0 else -0.9), -0.02))
            cuelga(sets.cable("nk", [a, c, b], rn.choice([0.0014, 0.0018, 0.0024]), rn.choice(col)), s.raiz)

def arma(p):
    T = Toma(); rn = random.Random(12); fin = p.get("fin", "despierta"); cerca = p.get("camara") == "manos"; H = 0.0
    sets.taller(seed=4, cal=2.4)
    # mesa
    mad = sets.acero_pintado("tablero", (0.028, 0.024, 0.021), 0.38); j = Z.Junta(dict(t=mad, n=sets.acero_pintado("pata", (0.02, 0.021, 0.023), 0.4), g=M.goma("tapete", (0.010, 0.030, 0.032), 0.6), a=M.aluminio("al3", "Z", (0.6, 0.6, 0.62), 0.28, 0.2), r=M.simple("mango", (0.50, 0.03, 0.02), 0.35, Coat_Weight=0.5), y=M.simple("mango2", (0.62, 0.36, 0.01), 0.35, Coat_Weight=0.5)))
    j.caja((0.10, 0.02, 0.085), (1.7, 0.62, 0.03), "t", 0.004); j.caja((0.14, -0.06, 0.1025), (0.62, 0.40, 0.004), "g", 0.0015)
    for k in range(9):  # herramientas y tornillos regados
        x, y, a = rn.uniform(-.50, .62), rn.uniform(-.24, -.14), rn.uniform(-.6, .6)
        if k < 5: j.cil((x, y, 0.1125), 0.0075, 0.075, "ry"[k % 2], "X", 18, 0.002, (0, 0, a)); j.cil((x + math.cos(a) * 0.070, y + math.sin(a) * 0.070, 0.1125), 0.0022, 0.070, "a", "X", 10, 0.0004, (0, 0, a))
    for _ in range(60): j.cil((rn.uniform(-.25, .6), rn.uniform(-.25, .16), 0.1065), rn.choice([0.0022, 0.0030]), 0.004, "a", "Z", 10, 0.0004)
    j.objeto("mesa")
    N = Desnudo((0.155, -0.055, 0.105), -0.42, rn); N.cab.rotation_euler = (-0.12, 0, 0)
    r = A.Robot("a", COL[p.get("color", "cian")], cal=1.0, piernas=True, pos=(-0.150, 0.115, 0.104), giro=0.80)
    # soldador en la mano derecha
    sol = Z.Junta(dict(n=M.goma("sold", (0.02, 0.05, 0.16), 0.45), a=M.aluminio("al4", "Z", (0.62, 0.62, 0.64), 0.25, 0.3), l=M.emisor("punta", (1.0, 0.35, 0.08), 9.0, lampara=False))); sol.cil((0, 0, 0), 0.0072, 0.090, "n", "Z", 22, 0.002); sol.cil((0, 0, -0.062), 0.0036, 0.040, "a", "Z", 16, 0.0006); sol.cil((0, 0, -0.088), 0.0014, 0.014, "l", "Z", 10, 0.0004); so = sol.objeto("soldador"); so.parent = r.br[-1]["mano"]; so.location = (-0.004, -0.026, -0.082); so.rotation_euler = (0.62, 0.0, 0)
    # lámpara de brazo
    lam = Z.Junta(dict(n=sets.acero_pintado("lamp", (0.03, 0.031, 0.034), 0.35), e=M.emisor("bomb", M.temp(3300), 16.0))); lam.cil((0, 0, 0), 0.062, 0.050, "n", "Z", 44, 0.004); lam.cil((0, 0, -0.027), 0.052, 0.004, "e", "Z", 40, 0.001); la = lam.objeto("lampara", (0.36, 0.06, 0.86), (0.10, 0.38, 0)); sets.cable("brazo_l", [(0.36, 0.06, 0.88), (0.60, 0.20, 0.80), (0.74, 0.26, 0.10)], 0.007, bpy.data.materials["lamp"])
    foco = M.luz("foco", (0.33, 0.04, 0.82), (0.12, -0.05, 0.38), 7.5, (0.09, 0.09), M.temp(3300), dispersion=math.radians(125)); M.luz("frente", (-0.55, -1.2, 1.2), (0, 0, 0.5), 7, (0.7, 0.9), M.temp(4600)); c1 = M.luz("contra1", (0.80, 0.85, 1.05), (0, 0, 0.5), 20, (0.18, 1.3), (0.30, 0.62, 1.0)); c2 = M.luz("contra2", (-0.95, 0.55, 0.9), (0, 0, 0.5), 11, (0.15, 1.2), (0.35, 0.55, 1.0))
    roja = M.luz("alarma", (0.1, 1.0, 1.7), (0, 0, 0.5), 0.0, (0.5, 0.5), (1.0, 0.03, 0.02)); roja2 = M.luz("alarma2", (0.9, -0.9, 1.3), (0, 0, 0.5), 0.0, (0.4, 0.4), (1.0, 0.03, 0.02)); chispa = M.luz("chispa", (0, 0, 0), (0, 0, -1), 0.0, (0.004,), (1.0, 0.62, 0.30), "POINT")
    if cerca: ruta = [(0, (0.46, -0.78, 0.50), (0.075, -0.05, 0.435), (0.075, -0.13, 0.42), 62), (1, (0.30, -0.70, 0.47), (0.075, -0.05, 0.430), (0.075, -0.13, 0.42), 66)]; f = 2.4
    else: ruta = [(0, (0.62, -1.42, 0.60), (0.005, 0, 0.475), (0.06, -0.10, 0.50), 52), (1, (0.34, -1.22, 0.60), (0.005, 0, 0.495), (0.05, -0.10, 0.52), 52)]; f = 2.2
    cam = base.camara((0, -1.3, 0.6), (0, 0, 0.5), 50, f); mv = T.camara(cam, ruta, DUR, temblor=0.0016)
    ta = DUR * 0.46
    # chispas: puntitos con caída libre
    ch = Z.Junta(dict(e=M.emisor("ch", (1.0, 0.55, 0.20), 60.0, lampara=False))); ch.caja((0, 0, 0), (0.0011,) * 3, "e", 0); mc = ch.malla("chispa"); sp = [(Z.copia("sp", mc), rn.uniform(0, 1), Vector((rn.gauss(0.05, .28), rn.gauss(-.22, .22), rn.uniform(.05, .55))), rn.uniform(.25, .55)) for _ in range(46)]
    punto = Vector((0.030, -0.096, 0.412)); tubos = [m.node_tree.nodes["Emission"].inputs["Strength"] for m in bpy.data.materials if m.name.startswith("tubo") and "Emission" in m.node_tree.nodes]; tub0 = [x.default_value for x in tubos]; T.props += [(x, "default_value") for x in tubos]; T.mov += r.huesos() + [N.cab] + [o for o, *_ in sp] + [chispa]; T.props += [(x.data, "energy") for x in (foco, c1, c2, roja, roja2, chispa)]
    def anima(t):
        mv(t); al = suave((t - ta) / 0.10) if fin == "alarma" else 0.0; quieto = 1 - suave((t - ta) / 0.35) if fin != "sigue" else 1.0; n = pulso(t, 1.0, 5); w = quieto
        tr = 0.5 + 0.5 * math.sin(t * 2.4); des = Vector((0.010 * math.sin(t * 2.1), 0, 0.010 * math.sin(t * 1.7))) * w; atras = (1 - w) * (0.055 if fin == "alarma" else 0.05)
        r.torso.rotation_euler = (0.16 * w + 0.03, 0, 0.06 * math.sin(t * 0.8) * w); r.torso.location = (0, -0.018 * w, 0.325); r.raiz.location.z = 0.104
        r.cara(-0.02 + n[0] * 0.012 + (0.55 * suave((t - ta - 0.25) / 0.35) if fin == "alarma" else 0.0), 0.20 * w + 0.02 + n[1] * 0.01, 0.06 * w); r.cierra(-1, 0.62, 0.80); r.cierra(1, 0.30 + 0.1 * (1 - w))
        r.lleva(-1, so, (0, 0, -0.094), punto + des + Vector((-0.4, -0.35, 0.55)) * atras, polo=(-0.6, 0.1, -0.8), mano=((0.52, 0.10, -0.84), (0.72, 0.30, 0.55)))
        r.lleva(1, r.br[1]["dedos"][1][2], (0, 0, -0.016), Vector((0.120, 0.005, 0.474)) + Vector((-0.5, 0.2, 0.9)) * atras, polo=(0.0, 1.0, 0.3), mano=((0.62, -0.30, -0.72), (-0.70, 0.10, -0.70)))
        ac = w > 0.5 and (math.sin(t * 7.3) + math.sin(t * 11.9 + 1)) > 0.35; chispa.location = punto + Vector((-0.004, -0.012, 0.006)); chispa.data.energy = (1.5 + 0.9 * math.sin(t * 61)) if ac else 0.0
        for o, fa, v, vi in sp:
            q = ((t / vi + fa) % 1.0) * vi; viva = (math.sin((t - q) * 7.3) + math.sin((t - q) * 11.9 + 1)) > 0.35 and (t - q) < ta + (99 if fin == "sigue" else 0) and t > q
            o.location = punto + v * q + Vector((0, 0, -4.9 * q * q)) if viva else (0, 0, -5); o.scale = (1.6 - q * 2,) * 3
        base_ = 1 - 0.93 * al; ap = 1.0
        foco.data.energy = 7.5 * base_; c1.data.energy = 20 * base_; c2.data.energy = 11 * base_; pul = 0.35 + 0.65 * max(0, math.sin((t - ta) * 6.4)); roja.data.energy = 150 * al * pul; roja2.data.energy = 34 * al * pul
        for x, v in zip(tubos, tub0): x.default_value = v * (1 - 0.985 * al)
        N.cab.rotation_euler = (-0.12 - (0.16 * suave((t - ta - 0.5) / 0.6) if fin == "despierta" else 0), 0.05 * math.sin(t * 0.9), 0.10 * suave((t - ta - 0.7) / 0.7) if fin == "despierta" else 0)
    def vivo(t):
        if fin == "alarma" and t > ta + 0.12: r.visor.pinta("sorpresa", color=(1.0, 0.55, 0.10) if t < ta + 1.3 else (1.0, 0.07, 0.04), abre=1, mira=(0.3, 0.2))
        else: r.visor.pinta("normal", abre=parpadeo(t, (0.9, 2.2)) * (0.80 if fin != "despierta" or t < ta else 1.0), mira=(0.15, -0.8) if t < ta else (0.2, -0.45))
        k = lim((t - ta - 0.35) / 0.9) if fin == "despierta" else 0.0
        if k <= 0: N.visor.pinta("dormido", color=(0.10, 0.30, 0.40), nivel=0.0)
        else: N.visor.pinta("normal", color=(1.0, 0.62, 0.12), abre=max(0.08, suave(k)) * parpadeo(t, (ta + 1.9,)), mira=(-0.4 * suave((k - .5) * 2), 0.5), nivel=(0.35 + 0.65 * k) * (1 if k > 0.5 or int(t * 24) % 3 else 0.3))
    T.anima = anima; T.vivo = vivo
    return T
