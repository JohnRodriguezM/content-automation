"""Retrato del robot en la bodega: mira, parpadea y vuelve a mirar a la cámara. p: color, ojos; gesto "duda" = no sabe: mira a los lados, ladea la cabeza y al final sonríe."""
import bpy, math
import mat as M, base, sets, arma as A
from toma import Toma, suave, mix, pulso
DUR = 5.0
COL = dict(cian=(0.02, 0.24, 0.52), oro=(0.72, 0.36, 0.02), rosa=(0.60, 0.07, 0.17), verde=(0.02, 0.33, 0.17), coral=(0.62, 0.11, 0.04), violeta=(0.17, 0.08, 0.52), blanco=(0.60, 0.59, 0.57))
def parpadeo(t, cuando=(1.15, 3.6)):
    for c in cuando:
        d = abs(t - c)
        if d < 0.10: return max(0.06, d / 0.10)
    return 1.0
def arma(p):
    T = Toma(); sets.taller(); r = A.Robot("a", COL[p.get("color", "cian")], cal=1.0, piernas=False)
    M.luz("clave", (-0.75, -1.15, 1.45), (0, 0, 0.58), 17, (0.5, 0.9), M.temp(3900)); M.luz("contra1", (0.75, 0.70, 1.05), (0, 0, 0.55), 24, (0.18, 1.3), (0.30, 0.62, 1.0))
    M.luz("contra2", (-0.85, 0.75, 0.9), (0, 0, 0.5), 9, (0.15, 1.2), (1.0, 0.42, 0.20)); M.luz("tira", (-0.55, -1.5, 1.25), (0, 0, 0.6), 5.0, (0.10, 1.1), (0.85, 0.93, 1.0))
    cam = base.camara((0.2, -1.3, 0.6), (0, 0, 0.515), 66, 2.0); mv = T.camara(cam, [(0, (0.42, -1.42, 0.52), (0, 0, 0.50), (0, -0.1, 0.60), 62), (1, (0.02, -1.12, 0.62), (0, 0, 0.545), (0, -0.1, 0.60), 66)], DUR)
    T.mov += r.huesos()
    if p.get("gesto") == "duda":
        M.excluye([bpy.data.objects[k] for k in ("clave", "tira")], [o for o in r.ob if "visor" in o.name])
        ruta = [(0, (-0.36, -1.30, 0.60), (0, 0, 0.545), (0, -0.1, 0.60), 64), (1, (-0.10, -1.06, 0.60), (0, 0, 0.565), (0, -0.1, 0.60), 66)]; mv = T.camara(cam, ruta, DUR); fin_ = float(p.get("sonrie", DUR * 0.80))
        def an2(t):
            mv(t); n = pulso(t, 1.0, 3); a = suave((t - 0.10) / 0.40); b = suave((t - 0.95) / 0.45); c = suave((t - fin_ + 0.12) / 0.35)
            r.cara(0.05 + 0.34 * a - 0.62 * b + 0.30 * c + n[0] * 0.012, -0.10 * a - 0.06 * b + 0.10 * c, 0.10 * a - 0.26 * b + 0.18 * c); r.torso.rotation_euler = (n[1] * 0.006, 0, 0.05 * a - 0.10 * b + 0.05 * c); r.torso.location.z = 0.325 + 0.0016 * math.sin(t * 2.1) + 0.006 * c; r.brazo(1, 0.35 + n[0] * 0.02, 0.10, 0.9 + 0.35 * b * (1 - c)); r.brazo(-1, 0.15 + n[2] * 0.02, 0.10, 0.5)
        def vi2(t):
            a = suave((t - 0.10) / 0.22); b = suave((t - 0.95) / 0.22); f = "feliz" if t > fin_ else ("duda" if t > 0.95 else "normal"); r.visor.pinta(f, abre=parpadeo(t, (0.88, fin_ - 0.06)), mira=(1.0 * a - 1.9 * b, 0.75 * a) if t <= fin_ else (0, 0))
        T.anima = an2; T.vivo = vi2; return T
    def anima(t):
        mv(t); k = suave((t - 0.5) / 0.7) - suave((t - 2.6) / 0.8); n = pulso(t, 1.0, 3)
        r.cara(0.12 + 0.42 * k + n[0] * 0.012, 0.02 - 0.05 * k + n[1] * 0.010, 0.05 * k + n[2] * 0.01); r.torso.rotation_euler = (n[1] * 0.006, 0, 0.05 * k + n[0] * 0.008); r.torso.location.z = 0.325 + 0.0016 * math.sin(t * 2.1)
        r.brazo(1, 0.35 + n[0] * 0.02, 0.10, 0.9 + n[1] * 0.03); r.brazo(-1, 0.15 + n[2] * 0.02, 0.10, 0.5)
    def vivo(t):
        k = suave((t - 0.45) / 0.35) - suave((t - 2.5) / 0.4); r.visor.pinta(p.get("ojos", "normal"), abre=parpadeo(t), mira=(0.9 * k, 0.15 * k))
    T.anima = anima; T.vivo = vivo
    return T
