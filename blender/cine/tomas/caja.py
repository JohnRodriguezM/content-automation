"""
El encierro: un robot dentro de una caja de vidrio en un laboratorio oscuro. p.fin: "abre" (la puerta se abre y sale) | "encerrado" (pone la mano en el vidrio).
"""
import bpy, math, random
from mathutils import Vector
import mat as M, base, sets, arma as A, piezas as Z
from toma import Toma, suave, mix, pulso, lim
from robot_retrato import COL, parpadeo
DUR = 5.0
LENTE = dict(resplandor=0.45, umbral=1.0, tam=0.6, dispersion=0.012, niebla=((0.012, 0.018, 0.028), 2.4, 9.0, 0.8))
def arma(p):
    T = Toma(); sale_ = p.get("fin", "abre") == "abre"; rn = random.Random(4); W, H = 0.40, 0.98
    sets.plano("piso", (0, 1, 0), (12, 12), sets.concreto("c", (0.024, 0.025, 0.028), 0.12)); sets.plano("fondo", (0, 4.2, 2), (12, 6), sets.acero_pintado("pared", (0.014, 0.015, 0.018), 0.5), (math.pi / 2, 0, 0)); ng = sets.acero_pintado("n", (0.014, 0.015, 0.016), 0.34)
    for x in (-2.0, -1.1, 1.2, 2.1): sets.tubo_led((x, 4.0, 1.5), 2.7, (0.20, 0.46, 1.0), 3.0, 0.012)
    vid, nv, bv, _ = M.nuevo("vidrio"); nv.t.nodes.clear(); co = nv("ShaderNodeTexCoord").outputs["Object"]; hu = nv.rango(nv.ruido(co, 9, 6, 0.7, 1.0), 0.52, 0.72, 0.02, 0.22)
    gl = nv("ShaderNodeBsdfGlossy", {"Color": (0.9, 0.96, 1.0), "Roughness": hu}); tr = nv("ShaderNodeBsdfTransparent", {"Color": (0.90, 0.95, 0.96)}); fr = nv("ShaderNodeFresnel", {"IOR": 1.5}); mx = nv("ShaderNodeMixShader", {0: nv.m("ADD", nv.m("MULTIPLY", fr, 1.0), nv.m("MULTIPLY", hu, 0.10)), 1: tr, 2: gl}); nv("ShaderNodeOutputMaterial", {"Surface": mx})
    j = Z.Junta(dict(n=ng, v=vid, l=M.emisor("tira", (0.62, 0.82, 1.0), 5.0), a=M.aluminio("al", "Z", (0.6, 0.6, 0.62), 0.28, 0.2)))
    j.caja((0, 0, 0.035), (2 * W + 0.10, 2 * W + 0.10, 0.07), "n", 0.006); j.caja((0, 0, 0.07 + H + 0.03), (2 * W + 0.10, 2 * W + 0.10, 0.06), "n", 0.006)
    for sx in (-1, 1):
        for sy in (-1, 1): j.caja((sx * W, sy * W, 0.07 + H / 2), (0.026, 0.026, H), "n", 0.004)
        j.caja((sx * W, 0, 0.07 + H / 2), (0.008, 2 * W - 0.03, H - 0.01), "v", 0.0015); j.caja((sx * (W - 0.03), 0, 0.07 + H - 0.006), (0.012, 2 * W - 0.10, 0.006), "l", 0); j.caja((0, sx * (W - 0.03), 0.07 + H - 0.006), (2 * W - 0.10, 0.012, 0.006), "l", 0)
    j.caja((0, W, 0.07 + H / 2), (2 * W - 0.03, 0.008, H - 0.01), "v", 0.0015); j.objeto("caja")
    q = Z.Junta(dict(v=vid, a=bpy.data.materials["al"], n=ng)); q.caja((W, 0, 0), (2 * W - 0.03, 0.008, H - 0.012), "v", 0.0015); q.cil((2 * W - 0.09, -0.028, 0), 0.007, 0.20, "a", "Z", 18, 0.001); [q.caja((2 * W - 0.09, -0.014, s * 0.085), (0.012, 0.026, 0.012), "a", 0.002) for s in (-1, 1)]; [q.cil((0.004, -0.004, s * 0.36), 0.010, 0.07, "a", "Z", 18, 0.001) for s in (-1, 1)]
    pu = q.objeto("puerta", (-W + 0.008, -W, 0.07 + H / 2)); T.mov.append(pu)
    r = A.Robot("a", COL[p.get("color", "oro")], cal=1.0, pos=(0, 0.02, 0.071)); T.mov += r.huesos()
    M.luz("caja_luz", (0, 0, 0.07 + H - 0.02), (0, 0, 0), 9, (0.6, 0.6), (0.70, 0.86, 1.0)); M.luz("contra", (1.3, 1.5, 1.6), (0, 0, 0.5), 30, (0.2, 1.4), (0.25, 0.55, 1.0)); M.luz("contra2", (-1.4, 1.2, 1.2), (0, 0, 0.5), 18, (0.2, 1.4), (1.0, 0.46, 0.18)); M.luz("clave", (-1.1, -1.6, 1.7), (0, 0, 0.55), 12, (0.5, 0.8), M.temp(4300)); M.excluye([bpy.data.objects["clave"]], [o for o in r.ob if "visor" in o.name])
    cam = base.camara((0, -2.4, 0.7), (0, 0, 0.55), 46, 2.4); ruta = [(0, (0.62, -2.55, 0.52), (0.02, 0, 0.545), (0, -0.1, 0.65), 47), (1, (0.22, -2.12, 0.60), (0.03, -0.1, 0.560), (0.02, -0.25 if sale_ else -0.1, 0.65), 47)]; mv = T.camara(cam, ruta, DUR, temblor=0.002)
    def anima(t):
        mv(t); n = pulso(t, 1.0, 3); k = suave((t - 0.9) / 1.3) if sale_ else 0; pu.rotation_euler = (0, 0, -1.75 * k); a = lim((t - 2.1) / 2.6) if sale_ else 0; pas = math.sin(a * 5.5 * math.pi) if 0 < a < 1 else 0; av = suave(a) * 0.36
        r.raiz.location = (0.02 * a, 0.02 - av, 0.071 + 0.006 * abs(pas)); r.raiz.rotation_euler = (0, 0.02 * pas, 0.12 * a); [setattr(r.pi[s], "rotation_euler", (0.42 * pas * s, 0, 0)) for s in (1, -1)]
        r.cara(mix(-0.35, 0.05, suave((t - 0.6) / 0.8)) + n[0] * 0.01, 0.02 - 0.05 * k + n[1] * 0.01, 0.06 * (1 - k)); r.torso.rotation_euler = (0.03, 0, 0.03 * pas); r.brazo(-1, 0.10 - 0.25 * pas, 0.10, 0.25)
        if sale_: r.brazo(1, 0.10 + 0.25 * pas, 0.10, 0.25)
        else: m = suave((t - 1.2) / 0.9); r.alcanza(1, tuple(Vector((0.20, -0.02, 0.42)).lerp(Vector((0.115, -0.335, 0.560)), m)), polo=(0.8, 0.3, -1), mano=((0.05, -0.12 * m, 1.0) if m > 0.5 else (0, -0.6, 0.8), (0, -1, -0.1))); r.cierra(1, mix(0.4, 0.0, m))
    T.anima = anima; T.vivo = lambda t: r.visor.pinta(("feliz" if t > 2.0 else "sorpresa" if t > 1.1 else "duda") if sale_ else "duda", abre=parpadeo(t, (0.7, 3.4)), mira=(-0.5 * (1 - suave((t - 0.6) / 0.6)), 0.1))
    return T
