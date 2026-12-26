"""
El Pacífico visto desde el espacio, de día (imágenes públicas de la NASA). El agua caliente está junto a Asia porque el viento la empuja; cuando el viento
afloja, se devuelve por el ecuador hasta la costa de Ecuador y Perú. El tamaño y el color de la mancha son una recreación, no un mapa de datos.
p: afloja, vuelve, llega (segundos); vista = "cruza" | "limbo" (el Sol detrás de la Tierra; baja = segundo en que pierde fuerza).
"""
import bpy, math, random, os, numpy as np
from mathutils import Vector
import mat as M, base
from neuronal import tubos
from tierra import xyz, _ori, _im
from toma import Toma, suave, mix, lim
DUR = 8.0
LENTE = dict(resplandor=0.55, umbral=0.85, tam=0.6, dispersion=0.010)
def globo(sol, dia_=1.0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=256, ring_count=128, radius=1.0); g = bpy.context.active_object; [setattr(q, "use_smooth", True) for q in g.data.polygons]
    m, n, b, _ = M.nuevo("planeta"); P = n("ShaderNodeTexCoord").outputs["Object"]; S = n("ShaderNodeSeparateXYZ", {"Vector": P}); lon = n.m("ARCTAN2", S.outputs[1], S.outputs[0]); lat = n.m("ARCSINE", S.outputs[2])
    uv = n("ShaderNodeCombineXYZ", {"X": n.m("ADD", n.m("DIVIDE", lon, 2 * math.pi), 0.5), "Y": n.m("ADD", n.m("DIVIDE", lat, math.pi), 0.5)}).outputs[0]; tx = lambda f, nc=False: n("ShaderNodeTexImage", {"Vector": uv}, image=_im(f, nc), interpolation="Cubic").outputs[0]
    dia, noche, top, agua = tx("earth-blue-marble.jpg"), tx("earth-night.jpg", True), tx("earth-topology.png", True), tx("earth-water.png", True); ag = n("ShaderNodeSeparateColor", {"Color": agua}).outputs[0]
    nb = n.rango(n.ruido(n("ShaderNodeMapping", {"Vector": P, "Scale": (1.0, 1.0, 1.9)}).outputs[0], 2.9, 10, 0.64, 0.9), 0.54, 0.78); nb = n.m("MULTIPLY", nb, n.rango(n.ruido(P, 1.3, 3), 0.40, 0.66, 0, 0.85))
    # la mancha caliente: G = grados al oriente de 130° E; L = latitud en grados, con el borde ondulado
    G = n.m("MULTIPLY", n.m("FLOORED_MODULO", n.m("SUBTRACT", lon, math.radians(130)), 2 * math.pi), 180 / math.pi); fre, piscina, fz, reloj = [n("ShaderNodeValue").outputs[0] for _ in range(4)]
    L = n.m("ADD", n.m("MULTIPLY", lat, 180 / math.pi), n.m("ADD", n.m("MULTIPLY", n.m("SUBTRACT", n.ruido(P, 6.5, 7, 0.62, 0.8), 0.5), 9.0), n.m("MULTIPLY", n.m("SINE", n.m("SUBTRACT", n.m("MULTIPLY", G, 0.42), n.m("MULTIPLY", reloj, 1.6))), 1.0)))
    gau = lambda x, s: n.m("EXPONENT", n.m("MULTIPLY", -1.0, n.m("POWER", n.m("DIVIDE", x, s), 2.0)))
    an = n.m("ADD", 3.7, n.rango(G, 112, 150, 0, 4.6)); eje = n.rango(G, 112, 150, 0, -5.0); L2 = n.m("SUBTRACT", L, eje); len_ = n.m("MULTIPLY", n.m("EXPONENT", n.m("MULTIPLY", -1.0, n.m("POWER", n.m("DIVIDE", L2, an), 2.0))), n.rango(n.m("SUBTRACT", fre, G), -3.0, 9.0)); len_ = n.m("MULTIPLY", len_, n.m("ADD", 0.72, n.rango(G, 60, 146, 0, 0.42)))
    pis = n.m("MULTIPLY", n.m("MULTIPLY", gau(L, 11.0), n.rango(n.m("ADD", G, n.m("MULTIPLY", n.m("SUBTRACT", n.ruido(P, 4.0, 4), 0.5), 26.0)), 47, 26)), piscina); h = n.m("MULTIPLY", n.m("MULTIPLY", n.m("MAXIMUM", len_, pis), n.rango(ag, 0.35, 0.65)), fz); h = n.m("MULTIPLY", h, n.rango(n.ruido(P, 16, 8, 0.68, 0.7), 0.28, 0.66, 0.52, 1.08))
    rp = n("ShaderNodeValToRGB", {"Fac": h}); e = rp.color_ramp.elements; e[0].color = (0.10, 0.09, 0.02, 1); e[1].color = (0.42, 0.002, 0.004, 1)
    for q, c in ((0.24, (0.70, 0.30, 0.020)), (0.50, (0.80, 0.110, 0.005)), (0.78, (0.66, 0.018, 0.003))): x = e.new(q); x.color = (*c, 1)
    al = n.rango(h, 0.05, 0.50); di = n.v("SCALE", dia, esc=1.9 * dia_); c = n.mezcla(n.m("MULTIPLY", al, 0.90), di, rp.outputs[0]); n.pon(b, "Base Color", n.mezcla(n.m("MULTIPLY", nb, n.m("SUBTRACT", 0.92, n.m("MULTIPLY", al, 0.55))), c, (0.80, 0.83, 0.88)))
    n.pon(b, "Roughness", n.m("SUBTRACT", 0.90, n.m("MULTIPLY", n.m("MULTIPLY", ag, n.m("SUBTRACT", 1.0, nb)), 0.34))); n.pon(b, "Specular IOR Level", 0.045); n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.55, "Distance": 0.012, "Height": n.m("ADD", n("ShaderNodeSeparateColor", {"Color": top}).outputs[0], n.m("MULTIPLY", nb, 0.5))}).outputs[0])
    lu = n("ShaderNodeSeparateColor", {"Color": noche}); br = n.m("POWER", n.rango(n.m("SUBTRACT", lu.outputs[0], n.m("MULTIPLY", lu.outputs[2], 0.75)), 0.014, 0.15, suave=False), 1.1); osc = n.rango(n.v("DOT_PRODUCT", n("ShaderNodeNewGeometry").outputs["Normal"], tuple(sol)), 0.10, -0.12)
    n.pon(b, "Emission Color", n.v("ADD", n.v("SCALE", rp.outputs[0], esc=n.m("MULTIPLY", al, 0.42)), n.v("SCALE", (1.0, 0.60, 0.24), esc=n.m("MULTIPLY", n.m("MULTIPLY", br, osc), 6.0)))); n.pon(b, "Emission Strength", 1.0); g.data.materials.append(M.sin_muestreo(m))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=192, ring_count=96, radius=1.022); at = bpy.context.active_object; [setattr(q, "use_smooth", True) for q in at.data.polygons]; ma = bpy.data.materials.new("aire"); ma.node_tree.nodes.clear(); na = M.Nodos(ma.node_tree); ge = na("ShaderNodeNewGeometry"); c = na.m("ABSOLUTE", na.v("DOT_PRODUCT", ge.outputs["Normal"], ge.outputs["Incoming"])); lz = na.rango(na.v("DOT_PRODUCT", ge.outputs["Normal"], tuple(sol)), -0.30, 0.55, 0.0, 1.0)
    f = na.m("MULTIPLY", na.rango(c, 0.0, 0.16), na.rango(c, 0.46, 0.10)); na("ShaderNodeOutputMaterial", {"Surface": na("ShaderNodeAddShader", {0: na("ShaderNodeEmission", {"Color": (0.18, 0.46, 1.0), "Strength": na.m("MULTIPLY", na.m("MULTIPLY", f, lz), 1.5)}), 1: na("ShaderNodeBsdfTransparent")})}); at.data.materials.append(M.sin_muestreo(ma)); at.visible_shadow = False
    return g, at, fre, piscina, fz, reloj
def estrellas(rn):
    import piezas as Z
    es = Z.Junta(dict(e=M.emisor("est", (0.8, 0.88, 1.0), 2.4, lampara=False)))
    for _ in range(1300): d = Vector((rn.gauss(0, 1), rn.gauss(0, 1), rn.gauss(0, 1))).normalized() * 60; es.caja(tuple(d), (rn.choice([0.03, 0.04, 0.07]),) * 3, "e", 0)
    es.objeto("estrellas"); bpy.context.scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.0002, 0.0003, 0.0006, 1)
def arma(p):
    T = Toma(); rn = random.Random(5); limbo = p.get("vista") == "limbo"; sol = Vector((0.0, 0.985, 0.17)).normalized() if limbo else Vector((-0.66, -0.64, 0.42)).normalized(); g, at, fre, pis, fz, rel = globo(sol); estrellas(rn)
    s = bpy.data.lights.new("sol", "SUN"); s.energy = 4.2; s.angle = 0.01; so = bpy.data.objects.new("sol", s); bpy.context.scene.collection.objects.link(so); so.rotation_mode = "QUATERNION"; so.rotation_quaternion = sol.to_track_quat("Z", "Y"); piv = bpy.data.objects.new("piv", None); bpy.context.scene.collection.objects.link(piv); g.parent = piv; at.parent = piv; T.mov.append(piv)
    T.props += [(x, "default_value") for x in (fre, pis, fz, rel)]
    if limbo:
        fz.default_value = 0.0; ba = float(p.get("baja", 2.2)); ds = bpy.data.materials.new("disco"); ds.node_tree.nodes.clear(); nd = M.Nodos(ds.node_tree); em = nd("ShaderNodeEmission", {"Color": (1.0, 0.86, 0.62), "Strength": 60.0}); nd("ShaderNodeOutputMaterial", {"Surface": em}); bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=1.15); di = bpy.context.active_object; di.data.materials.append(M.sin_muestreo(ds)); T.mov.append(di); T.props += [(em.inputs["Strength"], "default_value"), (s, "energy")]
        cam = base.camara((0, -2.05, 0.60), (0, 0.4, 0.98), 42, 200.0); cam.data.dof.use_dof = False; mv = T.camara(cam, [(0, (-0.10, -2.05, 0.66), (0.0, 0.5, 0.86), (0, 0, 1), 42), (1, (0.06, -1.98, 0.70), (0.0, 0.5, 0.90), (0, 0, 1), 42)], DUR, temblor=0.0012)
        def anima(q): mv(q); k = suave((q - ba) / 1.6); rel.default_value = q; di.location = (mix(-1.1, 1.0, q / DUR), 40, mix(12.3, 11.2, k)); em.inputs["Strength"].default_value = mix(64, 30, k); s.energy = mix(4.6, 2.6, k); piv.rotation_euler = _ori(-40, -78 + 2.2 * q)
        T.anima = anima; return T
    # el viento: hilos claros que soplan de América hacia Asia, hasta que aflojan
    af, vu, ll = float(p.get("afloja", 3.4)), float(p.get("vuelve", 4.2)), float(p.get("llega", 6.8)); ca = []
    for k in range(64): la = rn.uniform(-15, 15); a = rn.uniform(-96, -158); l = rn.uniform(34, 56); f = rn.uniform(0, 6); ca.append((np.array([tuple(xyz(la + 1.4 * math.sin(i * 0.10 + f), a - l * i / 79, 1.012 + 0.004 * math.sin(i * .07 + f))) for i in range(80)]), rn.uniform(0, 3), rn.uniform(.5, 1.0)))
    V, C, atr = tubos(ca, 0.00135); mf = bpy.data.materials.new("viento"); mf.node_tree.nodes.clear(); nf = M.Nodos(mf.node_tree); t, w = [nf("ShaderNodeValue").outputs[0] for _ in range(2)]; s_, i_, f_ = [nf("ShaderNodeAttribute", attribute_name=x).outputs["Fac"] for x in ("s", "ini", "fz")]
    x = nf.m("FLOORED_MODULO", nf.m("SUBTRACT", nf.m("ADD", s_, i_), nf.m("MULTIPLY", t, 0.62)), 1.0); pu = nf.m("POWER", x, 3.0); bo = nf.m("MULTIPLY", nf.rango(s_, 0.0, 0.15), nf.rango(s_, 1.0, 0.85)); nf("ShaderNodeOutputMaterial", {"Surface": nf("ShaderNodeMixShader", {0: nf.m("MULTIPLY", nf.m("MULTIPLY", pu, bo), nf.m("MULTIPLY", f_, w)), 1: nf("ShaderNodeBsdfTransparent"), 2: nf("ShaderNodeEmission", {"Color": (0.80, 0.92, 1.0), "Strength": 3.2})})}); vi = M.malla_obj("viento", V, C, None, atr, M.sin_muestreo(mf)); vi.visible_shadow = False; vi.parent = piv; T.props += [(t, "default_value"), (w, "default_value")]
    cam = base.camara((0, -3.3, 0), (0, 0, 0), 50, 200.0); cam.data.dof.use_dof = False; mv = T.camara(cam, [(0, (0.10, -3.55, 0.12), (0.0, 0, 0.0), (0, -1, 0), 50), (0.55, (0.0, -3.35, 0.06), (0.0, 0, 0.0), (0, -1, 0), 50), (1, (0, -2.75, 0.03), (0.0, 0, -0.02), (0, -1, 0), 50)], DUR, curva=lambda k: lim(k), temblor=0.0012)
    def anima(q):
        mv(q); t.default_value = q; rel.default_value = q; w.default_value = 1 - suave((q - af) / 1.0); k = suave(lim((q - vu) / max(0.4, ll - vu)) ** 0.9); fre.default_value = mix(34, 158, k); pis.default_value = mix(1.0, 0.55, k); fz.default_value = 1.0; kc = suave(lim((q - vu - 0.30) / max(0.6, ll - vu + 0.45))); piv.rotation_euler = _ori(mix(3, -3, kc), mix(-183, -99, kc) + 1.2 * q)
    T.anima = anima
    return T
