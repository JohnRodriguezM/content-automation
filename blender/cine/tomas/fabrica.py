"""
Línea de envasado: cientos de botellas corren por la banda entre máquinas de acero y vapor. p.color: color de la bebida; p.producto: índice de etiqueta genérica.
"""
import bpy, math, random
from mathutils import Vector
import mat as M, base, sets, piezas as Z, empaques as E
from toma import Toma, suave, mix, pulso, lim
DUR = 5.0
LENTE = dict(resplandor=0.5, umbral=0.95, tam=0.6, dispersion=0.012, niebla=((0.040, 0.050, 0.062), 1.4, 7.0, 0.85))
def arma(p):
    T = Toma(); rn = random.Random(3); ace = M.aluminio("inox", "Y", (0.66, 0.67, 0.69), 0.26, 0.45); ng = sets.acero_pintado("n", (0.022, 0.023, 0.026), 0.4); col = tuple(p.get("color", (0.30, 0.060, 0.004)))
    liq = M.simple("liquido", col, 0.03, 0.0, Transmission_Weight=0.72, IOR=1.34, Coat_Weight=1.0, Coat_Roughness=0.02); vid = M.simple("vid_b", (0.80, 0.92, 0.90), 0.02, 0.0, Transmission_Weight=0.95, IOR=1.45); tap = M.simple("tapa", tuple(p.get("tapa", (0.55, 0.02, 0.02))), 0.30, Coat_Weight=0.6)
    r, h = 0.031, 0.235; j = Z.Junta(dict(l=liq, v=vid, t=tap, e=E.material())); j.torno((0, 0, 0), [(0.0, 0.004), (r * .80, 0), (r * .98, .006), (r, .020), (r * .97, h * .30), (r * .93, h * .42), (r, h * .54), (r, h * .62), (r * .80, h * .73), (r * .50, h * .82), (0, h * .825)], "l", 40); j.torno((0, 0, 0), [(r * .50, h * .822), (r * .43, h * .88), (r * .42, h * .95), (0, h * .95)], "v", 40); j.torno((0, 0, 0), [(r * .49, h * .945), (r * .50, h * .95), (r * .50, h * 1.0), (r * .46, h * 1.012), (0, h * 1.012)], "t", 40); j.foto((0, 0, h * .455), (r * 2 * 3.02, h * .20), "e", E.uv(int(p.get("producto", 14)), corte=0.42), None, r * 1.006, 40); bo = j.malla("botella")
    ZB = 0.92; NC = 4; PAS = 0.069; bot = []
    for c in range(NC):
        for k in range(74): o = Z.copia("b", bo, (0, 0, ZB), (0, 0, rn.uniform(-.5, .5))); bot.append((o, c, k, rn.gauss(0, .0016), rn.gauss(0, .0022)))
    T.mov += [b[0] for b in bot]
    # banda de eslabones, guías y estructura
    b = Z.Junta(dict(a=ace, n=ng, g=M.simple("guia", (0.60, 0.62, 0.60), 0.4))); AN = NC * PAS; b.caja((0, 1.6, ZB - 0.030), (AN + 0.03, 6.4, 0.030), "n", 0.003); [b.caja((s * (AN / 2 + 0.030), 1.6, ZB - 0.035), (0.020, 6.4, 0.11), "a", 0.003) for s in (-1, 1)]; [b.barra((s * (AN / 2 + 0.010), -1.6, ZB + z), (s * (AN / 2 + 0.010), 4.8, ZB + z), 0.0060, "a", 14) for s in (-1, 1) for z in (0.055, 0.135)]
    for k in range(11):
        for s in (-1, 1): b.barra((s * (AN / 2 + 0.030), -1.2 + k * 0.55, ZB - 0.02), (s * (AN / 2 + 0.030), -1.2 + k * 0.55, ZB + 0.16), 0.0070, "a", 14); b.barra((s * (AN / 2 + 0.030), -1.2 + k * 0.55, ZB + 0.055), (s * (AN / 2 + 0.010), -1.2 + k * 0.55, ZB + 0.055), 0.0050, "a", 10); b.barra((s * (AN / 2 + 0.030), -1.2 + k * 0.55, ZB + 0.135), (s * (AN / 2 + 0.010), -1.2 + k * 0.55, ZB + 0.135), 0.0050, "a", 10); b.caja((s * (AN / 2 + 0.02), -1.2 + k * 0.55, 0.44), (0.05, 0.05, 0.88), "a", 0.004)
    # llenadora: cabezal con boquillas
    for y in (1.15, 1.70, 2.25): b.caja((0, y, ZB + 0.47), (0.62, 0.30, 0.20), "a", 0.012, 3); b.caja((0, y, ZB + 0.60), (0.40, 0.22, 0.08), "n", 0.006); [b.cil((s * 0.34, y, ZB + 0.62), 0.045, 0.72, "a", "Z", 36, 0.003) for s in (-1, 1)]; [b.cil(((c - (NC - 1) / 2) * PAS, y - 0.10 + q * 0.067, ZB + 0.325), 0.0085, 0.11, "a", "Z", 20, 0.001) for c in range(NC) for q in range(4)]
    b.objeto("linea")
    es = Z.Junta(dict(n=M.simple("eslabon", (0.10, 0.105, 0.11), 0.36, 0.7))); [es.caja((0, -1.5 + k * 0.030, ZB - 0.0075), (AN + 0.004, 0.0265, 0.013), "n", 0.0015) for k in range(212)]; esl = es.objeto("eslabones"); T.mov.append(esl)
    # tanques y tuberías al fondo
    f = Z.Junta(dict(a=ace, n=ng))
    for x, y, q in ((-1.55, 2.6, .52), (-1.60, 4.0, .56), (1.55, 2.0, .50), (1.62, 3.5, .56), (0.2, 6.2, .60), (-1.0, 6.0, .5)): f.torno((x, y, 0.35), [(0, 0), (q * .7, .05), (q, .22), (q, 2.0), (q * .75, 2.2), (0.10, 2.32), (0.10, 2.5), (0, 2.5)], "a", 64); [f.torno((x, y, z), [(q * 1.004, 0), (q * 1.02, .008), (q * 1.02, .03), (q * 1.004, .038)], "a", 64) for z in (0.95, 1.65)]
    for z, x in ((2.55, -0.9), (2.70, 0.9), (2.62, -0.2)): f.barra((x, -1.5, z), (x, 7, z), 0.040, "a", 24); [f.torno((x, 0, 0), [(0, 0)] * 2, "a", 3) for _ in range(0)]
    f.objeto("tanques"); sets.plano("piso", (0, 3, 0), (12, 16), sets.concreto("piso", (0.06, 0.065, 0.07), 0.06)); sets.plano("pared", (0, 8.6, 2.5), (14, 6), sets.acero_pintado("pared", (0.05, 0.055, 0.06), 0.5), (math.pi / 2, 0, 0))
    for k in range(5): sets.caja("lin", (0.0, 0.2 + k * 1.7, 3.1), (1.5, 0.10, 0.04), M.emisor(f"lin{k}", (0.86, 0.94, 1.0), 9.0), 0.004)
    M.luz("contra", (0.2, 5.0, 2.2), (0, 0.4, ZB + .1), 130, (1.6, 0.8), (0.70, 0.86, 1.0)); M.luz("calida", (-1.3, 0.2, 1.7), (0, 0.4, ZB + .1), 26, (0.3, 0.8), (1.0, 0.62, 0.30)); M.luz("clave", (1.0, -1.1, 1.9), (0, 0.4, ZB + .1), 24, (0.4, 0.6), (0.95, 0.97, 1.0))
    cam = base.camara((0, -1, 1.2), (0, 1, 1), 40, 2.4); mv = T.camara(cam, [(0, (0.52, -0.72, ZB + 0.16), (0.0, 0.85, ZB + 0.135), (0.04, 0.22, ZB + 0.12), 38), (1, (0.30, -0.62, ZB + 0.30), (0.0, 1.05, ZB + 0.130), (0.02, 0.42, ZB + 0.12), 38)], DUR, temblor=0.0016); VEL = 0.62
    def anima(t):
        mv(t); d = VEL * t; esl.location.y = -((d) % 0.030)
        for o, c, k, dx, dy in bot: y = ((k * PAS * 1.02 + (c % 2) * PAS * 0.5 - d + 1.0) % (74 * PAS * 1.02)) - 1.0; o.location = ((c - (NC - 1) / 2) * PAS + dx + 0.0010 * math.sin(t * 9 + k), y + dy, ZB + 0.0004 * abs(math.sin(t * 23 + k)))
    T.anima = anima
    return T
