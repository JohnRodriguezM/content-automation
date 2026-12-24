"""
La Tierra de noche desde el espacio, con las luces de las ciudades (imágenes públicas de la NASA) y la red de internet como hilos de luz.
p: centro [lat, lon], arcos (cuántos), color; pares [["santiago","bogota"], …] = solo esas rutas, más gruesas. p.fin = distancia final de la cámara (3.3; de un continente a otro, 4.3 para que quepan los dos).
"""
import bpy, math, random, os, numpy as np
from mathutils import Vector, Euler
import mat as M, base, post
from neuronal import tubos
from toma import Toma, suave, mix, lim
DUR = 5.0
LENTE = dict(resplandor=0.6, umbral=0.75, tam=0.6, dispersion=0.010)
AQ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tex")
CIU = dict(bogota=(4.6, -74.1), miami=(25.8, -80.2), ny=(40.7, -74.0), sf=(37.7, -122.4), cdmx=(19.4, -99.1), lima=(-12.0, -77.0), santiago=(-33.4, -70.6), sao=(-23.5, -46.6), baires=(-34.6, -58.4), madrid=(40.4, -3.7), londres=(51.5, -0.1), paris=(48.9, 2.3), francfort=(50.1, 8.7), lagos=(6.5, 3.4), virginia=(39.0, -77.5), oregon=(45.6, -121.2), dallas=(32.8, -96.8), toronto=(43.7, -79.4), quito=(-0.2, -78.5), caracas=(10.5, -66.9), panama=(9.0, -79.5), medellin=(6.2, -75.6), cali=(3.4, -76.5), rio=(-22.9, -43.2), fortaleza=(-3.7, -38.5), dakar=(14.7, -17.4), lisboa=(38.7, -9.1), houston=(29.8, -95.4), chicago=(41.9, -87.6))
def xyz(la, lo, r=1.0): a, o = math.radians(la), math.radians(lo); return Vector((r * math.cos(a) * math.cos(o), r * math.cos(a) * math.sin(o), r * math.sin(a)))
def arma(p):
    T = Toma(); rn = random.Random(p.get("seed", 5)); col = tuple(p.get("color", (0.12, 0.62, 1.0))); im = lambda f, nc=False: _im(f, nc)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=256, ring_count=128, radius=1.0); g = bpy.context.active_object; [setattr(q, "use_smooth", True) for q in g.data.polygons]
    m, n, b, _ = M.nuevo("tierra"); P = n("ShaderNodeTexCoord").outputs["Object"]; S = n("ShaderNodeSeparateXYZ", {"Vector": P})
    u = n.m("ADD", n.m("DIVIDE", n.m("ARCTAN2", S.outputs[1], S.outputs[0]), 2 * math.pi), 0.5); v = n.m("ADD", n.m("DIVIDE", n.m("ARCSINE", S.outputs[2]), math.pi), 0.5); uv = n("ShaderNodeCombineXYZ", {"X": u, "Y": v}).outputs[0]
    tx = lambda f, nc=False: n("ShaderNodeTexImage", {"Vector": uv}, image=im(f, nc), interpolation="Cubic").outputs[0]
    dia, noche, top, agua = tx("earth-blue-marble.jpg"), tx("earth-night.jpg", True), tx("earth-topology.png", True), tx("earth-water.png", True)
    ag = n("ShaderNodeSeparateColor", {"Color": agua}).outputs[0]; nb = n.rango(n.ruido(n("ShaderNodeMapping", {"Vector": P, "Scale": (1.0, 1.0, 1.9)}).outputs[0], 2.6, 9, 0.62, 0.9), 0.52, 0.74); nb = n.m("MULTIPLY", nb, n.rango(n.ruido(P, 1.1, 3), 0.35, 0.62))
    n.pon(b, "Base Color", n.mezcla(n.m("MULTIPLY", nb, 0.85), n.v("SCALE", dia, esc=0.55), (0.62, 0.66, 0.72))); n.pon(b, "Roughness", n.m("SUBTRACT", 0.85, n.m("MULTIPLY", n.m("MULTIPLY", ag, n.m("SUBTRACT", 1.0, nb)), 0.52)))
    n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.5, "Distance": 0.012, "Height": n("ShaderNodeSeparateColor", {"Color": top}).outputs[0]}).outputs[0])
    lu = n("ShaderNodeSeparateColor", {"Color": noche}); br = n.m("POWER", n.rango(n.m("SUBTRACT", lu.outputs[0], n.m("MULTIPLY", lu.outputs[2], 0.75)), 0.014, 0.15, suave=False), 1.1)
    tit = n.rango(n.ruido(P, 420, 2, 0.6), 0.30, 0.62, 0.35, 1.5); n.pon(b, "Emission Color", n.v("ADD", n.v("SCALE", (1.0, 0.60, 0.24), esc=n.m("MULTIPLY", n.m("MULTIPLY", n.m("MULTIPLY", br, tit), n.m("SUBTRACT", 1.0, n.m("MULTIPLY", nb, 0.75))), 6.5)), n.v("ADD", n.v("MULTIPLY", dia, (0.030, 0.050, 0.095)), n.v("SCALE", (0.45, 0.6, 1.0), esc=n.m("MULTIPLY", nb, 0.012))))); n.pon(b, "Emission Strength", 1.0)
    g.data.materials.append(M.sin_muestreo(m))
    # atmósfera: brillo azul en el borde
    bpy.ops.mesh.primitive_uv_sphere_add(segments=192, ring_count=96, radius=1.022); at = bpy.context.active_object; [setattr(q, "use_smooth", True) for q in at.data.polygons]; ma = bpy.data.materials.new("aire"); ma.node_tree.nodes.clear(); na = M.Nodos(ma.node_tree)
    ge = na("ShaderNodeNewGeometry"); c = na.m("ABSOLUTE", na.v("DOT_PRODUCT", ge.outputs["Normal"], ge.outputs["Incoming"])); sol = Vector((0.80, 0.62, 0.42)).normalized(); so = na("ShaderNodeValue"); dv = na("ShaderNodeCombineXYZ", {"X": sol.x, "Y": sol.y, "Z": sol.z}); lu2 = na.rango(na.v("DOT_PRODUCT", ge.outputs["Normal"], dv.outputs[0]), -0.55, 0.65, 0.05, 1.0)
    f = na.m("MULTIPLY", na.rango(c, 0.0, 0.16), na.rango(c, 0.62, 0.14)); em = na("ShaderNodeEmission", {"Color": (0.16, 0.42, 1.0), "Strength": na.m("MULTIPLY", na.m("MULTIPLY", f, lu2), 1.7)}); tr = na("ShaderNodeBsdfTransparent"); su = na("ShaderNodeAddShader", {0: em, 1: tr}); na("ShaderNodeOutputMaterial", {"Surface": su}); at.data.materials.append(M.sin_muestreo(ma)); at.visible_shadow = False
    # arcos de la red
    K = list(CIU); solo = p.get("pares"); pares = [tuple(q) for q in solo] if solo else [("bogota", x) for x in ("miami", "madrid", "sao", "cdmx", "virginia", "lima", "medellin", "sf")] + [tuple(rn.sample(K, 2)) for _ in range(int(p.get("arcos", 24)))]; cam_ = []
    for a, d in pares:
        A0, B0 = xyz(*CIU[a]), xyz(*CIU[d]); an = A0.angle(B0)
        if an > 1.9 or an < 0.02: continue
        k = np.linspace(0, 1, 60); pts = [A0.slerp(B0, float(q)) * (1.003 + math.sin(math.pi * q) * (0.035 + 0.16 * an / 1.6)) for q in k]; cam_.append((np.array([tuple(q) for q in pts]), (float(p.get("sale", 0.6)) + 0.14 * len(cam_)) if solo else rn.uniform(0, 2.6), 1.0 if solo else rn.uniform(.55, 1.0)))
    V, C, at_ = tubos(cam_, 0.0024 if solo else 0.0010); mf = bpy.data.materials.new("arco"); mf.node_tree.nodes.clear(); nf = M.Nodos(mf.node_tree); t = nf("ShaderNodeValue"); s, i, z = [nf("ShaderNodeAttribute", attribute_name=x).outputs["Fac"] for x in ("s", "ini", "fz")]
    x = nf.m("SUBTRACT", (nf.m("SUBTRACT", t.outputs[0], i) if solo else nf.m("FLOORED_MODULO", nf.m("SUBTRACT", t.outputs[0], i), 2.6)), nf.m("MULTIPLY", s, 1.05)); pu = nf.m("MULTIPLY", nf.m("GREATER_THAN", x, 0.0), nf.m("EXPONENT", nf.m("MULTIPLY", x, -5.5))); em = nf("ShaderNodeEmission", {"Color": col, "Strength": nf.m("MULTIPLY", z, nf.m("ADD", nf.m("MULTIPLY", pu, 13.0), nf.m("MULTIPLY", 0.9, nf.m("GREATER_THAN", nf.m("SUBTRACT", nf.m("SUBTRACT", t.outputs[0], i), nf.m("MULTIPLY", s, 1.05)), 0.0)) if solo else 0.30))}); nf("ShaderNodeOutputMaterial", {"Surface": em}); ar = M.malla_obj("arcos", V, C, None, at_, M.sin_muestreo(mf))
    import piezas as Z
    pt = Z.Junta(dict(e=M.emisor("nodo", tuple(mix(q, 1, 0.35) for q in col), 7.0, lampara=False))); [pt.cil(tuple(xyz(*q, 1.002)), 0.0110 if solo else 0.0050, 0.003, "e", "Z", 12, 0.0) for q in ([CIU[k] for k in {x for y in pares for x in y}] if solo else CIU.values())]; no = pt.objeto("nodos")
    # estrellas
    es = Z.Junta(dict(e=M.emisor("est", (0.8, 0.88, 1.0), 2.4, lampara=False)))
    for _ in range(1300): d = Vector((rn.gauss(0, 1), rn.gauss(0, 1), rn.gauss(0, 1))).normalized() * 60; es.caja(tuple(d), (rn.choice([0.03, 0.04, 0.07]),) * 3, "e", 0)
    es.objeto("estrellas"); bpy.context.scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.0002, 0.0003, 0.0006, 1)
    s_ = bpy.data.lights.new("sol", "SUN"); s_.energy = 2.6; s_.angle = 0.01; so_ = bpy.data.objects.new("sol", s_); bpy.context.scene.collection.objects.link(so_); so_.rotation_mode = "QUATERNION"; so_.rotation_quaternion = sol.to_track_quat("Z", "Y")
    piv = bpy.data.objects.new("piv", None); bpy.context.scene.collection.objects.link(piv)
    for o in (g, ar, no): o.parent = piv
    la, lo = p.get("centro", (9, -74)); fi = float(p.get("fin", 3.30)); cam = base.camara((0, -3.4, 0), (0, 0, 0), 50, 200.0); cam.data.dof.use_dof = False; mv = T.camara(cam, [(0, (0.10, -1.30 - fi, 0.30), (0.02, 0, 0.06), (0, -1, 0), 50), (1, (0, -fi, 0.10), (0, 0, 0.02), (0, -1, 0), 50)], DUR, temblor=0.0015)
    T.mov.append(piv); T.props.append((t.outputs[0], "default_value"))
    def anima(q):
        mv(q); t.outputs[0].default_value = q + (0.0 if solo else 1.2); k = suave(q / DUR); lon = lo + mix(26, -4, k); piv.rotation_euler = (math.radians(la * -1.0) * -1.0, 0, math.radians(-90 - lon)); piv.rotation_euler = _ori(la * mix(0.5, 1.0, k), lon)
    T.anima = anima
    return T
def _ori(la, lo):
    """Gira el globo para que (lat, lon) mire a -Y."""
    from mathutils import Matrix
    return (Matrix.Rotation(math.radians(la), 3, "X") @ Matrix.Rotation(math.radians(-90 - lo), 3, "Z")).to_euler()
def _im(f, nc):
    i = bpy.data.images.load(os.path.join(AQ, f), check_existing=True)
    if nc: i.colorspace_settings.name = "Non-Color"
    return i
