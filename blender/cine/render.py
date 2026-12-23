"""
Render de una toma de cine (blender/cine/tomas/<toma>.py) en Cycles.

  python blender/cine/render.py --toma chip --salida cuadros --ini 1 --fin 120 [--foto 60] [--dur 4.2] [--ancho 1080 --alto 1920] [--muestras 64] [--p '{"texto":"MODEL 8"}']

Cada toma define DUR (segundos) y arma(p) -> Toma, con anima(t) que mueve todo según el segundo t. Aquí se fijan claves cuadro a
cuadro para que el desenfoque de movimiento salga de la cámara y no de un truco.
"""
import sys, os, json, time, argparse, importlib
AQ = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [AQ, os.path.join(AQ, "tomas")]
import bpy, base, post

def main():
    a = argparse.ArgumentParser()
    a.add_argument("--toma", required=True); a.add_argument("--salida", required=True); a.add_argument("--ini", type=int, default=1); a.add_argument("--fin", type=int, default=0)
    a.add_argument("--foto", type=int, default=0); a.add_argument("--ancho", type=int, default=1080); a.add_argument("--alto", type=int, default=1920); a.add_argument("--muestras", type=int, default=64)
    a.add_argument("--umbral", type=float, default=0.04); a.add_argument("--p", default="{}"); a.add_argument("--fps", type=int, default=24); a.add_argument("--dur", type=float, default=0); a.add_argument("--formato", default="png"); a.add_argument("--paso", type=int, default=1)
    o = a.parse_args(); t0 = time.time()
    mod = importlib.import_module(o.toma); p = json.loads(o.p); foto = o.foto > 0; mod.DUR = o.dur or mod.DUR  # la toma dura lo que dura su frase
    e = base.escena(o.ancho, o.alto, o.muestras, o.umbral, o.fps, desenfoque=True)
    T = mod.arma(p); fin = o.fin or int(mod.DUR * o.fps)
    ini, fin = (o.foto, o.foto) if foto else (o.ini, fin)
    e.frame_start, e.frame_end = 1, max(fin, 2)
    for f in range(ini - 1, fin + 2):  # claves de todo lo que se mueve, un cuadro antes y uno después
        T.anima((f - 1) / o.fps)
        for ob in T.mov:
            for k in ("location", "rotation_quaternion" if ob.rotation_mode == "QUATERNION" else "rotation_euler", "scale"): ob.keyframe_insert(k, frame=f)
        for ob, k in T.props: ob.keyframe_insert(k, frame=f)
    for ac in bpy.data.actions:
        try: curvas = ac.layers[0].strips[0].channelbags
        except Exception: curvas = []
        for cb in curvas:
            for fc in cb.fcurves:
                for kp in fc.keyframe_points: kp.interpolation = "LINEAR"
    if not e.compositing_node_group: post.lente(**(getattr(T, "lente", None) or getattr(mod, "LENTE", {})))
    os.makedirs(o.salida, exist_ok=True); print(f"armado {time.time() - t0:.0f} s", flush=True)
    if T.esquinas or T.puntos: json.dump(T.exporta(ini, fin, o.fps), open(os.path.join(o.salida, f"esquinas-{ini:04d}.json"), "w"))
    if o.formato == "jpg": e.render.image_settings.file_format = "JPEG"; e.render.image_settings.quality = 95
    for f in range(ini, fin + 1, o.paso):
        t1 = time.time(); e.frame_set(f)
        if T.vivo: T.vivo((f - 1) / o.fps)
        e.render.filepath = os.path.abspath(os.path.join(o.salida, f"{f:04d}.{o.formato}"))
        bpy.ops.render.render(write_still=True); print(f"cuadro {f} listo {time.time() - t1:.0f} s", flush=True)
main()
