"""
"ChatGPT toma agua": el robot se toma un vaso con pitillo, mira a la cámara y el nivel baja. p.color del robot; p.liquido [r,g,b]; p.desde y p.hasta = nivel del vaso al empezar y al terminar (0 a 1);
p.mira = segundo en que levanta los ojos hacia la cámara.
"""
import bpy, math, random
from mathutils import Vector
import mat as M, base, sets, arma as A, piezas as Z
from liquido import bebida, vidrio, esfera, tarjeta_luz
from robot_retrato import COL, parpadeo
from toma import Toma, suave, mix, pulso, lim
DUR = 4.0
def arma(p):
    T = Toma(); rn = random.Random(3); c = bpy.context.scene.cycles; c.transmission_bounces, c.max_bounces, c.transparent_max_bounces = 12, 14, 12; sets.taller(); r = A.Robot("a", COL[p.get("color", "cian")], cal=1.0, piernas=False); tm = float(p.get("mira", 1.2)); n0, n1 = float(p.get("desde", 0.92)), float(p.get("hasta", 0.30))
    M.luz("clave", (-0.75, -1.15, 1.45), (0, 0, 0.58), 17, (0.5, 0.9), M.temp(3900)); M.luz("contra1", (0.75, 0.70, 1.05), (0, 0, 0.55), 24, (0.18, 1.3), (0.30, 0.62, 1.0)); M.luz("contra2", (-0.85, 0.75, 0.9), (0, 0, 0.5), 9, (0.15, 1.2), (1.0, 0.42, 0.20)); M.luz("tira", (-0.55, -1.5, 1.25), (0, 0, 0.6), 5.0, (0.10, 1.1), (0.85, 0.93, 1.0))
    # mesa y vaso
    md, k, b, _ = M.nuevo("mesa_r"); q = k("ShaderNodeNewGeometry").outputs["Position"]; v = k("ShaderNodeTexNoise", {"Vector": k("ShaderNodeMapping", {"Vector": q, "Scale": (60, 5, 5)}).outputs[0], "Scale": 1.0, "Detail": 7.0, "Roughness": 0.65, "Distortion": 0.6}).outputs[0]; k.pon(b, "Base Color", k.mezcla(k.rango(v, 0.3, 0.72), (0.020, 0.010, 0.006), (0.090, 0.040, 0.019))); k.pon(b, "Roughness", 0.24); k.pon(b, "Coat Weight", 0.5); k.pon(b, "Coat Roughness", 0.06); ZM = 0.352; sets.caja("mesa", (0, -0.43, ZM - 0.020), (1.5, 0.52, 0.040), md, 0.006)
    x0, y0 = 0.018, -0.275; R, H, G, B = 0.0375, 0.138, 0.0022, 0.012; gl = vidrio(); g = Z.Junta(dict(g=gl)); g.torno((x0, y0, ZM), [(0, 0.0006), (R * .80, 0.0), (R * .97, 0.0010), (R, 0.0040), (R, H - 0.001), (R - G * .5, H), (R - G, H - 0.001), (R - G, B + 0.004), (R * .86, B), (0, B)], "g", 88); g.objeto("vaso")
    li, ond = bebida("agua", tuple(p.get("liquido", (0.80, 0.93, 1.0))), 0.85, 0.30); Ri = R - G + 0.00025; j = Z.Junta(dict(l=li)); j.torno((0, 0, 0), [(0, 0.0), (Ri * .85, 0.0), (Ri, 0.035), (Ri, 0.985), (Ri * .985, 1.0), (Ri * .55, 0.988), (0, 0.984)], "l", 88); L = j.objeto("agua", (x0, y0, ZM + B - 0.0002)); T.mov.append(L); T.props.append((ond, "default_value"))
    # pitillo de acero con codo: del fondo del vaso a la boca del robot
    ac = M.aluminio("pitillo", "Z", (0.80, 0.81, 0.83), 0.12, 0.3); pi = Z.Junta(dict(a=ac)); boca = Vector((0.0, -0.1465, 0.541)); pts = [Vector((x0 + 0.016, y0 + 0.012, ZM + B + 0.004)), Vector((x0 - 0.010, y0 - 0.004, ZM + H + 0.022))]; co = pts[-1]; [pts.append(co.lerp(boca, u) + Vector((0, -0.012 * math.sin(math.pi * u), 0.010 * math.sin(math.pi * u)))) for u in (0.12, 0.25, 0.4, 0.55, 0.7, 0.85, 1.0)]; pi.curva([tuple(q_) for q_ in pts], 0.0034, "a", 20); [pi.cil(tuple(co + (boca - co) * u), 0.0043, 0.0016, "a", "Z", 20, 0.0004) for u in (0.02, 0.06, 0.10)]; pi.objeto("pitillo")
    bu = esfera(0.0013, vidrio("burbuja", (1, 1, 1), 0.0, 1.12), 2); bs = []
    for i in range(70): a = rn.uniform(0, 6.283); d = Ri * math.sqrt(rn.random()) * 0.92; o = Z.copia("burb", bu, (0, 0, -1)); s = rn.uniform(0.35, 1.2); o.scale = (s,) * 3; bs.append((o, d * math.cos(a), d * math.sin(a), rn.random(), rn.uniform(0.05, 0.12))); T.mov.append(o)
    go = esfera(0.0011, vidrio("sudor", (1, 1, 1), 0.0, 1.33), 2)
    for _ in range(260): a = rn.uniform(0, 6.283); z = 0.006 + 0.110 * rn.random() ** 1.1; s = 0.30 + 1.3 * rn.random() ** 3; o = Z.copia("sudor", go, (x0 + (R + 0.0002) * math.cos(a), y0 + (R + 0.0002) * math.sin(a), ZM + z)); o.scale = (s, s, s * 1.2)
    tarjeta_luz("tarjeta", (x0 + 0.004, y0 + 0.075, ZM + 0.075), (0.080, 0.135), (0.55, 0.80, 1.0), 1.5); tarjeta_luz("lado", (x0 - 0.30, y0 - 0.02, ZM + 0.10), (0.05, 0.30), (1.0, 0.92, 0.82), 8.0, (math.pi / 2, 0, math.pi / 2))
    cam = base.camara((0.2, -1.3, 0.6), (0, 0, 0.515), 60, 2.4); mv = T.camara(cam, [(0, (0.20, -1.36, 0.565), (0.0, -0.10, 0.560), (0, -0.17, 0.55), 58), (1, (0.02, -1.14, 0.590), (0.0, -0.10, 0.565), (0, -0.17, 0.55), 58)], DUR, temblor=0.0016); T.mov += r.huesos(); M.excluye([bpy.data.objects[k_] for k_ in ("clave", "tira")], [o for o in r.ob if "visor" in o.name])
    def anima(t):
        mv(t); n = pulso(t, 1.0, 3); u = suave((t - tm) / 0.35); tr = 0.5 + 0.5 * math.sin(t * 7.0); r.cara(0.004 * n[0], 0.13 - 0.05 * u + 0.004 * tr, 0.02 * u + 0.004 * n[2]); r.torso.rotation_euler = (n[1] * 0.004, 0, 0); r.torso.location.z = 0.325; r.brazo(1, 0.35 + n[0] * 0.02, 0.10, 0.9); r.brazo(-1, 0.15 + n[2] * 0.02, 0.10, 0.5)
        k = lim((t - 0.10) / max(0.5, DUR - 0.35)); h = (H - B - 0.006) * mix(n0, n1, k + 0.012 * math.sin(t * 7.0) * (0 < k < 1)); L.scale = (1, 1, h); ond.default_value = t * 2.4
        for o, x, y, f, vel in bs: z = ((f * h + vel * t) % max(h, 0.01)); o.location = (x0 + x + 0.0006 * math.sin(t * 9 + f * 9), y0 + y, ZM + B + z)
    def vivo(t): u = suave((t - tm) / 0.18); r.visor.pinta("feliz" if t > DUR - 0.75 else "normal", abre=parpadeo(t, (tm - 0.04, tm + 1.4)), mira=(0.05, -0.85 * (1 - u)))
    T.anima = anima; T.vivo = vivo; return T
