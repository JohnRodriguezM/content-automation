"""
Entrenamiento: el robot lee sin parar. Miles de palabras y números corren frente a él y se reflejan en su visor.
p: color, tono (azul | verde | rojo | oro), palabras (lista opcional).
"""
import bpy, math, random, numpy as np
from PIL import Image, ImageDraw
import mat as M, base, sets, arma as A, placa
from toma import Toma, suave, mix, pulso, lim
from robot_retrato import COL, parpadeo
from pantallas import TONO
DUR = 5.0
LENTE = dict(resplandor=0.5, umbral=0.9, tam=0.6, dispersion=0.012)
PAL = "el la de que y en un una por con para como más pero sus le ya o este sí porque esta entre cuando muy sin sobre también me hasta hay donde quien desde todo nos durante todos uno les ni contra otros ese eso ante ellos e esto antes algunos qué unos yo otro otras otra él tanto esa estos mucho quienes nada muchos cual poco ella estar estas algo nosotros mi modelo datos token peso capa error gradiente clase vector fuente texto imagen código pregunta respuesta humano máquina".split()
def texto(nombre, N=2048, seed=1, alto=30, extra=None):
    rn = random.Random(seed); im = Image.new("L", (N, N), 0); d = ImageDraw.Draw(im); fo = placa.fuente(alto, "mono"); fo2 = placa.fuente(int(alto * 0.8), "mono"); y = 0; W = (extra or []) + PAL
    while y < N:
        x = -rn.randint(0, 60)
        while x < N:
            t = rn.choice(W) if rn.random() < 0.62 else (f"{rn.uniform(-1, 1):.3f}" if rn.random() < 0.7 else str(rn.randint(100, 99999))); v = rn.choice([40, 70, 110, 110, 160, 255]); f = fo if rn.random() < 0.7 else fo2
            d.text((x, y), t, font=f, fill=v); x += d.textlength(t, font=f) + alto * 0.7
        y += int(alto * 1.32)
    a = np.ones((N, N, 4), np.float32); g = np.flipud(np.asarray(im, np.float32) / 255); a[..., :3] = g[..., None]; i = bpy.data.images.new(nombre, N, N); i.colorspace_settings.name = "Non-Color"; i.pixels.foreach_set(a.ravel()); i.update(); i.pack()
    return i
def cortina(nombre, im, col, fz, rep, vel, T):
    m = bpy.data.materials.new(nombre); m.node_tree.nodes.clear(); n = M.Nodos(m.node_tree); v = n("ShaderNodeValue"); uv = n("ShaderNodeSeparateXYZ", {"Vector": n("ShaderNodeTexCoord").outputs["UV"]})
    # cada columna corre a su velocidad
    c = n.m("FLOOR", n.m("MULTIPLY", uv.outputs[0], 7.0)); w = n("ShaderNodeTexWhiteNoise", {"W": c}, noise_dimensions="1D").outputs["Value"]; y = n.m("ADD", n.m("MULTIPLY", uv.outputs[1], rep[1]), n.m("MULTIPLY", v.outputs[0], n.m("MULTIPLY_ADD", w, vel, vel * 0.5)))
    t = n("ShaderNodeTexImage", {"Vector": n("ShaderNodeCombineXYZ", {"X": n.m("ADD", n.m("MULTIPLY", uv.outputs[0], rep[0]), n.m("MULTIPLY", w, 3.0)), "Y": y}).outputs[0]}, image=im, extension="REPEAT")
    e = n("ShaderNodeEmission", {"Color": col, "Strength": n.m("MULTIPLY", n("ShaderNodeSeparateColor", {"Color": t.outputs[0]}).outputs[0], fz)}); tr = n("ShaderNodeBsdfTransparent"); s = n("ShaderNodeAddShader", {0: e, 1: tr}); n("ShaderNodeOutputMaterial", {"Surface": s}); T.props.append((v.outputs[0], "default_value"))
    return m, v.outputs[0]
def arma(p):
    T = Toma(); col = TONO[p.get("tono", "azul")]; im = texto("tx", extra=p.get("palabras")); rel = []
    m1, a = cortina("frente", im, col, 9.0, (0.30, 0.34), 0.045, T); m2, b = cortina("atras", im, tuple(mix(x, 1, 0.15) for x in col), 2.4, (0.26, 0.52), 0.05, T); rel = [a, b]
    sets.plano("muro", (0.1, -1.75, 0.75), (2.4, 2.2), m1, (math.radians(90), 0, 0)); bpy.data.objects["muro"].visible_camera = False
    for x, y, g in ((-0.62, 0.55, 0.5), (0.58, 0.62, -0.5), (-0.10, 1.25, 0.0)): sets.plano("cort", (x, y, 0.65), (0.95, 1.9), m2, (math.radians(90), 0, g))
    sets.plano("fondo", (0, 2.6, 1), (8, 5), M.simple("negro", (0.006, 0.006, 0.008), 0.6), (math.pi / 2, 0, 0))
    r = A.Robot("a", COL[p.get("color", "blanco")], cal=1.0, piernas=False); T.mov += r.huesos()
    M.luz("contra1", (0.65, 0.60, 0.95), (0, 0, 0.58), 15, (0.14, 1.1), tuple(col)); M.luz("contra2", (-0.70, 0.55, 0.85), (0, 0, 0.55), 10, (0.14, 1.1), (1.0, 0.48, 0.20)); M.luz("clave", (-0.6, -0.9, 1.3), (0, 0, 0.6), 5, (0.4, 0.4), (0.75, 0.86, 1.0)); M.excluye([bpy.data.objects["clave"]], [o for o in r.ob if "visor" in o.name])
    cam = base.camara((0.3, -1, 0.6), (0, 0, 0.6), 80, 3.2); mv = T.camara(cam, [(0, (0.46, -1.10, 0.555), (0.004, 0, 0.592), (0, -0.10, 0.61), 74), (1, (0.30, -0.90, 0.610), (0.004, 0, 0.600), (0, -0.10, 0.61), 80)], DUR, temblor=0.0011)
    def anima(t):
        mv(t); n = pulso(t, 1.0, 7)
        for x in rel: x.default_value = t
        r.cara(0.20 + 0.05 * math.sin(t * 1.3) + n[0] * 0.01, -0.02 + 0.03 * math.sin(t * 0.9), 0.03 + n[1] * 0.01)
    def vivo(t):
        f = int(t * 7.5); q = random.Random(f); r.visor.pinta("normal", color=tuple(mix(x, 1, 0.1) for x in col), abre=parpadeo(t, (1.9, 4.0)) * 0.88, mira=((f % 5 - 2) / 2.4, q.uniform(-0.25, 0.35)), nivel=0.9)
    T.anima = anima; T.vivo = vivo
    return T
