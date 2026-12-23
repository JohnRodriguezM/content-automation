"""Materiales y utilidades de Blender (5.x) para las escenas de cine."""
import bpy, math, numpy as np
from mathutils import Vector, Matrix, Euler

class Nodos:
    """Atajo para armar árboles de nodos: n('ShaderNodeMath', op='ADD', a=.., b=..)."""
    def __init__(s, arbol): s.t = arbol; s.x = 0
    def __call__(s, tipo, ent=None, **props):
        n = s.t.nodes.new(tipo); n.location = (s.x, 0); s.x += 40
        for k, v in props.items(): setattr(n, k, v)
        for k, v in (ent or {}).items(): s.pon(n, k, v)
        return n
    def pon(s, n, k, v):
        e = n.inputs[k]
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, e)
        elif isinstance(v, bpy.types.Node): s.t.links.new(v.outputs[0], e)
        else:
            if hasattr(e, "default_value"):
                d = e.default_value
                if hasattr(d, "__len__") and not isinstance(v, (tuple, list)): v = (v,) * len(d)
                if hasattr(d, "__len__") and len(d) == 4 and len(v) == 3: v = (*v, 1)
            e.default_value = v
    def m(s, op, a, b=0.0, c=0.0, sat=False):
        n = s.t.nodes.new("ShaderNodeMath"); n.operation = op; n.use_clamp = sat
        s.pon(n, 0, a); s.pon(n, 1, b)
        if op in ("MULTIPLY_ADD", "SMOOTH_MIN", "SMOOTH_MAX", "WRAP", "COMPARE"): s.pon(n, 2, c)
        return n.outputs[0]
    def v(s, op, a, b=(0, 0, 0), esc=None):
        n = s.t.nodes.new("ShaderNodeVectorMath"); n.operation = op
        s.pon(n, 0, a)
        if op != "SCALE" and op not in ("LENGTH", "NORMALIZE", "FRACTION", "FLOOR", "ABSOLUTE"): s.pon(n, 1, b)
        if esc is not None: s.pon(n, "Scale", esc)
        return n.outputs["Value"] if op in ("LENGTH", "DOT_PRODUCT", "DISTANCE") else n.outputs["Vector"]
    def rango(s, v, a, b, c=0.0, d=1.0, suave=True):
        n = s.t.nodes.new("ShaderNodeMapRange"); n.interpolation_type = "SMOOTHSTEP" if suave else "LINEAR"
        s.pon(n, "Value", v); n.inputs["From Min"].default_value = a; n.inputs["From Max"].default_value = b
        n.inputs["To Min"].default_value = c; n.inputs["To Max"].default_value = d
        return n.outputs["Result"]
    def mezcla(s, f, a, b, modo="MIX"):
        n = s.t.nodes.new("ShaderNodeMix"); n.data_type = "RGBA"; n.blend_type = modo
        s.pon(n, 0, f); s.pon(n, 6, a); s.pon(n, 7, b)
        return n.outputs[2]
    def ruido(s, vec, esc, det=3.0, rug=0.55, dist=0.0):
        n = s.t.nodes.new("ShaderNodeTexNoise"); s.pon(n, "Vector", vec)
        n.inputs["Scale"].default_value = esc; n.inputs["Detail"].default_value = det
        n.inputs["Roughness"].default_value = rug; n.inputs["Distortion"].default_value = dist
        return n.outputs[0]

def nuevo(nombre):
    m = bpy.data.materials.new(nombre)
    try: m.use_nodes = True
    except Exception: pass
    m.node_tree.nodes.clear()
    n = Nodos(m.node_tree)
    b = n("ShaderNodeBsdfPrincipled"); o = n("ShaderNodeOutputMaterial")
    m.node_tree.links.new(b.outputs[0], o.inputs["Surface"])
    return m, n, b, o

def simple(nombre, color, rug=0.5, metal=0.0, **ent):
    m, n, b, _ = nuevo(nombre)
    n.pon(b, "Base Color", color); n.pon(b, "Roughness", rug); n.pon(b, "Metallic", metal)
    for k, v in ent.items(): n.pon(b, k.replace("_", " "), v)
    return m

def sin_muestreo(m):
    try: m.cycles.emission_sampling = "NONE"
    except Exception: pass
    return m

def emisor(nombre, color, fuerza, camara=True, lampara=True):
    m = bpy.data.materials.new(nombre); m.use_nodes = True; m.node_tree.nodes.clear(); n = Nodos(m.node_tree)
    e = n("ShaderNodeEmission", {"Color": color, "Strength": fuerza}); o = n("ShaderNodeOutputMaterial", {"Surface": e})
    return m if lampara else sin_muestreo(m)

# ---------- superficies del robot ----------
def pintura(nombre="carcasa", color=None, capa=0.85, rug=0.30, polvo=0.5):
    """Plástico pintado con barniz: color de la pieza (o del objeto), piel de naranja, huellas, microrrayas y polvo en las juntas."""
    m, n, b, _ = nuevo(nombre)
    co = n("ShaderNodeTexCoord").outputs["Object"]
    base = color if color is not None else n("ShaderNodeObjectInfo").outputs["Color"]
    at = n("ShaderNodeAttribute", attribute_name="hen").outputs["Fac"]; ar = n("ShaderNodeAttribute", attribute_name="ari").outputs["Fac"]
    nube = n.ruido(co, 26, 4, 0.6); fino = n.ruido(co, 420, 2, 0.6)
    # variación mínima de tono: ninguna pintura real es perfectamente pareja
    c = n.mezcla(n.rango(nube, 0.35, 0.7, 0.0, 0.10), base, (0.02, 0.02, 0.025), "MIX")
    sucio = n.m("MULTIPLY", n.rango(at, 0.35, 0.95), n.rango(n.ruido(co, 60, 3), 0.3, 0.6, 0.35, 1.0))
    c = n.mezcla(n.m("MULTIPLY", sucio, 0.75), c, (0.012, 0.011, 0.010))
    gasto = n.m("MULTIPLY", n.rango(ar, 0.72, 0.95), n.rango(n.ruido(co, 95, 4, 0.7), 0.56, 0.66))
    c = n.mezcla(n.m("MULTIPLY", gasto, 0.45), c, (0.55, 0.55, 0.56))
    pol = n.m("MULTIPLY", n.rango(n.v("DOT_PRODUCT", n("ShaderNodeNewGeometry").outputs["Normal"], (0, 0, 1)), 0.45, 1.0), n.rango(n.ruido(co, 180, 5, 0.75), 0.48, 0.75, 0.0, 0.10 * polvo))
    c = n.mezcla(pol, c, (0.45, 0.43, 0.40))
    n.pon(b, "Base Color", c)
    huella = n.rango(n.ruido(co, 18, 5, 0.65, 1.2), 0.46, 0.68)
    n.pon(b, "Roughness", n.m("ADD", n.m("ADD", rug, n.m("MULTIPLY", huella, 0.10)), n.m("MULTIPLY", pol, 1.6)))
    n.pon(b, "Coat Weight", n.m("SUBTRACT", capa, n.m("MULTIPLY", sucio, 0.7), sat=True))
    n.pon(b, "Coat Roughness", n.m("ADD", 0.035, n.m("MULTIPLY", huella, 0.085)))
    n.pon(b, "Coat IOR", 1.5); n.pon(b, "Subsurface Weight", 0.04); n.pon(b, "Subsurface Radius", (0.004, 0.003, 0.002)); n.pon(b, "Subsurface Scale", 1.0)
    # piel de naranja + rayitas
    ray = n("ShaderNodeTexNoise", {"Vector": n("ShaderNodeMapping", {"Vector": co, "Rotation": (0.4, 0.7, 0.5), "Scale": (16, 900, 60)}).outputs[0], "Scale": 1.0, "Detail": 1.0}).outputs[0]
    ray = n.m("MULTIPLY", n.rango(ray, 0.70, 0.76), n.rango(n.ruido(co, 40, 2), 0.5, 0.62))
    b1 = n("ShaderNodeBump", {"Strength": 0.05, "Distance": 0.0004, "Height": n.ruido(co, 240, 1, 0.4)})
    b2 = n("ShaderNodeBump", {"Strength": 0.10, "Distance": 0.00015, "Height": ray, "Normal": b1.outputs[0]}, invert=True)
    n.pon(b, "Coat Normal", b2.outputs[0])
    b3 = n("ShaderNodeBump", {"Strength": 0.10, "Distance": 0.0002, "Height": fino}); n.pon(b, "Normal", b3.outputs[0])
    return m

def goma(nombre="goma", color=(0.012, 0.012, 0.013), rug=0.62):
    m, n, b, _ = nuevo(nombre)
    co = n("ShaderNodeTexCoord").outputs["Object"]
    pol = n.rango(n.ruido(co, 70, 5, 0.7), 0.45, 0.8, 0.0, 0.16)
    n.pon(b, "Base Color", n.mezcla(pol, color, (0.12, 0.115, 0.11)))
    n.pon(b, "Roughness", n.m("ADD", rug, n.m("MULTIPLY", n.ruido(co, 30, 3), 0.18))); n.pon(b, "Specular IOR Level", 0.42)
    n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.22, "Distance": 0.0003, "Height": n.ruido(co, 900, 2)}).outputs[0])
    return m

def aluminio(nombre="aluminio", eje="Z", color=(0.70, 0.71, 0.73), rug=0.24, aniso=0.65):
    """Metal torneado: reflejo estirado alrededor del eje de la pieza."""
    m, n, b, _ = nuevo(nombre)
    co = n("ShaderNodeTexCoord").outputs["Object"]
    at = n("ShaderNodeAttribute", attribute_name="hen").outputs["Fac"]
    n.pon(b, "Metallic", 1.0)
    n.pon(b, "Base Color", n.mezcla(n.m("MULTIPLY", n.rango(at, 0.35, 0.95), 0.85), n.mezcla(n.rango(n.ruido(co, 50, 4), 0.4, 0.7, 0, 0.25), color, (0.42, 0.42, 0.43)), (0.02, 0.02, 0.02)))
    s = {"X": (900, 8, 8), "Y": (8, 900, 8), "Z": (8, 8, 900)}[eje]
    vet = n("ShaderNodeTexNoise", {"Vector": n("ShaderNodeMapping", {"Vector": co, "Scale": s}).outputs[0], "Scale": 1.0, "Detail": 2.0}).outputs[0]
    n.pon(b, "Roughness", n.m("ADD", rug, n.m("MULTIPLY", n.m("SUBTRACT", vet, 0.5), 0.22)))
    n.pon(b, "Anisotropic", aniso)
    n.pon(b, "Tangent", n("ShaderNodeTangent", direction_type="RADIAL", axis=eje).outputs[0])
    n.pon(b, "Normal", n("ShaderNodeBump", {"Strength": 0.05, "Distance": 0.00008, "Height": vet}).outputs[0])
    return m

class Visor:
    """Vidrio negro con una matriz de LED detrás: los ojos se dibujan por cuadro en una imagen chica (un píxel = un LED)."""
    W, H, PX = 87, 61, 0.0024
    def __init__(s, nombre, fuerza=3.2):
        s.im = bpy.data.images.new(f"led-{nombre}", s.W, s.H, float_buffer=True); s.ha = bpy.data.images.new(f"halo-{nombre}", s.W, s.H, float_buffer=True)
        for i in (s.im, s.ha): i.colorspace_settings.name = "Non-Color"
        m, n, b, _ = nuevo(f"visor-{nombre}"); s.m = m
        tc = n("ShaderNodeTexCoord").outputs["Object"]
        g = n("ShaderNodeNewGeometry")
        inc = n("ShaderNodeVectorTransform", {"Vector": g.outputs["Incoming"]}, vector_type="VECTOR", convert_from="WORLD", convert_to="OBJECT").outputs[0]
        I = n("ShaderNodeSeparateXYZ", {"Vector": inc}); P = n("ShaderNodeSeparateXYZ", {"Vector": tc})
        # paralaje: el LED está 6 mm detrás del vidrio (refracción ~1,5)
        iy = n.m("MINIMUM", I.outputs["Y"], -0.15); k = n.m("DIVIDE", 0.0055 / 1.5, iy)
        x = n.m("MULTIPLY_ADD", I.outputs["X"], k, P.outputs["X"]); z = n.m("MULTIPLY_ADD", I.outputs["Z"], k, P.outputs["Z"])
        cx = n.m("ADD", n.m("DIVIDE", x, s.PX), s.W / 2); cz = n.m("ADD", n.m("DIVIDE", z, s.PX), s.H / 2)
        uv = n("ShaderNodeCombineXYZ", {"X": n.m("DIVIDE", cx, s.W), "Y": n.m("DIVIDE", cz, s.H)}).outputs[0]
        led = n("ShaderNodeTexImage", {"Vector": uv}, image=s.im, interpolation="Closest", extension="CLIP")
        halo = n("ShaderNodeTexImage", {"Vector": uv}, image=s.ha, interpolation="Cubic", extension="CLIP")
        fx = n.m("SUBTRACT", n.m("FRACT", cx), 0.5); fz = n.m("SUBTRACT", n.m("FRACT", cz), 0.5)
        r = n.m("SQRT", n.m("ADD", n.m("MULTIPLY", fx, fx), n.m("MULTIPLY", fz, fz)))
        punto = n.rango(r, 0.44, 0.26)
        em = n.v("ADD", n.v("SCALE", led.outputs[0], esc=n.m("ADD", n.m("MULTIPLY", punto, 1.0), 0.16)), n.v("SCALE", halo.outputs[0], esc=0.10))
        n.pon(b, "Emission Color", em); n.pon(b, "Emission Strength", fuerza)
        # LED apagados: puntitos grises que solo se ven de cerca
        dentro = n.m("MULTIPLY", n.m("LESS_THAN", n.m("ABSOLUTE", x), 0.099), n.m("LESS_THAN", n.m("ABSOLUTE", z), 0.068))
        n.pon(b, "Base Color", n.mezcla(n.m("MULTIPLY", n.m("MULTIPLY", punto, dentro), 0.35), (0.0025, 0.0026, 0.003), (0.030, 0.031, 0.034)))
        hue = n.rango(n.ruido(tc, 14, 6, 0.68, 1.4), 0.50, 0.72)
        n.pon(b, "Roughness", 0.35); n.pon(b, "Specular IOR Level", 0.0)
        n.pon(b, "Coat Weight", 1.0); n.pon(b, "Coat IOR", 1.52); n.pon(b, "Coat Roughness", n.m("MULTIPLY", hue, 0.16)); sin_muestreo(m)
    def pinta(s, forma, color=(0.16, 0.80, 1.0), abre=1.0, mira=(0, 0), nivel=1.0):
        yy, xx = np.mgrid[0:s.H, 0:s.W]
        X = (xx + 0.5 - s.W / 2) * s.PX - mira[0] * 0.012; Z = (yy + 0.5 - s.H / 2) * s.PX - mira[1] * 0.010
        a = np.zeros((s.H, s.W))
        for lado in (-1, 1):
            u = X - lado * 0.043; v = Z - 0.004
            if forma in ("normal", "sorpresa", "alerta", "serio", "duda"):
                w, h = {"normal": (0.0150, 0.0205), "sorpresa": (0.0185, 0.0235), "alerta": (0.0165, 0.0190), "serio": (0.0165, 0.0170), "duda": (0.0150, 0.0205)}[forma]
                h = max(0.0016, h * abre)
                d = ((np.abs(u) / w) ** 2.7 + (np.abs(v) / h) ** 2.7) ** (1 / 2.7) - 1
                e = np.clip(0.5 - d * min(w, h) / s.PX, 0, 1)
                if forma in ("alerta", "serio"): e *= np.clip(0.5 - (v - 0.006 - 0.42 * u * lado) / s.PX, 0, 1)
                if forma == "duda" and lado == 1: e *= np.clip(0.5 - (v - 0.006) / s.PX, 0, 1)
            elif forma == "feliz":
                r = np.sqrt(u ** 2 + (v + 0.010) ** 2); e = np.clip(0.5 - (np.abs(r - 0.0165) - 0.0040) / s.PX, 0, 1) * (v > -0.0085)
            else:  # dormido
                e = np.clip(0.5 - (np.maximum(np.abs(u) - 0.015, np.abs(v + 0.004) - 0.0016)) / s.PX, 0, 1)
            a = np.maximum(a, e)
        from scipy.ndimage import gaussian_filter
        h = gaussian_filter(a, 5.0) * 1.6
        for im, k in ((s.im, a), (s.ha, h)):
            p = np.ones((s.H, s.W, 4), np.float32); p[..., :3] = (k * nivel)[..., None] * np.asarray(color)
            im.pixels.foreach_set(p.ravel()); im.update(); im.update_tag()
        s.m.node_tree.update_tag(); s.m.update_tag()  # con datos persistentes, Cycles solo vuelve a leer la imagen si el material avisa que cambió

def mirar(o, a, giro=0.0):
    q = (Vector(a) - Vector(o.location)).to_track_quat("-Z", "Y")
    o.rotation_mode = "QUATERNION"; o.rotation_quaternion = q @ Euler((0, 0, giro)).to_quaternion()

def luz(nombre, loc, a, energia, tam=(1, 1), color=(1, 1, 1), tipo="AREA", dispersion=None):
    d = bpy.data.lights.new(nombre, tipo); d.energy = energia; d.color = color
    if tipo == "AREA":
        d.shape = "RECTANGLE"; d.size, d.size_y = tam
        if dispersion is not None: d.spread = dispersion
    elif tipo in ("SPOT", "POINT"): d.shadow_soft_size = tam[0]
    if tipo == "SPOT" and dispersion is not None: d.spot_size = dispersion; d.spot_blend = 0.6
    o = bpy.data.objects.new(nombre, d); o.location = loc; bpy.context.scene.collection.objects.link(o); mirar(o, a)
    return o

def temp(k):
    """Color de una luz por temperatura (kelvin), aproximado y normalizado."""
    t = k / 100.0
    r = 255 if t <= 66 else 329.7 * (t - 60) ** -0.1332
    g = 99.47 * math.log(t) - 161.12 if t <= 66 else 288.12 * (t - 60) ** -0.0755
    b = 255 if t >= 66 else (0 if t <= 19 else 138.52 * math.log(t - 10) - 305.04)
    c = np.clip(np.array([r, g, b]) / 255, 0, 1) ** 2.2
    return tuple(c / c.max())

def malla_obj(nombre, V, C, N=None, attrs=None, mat=None, enlazar=True):
    me = bpy.data.meshes.new(nombre)
    me.vertices.add(len(V)); me.vertices.foreach_set("co", np.asarray(V, np.float32).ravel())
    me.loops.add(C.size); me.loops.foreach_set("vertex_index", np.asarray(C, np.int32).ravel())
    me.polygons.add(len(C)); me.polygons.foreach_set("loop_start", np.arange(0, C.size, C.shape[1], dtype=np.int32))
    me.update(calc_edges=True)
    me.polygons.foreach_set("use_smooth", np.ones(len(C), bool))
    for k, v in (attrs or {}).items():
        a = me.attributes.new(k, "FLOAT", "POINT"); a.data.foreach_set("value", np.asarray(v, np.float32))
    if N is not None: me.normals_split_custom_set_from_vertices(np.asarray(N, np.float32))
    if mat: me.materials.append(mat)
    if not enlazar: return me
    o = bpy.data.objects.new(nombre, me); bpy.context.scene.collection.objects.link(o)
    return o

def excluye(luces, objs, nombre="sin"):
    """Esas luces no tocan esos objetos (p. ej. los visores, para que un reflejo no tape los ojos)."""
    c = bpy.data.collections.new(nombre)
    for o in objs: c.objects.link(o)
    for q in c.collection_objects: q.light_linking.link_state = "EXCLUDE"
    for l in luces: l.light_linking.receiver_collection = c
