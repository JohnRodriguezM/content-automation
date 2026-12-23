"""Junta muchas cajas y cilindros en una sola malla con varios materiales: racks, bodegas, góndolas… baratos de repetir."""
import bpy, bmesh, math, numpy as np
from mathutils import Vector, Matrix
import mat as M

_base = {}
def _caja(t, r, seg):
    k = (round(t[0], 5), round(t[1], 5), round(t[2], 5), round(r, 5), seg)
    if k not in _base:
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts: v.co = Vector((v.co.x * t[0], v.co.y * t[1], v.co.z * t[2]))
        if r > 0: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(r, min(t) * 0.45), segments=seg, affect="EDGES", profile=0.5)
        bmesh.ops.triangulate(bm, faces=bm.faces); bm.verts.ensure_lookup_table()
        V = np.array([v.co[:] for v in bm.verts], np.float32); C = np.array([[v.index for v in f.verts] for f in bm.faces], np.int32)
        # normal por esquina: plana en las caras grandes, suave en el bisel
        q = np.clip(V, -(np.array(t) / 2 - r), np.array(t) / 2 - r); N = V - q; l = np.linalg.norm(N, axis=1, keepdims=True); N = np.where(l > 1e-9, N / np.maximum(l, 1e-9), np.sign(V))
        fn = np.cross(V[C[:, 1]] - V[C[:, 0]], V[C[:, 2]] - V[C[:, 0]]); fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12)
        LN = N[C]; plana = np.abs(fn).max(1) > 0.999; LN[plana] = fn[plana][:, None, :]
        bm.free(); _base[k] = (V, C, LN.astype(np.float32))
    return _base[k]
def _cil(r, h, seg, bis):
    k = ("c", round(r, 5), round(h, 5), seg, round(bis, 5))
    if k not in _base:
        a = np.linspace(0, 2 * np.pi, seg, endpoint=False); per = [(0, -h / 2, 0, -1), (r - bis, -h / 2, 0, -1), (r, -h / 2 + bis, 1, 0), (r, h / 2 - bis, 1, 0), (r - bis, h / 2, 0, 1), (0, h / 2, 0, 1)]
        V, C, LN = [], [], []
        for (r0, z0, n0, m0), (r1, z1, n1, m1) in zip(per, per[1:]):
            b = len(V)
            for i in range(seg):
                c, s = np.cos(a[i]), np.sin(a[i]); V += [(r0 * c, r0 * s, z0), (r1 * c, r1 * s, z1)]
            for i in range(seg):
                j = (i + 1) % seg; ca, sa, cb, sb = np.cos(a[i]), np.sin(a[i]), np.cos(a[j]), np.sin(a[j])
                A, B, D, E = (n0 * ca, n0 * sa, m0), (n0 * cb, n0 * sb, m0), (n1 * cb, n1 * sb, m1), (n1 * ca, n1 * sa, m1)
                if r0 > 0: C.append((b + 2 * i, b + 2 * j, b + 2 * j + 1)); LN.append((A, B, D))
                if r1 > 0: C.append((b + 2 * i, b + 2 * j + 1, b + 2 * i + 1)); LN.append((A, D, E))
        _base[k] = (np.array(V, np.float32), np.array(C, np.int32), np.array(LN, np.float32))
    return _base[k]

class Junta:
    def __init__(s, mats): s.m = list(mats.values()); s.k = {n: i for i, n in enumerate(mats)}; s.V, s.C, s.N, s.I, s.n = [], [], [], [], 0
    def _pon(s, V, C, LN, c, R, mat):
        if R is not None: V = V @ R.T; LN = LN @ R.T
        s.V.append(V + np.asarray(c, np.float32)); s.C.append(C + s.n); s.N.append(LN); s.I.append(np.full(len(C), s.k[mat], np.int32)); s.n += len(V)
    def caja(s, c, t, mat, r=0.002, seg=2, rot=None):
        V, C, LN = _caja(t, r, seg); s._pon(V, C, LN, c, _rot(rot), mat); return s
    def cil(s, c, r, h, mat, eje="Z", seg=20, bis=0.0008, rot=None):
        V, C, LN = _cil(r, h, seg, min(bis, r * 0.4, h * 0.4)); R = {"Z": None, "X": np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], np.float32), "Y": np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], np.float32)}[eje]
        q = _rot(rot); R = q if R is None else (R if q is None else q @ R); s._pon(V, C, LN, c, R, mat); return s
    def malla(s, nombre):
        V, C, N, I = np.concatenate(s.V), np.concatenate(s.C), np.concatenate(s.N), np.concatenate(s.I)
        me = bpy.data.meshes.new(nombre); me.vertices.add(len(V)); me.vertices.foreach_set("co", V.ravel()); me.loops.add(C.size); me.loops.foreach_set("vertex_index", C.ravel())
        me.polygons.add(len(C)); me.polygons.foreach_set("loop_start", np.arange(0, C.size, 3, dtype=np.int32)); me.update(calc_edges=True)
        for m in s.m: me.materials.append(m)
        me.polygons.foreach_set("material_index", I); me.polygons.foreach_set("use_smooth", np.ones(len(C), bool)); me.normals_split_custom_set([tuple(x) for x in N.reshape(-1, 3)])
        return me
    def objeto(s, nombre, loc=(0, 0, 0), rot=(0, 0, 0)): return copia(nombre, s.malla(nombre), loc, rot)
def _rot(r):
    if r is None or not any(r): return None
    from mathutils import Euler
    return np.array(Euler(r).to_matrix(), np.float32)
def copia(nombre, me, loc=(0, 0, 0), rot=(0, 0, 0), color=None):
    o = bpy.data.objects.new(nombre, me); o.location = loc; o.rotation_euler = rot; bpy.context.scene.collection.objects.link(o)
    if color: o.color = (*color, 1)
    return o

# ---------- materiales de equipos ----------
def leds(nombre, paleta, fuerza=7.0, ritmo=5.0, prende=0.55, celda=0.004):
    """Luces de estado que titilan cada una por su cuenta. Devuelve (material, reloj, corte): se apagan las que estén más allá de `corte` en Y."""
    m = bpy.data.materials.new(nombre); m.node_tree.nodes.clear(); n = M.Nodos(m.node_tree)
    pos = n("ShaderNodeNewGeometry").outputs["Position"]; oi = n("ShaderNodeObjectInfo").outputs["Random"]; t = n("ShaderNodeValue"); corte = n("ShaderNodeValue"); corte.outputs[0].default_value = 1e6
    id_ = n.v("SNAP", n.v("ADD", pos, (celda / 2,) * 3), (celda * 2,) * 3)
    w = n("ShaderNodeTexWhiteNoise", {"Vector": id_, "W": oi}, noise_dimensions="4D"); W = n("ShaderNodeSeparateColor", {"Color": w.outputs["Color"]})
    paso = n.m("FLOOR", n.m("ADD", n.m("MULTIPLY", t.outputs[0], n.m("MULTIPLY_ADD", W.outputs[0], ritmo, ritmo * 0.4)), n.m("MULTIPLY", W.outputs[1], 30.0)))
    b = n("ShaderNodeTexWhiteNoise", {"Vector": id_, "W": paso}, noise_dimensions="4D").outputs["Value"]
    fijo = n.m("LESS_THAN", W.outputs[2], 0.30); on = n.m("MAXIMUM", fijo, n.m("LESS_THAN", b, prende))
    r = n("ShaderNodeValToRGB", {"Fac": W.outputs[1]}); r.color_ramp.interpolation = "CONSTANT"; r.color_ramp.elements[0].color = (*paleta[0][1], 1); r.color_ramp.elements[1].position = 0.999; r.color_ramp.elements[1].color = (*paleta[-1][1], 1)
    for p, c in paleta[1:]: e = r.color_ramp.elements.new(p); e.color = (*c, 1)
    y = n("ShaderNodeSeparateXYZ", {"Vector": pos}).outputs[1]; viva = n.m("LESS_THAN", y, corte.outputs[0])
    e = n("ShaderNodeEmission", {"Color": r.outputs[0], "Strength": n.m("ADD", n.m("MULTIPLY", n.m("MULTIPLY", on, viva), fuerza), 0.02)}); n("ShaderNodeOutputMaterial", {"Surface": e}); M.sin_muestreo(m)
    return m, t.outputs[0], corte.outputs[0]
def rejilla(nombre, celda=0.0052, color=(0.030, 0.031, 0.034), rug=0.42, llena=0.40, plano="YZ"):
    """Panal de ventilación: chapa pintada con huecos hexagonales negros."""
    m, n, b, _ = M.nuevo(nombre); P = n("ShaderNodeSeparateXYZ", {"Vector": n("ShaderNodeTexCoord").outputs["Object"]}); i = {"X": 0, "Y": 1, "Z": 2}
    u, v = P.outputs[i[plano[0]]], P.outputs[i[plano[1]]]; q = 3 ** 0.5
    def cel(du, dv):
        a = n.m("SUBTRACT", n.m("FLOORED_MODULO", n.m("ADD", n.m("DIVIDE", u, celda), du), 1.0), 0.5); c = n.m("SUBTRACT", n.m("FLOORED_MODULO", n.m("ADD", n.m("DIVIDE", v, celda), dv), q), q / 2)
        a, c = n.m("ABSOLUTE", a), n.m("ABSOLUTE", c); return n.m("MAXIMUM", a, n.m("ADD", n.m("MULTIPLY", a, 0.5), n.m("MULTIPLY", c, q / 2)))
    d = n.m("MINIMUM", cel(0, 0), cel(0.5, q / 2)); h = n.rango(d, llena + 0.03, llena - 0.03, suave=False)
    n.pon(b, "Base Color", n.mezcla(h, color, (0.0008, 0.0008, 0.0009))); n.pon(b, "Roughness", n.m("ADD", rug, n.m("MULTIPLY", h, 0.4))); n.pon(b, "Specular IOR Level", n.m("SUBTRACT", 0.5, n.m("MULTIPLY", h, 0.48)))
    n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.5, "Distance": 0.0012, "Height": n.m("SUBTRACT", 1.0, h)}).outputs[0])
    return m
def tubo(nombre, color, fuerza):
    """Luz lineal que se puede apagar por tramos (corte en Y)."""
    m = bpy.data.materials.new(nombre); m.node_tree.nodes.clear(); n = M.Nodos(m.node_tree); c = n("ShaderNodeValue"); c.outputs[0].default_value = 1e6
    y = n("ShaderNodeSeparateXYZ", {"Vector": n("ShaderNodeObjectInfo").outputs["Location"]}).outputs[1]
    e = n("ShaderNodeEmission", {"Color": color, "Strength": n.m("ADD", n.m("MULTIPLY", n.m("LESS_THAN", y, c.outputs[0]), fuerza), 0.01)}); n("ShaderNodeOutputMaterial", {"Surface": e})
    return m, c.outputs[0]
