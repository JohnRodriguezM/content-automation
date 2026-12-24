"""
Una valla publicitaria de noche, en la calle mojada. El papel queda en blanco: Remotion pega encima la foto real de la marca (con su logo de verdad) y las
lámparas de la escena la iluminan. p.prende = segundo en que se encienden las lámparas (antes está a oscuras: sirve para revelar); p.falla: true = antes titilan y prenden a medias, con una fundida. Exporta las esquinas del papel (4:3).
"""
import bpy, math, random
from mathutils import Vector
import mat as M, base, sets, piezas as Z
from duelo import asfalto
from toma import Toma, suave, mix, pulso, lim
DUR = 4.0; W, H, ZC, Y0 = 4.8, 3.6, 4.35, 6.0
LENTE = dict(resplandor=0.55, umbral=0.95, tam=0.6, dispersion=0.010, niebla=((0.020, 0.026, 0.040), 9.0, 60.0, 0.75))
def fachada(nombre, seed, on=0.34, ce_=(1.25, 1.55)):
    """Edificio lejano: ventanas prendidas al azar, cada una con su tono."""
    m, n, b, _ = M.nuevo(nombre); P = n("ShaderNodeNewGeometry").outputs["Position"]; s = n("ShaderNodeSeparateXYZ", {"Vector": P}); u, v = n.m("DIVIDE", n.m("ADD", s.outputs[0], s.outputs[1]), ce_[0]), n.m("DIVIDE", s.outputs[2], ce_[1])
    ce = n("ShaderNodeCombineXYZ", {"X": n.m("FLOOR", u), "Y": n.m("FLOOR", v), "Z": float(seed)}).outputs[0]; w = n("ShaderNodeTexWhiteNoise", {"Vector": ce}, noise_dimensions="3D"); fu, fv = n.m("FRACT", u), n.m("FRACT", v)
    ma = n.m("MULTIPLY", n.m("MULTIPLY", n.m("GREATER_THAN", fu, 0.20), n.m("LESS_THAN", fu, 0.80)), n.m("MULTIPLY", n.m("GREATER_THAN", fv, 0.24), n.m("LESS_THAN", fv, 0.78))); pr = n.m("LESS_THAN", w.outputs["Value"], on); hu = n("ShaderNodeSeparateColor", {"Color": w.outputs["Color"]})
    n.pon(b, "Base Color", (0.020, 0.020, 0.024)); n.pon(b, "Roughness", 0.7); n.pon(b, "Emission Color", n.mezcla(n.rango(hu.outputs[1], 0.45, 0.75), (1.0, 0.60, 0.26), (0.62, 0.78, 1.0))); n.pon(b, "Emission Strength", n.m("MULTIPLY", n.m("MULTIPLY", ma, pr), n.m("ADD", 0.10, n.m("MULTIPLY", n.m("POWER", hu.outputs[2], 2.0), 1.1)))); return M.sin_muestreo(m)
def papel():
    """Pliegos pegados: juntas, arrugas y burbujas; blanco para que la foto encima quede con su color."""
    m, n, b, _ = M.nuevo("papel_v"); uv = n("ShaderNodeSeparateXYZ", {"Vector": n("ShaderNodeTexCoord").outputs["UV"]}); co = n("ShaderNodeTexCoord").outputs["Object"]; j = 0.0
    for k in (0.25, 0.5, 0.75): j = n.m("MAXIMUM", j, n.rango(n.m("ABSOLUTE", n.m("SUBTRACT", uv.outputs[0], k)), 0.0016, 0.0004))
    j = n.m("MAXIMUM", j, n.rango(n.m("ABSOLUTE", n.m("SUBTRACT", uv.outputs[1], 0.5)), 0.0020, 0.0005)); ar = n.ruido(n("ShaderNodeMapping", {"Vector": co, "Scale": (1.0, 0.35, 1.0)}).outputs[0], 5.0, 5, 0.62, 1.6)
    n.pon(b, "Base Color", n.mezcla(n.m("MULTIPLY", j, 0.35), (0.86, 0.86, 0.85), (0.30, 0.29, 0.28))); n.pon(b, "Roughness", 0.46); n.pon(b, "Specular IOR Level", 0.32); n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.42, "Distance": 0.014, "Height": n.m("ADD", ar, n.m("MULTIPLY", j, 0.4))}).outputs[0]); return m
def arma(p):
    T = Toma(); rn = random.Random(8); ton, fal = float(p.get("prende", -1)), bool(p.get("falla")); sets.plano("calle", (0, 6, 0), (70, 60), asfalto()); ng = sets.acero_pintado("acero_v", (0.020, 0.021, 0.024), 0.42); mt = dict(n=ng, g=M.simple("galv", (0.30, 0.31, 0.32), 0.42, 0.8), c=sets.concreto("base_v", (0.09, 0.09, 0.09), 0.5))
    o = sets.plano("papel", (0, Y0, ZC), (W, H), papel(), (math.pi / 2, 0, 0)); T.esquinas = (o, [(-W / 2, H / 2, 0), (W / 2, H / 2, 0), (W / 2, -H / 2, 0), (-W / 2, -H / 2, 0)])
    j = Z.Junta(mt); j.caja((0, Y0 + 0.10, ZC), (W + 0.10, 0.16, H + 0.10), "n", 0.01)
    for s in (-1, 1): j.caja((s * (W / 2 + 0.07), Y0 - 0.01, ZC), (0.14, 0.14, H + 0.28), "n", 0.012); j.caja((0, Y0 - 0.01, ZC + s * (H / 2 + 0.07)), (W + 0.28, 0.14, 0.14), "n", 0.012)
    zb = ZC - H / 2 - 0.42; j.caja((0, Y0 - 0.50, zb), (W + 0.7, 0.70, 0.05), "g", 0.006)
    for k in range(9): j.caja((-W / 2 - 0.25 + k * (W + 0.5) / 8, Y0 - 0.85, zb + 0.30), (0.035, 0.035, 0.58), "g", 0.004)
    for z in (0.32, 0.58): j.cil((0, Y0 - 0.85, zb + z), 0.018, W + 0.6, "g", "X", 12)
    for s in (-1, 1):
        j.caja((s * 1.55, Y0 + 0.42, ZC / 2 + 0.5), (0.30, 0.30, ZC + H / 2), "n", 0.012); j.caja((s * 1.55, Y0 + 0.42, 0.16), (0.9, 0.9, 0.32), "c", 0.03)
        for k in range(6): j.barra((s * 1.55, Y0 + 0.32, 0.5 + k * 0.40), (s * 1.55 * (0.4 if k % 2 else -0.4), Y0 + 0.32, 0.9 + k * 0.40), 0.022, "g", 8)
    lam, L = [], 4  # lámparas de brazo largo, abajo, mirando al papel
    for k in range(L):
        x = -W / 2 + (k + 0.5) * W / L; j.barra((x, Y0 - 0.80, zb + 0.06), (x, Y0 - 1.55, zb + 0.22), 0.020, "n", 10); j.caja((x, Y0 - 1.60, zb + 0.27), (0.34, 0.16, 0.11), "n", 0.015, 3, (-0.75, 0, 0)); em = M.emisor(f"lamp{k}", (1.0, 0.86, 0.66), 16.0); sets.caja("vid", (x, Y0 - 1.555, zb + 0.322), (0.29, 0.10, 0.012), em, 0.003, (-0.75, 0, 0)); l = M.luz(f"lz{k}", (x, Y0 - 1.50, zb + 0.36), (x * 0.96, Y0, ZC + 0.55), 52, (0.26, 0.10), (1.0, 0.87, 0.68)); lam.append((l, em.node_tree.nodes["Emission"].inputs["Strength"])); T.props += [(l.data, "energy"), (lam[-1][1], "default_value")]
    j.objeto("estructura")
    for k, (x, y, w, h) in enumerate(((-9.5, 22, 7, 17), (-3.2, 27, 5.5, 12.5), (3.4, 25, 6, 9.0), (9.8, 21, 7, 20), (15.5, 30, 8, 14), (-16, 28, 8, 11), (0.4, 40, 9, 24))): sets.caja(f"ed{k}", (x, y, h / 2), (w, 6, h), fachada(f"fach{k}", k * 7 + 3, 0.20 + 0.05 * (k % 4)), 0)
    # luces de la ciudad: faros, semáforo y postes, lejos y desenfocados
    fa, ro, ve, sod = M.emisor("faro", (1.0, 0.90, 0.72), 34.0), M.emisor("stop", (1.0, 0.05, 0.03), 20.0), M.emisor("verde", (0.10, 1.0, 0.45), 16.0), M.emisor("sodio", (1.0, 0.58, 0.22), 26.0)
    for x, y, m in ((-3.4, 15, fa), (-2.7, 15, fa), (2.5, 17, ro), (3.2, 17, ro), (-1.2, 21, ro), (-0.6, 21, ro), (0.9, 19, fa), (1.6, 19, fa)): sets.cil("faro", (x, y, 0.68), 0.085, 0.05, m, "Y", 24)
    sets.cil("semaforo", (3.75, 13, 3.0), 0.11, 0.05, ve, "Y", 24)
    for x, y in ((-4.6, 12), (-5.2, 19), (4.9, 16), (5.4, 24), (-3.9, 28)): sets.caja("poste", (x, y, 2.9), (0.09, 0.09, 5.8), ng, 0.01); sets.caja("bomb", (x + (0.5 if x < 0 else -0.5), y, 5.75), (0.42, 0.18, 0.07), sod, 0.02)
    M.luz("cielo", (-5, -2, 9), (0, 5, 2), 260, (5, 5), (0.30, 0.46, 0.85)); M.luz("sodio", (-4.4, 8.5, 5.4), (0, 4, 0), 170, (0.5, 0.5), (1.0, 0.56, 0.22)); M.luz("contra", (4.8, 9.5, 4.8), (0, 4, 1), 130, (0.5, 0.5), (0.45, 0.62, 1.0))
    cam = base.camara((0, -3, 1.2), (0, 6, 3.6), 33, 2.8); mv = T.camara(cam, [(0, (0.85, -3.10, 0.95), (0.02, Y0, 3.52), (0, Y0, ZC), 32.5), (1, (0.25, -2.35, 1.15), (0.0, Y0, 3.60), (0, Y0, ZC), 32.5)], DUR, temblor=0.007)
    def tt(t, k):
        q = t - ton - 0.045 * k; az = lambda f, m: (int(t * f + k * 5) * 7919) % m
        if ton < 0: return 1.0
        if q < 0: return (0.55 if az(13, 11) > 8 else 0.015) if fal else 0.0
        if fal: return 0.0 if k == 3 else (0.95 if k < 2 or az(17, 7) > 1 else 0.10)
        return 1.0 + 0.45 * math.exp(-q * 9)
    def anima(t):
        mv(t)
        for k, (l, e) in enumerate(lam): v = tt(t, k) * (1 + 0.012 * math.sin(t * 50 + k)); l.data.energy = 52 * v; e.default_value = 16 * v + 0.02
    T.anima = anima
    return T
