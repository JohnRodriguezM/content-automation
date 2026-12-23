"""Arma el robot (robot.py) en Blender: piezas compartidas entre copias, articulaciones como vacíos y manos que alcanzan un punto."""
import bpy, math, numpy as np
from mathutils import Vector, Matrix, Euler, Quaternion
import robot as R, mat as M

_mat = {}
def materiales():
    if _mat and _mat["goma"].name in bpy.data.materials: return _mat
    _mat.clear()
    _mat.update(carcasa=M.pintura("carcasa"), blanco=M.pintura("blanco", (0.62, 0.61, 0.59), capa=0.35, rug=0.42), goma=M.goma(), goma_gris=M.goma("goma_gris", (0.035, 0.036, 0.038), 0.55),
        aluminio=M.aluminio("aluminio", "Z"), aluminio_x=M.aluminio("aluminio_x", "X"), aluminio_z=M.aluminio("aluminio_z", "Z"), acero=M.simple("acero", (0.30, 0.30, 0.31), 0.3, 1.0),
        visor=M.simple("visor", (0.003, 0.003, 0.003), 0.05))
    for k, c, f in (("led_rojo", (1.0, 0.05, 0.03), 5.0), ("led_verde", (0.05, 1.0, 0.35), 4.0), ("luz_antena", (1.0, 0.62, 0.12), 3.0)):
        _mat[k] = M.simple(k, c, 0.25, 0.0, Emission_Color=c, Emission_Strength=f, Coat_Weight=0.8)
    return _mat
_malla = {}
def pieza(nombre, cal):
    k = f"{nombre}@{cal}"
    if k in _malla and k in bpy.data.meshes: return bpy.data.meshes[k]
    V, C, N, A = R.geometria(nombre, cal)
    _malla[k] = M.malla_obj(k, V, C, N, {"hen": A[:, 0], "ari": A[:, 1]}, materiales()[R.PIEZAS[nombre][4]], enlazar=False)
    return _malla[k]

class Robot:
    ALTO = 0.605
    def __init__(s, nombre="r", color=(0.03, 0.30, 0.62), cal=1.0, piernas=True, manos=True, pos=(0, 0, 0), giro=0.0, esc=1.0, fuerza=3.2):
        s.n = nombre; s.cal = cal; s.color = (*color, 1); s.ob = []
        s.raiz = s.vacio("raiz", None, pos); s.raiz.rotation_euler = (0, 0, giro); s.raiz.scale = (esc,) * 3
        s.torso = s.vacio("torso", s.raiz, (0, 0, 0.325))
        for p in ("tor_carcasa", "tor_panel", "tor_fondo", "tor_led1", "tor_led2", "tor_tornillos"): s.pon(p, s.torso)
        s.cuello = s.vacio("cuello", s.torso, (0, 0.004, 0.147))
        s.pon("cuello_fuelle", s.cuello); s.pon("cuello_aros", s.cuello)
        s.cabeza = s.vacio("cabeza", s.cuello, (0, 0, 0.028))
        s.craneo = s.vacio("craneo", s.cabeza, (0, -0.008, 0.105))
        for p in ("cab_carcasa", "cab_junta", "antena_base", "antena_bola", "cab_tornillos"): s.pon(p, s.craneo)
        s.visor = M.Visor(nombre, fuerza); v = s.pon("cab_visor", s.craneo); v.material_slots[0].link = "OBJECT"; v.material_slots[0].material = s.visor.m
        for lado in (1, -1):
            for p in ("oreja_aro", "oreja_disco"): s.pon(p, s.craneo, rot=(0, 0, 0 if lado == 1 else math.pi))
        s.visor.pinta("normal")
        s.br = {}
        for lado in (1, -1):
            h = s.vacio(f"hombro{lado}", s.torso, (lado * 0.133, 0, 0.056)); s.pon("hombro_bola", h); s.pon("hombro_aro", h, rot=(0, 0, 0 if lado == 1 else math.pi), loc=(0, 0, 0))
            b = s.vacio(f"brazo{lado}", h, (lado * 0.022, 0, 0)); s.pon("brazo_sup", b)
            c = s.vacio(f"codo{lado}", b, (0, 0, -0.1215)); s.pon("codo", c); s.pon("antebrazo", c); s.pon("muneca", c)
            m = s.vacio(f"mano{lado}", c, (0, 0, -0.122)); dedos = []
            if manos:
                s.pon("palma", m)
                for x in (-0.019, 0.0, 0.019): dedos.append(s.dedo(m, (x, -0.001, -0.056), 0.0, f"{lado}{x}"))
                pul = s.vacio(f"pulgar{lado}", m, (-lado * 0.026, -0.004, -0.020)); pul.rotation_euler = (math.radians(-18), math.radians(lado * 48), math.radians(lado * -62)); dedos.append(s.dedo(pul, (0, 0, 0), 0.0, f"p{lado}"))
            s.br[lado] = dict(hombro=h, brazo=b, codo=c, mano=m, dedos=dedos)
        s.pi = {}
        if piernas:
            for lado in (1, -1):
                k = s.vacio(f"cadera{lado}", s.raiz, (lado * 0.056, 0, 0.190)); s.pi[lado] = k
                for p in ("cadera", "pierna", "tobillo", "pie"): s.pon(p, k)
        s.cierra(1, 0.42); s.cierra(-1, 0.42); s.brazo(1, 0.12, 0.05, 0.25); s.brazo(-1, 0.12, 0.05, 0.25)
    def vacio(s, nombre, padre, loc):
        o = bpy.data.objects.new(f"{s.n}.{nombre}", None); bpy.context.scene.collection.objects.link(o); o.parent = padre; o.location = loc; o.empty_display_size = 0.02
        return o
    def pon(s, p, padre, rot=(0, 0, 0), loc=(0, 0, 0)):
        o = bpy.data.objects.new(f"{s.n}.{p}", pieza(p, s.cal)); bpy.context.scene.collection.objects.link(o); o.parent = padre; o.rotation_euler = rot; o.location = loc; o.color = s.color; s.ob.append(o)
        return o
    def dedo(s, padre, loc, abre, id):
        a = s.vacio(f"d{id}a", padre, loc); s.pon("falange_a", a); s.pon("nudillo_a", a)
        b = s.vacio(f"d{id}b", a, (0, 0, -0.031)); s.pon("falange_b", b); s.pon("nudillo_b", b)
        c = s.vacio(f"d{id}c", b, (0, 0, -0.025)); s.pon("yema", c); s.pon("nudillo_b", c)
        return a, b, c
    # ---- poses (radianes) ----
    def cierra(s, lado, k, pulgar=None):
        """k: 0 mano abierta, 1 puño."""
        for i, (a, b, c) in enumerate(s.br[lado]["dedos"]):
            q = k if i < 3 or pulgar is None else pulgar
            f = (0.25 + 1.15 * q, 0.20 + 1.25 * q, 0.15 + 0.85 * q) if i < 3 else (0.10 + 0.55 * q, 0.10 + 0.8 * q, 0.10 + 0.6 * q)
            for o, x in zip((a, b, c), f): o.rotation_euler = (-x, 0, 0)
    def brazo(s, lado, adelante, abre, codo, gira=0.0, muneca=None):
        muneca = muneca or (0.10, 0, -lado * 1.30)  # en reposo la palma mira al cuerpo
        d = s.br[lado]
        d["hombro"].rotation_mode = "XYZ"; d["hombro"].rotation_euler = (0, 0, 0)
        d["brazo"].rotation_mode = "XYZ"; d["brazo"].rotation_euler = (-adelante, lado * -abre, lado * gira); d["codo"].rotation_mode = "XYZ"; d["codo"].rotation_euler = (-codo, 0, 0); d["mano"].rotation_mode = "XYZ"; d["mano"].rotation_euler = muneca
    def alcanza(s, lado, p, polo=(0, 1.0, -0.6), mano=None):
        """Cinemática inversa: lleva la muñeca al punto p (mundo). `mano`: dirección (mundo) hacia donde apuntan los dedos, y opcional la palma."""
        bpy.context.view_layer.update()
        d = s.br[lado]; T = s.torso.matrix_world.inverted(); o = d["hombro"].location + Vector((lado * 0.022, 0, 0))
        t = T @ Vector(p) - o; L1, L2 = 0.1215, 0.122; D = min(max(t.length, 0.03), L1 + L2 - 1e-4); u = t.normalized()
        q = T.to_3x3() @ Vector(polo); q = (Vector((lado * 0.35, 0, 0)) + q); w = (q - u * q.dot(u)).normalized()
        a = math.acos(max(-1, min(1, (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D)))); e = u * (L1 * math.cos(a)) + w * (L1 * math.sin(a))
        z = -(e.normalized()); f2 = (u * D - e).normalized(); x = z.cross(f2); x = x.normalized() if x.length > 1e-5 else Vector((1, 0, 0))
        # eje X del codo: la flexión (rotación negativa en X) debe llevar -Z hacia f2
        y = z.cross(x); mb = Matrix((x, y, z)).transposed()
        if (mb.inverted() @ f2).y > 0: x = -x; y = z.cross(x); mb = Matrix((x, y, z)).transposed()
        d["brazo"].rotation_mode = "QUATERNION"; d["brazo"].rotation_quaternion = mb.to_quaternion()
        l = mb.inverted() @ f2; d["codo"].rotation_mode = "XYZ"; d["codo"].rotation_euler = (math.atan2(l.y, -l.z), 0, 0)
        if mano is not None:
            bpy.context.view_layer.update()
            ap, pal = (mano if isinstance(mano[0], (tuple, list, Vector)) else (mano, None)); K = d["codo"].matrix_world.to_3x3().normalized().inverted()
            z = -(K @ Vector(ap)).normalized(); pv = K @ Vector(pal) if pal is not None else Vector((0, -1, 0)); y = -(pv - z * pv.dot(z)).normalized(); x = y.cross(z)
            d["mano"].rotation_mode = "QUATERNION"; d["mano"].rotation_quaternion = Matrix((x, y, z)).transposed().to_quaternion()
    def lleva(s, lado, ob, punta, meta, polo=(0, 1.0, -0.6), mano=None, vueltas=3):
        """Como alcanza, pero lo que llega a `meta` es el punto local `punta` del objeto `ob` (la punta del cautín, una yema)."""
        meta = Vector(meta); w = meta + Vector((-0.05, 0, 0.12))
        for _ in range(vueltas):
            s.alcanza(lado, w, polo, mano); bpy.context.view_layer.update(); w = w + (meta - ob.matrix_world @ Vector(punta))
        s.alcanza(lado, w, polo, mano)
    def cara(s, giro=0.0, sube=0.0, ladea=0.0):
        s.cabeza.rotation_euler = (sube, ladea, giro); s.cuello.rotation_euler = (sube * 0.25, ladea * 0.25, giro * 0.2)
    def huesos(s):
        out = [s.raiz, s.torso, s.cuello, s.cabeza]
        for d in s.br.values(): out += [d["brazo"], d["codo"], d["mano"]] + [o for t in d["dedos"] for o in t]
        return out + list(s.pi.values())
    def clave(s, f):
        for o in s.huesos():
            o.keyframe_insert("location", frame=f); o.keyframe_insert("rotation_quaternion" if o.rotation_mode == "QUATERNION" else "rotation_euler", frame=f)
