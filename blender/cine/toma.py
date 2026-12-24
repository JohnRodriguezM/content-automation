"""Lo que comparten las tomas: curvas de movimiento, pulso de cámara al hombro y exportar las esquinas de una pantalla."""
import bpy, math
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

def lim(x, a=0.0, b=1.0): return max(a, min(b, x))
def suave(x): x = lim(x); return x * x * x * (x * (x * 6 - 15) + 10)
def sale(x): return 1 - (1 - lim(x)) ** 3
def entra(x): return lim(x) ** 3
def mix(a, b, k): return a + (b - a) * k
def mezv(a, b, k): return tuple(mix(x, y, k) for x, y in zip(a, b))
def rebote(t, f=2.2, a=5.0): return 1 - math.exp(-a * max(t, 0)) * math.cos(2 * math.pi * f * max(t, 0))
def pulso(t, s=1.0, sem=0.0):
    """Temblor de cámara real: suma de ondas lentas que no se repiten."""
    f = lambda k, w: math.sin(t * w + sem * 7.1 + k * 2.3) * 0.6 + math.sin(t * w * 2.17 + k * 5.1 + sem) * 0.28 + math.sin(t * w * 4.9 + k) * 0.12
    return (f(0, 1.1) * s, f(1, 0.9) * s, f(2, 1.3) * s)

class Toma:
    def __init__(s): s.mov = []; s.props = []; s.vivo = None; s.anima = lambda t: None; s.esquinas = None; s.puntos = None
    def camara(s, cam, ruta, dur, curva=suave, temblor=0.0012, sem=1.0):
        """ruta: [(k, posición, a dónde mira, punto de foco, lente)] con k de 0 a 1."""
        from mat import mirar
        s.mov.append(cam); s.props += [(cam.data, "lens")]; s.props += [(cam.data.dof, "focus_distance")]
        def mueve(t):
            k = curva(t / dur) if curva else lim(t / dur)
            for i in range(len(ruta) - 1):
                if k <= ruta[i + 1][0] or i == len(ruta) - 2: a, b = ruta[i], ruta[i + 1]; break
            q = lim((k - a[0]) / max(1e-6, b[0] - a[0])); n = pulso(t, temblor, sem)
            cam.location = Vector(mezv(a[1], b[1], q)) + Vector(n); mi = Vector(mezv(a[2], b[2], q)) + Vector((n[1] * 0.8, n[2] * 0.8, n[0] * 0.8)); mirar(cam, mi)
            cam.data.lens = mix(a[4], b[4], q); fo = Vector(mezv(a[3], b[3], q)); d = cam.rotation_quaternion @ Vector((0, 0, -1)); cam.data.dof.focus_distance = max(0.01, (fo - cam.location).dot(d))
        return mueve
    def exporta(s, ini, fin, fps):
        """Por cuadro: e = esquinas de la pantalla (0..1, desde arriba a la izquierda) para pegarle el contenido vivo (e2, e3 si hay más superficies); p = puntos sueltos [x, y, distancia]."""
        e = bpy.context.scene; out = {}
        for f in range(ini, fin + 1):
            e.frame_set(f); bpy.context.view_layer.update(); q = out[f] = {}
            for k, (ob, pts) in enumerate(s.esquinas if isinstance(s.esquinas, list) else [s.esquinas] if s.esquinas else []): q["e" if k == 0 else f"e{k + 1}"] = [[round(c.x, 5), round(1 - c.y, 5)] for c in (world_to_camera_view(e, e.camera, ob.matrix_world @ Vector(p)) for p in pts)]
            if s.puntos: q["p"] = [[round(c.x, 4), round(1 - c.y, 4), round(c.z, 3)] for c in (world_to_camera_view(e, e.camera, Vector(p)) for p in s.puntos)]
        return out
