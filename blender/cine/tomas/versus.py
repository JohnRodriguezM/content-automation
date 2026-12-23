"""Dos robots frente a frente, uno en luz fría y otro en luz cálida. p: a, b (colores)."""
import bpy, math
import mat as M, base, sets, arma as A, piezas as Z, random
from toma import Toma, suave, mix, pulso, lim
from robot_retrato import COL, parpadeo
DUR = 5.0
LENTE = dict(resplandor=0.45, umbral=1.0, tam=0.6, dispersion=0.012, niebla=((0.020, 0.018, 0.026), 1.6, 6.0, 0.75))
def arma(p):
    T = Toma(); rn = random.Random(3)
    sets.plano("piso", (0, 1, 0), (10, 10), sets.concreto("c", (0.03, 0.03, 0.033), 0.14)); sets.plano("fondo", (0, 3.4, 2), (10, 6), sets.acero_pintado("pared", (0.016, 0.016, 0.019), 0.5), (math.pi / 2, 0, 0))
    for k in range(7): sets.tubo_led(((k - 3) * 0.62, 3.1, 1.3), 2.6, mix_c((0.12, 0.40, 1.0), (1.0, 0.32, 0.06), k / 6), 3.0 if k != 3 else 0.6, 0.010)
    a = A.Robot("a", COL[p.get("a", "cian")], cal=1.0, piernas=True, pos=(-0.205, 0, 0), giro=0.98); b = A.Robot("b", COL[p.get("b", "coral")], cal=1.0, piernas=True, pos=(0.205, 0, 0), giro=-0.98)
    M.luz("fria", (-1.1, -0.9, 1.15), (-0.2, 0, 0.55), 17, (0.4, 1.0), (0.32, 0.62, 1.0)); M.luz("calida", (1.1, -0.9, 1.15), (0.2, 0, 0.55), 17, (0.4, 1.0), (1.0, 0.46, 0.16))
    M.luz("cf", (-0.9, 0.9, 1.0), (-0.2, 0, 0.55), 26, (0.16, 1.3), (0.22, 0.50, 1.0)); M.luz("cc", (0.9, 0.9, 1.0), (0.2, 0, 0.55), 26, (0.16, 1.3), (1.0, 0.36, 0.08)); M.luz("alta", (0, 0.2, 2.0), (0, 0, 0.6), 7, (0.3, 0.3), (1, 0.95, 0.9))
    M.excluye([bpy.data.objects[k] for k in ("fria", "calida", "cf", "cc")], [o for r in (a, b) for o in r.ob if "visor" in o.name])
    cam = base.camara((0, -2.6, 0.6), (0, 0, 0.58), 66, 2.4); mv = T.camara(cam, [(0, (-0.12, -2.75, 0.50), (0, 0, 0.500), (0, -0.09, 0.60), 66), (1, (0.06, -2.30, 0.56), (0, 0, 0.530), (0, -0.09, 0.60), 68)], DUR, temblor=0.0016); T.mov += a.huesos() + b.huesos()
    def anima(t):
        mv(t); k = suave(t / 3.2); n = pulso(t, 1.0, 1)
        for r, s in ((a, 1), (b, -1)):
            r.torso.rotation_euler = (0.05 + 0.09 * k, 0, s * 0.02 * math.sin(t * 0.9)); r.cara(s * (0.10 + 0.05 * k) + n[0] * 0.01 * s, 0.02 - 0.09 * k + n[1] * 0.008, s * 0.03 * k)
            r.brazo(1, 0.10 - 0.25 * k, 0.16, 0.50 + 0.2 * k); r.brazo(-1, 0.10 - 0.25 * k, 0.16, 0.50 + 0.2 * k); r.cierra(1, 0.3 + 0.6 * k); r.cierra(-1, 0.3 + 0.6 * k)
    def vivo(t): a.visor.pinta("serio", abre=parpadeo(t, (1.3,)), mira=(0.5, 0)); b.visor.pinta("serio", color=(1.0, 0.42, 0.08), abre=parpadeo(t, (2.2,)), mira=(-0.5, 0))
    T.anima = anima; T.vivo = vivo
    return T
def mix_c(a, b, k): return tuple(x + (y - x) * k for x, y in zip(a, b))
