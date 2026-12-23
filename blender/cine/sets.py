"""Escenarios y utilería procedurales (nada descargado)."""
import bpy, math, random, numpy as np
from mathutils import Vector, Euler
import mat as M

def enlaza(o): bpy.context.scene.collection.objects.link(o); return o
_cj = {}
def caja(nombre, c, t, mat, r=0.004, rot=(0, 0, 0), seg=3):
    """Caja con aristas redondeadas (centro c, tamaño t)."""
    k = (tuple(round(x, 5) for x in t), r, mat.name)
    if k not in _cj or _cj[k].name not in bpy.data.meshes:
        import bmesh
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts: v.co = Vector((v.co.x * t[0], v.co.y * t[1], v.co.z * t[2]))
        if r > 0: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(r, min(t) * 0.45), segments=seg, affect="EDGES", profile=0.5)
        me = bpy.data.meshes.new(nombre); bm.to_mesh(me); bm.free(); me.materials.append(mat)
        for p in me.polygons: p.use_smooth = True
        _cj[k] = me
    o = bpy.data.objects.new(nombre, _cj[k]); o.location = c; o.rotation_euler = rot
    if r > 0:
        m = o.modifiers.new("n", "WEIGHTED_NORMAL"); m.keep_sharp = False
    return enlaza(o)
def cil(nombre, c, r, h, mat, eje="Z", seg=48, bis=0.0015):
    import bmesh
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=h)
    if bis: bmesh.ops.bevel(bm, geom=[x for x in bm.edges if abs((x.verts[0].co - x.verts[1].co).z) < 1e-6], offset=min(bis, r * 0.4, h * 0.4), segments=2, affect="EDGES")
    me = bpy.data.meshes.new(nombre); bm.to_mesh(me); bm.free(); me.materials.append(mat)
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(nombre, me); o.location = c
    if eje == "X": o.rotation_euler = (0, math.pi / 2, 0)
    if eje == "Y": o.rotation_euler = (math.pi / 2, 0, 0)
    m = o.modifiers.new("n", "WEIGHTED_NORMAL"); m.keep_sharp = False
    return enlaza(o)
def cable(nombre, pts, r, mat, res=10):
    c = bpy.data.curves.new(nombre, "CURVE"); c.dimensions = "3D"; c.bevel_depth = r; c.bevel_resolution = 3; c.resolution_u = res
    s = c.splines.new("BEZIER"); s.bezier_points.add(len(pts) - 1)
    for p, q in zip(s.bezier_points, pts): p.co = q; p.handle_left_type = p.handle_right_type = "AUTO"
    c.materials.append(mat); return enlaza(bpy.data.objects.new(nombre, c))
def plano(nombre, c, t, mat, rot=(0, 0, 0)):
    V = np.array([[-t[0] / 2, -t[1] / 2, 0], [t[0] / 2, -t[1] / 2, 0], [t[0] / 2, t[1] / 2, 0], [-t[0] / 2, t[1] / 2, 0]]); me = bpy.data.meshes.new(nombre)
    me.from_pydata([tuple(v) for v in V], [], [(0, 1, 2, 3)]); uv = me.uv_layers.new(name="UVMap")
    for i, (u, v) in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): uv.data[i].uv = (u, v)
    me.materials.append(mat); o = bpy.data.objects.new(nombre, me); o.location = c; o.rotation_euler = rot
    return enlaza(o)

def concreto(nombre="concreto", color=(0.055, 0.056, 0.060), brillo=0.22):
    """Concreto pulido: manchas, poros y zonas más brillantes por el uso."""
    m, n, b, _ = M.nuevo(nombre); co = n("ShaderNodeNewGeometry").outputs["Position"]
    a = n.ruido(co, 1.7, 6, 0.62, 0.4); c = n.ruido(co, 14, 5, 0.7); p = n.ruido(co, 160, 3, 0.7)
    n.pon(b, "Base Color", n.mezcla(n.rango(a, 0.3, 0.72), tuple(x * 0.55 for x in color), tuple(x * 1.5 for x in color)))
    n.pon(b, "Roughness", n.m("ADD", brillo, n.m("ADD", n.m("MULTIPLY", n.rango(a, 0.35, 0.7), 0.20), n.m("MULTIPLY", n.rango(c, 0.45, 0.7), 0.16))))
    n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.12, "Distance": 0.002, "Height": n.m("ADD", n.m("MULTIPLY", c, 0.6), n.m("MULTIPLY", p, 0.25))}).outputs[0])
    return m
def acero_pintado(nombre="acero_pintado", color=(0.030, 0.032, 0.036), rug=0.42):
    m, n, b, _ = M.nuevo(nombre); co = n("ShaderNodeTexCoord").outputs["Object"]
    a = n.ruido(co, 9, 5, 0.65)
    n.pon(b, "Base Color", n.mezcla(n.rango(a, 0.35, 0.75, 0, 0.5), color, tuple(x * 1.8 for x in color))); n.pon(b, "Roughness", n.m("ADD", rug, n.m("MULTIPLY", n.rango(a, 0.4, 0.7), 0.2)))
    n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.10, "Distance": 0.0006, "Height": n.ruido(co, 420, 2)}).outputs[0])
    return m
def tubo_led(c, h, color, fuerza, r=0.012, eje="Z"):
    return cil("tubo", c, r, h, M.emisor(f"tubo{len(bpy.data.materials)}", color, fuerza), eje, 20, 0)
def niebla(c, t, densidad=0.05, aniso=0.35, color=(0.75, 0.85, 1.0)):
    m = bpy.data.materials.new("niebla"); m.node_tree.nodes.clear(); n = M.Nodos(m.node_tree)
    v = n("ShaderNodeVolumeScatter", {"Color": color, "Density": densidad, "Anisotropy": aniso}); n("ShaderNodeOutputMaterial", {"Volume": v})
    import bmesh
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0); me = bpy.data.meshes.new("niebla"); bm.to_mesh(me); bm.free(); me.materials.append(m)
    o = bpy.data.objects.new("niebla", me); o.location = c; o.scale = t; return enlaza(o)

def taller(seed=1, robots=True, cal=2.4, apagados=True):
    """Bodega de robots en penumbra: estantes con otros robots, tubos de luz fría y una lámpara cálida."""
    import arma
    rnd = random.Random(seed)
    plano("piso", (0, 0, 0), (14, 14), concreto()); pared = acero_pintado("pared", (0.022, 0.025, 0.030), 0.55)
    ac = acero_pintado("estante", (0.05, 0.053, 0.058)); ng = acero_pintado("negro", (0.010, 0.010, 0.011), 0.35)
    plano("fondo", (0, 3.4, 2), (14, 5), pared, (math.pi / 2, 0, 0))
    for i in range(-5, 6): caja("costilla", (i * 0.62, 3.36, 2), (0.05, 0.06, 4.4), ac, 0.006)
    colores = [(0.02, 0.24, 0.52), (0.72, 0.36, 0.02), (0.60, 0.07, 0.17), (0.02, 0.33, 0.17), (0.62, 0.11, 0.04), (0.17, 0.08, 0.52), (0.5, 0.5, 0.5)]
    for fila, y in enumerate((1.25, 2.35)):
        for nivel in range(3):
            z = 0.10 + nivel * 0.92
            for sx in (-1, 1):
                caja("tabla", (sx * 1.18, y, z), (1.72, 0.46, 0.028), ac, 0.003)
                caja("riel", (sx * 1.18, y - 0.235, z - 0.004), (1.72, 0.012, 0.055), ng, 0.003)
                for x in (0.33, 2.03): caja("poste", (sx * x, y - 0.21, 1.45), (0.035, 0.035, 2.9), ac, 0.003); caja("poste", (sx * x, y + 0.21, 1.45), (0.035, 0.035, 2.9), ac, 0.003)
                if robots:
                    for k in range(3 if fila == 0 else 3):
                        r = arma.Robot(f"f{fila}{nivel}{sx}{k}", rnd.choice(colores), cal=cal, pos=(sx * (0.62 + k * 0.52), y, z + 0.014), giro=rnd.uniform(-0.25, 0.25) + sx * -0.12, manos=False)
                        r.cara(rnd.uniform(-0.2, 0.2), 0.32 if apagados else 0.0, rnd.uniform(-0.05, 0.05)); r.visor.pinta("dormido", nivel=0.35 if apagados else 1.0)
        for sx in (-1, 1): tubo_led((sx * 0.30, y + 0.30, 1.5), 2.5, (0.45, 0.72, 1.0), 9.0 if fila else 6.0, 0.010)
    for i in range(9):
        x = rnd.uniform(-1.6, 1.6); y = rnd.uniform(0.9, 2.8)
        cable("cable", [(x, y, 3.4), (x + rnd.uniform(-.2, .2), y + rnd.uniform(-.1, .1), 2.75 + rnd.uniform(-.25, .1)), (x + rnd.uniform(-.6, .6), y + rnd.uniform(-.3, .3), 3.4)], 0.008, ng)
