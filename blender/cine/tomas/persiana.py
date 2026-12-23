"""
Un local en la calle mojada, de noche. p.accion: "cierra" (baja la persiana y se apaga el aviso) | "abre" (sube y se enciende). p.ini y p.tarda: cuándo arranca y cuánto se demora la persiana. p.letrero: texto genérico
del aviso ("TIENDA", "MERCADO"…); nunca un logo.
"""
import bpy, math, random, os
from mathutils import Vector
import mat as M, base, sets, piezas as Z, gondola
from duelo import asfalto
from toma import Toma, suave, mix, pulso, lim
DUR = 5.0
LENTE = dict(resplandor=0.6, umbral=0.9, tam=0.65, dispersion=0.012, niebla=((0.016, 0.020, 0.030), 3.0, 16.0, 0.8))
def ladrillo():
    m, n, b, _ = M.nuevo("ladrillo"); P = n("ShaderNodeNewGeometry").outputs["Position"]; s = n("ShaderNodeSeparateXYZ", {"Vector": P}); v = n("ShaderNodeCombineXYZ", {"X": s.outputs[0], "Y": s.outputs[2]}).outputs[0]
    t = n("ShaderNodeTexBrick", {"Vector": v, "Scale": 1.0, "Mortar Size": 0.006, "Mortar Smooth": 0.3, "Brick Width": 0.23, "Row Height": 0.075, "Color1": (0.060, 0.022, 0.014), "Color2": (0.105, 0.040, 0.024), "Mortar": (0.045, 0.042, 0.040)}); su = n.rango(n.ruido(P, 1.6, 6, 0.65), 0.35, 0.75)
    n.pon(b, "Base Color", n.mezcla(n.m("MULTIPLY", su, 0.6), t.outputs["Color"], (0.012, 0.010, 0.010))); n.pon(b, "Roughness", 0.78); n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.7, "Distance": 0.006, "Height": n.m("ADD", n.m("SUBTRACT", 1.0, t.outputs["Fac"]), n.m("MULTIPLY", n.ruido(P, 60, 4), 0.5))}).outputs[0]); return m
def arma(p):
    T = Toma(); rn = random.Random(5); cie = p.get("accion", "cierra") == "cierra"; W, H, Z0 = 2.5, 2.35, 0.12; t0_, tm_ = float(p.get("ini", 0.5)), float(p.get("tarda", 2.7))
    sets.plano("calle", (0, -4, 0), (24, 16), asfalto()); la = ladrillo(); an = sets.caja("anden", (0, -0.75, 0.05), (12, 1.6, 0.10), sets.concreto("anden", (0.07, 0.07, 0.075), 0.30), 0.01)
    for s in (-1, 1): sets.caja("muro", (s * (W / 2 + 2.6), 0.15, 2.4), (5.2, 0.3, 4.8), la, 0)
    sets.caja("dintel", (0, 0.15, Z0 + H + 1.30), (W + 0.02, 0.3, 2.4), la, 0); ng = sets.acero_pintado("marco_p", (0.016, 0.017, 0.019), 0.36)
    j = Z.Junta(dict(n=ng, a=M.aluminio("al_p", "Z", (0.5, 0.5, 0.52), 0.3, 0.2))); [j.caja((s * (W / 2 - 0.03), 0.02, Z0 + H / 2), (0.08, 0.14, H), "n", 0.006) for s in (-1, 1)]; j.caja((0, -0.02, Z0 + H + 0.02), (W + 0.10, 0.34, 0.26), "n", 0.008); j.caja((0, 0.02, Z0 - 0.01), (W, 0.20, 0.03), "a", 0.003); j.objeto("marco")
    # adentro: tienda con luz cálida y estantes
    ca = M.simple("interior", (0.42, 0.36, 0.28), 0.7); sets.caja("fondo_t", (0, 3.0, 1.5), (4.2, 0.05, 3.2), ca, 0); [sets.caja("lado_t", (s * 1.9, 1.6, 1.5), (0.05, 3.0, 3.2), ca, 0) for s in (-1, 1)]; sets.caja("piso_t", (0, 1.6, Z0 - 0.02), (4.2, 3.0, 0.04), sets.concreto("loza_t", (0.20, 0.18, 0.15), 0.10), 0)
    P = gondola.productos()
    for s in (-1, 1):
        for q in range(4):
            z = Z0 + 0.25 + q * 0.42; sets.caja("tb", (s * 0.95, 2.55, z), (1.5, 0.36, 0.025), ng, 0.003); x = s * 0.95 - 0.70
            while x < s * 0.95 + 0.62:
                me, w, pr, h = P[rn.randrange(16)]; k = rn.randint(2, 4)
                for i in range(k): Z.copia("p", me, (x + w / 2 + i * (w + 0.004), 2.44, z + 0.013), (0, 0, rn.uniform(-.05, .05)))
                x += k * (w + 0.004) + 0.02
    li = M.luz("dentro", (0, 1.4, 2.35), (0, 1.4, 0), 95, (2.2, 1.4), M.temp(3100)); em = M.emisor("panel_t", M.temp(3300), 6.0); sets.caja("panel", (0, 1.6, 2.72), (1.8, 0.30, 0.03), em, 0.004); eme = em.node_tree.nodes["Emission"].inputs["Strength"]
    # persiana: lamas curvas que bajan
    lam = Z.Junta(dict(m=sets.acero_pintado("lama", (0.23, 0.24, 0.25), 0.40))); NL = 28; hl = H / NL
    for i in range(NL):
        z = i * hl; V = [(0.010 * math.sin(math.pi * k / 6), hl * k / 6) for k in range(7)]
        for (y0, z0), (y1, z1) in zip(V, V[1:]): lam.caja((0, -(y0 + y1) / 2, z + (z0 + z1) / 2), (W - 0.12, 0.003, hl / 6 + 0.0012), "m", 0, 1, (math.atan2(-(y1 - y0), z1 - z0) * -1.0, 0, 0))
    lam.caja((0, -0.004, -0.018), (W - 0.10, 0.030, 0.05), "m", 0.004); lam.caja((0, -0.030, -0.005), (0.16, 0.028, 0.012), "m", 0.003); per = lam.objeto("persiana", (0, 0.02, Z0)); T.mov.append(per)
    # aviso luminoso: tubo de neón con la forma de las letras
    fo = bpy.data.fonts.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "fuentes", "Anton-Regular.ttf")); cu = bpy.data.curves.new("neon", "FONT"); cu.body = str(p.get("letrero", "ABIERTO" if not cie else "ABIERTO")).upper(); cu.font = fo; cu.size = 0.56; cu.align_x = "CENTER"; cu.fill_mode = "NONE"; cu.bevel_depth = 0.0115; cu.bevel_resolution = 4; cu.space_character = 1.12; ne = bpy.data.objects.new("neon", cu); bpy.context.scene.collection.objects.link(ne); ne.rotation_euler = (math.pi / 2, 0, 0); bpy.context.view_layer.update(); k = min(1.0, 2.1 / ne.dimensions.x); ne.scale = (k, k, k); ne.location = (0, -0.16, Z0 + H + 0.42); cn = tuple(p.get("neon", (1.0, 0.10, 0.06))); mn = M.emisor("neon", cn, 22.0); cu.materials.append(mn); nn = mn.node_tree.nodes["Emission"].inputs["Strength"]
    sets.caja("base_n", (0, -0.03, Z0 + H + 0.62), (2.35, 0.05, 0.72), sets.acero_pintado("base_n", (0.008, 0.008, 0.009), 0.35), 0.01); ln = M.luz("neon_l", (0, -0.9, Z0 + H + 0.5), (0, 0, 1.4), 26, (2.0, 0.4), cn)
    M.luz("poste", (-3.4, -3.6, 4.2), (0, 0, 0.8), 210, (0.4, 0.4), (1.0, 0.66, 0.34)); M.luz("frio", (3.8, -2.6, 3.2), (0.4, 0, 1.0), 85, (0.5, 0.5), (0.35, 0.58, 1.0))
    bs = Z.Junta(dict(v=M.simple("bolsa", (0.010, 0.010, 0.011), 0.30, Coat_Weight=0.4), c=M.simple("carton", (0.24, 0.14, 0.07), 0.8))); bs.caja((1.75, -0.42, 0.26), (0.42, 0.34, 0.30), "c", 0.004, 2, (0, 0, 0.2)); bs.caja((1.68, -0.40, 0.53), (0.34, 0.28, 0.22), "c", 0.004, 2, (0, 0, -0.15)); bs.objeto("cajas")
    cam = base.camara((0, -5, 1.2), (0, 0, 1.4), 35, 2.8); mv = T.camara(cam, [(0, (-0.95, -5.3, 0.62), (0.04, 0, 1.72), (0, 0, 1.6), 33), (1, (-0.30, -4.75, 0.92), (0.0, 0, 1.70), (0, 0, 1.6), 34)], DUR, temblor=0.006); T.props += [(li.data, "energy"), (eme, "default_value"), (nn, "default_value"), (ln.data, "energy")]
    def anima(t):
        mv(t); k = lim((t - t0_) / tm_); k = k if cie else 1 - k; g = k + 0.006 * math.sin(t * 26) * (0 < k < 1); per.location.z = Z0 + 0.03 + (1 - g) * (H - 0.10)
        if cie: q = 1.0 if t < t0_ + tm_ + 0.15 else (1.0 if (int(t * 17) * 7919) % 5 > 2 and t < t0_ + tm_ + 0.75 else 0.0); lu = 1.0 if t < t0_ + tm_ - 0.1 else 0.0
        else: q = 0.0 if t < t0_ + 1.7 else (0.0 if (int(t * 17) * 7919) % 5 > 2 and t < t0_ + 2.4 else 1.0); lu = suave((t - t0_ + 0.3) / 0.4)
        nn.default_value = 22 * q + 0.05; ln.data.energy = 26 * q; li.data.energy = 95 * lu; eme.default_value = 6 * lu + 0.02
    T.anima = anima
    return T
