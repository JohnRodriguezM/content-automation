"""
La superficie del mar. objeto "bote": noche, el bote de un pescador con su farol y una estrella grande (de ahí salió el nombre de El Niño).
objeto "boya": atardecer, una de las boyas amarillas que miden qué tan caliente está el Pacífico. 1 unidad = 1 m.
p: objeto; prende = segundo en que se enciende la luz de la boya; estrella = [x, z] de la estrella (con 46 m de fondo).
"""
import bpy, math, random, numpy as np
from mathutils import Vector
import mat as M, base, sets, piezas as Z, bote as Bo
from toma import Toma, suave, mix, lim, pulso
DUR = 5.0
def agua(noche, altura, viento, seed=3):
    bpy.ops.mesh.primitive_plane_add(size=1); o = bpy.context.active_object; o.name = "agua"; m = o.modifiers.new("olas", "OCEAN"); m.geometry_mode = "GENERATE"; m.repeat_x = m.repeat_y = 5; m.resolution = m.viewport_resolution = 13; m.spatial_size = 34; m.wave_scale = altura; m.choppiness = 0.9; m.wind_velocity = viento; m.wave_scale_min = 0.01; m.wave_alignment = 0.35; m.random_seed = seed; o.location = (-68, -20, 0)
    mt, n, b, _ = M.nuevo("mar"); P = n("ShaderNodeNewGeometry").outputs["Position"]; t = n("ShaderNodeValue"); r = n.v("ADD", P, n("ShaderNodeCombineXYZ", {"X": n.m("MULTIPLY", t.outputs[0], 0.25), "Y": n.m("MULTIPLY", t.outputs[0], 0.12), "Z": n.m("MULTIPLY", t.outputs[0], 0.35)}).outputs[0]); z = n("ShaderNodeSeparateXYZ", {"Vector": P}).outputs[2]
    n.pon(b, "Base Color", (0.0016, 0.0065, 0.0125) if noche else n.mezcla(n.rango(z, -0.35, 0.45), (0.010, 0.030, 0.038), (0.150, 0.070, 0.030))); n.pon(b, "Roughness", 0.055 if noche else 0.085); n.pon(b, "IOR", 1.33); n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.42, "Distance": 0.045, "Height": n.m("ADD", n.ruido(r, 2.6, 5, 0.62, 0.4), n.m("MULTIPLY", n.ruido(r, 13, 3, 0.55), 0.22))}).outputs[0]); o.data.materials.append(mt); return o, m, t.outputs[0]
class Flota:
    """Lee la ola en cada segundo (con un gemelo chico del mar) para que lo que flota suba, baje y se incline con ella."""
    def __init__(s, o, m, r=1.0):
        d = bpy.context.evaluated_depsgraph_get(); q = o.evaluated_get(d).to_mesh(); x = np.empty(len(q.vertices) * 3, np.float32); q.vertices.foreach_get("co", x); x = x.reshape(-1, 3); ini = Vector(o.location) + Vector((float(x[:, 0].min()), float(x[:, 1].min()), 0)); L = m.spatial_size
        s.o = bpy.data.objects.new("gemelo", o.data.copy()); bpy.context.scene.collection.objects.link(s.o); s.o.hide_render = True; s.m = s.o.modifiers.new("olas", "OCEAN"); s.r = r
        for k in ("geometry_mode", "resolution", "viewport_resolution", "spatial_size", "wave_scale", "choppiness", "wind_velocity", "wave_scale_min", "wave_alignment", "random_seed"): setattr(s.m, k, getattr(m, k))
        s.m.repeat_x = s.m.repeat_y = 1; s.o.location = Vector(o.location) + Vector((L * math.floor(-ini.x / L), L * math.floor(-ini.y / L), 0))
    def en(s, t, pts):
        """Altura media del agua alrededor de cada punto (x, y)."""
        s.m.time = t; bpy.context.view_layer.update(); q = s.o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); x = np.empty(len(q.vertices) * 3, np.float32); q.vertices.foreach_get("co", x); x = x.reshape(-1, 3) + np.array(s.o.location, np.float32); out = []
        for px, py in pts: d = np.hypot(x[:, 0] - px, x[:, 1] - py); c = d < s.r; out.append(float(x[c, 2].mean()) if c.any() else 0.0)
        return out
def farol(raiz, loc):
    j = Z.Junta(dict(h=M.simple("hierro", (0.030, 0.026, 0.022), 0.55, 0.9), v=M.emisor("llama", (1.0, 0.46, 0.13), 26.0, lampara=False))); x, y, z = loc
    j.barra((x, y, 0.10), (x, y, z + 0.32), 0.017, "h", 10); j.curva([(x, y, z + 0.32), (x - 0.10, y, z + 0.36), (x - 0.20, y, z + 0.31)], 0.011, "h", 8); c = (x - 0.20, y, z + 0.15)
    j.torno(c, [(0.055, -0.095), (0.062, -0.080), (0.040, -0.074)], "h", 20); j.torno(c, [(0.040, 0.070), (0.066, 0.078), (0.030, 0.118), (0.008, 0.130)], "h", 20); j.torno(c, [(0.030, -0.070), (0.043, -0.02), (0.040, 0.04), (0.028, 0.068)], "v", 20); [j.barra((c[0] + 0.052 * math.cos(a), c[1] + 0.052 * math.sin(a), c[2] - 0.085), (c[0] + 0.052 * math.cos(a), c[1] + 0.052 * math.sin(a), c[2] + 0.080), 0.0035, "h", 6) for a in (0.4, 1.97, 3.54, 5.11)]
    o = j.objeto("farol"); o.parent = raiz; l = M.luz("llama", c, (c[0], c[1], 0), 230, (0.05, 0.05), (1.0, 0.50, 0.17), tipo="POINT"); l.parent = raiz; return l
def carga(raiz):
    """Canastos, un rollo de cuerda, la red y los remos."""
    md = Bo.madera("remo", 0.3); cu = M.simple("cuerda", (0.36, 0.27, 0.16), 0.9); mi, ni, bi, _ = M.nuevo("mimbre"); P = ni("ShaderNodeTexCoord").outputs["Object"]; w = ni.m("MULTIPLY", ni.m("SINE", ni.m("MULTIPLY", ni("ShaderNodeSeparateXYZ", {"Vector": P}).outputs[2], 210)), 0.5); ni.pon(bi, "Base Color", (0.30, 0.185, 0.085)); ni.pon(bi, "Roughness", 0.8); ni.pon(bi, "Normal", ni("ShaderNodeBump", {"Strength": 0.8, "Distance": 0.008, "Height": w}).outputs[0])
    re_, nr, br, _ = M.nuevo("red"); Q = nr("ShaderNodeTexCoord").outputs["Object"]; v = nr("ShaderNodeTexVoronoi", {"Vector": Q, "Scale": 26.0}, feature="DISTANCE_TO_EDGE").outputs["Distance"]; hi = nr.rango(v, 0.10, 0.03); nr.pon(br, "Base Color", nr.mezcla(hi, (0.010, 0.022, 0.018), (0.110, 0.200, 0.160))); nr.pon(br, "Roughness", 0.85); nr.pon(br, "Normal", nr("ShaderNodeBump", {"Strength": 1.0, "Distance": 0.012, "Height": hi}).outputs[0])
    j = Z.Junta(dict(m=md, c=cu, w=mi)); [j.torno((x, y, 0.13), [(0.10, 0.0), (0.145, 0.10), (0.165, 0.21), (0.172, 0.235), (0.158, 0.235), (0.135, 0.10), (0.09, 0.02), (0.0001, 0.02)], "w", 32, e) for x, y, e in ((0.35, 0.10, 1.0), (0.62, -0.12, 0.85))]
    j.curva([((0.16 + 0.004 * k) * math.cos(k * 0.5) - 1.42, (0.13 + 0.003 * k) * math.sin(k * 0.5), 0.22 + 0.0022 * k) for k in range(60)], 0.013, "c", 6); j.barra((-1.35, 0.30, 0.50), (1.30, 0.36, 0.47), 0.019, "m", 10); j.barra((-1.25, -0.34, 0.50), (1.35, -0.30, 0.48), 0.019, "m", 10); j.caja((1.50, 0.365, 0.47), (0.46, 0.13, 0.016), "m", 0.006); j.objeto("carga").parent = raiz
    import bmesh
    from mathutils import noise
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1.0)
    for q in bm.verts: c = q.co.normalized(); k = 1 + 0.35 * noise.noise(c * 2.2) + 0.16 * noise.noise(c * 6.5); q.co = Vector((c.x * k * 0.52, c.y * k * 0.33, max(-0.02, c.z * k * 0.24)))
    me = bpy.data.meshes.new("red"); bm.to_mesh(me); bm.free(); me.materials.append(re_); [setattr(f, "use_smooth", True) for f in me.polygons]; Z.copia("red", me, (-0.62, 0.0, 0.16)).parent = raiz
def boya():
    raiz = bpy.data.objects.new("boya", None); bpy.context.scene.collection.objects.link(raiz); am, n, b, _ = M.nuevo("amarillo"); P = n("ShaderNodeTexCoord").outputs["Object"]; z = n("ShaderNodeSeparateXYZ", {"Vector": P}).outputs[2]; g = n.ruido(P, 5, 7, 0.68); al = n.rango(n.m("ADD", z, n.m("MULTIPLY", g, 0.28)), 0.30, 0.10); ox = n.rango(g, 0.62, 0.68)
    c = n.mezcla(n.rango(g, 0.35, 0.7, 0, 0.35), (0.80, 0.31, 0.012), (0.36, 0.15, 0.02)); c = n.mezcla(ox, c, (0.15, 0.052, 0.018)); n.pon(b, "Base Color", n.mezcla(al, c, (0.030, 0.042, 0.016))); n.pon(b, "Roughness", n.m("ADD", 0.36, n.m("MULTIPLY", n.m("MAXIMUM", ox, al), 0.45))); n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.4, "Distance": 0.006, "Height": n.ruido(P, 46, 5, 0.7)}).outputs[0])
    bl = M.simple("blanco", (0.60, 0.60, 0.57), 0.42); ne = M.simple("negro", (0.020, 0.021, 0.023), 0.45); lu = bpy.data.materials.new("baliza"); lu.node_tree.nodes.clear(); nl = M.Nodos(lu.node_tree); em = nl("ShaderNodeEmission", {"Color": (1.0, 0.24, 0.05), "Strength": 1.0}); nl("ShaderNodeOutputMaterial", {"Surface": em}); j = Z.Junta(dict(a=am, b=bl, n=ne, l=M.sin_muestreo(lu)))
    j.torno((0, 0, 0), [(0.55, -0.02)] + [(0.83 + 0.30 * math.cos(a), 0.16 + 0.27 * math.sin(a)) for a in np.linspace(-math.pi * 0.95, math.pi * 0.95, 26)] + [(0.55, 0.30)], "a", 64); j.cil((0, 0, 0.36), 0.62, 0.03, "a", "Z", 48, 0.006); T3 = [(0.60 * math.cos(a), 0.60 * math.sin(a)) for a in (0.35, 0.35 + 2 * math.pi / 3, 0.35 + 4 * math.pi / 3)]; H = 2.35
    for k, (x, y) in enumerate(T3):
        X, Y = T3[(k + 1) % 3]; j.barra((x, y, 0.36), (x * 0.36, y * 0.36, H), 0.026, "a", 12); j.barra((x * 0.72, y * 0.72, 1.24), (X * 0.72, Y * 0.72, 1.24), 0.016, "a", 10); j.barra((x, y, 0.42), (X * 0.72, Y * 0.72, 1.24), 0.012, "a", 8); j.barra((x * 0.72, y * 0.72, 1.24), (X * 0.38, Y * 0.38, H - 0.06), 0.012, "a", 8)
    j.cil((0, 0, H + 0.015), 0.30, 0.03, "a", "Z", 32, 0.005); j.cil((0, 0, 0.62), 0.24, 0.48, "b", "Z", 36, 0.02); j.cil((0, 0, H + 0.13), 0.060, 0.20, "n", "Z", 24, 0.006); j.cil((0, 0, H + 0.29), 0.070, 0.13, "l", "Z", 24, 0.02); j.cil((0, 0, H + 0.365), 0.078, 0.025, "n", "Z", 24, 0.006)
    j.barra((0.20, 0.04, H), (0.20, 0.04, H + 0.72), 0.012, "b", 10); [j.barra((0.20, 0.04, H + 0.72), (0.20 + 0.13 * math.cos(a), 0.04 + 0.13 * math.sin(a), H + 0.72), 0.006, "n", 6) for a in (0, 2.09, 4.19)]; [j.cil((0.20 + 0.14 * math.cos(a), 0.04 + 0.14 * math.sin(a), H + 0.72), 0.032, 0.036, "n", "Z", 14, 0.004) for a in (0, 2.09, 4.19)]; j.barra((-0.19, 0.06, H), (-0.19, 0.06, H + 0.40), 0.010, "b", 10); [j.cil((-0.19, 0.06, H + 0.16 + 0.035 * k), 0.075 - 0.004 * k, 0.010, "b", "Z", 24, 0.002) for k in range(7)]; j.objeto("cuerpo").parent = raiz
    l = M.luz("baliza", (0, 0, H + 0.30), (0, -3, 0), 0.0, (0.07, 0.07), (1.0, 0.26, 0.06), tipo="POINT"); l.parent = raiz; return raiz, em, l
def cielo_noche():
    w = bpy.context.scene.world.node_tree; w.nodes.clear(); n = M.Nodos(w); z = n("ShaderNodeSeparateXYZ", {"Vector": n("ShaderNodeTexCoord").outputs["Generated"]}).outputs[2]; r = n("ShaderNodeValToRGB", {"Fac": z}); e = r.color_ramp.elements; e[0].position = 0.0; e[0].color = (0.030, 0.052, 0.088, 1); e[1].position = 0.75; e[1].color = (0.0012, 0.0026, 0.0085, 1); x = e.new(0.16); x.color = (0.0085, 0.0180, 0.0420, 1); n("ShaderNodeOutputWorld", {"Surface": n("ShaderNodeBackground", {"Color": r.outputs[0], "Strength": 1.0})})
def cielo_tarde(elev=3.2, giro=0.0, fuerza=0.10, polvo=2.4, tinte=(1.0, 1.0, 1.0)):
    w = bpy.context.scene.world.node_tree; w.nodes.clear(); n = M.Nodos(w); s = n("ShaderNodeTexSky", sky_type="MULTIPLE_SCATTERING", sun_elevation=math.radians(elev), sun_rotation=giro, sun_disc=True, sun_size=math.radians(0.9), sun_intensity=0.6, aerosol_density=polvo, air_density=1.4); b = n("ShaderNodeBackground", {"Color": n.v("MULTIPLY", s.outputs[0], tinte), "Strength": fuerza}); n("ShaderNodeOutputWorld", {"Surface": b}); return s, b
def arma(p):
    T = Toma(); rn = random.Random(8); noche = p.get("objeto", "bote") == "bote"; o, m, t = agua(noche, 0.30 if noche else 0.62, 5.0 if noche else 7.5); T.props += [(m, "time"), (t, "default_value")]
    if noche:
        T.lente = dict(resplandor=0.70, umbral=0.75, tam=0.62, dispersion=0.012); cielo_noche(); fl = Flota(o, m, 0.6); raiz, _ = Bo.casco(4.2, 1.10, 0.48, 0.30, 0.25); farol(raiz, (-1.62, 0.0, 0.92)); carga(raiz); T.mov.append(raiz); ex, ez = p.get("estrella", (3.6, 23.0)); ES = Vector((ex, 46.0, ez))
        es = Z.Junta(dict(e=M.emisor("est", (0.80, 0.88, 1.0), 3.0, lampara=False)));
        for _ in range(620): a, h = rn.uniform(-0.55, 0.55), rn.uniform(0.02, 0.95); d = Vector((math.sin(a), math.cos(a), h)).normalized() * 90; es.caja(tuple(d), (rn.choice([0.05, 0.06, 0.10]),) * 3, "e", 0)
        es.objeto("estrellas"); g = Z.Junta(dict(e=M.emisor("grande", (0.95, 0.97, 1.0), 300.0, lampara=False))); g.cil(tuple(ES), 0.17, 0.05, "e", "Y", 24, 0.0); g.objeto("estrella")
        # rayos finos en cruz
        mr = bpy.data.materials.new("rayos"); mr.node_tree.nodes.clear(); nr = M.Nodos(mr.node_tree); uv = nr("ShaderNodeSeparateXYZ", {"Vector": nr("ShaderNodeTexCoord").outputs["UV"]}); f = lambda c: nr.m("SUBTRACT", 1.0, nr.m("MULTIPLY", nr.m("ABSOLUTE", nr.m("SUBTRACT", c, 0.5)), 2.0)); q = nr.m("MULTIPLY", nr.m("POWER", f(uv.outputs[0]), 3.0), nr.m("POWER", f(uv.outputs[1]), 3.2)); nr("ShaderNodeOutputMaterial", {"Surface": nr("ShaderNodeAddShader", {0: nr("ShaderNodeBsdfTransparent"), 1: nr("ShaderNodeEmission", {"Color": (0.72, 0.85, 1.0), "Strength": nr.m("MULTIPLY", q, 5.0)})})}); M.sin_muestreo(mr); ry = [sets.plano("rayo", tuple(ES - Vector((0, 0.2, 0))), (w_, h_), mr, (math.pi / 2, 0, 0)) for w_, h_ in ((0.42, 11.0), (6.4, 0.36))]; [setattr(x, "visible_shadow", False) for x in ry]
        l = M.luz("estrella", tuple(ES * 0.9), (0, 2, 0), 170, (0.35, 0.35), (0.72, 0.84, 1.0), tipo="AREA"); l.visible_glossy = False; M.luz("luna", (-9, 13, 10), (0, 0, 0), 900, (3, 3), (0.42, 0.60, 1.0)); M.luz("frente", (3.5, -6.0, 3.0), (0, 0, 0.4), 150, (3, 3), (0.30, 0.45, 0.85))
        cam = base.camara((0, -8, 1.4), (0, 0, 0.8), 42, 4.0); mv = T.camara(cam, [(0, (0.75, -9.4, 1.75), (-0.32, 2.0, 1.95), (0, 0, 0.6), 40), (1, (0.10, -7.9, 1.55), (-0.30, 2.0, 1.60), (0, 0, 0.6), 40)], DUR, temblor=0.014)
        def anima(q):
            mv(q); m.time = 2.0 + q * 0.95; t.default_value = q; gi = math.radians(47) + 0.02 * math.sin(q * 0.5); c, s = math.cos(gi), math.sin(gi); pr, po, ba, es = fl.en(m.time, ((1.6 * c, 1.6 * s), (-1.6 * c, -1.6 * s), (-0.7 * s, 0.7 * c), (0.7 * s, -0.7 * c))); raiz.location = (0, 0, (pr + po + ba + es) / 4 - 0.13); raiz.rotation_euler = (0.75 * math.atan2(ba - es, 1.4), -0.85 * math.atan2(pr - po, 3.2), gi)
        T.anima = anima; return T
    T.lente = dict(resplandor=0.55, umbral=0.90, tam=0.60, dispersion=0.012); cielo_tarde(3.0, math.radians(-9), 0.085, 3.0); fl = Flota(o, m, 0.9); raiz, em, lz = boya(); T.mov.append(raiz); T.props += [(em.inputs["Strength"], "default_value"), (lz.data, "energy")]; pr = float(p.get("prende", 0.6)); M.luz("frente", (-4, -7, 3.5), (0, 0, 1), 260, (3, 3), (1.0, 0.62, 0.38))
    cam = base.camara((0, -8, 1.4), (0, 0, 1.0), 45, 4.0); mv = T.camara(cam, [(0, (-1.4, -8.6, 1.10), (0.1, 0, 1.75), (0, 0, 1.2), 42), (1, (0.5, -6.9, 0.85), (0.0, 0, 1.60), (0, 0, 1.2), 42)], DUR, temblor=0.018)
    def anima(q):
        mv(q); m.time = 5.0 + q * 0.9; t.default_value = q; a, b, c, d = fl.en(m.time, ((0.9, 0), (-0.9, 0), (0, 0.9), (0, -0.9))); raiz.location = (0, 0, (a + b + c + d) / 4 - 0.07); raiz.rotation_euler = (0.8 * math.atan2(c - d, 1.8), -0.8 * math.atan2(a - b, 1.8), 0.05 * math.sin(q * 0.4)); k = max(0.0, 1 - ((q - pr) % 1.5) / 0.55) if q >= pr else 0.0; em.inputs["Strength"].default_value = 0.6 + 60 * k * k; lz.data.energy = 190 * k * k
    T.anima = anima
    return T
