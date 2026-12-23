"""
Una sala enorme de agentes: filas y filas de robots trabajando en sus puestos. p: luz ("fria" | "roja"), camara ("grua" | "fila").
"""
import bpy, math, random
from mathutils import Vector
import mat as M, base, sets, arma as A, piezas as Z
from toma import Toma, suave, mix, pulso, lim
from robot_retrato import COL, parpadeo
DUR = 5.0
def lente_(c): return dict(resplandor=0.5, umbral=0.9, tam=0.6, dispersion=0.012, niebla=(c, 2.5, 13.0, 0.92))
def arma(p):
    T = Toma(); rn = random.Random(21); ro = p.get("luz") == "roja"; T.lente = lente_((0.085, 0.012, 0.010) if ro else (0.026, 0.044, 0.072)); esc = bpy.context.scene
    sets.plano("piso", (0, 6, 0), (30, 34), sets.concreto("c", (0.022, 0.022, 0.025), 0.12)); ng = sets.acero_pintado("n", (0.016, 0.016, 0.018), 0.38)
    tonos = [(0.10, 0.45, 1.0), (0.08, 0.85, 0.40), (0.25, 0.65, 1.0), (1.0, 0.45, 0.10)] if not ro else [(1.0, 0.06, 0.03), (1.0, 0.16, 0.05), (1.0, 0.05, 0.05), (1.0, 0.30, 0.08)]
    # cuatro puestos distintos que se repiten como copias
    maestros = []; colores = ["cian", "oro", "coral", "blanco", "verde", "violeta", "rosa"]; robs = []
    for k in range(6):
        c = bpy.data.collections.new(f"puesto{k}"); antes = set(esc.collection.objects); col = tonos[k % 4]
        j = Z.Junta(dict(m=ng, t=sets.acero_pintado(f"t{k}", (0.050, 0.047, 0.045), 0.36), p=M.simple(f"p{k}", (0.016, 0.016, 0.018), 0.42), s=M.emisor(f"s{k}", col, 2.6), k=M.simple(f"k{k}", (0.03, 0.03, 0.033), 0.5)))
        j.caja((0, -0.31, 0.330), (0.74, 0.40, 0.022), "t", 0.003); [j.caja((s * 0.34, -0.31, 0.16), (0.030, 0.36, 0.32), "m", 0.003) for s in (-1, 1)]; j.caja((0, -0.40, 0.520), (0.40, 0.022, 0.250), "p", 0.005); j.caja((0, -0.3875, 0.520), (0.382, 0.002, 0.232), "s", 0); j.caja((0, -0.42, 0.37), (0.04, 0.02, 0.10), "m", 0.003); j.caja((0, -0.41, 0.346), (0.18, 0.12, 0.008), "m", 0.003); j.caja((0, -0.235, 0.346), (0.30, 0.10, 0.010), "k", 0.003); j.cil((0, 0.05, 0.10), 0.11, 0.19, "m", "Z", 36, 0.008)
        j.objeto(f"mesa{k}"); r = A.Robot(f"m{k}", COL[colores[k]], cal=1.8, piernas=True, pos=(0, 0.045, 0.02)); robs.append((r, rn.uniform(0, 9), col)); T.mov += r.huesos()
        for o in set(esc.collection.objects) - antes: c.objects.link(o); esc.collection.objects.unlink(o)
        maestros.append(c)
    for f in range(13):
        for i in range(-5, 6):
            if f == 0 and abs(i) > 3: continue
            e = bpy.data.objects.new("pc", None); e.instance_type = "COLLECTION"; e.instance_collection = maestros[rn.randrange(6)]; e.location = (i * 0.98 + (0.49 if f % 2 else 0), f * 1.05, 0); e.rotation_euler = (0, 0, rn.uniform(-.03, .03)); esc.collection.objects.link(e)
    # lámparas colgantes
    l = Z.Junta(dict(n=ng, e=M.emisor("lam", (1.0, 0.16, 0.10) if ro else M.temp(4300), 7.0))); l.caja((0, 0, 0), (0.90, 0.060, 0.030), "n", 0.004); l.caja((0, 0, -0.0165), (0.86, 0.040, 0.004), "e", 0); ml = l.malla("lampara")
    for f in range(0, 13, 1):
        for i in range(-3, 4): Z.copia("lam", ml, (i * 1.6, f * 1.05 + 0.45, 1.95))
    M.luz("contra", (0, 8, 3.5), (0, 0, 0.5), 160, (6, 1), (1.0, 0.10, 0.06) if ro else (0.35, 0.60, 1.0)); M.luz("clave", (-1.6, -2.0, 2.2), (0, 0.5, 0.5), 26, (1.0, 1.0), (1.0, 0.3, 0.2) if ro else M.temp(4600))
    if p.get("camara") == "fila": ruta = [(0, (-1.25, -1.15, 0.82), (0.25, 1.1, 0.50), (-0.1, 0.0, 0.6), 34), (1, (-0.35, -1.20, 0.80), (0.65, 1.2, 0.50), (0.5, 0.0, 0.6), 34)]; fs = 1.8
    else: ruta = [(0, (0.0, -1.35, 0.72), (0.0, 1.4, 0.52), (0, 0.0, 0.62), 28), (0.35, (0.02, -1.60, 1.05), (0.0, 1.8, 0.45), (0, 0.6, 0.6), 27), (1, (0.05, -2.05, 2.15), (0.0, 3.6, 0.10), (0, 2.6, 0.5), 25)]; fs = 2.0
    cam = base.camara((0, -2, 1), (0, 2, 0.5), 28, fs); mv = T.camara(cam, ruta, DUR, temblor=0.004)
    def anima(t):
        mv(t)
        for k, (r, fa, c) in enumerate(robs):
            q = t + fa; n = pulso(q, 1.0, k); r.cara(0.10 * math.sin(q * 0.8) + n[0] * 0.02, 0.10 + 0.04 * math.sin(q * 1.3), 0.02 * n[1]); r.torso.rotation_euler = (0.06 + 0.01 * math.sin(q * 2), 0, 0.03 * math.sin(q * 0.7))
            for s in (1, -1): r.brazo(s, 0.62 + 0.03 * math.sin(q * 13 + s), 0.04, 0.98 + 0.05 * math.sin(q * 15 + s * 2), 0.0, (0.25 + 0.10 * math.sin(q * 17 + s), 0, 0)); r.cierra(s, 0.40 + 0.12 * math.sin(q * 16 + s * 1.3))
    def vivo(t):
        for k, (r, fa, c) in enumerate(robs): r.visor.pinta("alerta" if ro else ("feliz" if k == 2 else "normal"), color=(1.0, 0.07, 0.04) if ro else (0.16, 0.80, 1.0), abre=parpadeo((t + fa) % 4.0, (1.0, 2.9)), mira=(0.5 * math.sin((t + fa) * 1.7), -0.5))
    T.anima = anima; T.vivo = vivo
    return T
