"""
Vitrina 3D: un salón oscuro con piso negro que refleja, una fila de paneles iluminados con las fotos reales de los
carros (como cajas de luz) y la cámara que pasa frente a cada uno hasta llegar al logo de la marca en metal.
Los textos (nombre, precio) los pone después la plantilla "pro" de Remotion. La cámara se detiene frente a cada panel
(--pausa cuadros, con una deriva lenta) y viaja rápido al siguiente (--viaje cuadros, con desenfoque de movimiento):
el panel i está de frente desde el cuadro 25 + (pausa+viaje)·i durante `pausa` cuadros (a 30 por segundo), y el
logo al final. El script imprime los tiempos en segundos para armar el guion.

  python blender/vitrina.py -- --insumos insumos/ --fotos a.jpg,b.jpg,... --salida cuadros/ --ini 1 --fin 360 \
      [--ancho 1080 --alto 1920 --muestras 32]
"""
import bpy, json, math, sys, argparse, os
from mathutils import Vector

a = argparse.ArgumentParser()
a.add_argument("--insumos", default="")
a.add_argument("--fotos", required=True)
a.add_argument("--salida", required=True)
a.add_argument("--ini", type=int, default=1)
a.add_argument("--fin", type=int, default=360)
a.add_argument("--ancho", type=int, default=1080)
a.add_argument("--alto", type=int, default=1920)
a.add_argument("--muestras", type=int, default=32)
a.add_argument("--pausa", type=int, default=54)
a.add_argument("--viaje", type=int, default=22)
args = a.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])

fotos = []
for f in args.fotos.split(","):
    for base in (f, os.path.join(args.insumos, "fotos", "instagram", f), os.path.join(args.insumos, "fotos", f), os.path.join(args.insumos, f)):
        if os.path.exists(base):
            fotos.append(base)
            break
    else:
        raise SystemExit(f"No encuentro la foto {f}")

bpy.ops.wm.read_factory_settings(use_empty=True)
esc = bpy.context.scene
esc.render.engine = "CYCLES"
esc.cycles.device = "CPU"
esc.cycles.samples = args.muestras
esc.cycles.use_denoising = True
esc.cycles.max_bounces = 5
esc.cycles.diffuse_bounces = 2
esc.cycles.glossy_bounces = 3
esc.render.resolution_x, esc.render.resolution_y = args.ancho, args.alto
esc.render.fps = 30
esc.render.use_motion_blur = True  # los viajes entre paneles son rápidos: el desenfoque los hace ver de cámara real
esc.render.motion_blur_shutter = 0.5
esc.render.image_settings.file_format = "PNG"
esc.render.image_settings.color_mode = "RGB"
try:
    esc.view_settings.view_transform = "AgX"
    esc.view_settings.look = "AgX - Punchy"
except Exception:
    pass

def mirar(o, objetivo):
    o.rotation_euler = (Vector(objetivo) - o.location).to_track_quat("-Z", "Y").to_euler()

def principled(nombre, color, rugosidad, metal=0.0):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rugosidad
    b.inputs["Metallic"].default_value = metal
    return m

# --- Piso negro brillante y paredes lejanas ---
bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, 0))
piso = bpy.context.active_object
mp = principled("piso", (0.005, 0.005, 0.006), 0.12)
mp.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0.6
piso.data.materials.append(mp)
mundo = bpy.data.worlds.new("mundo")
esc.world = mundo
mundo.use_nodes = True
mundo.node_tree.nodes["Background"].inputs["Color"].default_value = (0.001, 0.001, 0.0014, 1)

# --- Paneles: caja de luz con la foto (4:5), marco metálico y una base ---
PASO = 3.4
ALTO = 2.1
marco_mat = principled("marco", (0.6, 0.6, 0.62), 0.22, 1.0)
base_mat = principled("base", (0.01, 0.01, 0.012), 0.3)
xs = []
for i, ruta in enumerate(fotos):
    img = bpy.data.images.load(ruta)
    w, h = img.size
    ancho = ALTO * w / h
    x = i * PASO
    xs.append(x)
    bpy.ops.mesh.primitive_plane_add(size=1, location=(x, 0, 0.32 + ALTO / 2), rotation=(math.radians(90), 0, math.radians(-10)))
    p = bpy.context.active_object
    p.scale = (ancho, ALTO, 1)
    m = bpy.data.materials.new(f"foto{i}")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.remove(nt.nodes["Principled BSDF"])
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 2.6
    hsv = nt.nodes.new("ShaderNodeHueSaturation")
    hsv.inputs["Saturation"].default_value = 1.18
    nt.links.new(tex.outputs["Color"], hsv.inputs["Color"])
    nt.links.new(hsv.outputs["Color"], em.inputs["Color"])
    nt.links.new(em.outputs["Emission"], nt.nodes["Material Output"].inputs["Surface"])
    p.data.materials.append(m)
    # marco: un cubo un poco más grande detrás del panel
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, 0, 0.32 + ALTO / 2), rotation=(0, 0, math.radians(-10)))
    c = bpy.context.active_object
    c.scale = (ancho + 0.08, 0.06, ALTO + 0.08)
    c.location += Vector((math.sin(math.radians(10)) * -0.035, math.cos(math.radians(10)) * 0.035, 0))
    c.data.materials.append(marco_mat)
    # base negra
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, 0.02, 0.14), rotation=(0, 0, math.radians(-10)))
    b = bpy.context.active_object
    b.scale = (ancho * 0.7, 0.45, 0.28)
    b.data.materials.append(base_mat)
    # luz cenital cálida sobre cada panel (charco de luz en el piso)
    d = bpy.data.lights.new(f"spot{i}", "SPOT")
    d.energy = 450
    d.spot_size = math.radians(55)
    d.spot_blend = 0.6
    d.color = (1.0, 0.86, 0.7)
    o = bpy.data.objects.new(f"spot{i}", d)
    o.location = (x, -1.3, 4.2)
    esc.collection.objects.link(o)
    mirar(o, (x, -0.6, 0))

# --- Pared del fondo con franjas verticales de luz entre paneles (profundidad de salón) ---
pared_mat = principled("pared", (0.012, 0.012, 0.014), 0.55)
largo_pared = (len(fotos) + 2) * PASO + 8
bpy.ops.mesh.primitive_plane_add(size=1, location=(largo_pared / 2 - 4, 2.6, 2.5), rotation=(math.radians(90), 0, 0))
pared = bpy.context.active_object
pared.scale = (largo_pared, 5, 1)
pared.data.materials.append(pared_mat)
barra = bpy.data.materials.new("barra")
barra.use_nodes = True
ntb = barra.node_tree
ntb.nodes.remove(ntb.nodes["Principled BSDF"])
emb = ntb.nodes.new("ShaderNodeEmission")
emb.inputs["Strength"].default_value = 4.0
emb.inputs["Color"].default_value = (1.0, 0.86, 0.66, 1)
ntb.links.new(emb.outputs["Emission"], ntb.nodes["Material Output"].inputs["Surface"])
for k in range(len(fotos) + 1):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(k * PASO - PASO / 2, 2.55, 2.0))
    b = bpy.context.active_object
    b.scale = (0.035, 0.02, 3.6)
    b.data.materials.append(barra)

# --- Franjas de luz en el techo a lo largo del salón (dan profundidad y se reflejan en el piso) ---
franja = bpy.data.materials.new("franja")
franja.use_nodes = True
nt = franja.node_tree
nt.nodes.remove(nt.nodes["Principled BSDF"])
em = nt.nodes.new("ShaderNodeEmission")
em.inputs["Strength"].default_value = 6.0
em.inputs["Color"].default_value = (1.0, 0.93, 0.85, 1)
nt.links.new(em.outputs["Emission"], nt.nodes["Material Output"].inputs["Surface"])
largo = (len(fotos) + 1) * PASO + 6
for yy in (-1.2, -3.2):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(largo / 2 - 3, yy, 3.9))
    t = bpy.context.active_object
    t.scale = (largo, 0.06, 0.02)
    t.data.materials.append(franja)

# --- Logo en metal al final ---
x_logo = xs[-1] + PASO * 0.9
ruta_logo = os.path.join(args.insumos, "logo-poligonos.json")
if os.path.exists(ruta_logo):
    datos = json.load(open(ruta_logo))
    cur = bpy.data.curves.new("logo", "CURVE")
    cur.dimensions = "2D"
    cur.fill_mode = "BOTH"
    cur.extrude = 0.045
    cur.bevel_depth = 0.006
    cur.bevel_resolution = 3
    for pol in datos["poligonos"]:
        s = cur.splines.new("POLY")
        s.points.add(len(pol["p"]) - 1)
        for k, (px, py) in enumerate(pol["p"]):
            s.points[k].co = (px, py, 0, 1)
        s.use_cyclic_u = True
    logo = bpy.data.objects.new("logo", cur)
    esc.collection.objects.link(logo)
    logo.scale = (1.5, 1.5, 1.5)
    logo.rotation_euler = (math.radians(90), 0, 0)
    logo.location = (x_logo, 0.6, 0.76)
    logo.data.materials.append(principled("metal", (0.8, 0.8, 0.82), 0.16, 1.0))
    for nombre, loc, e, col in (("lc", (x_logo - 2, 2.8, 2.4), 500, (1, 0.62, 0.32)), ("lf", (x_logo + 2.2, 2.6, 2), 380, (0.55, 0.7, 1))):
        d = bpy.data.lights.new(nombre, "AREA")
        d.energy, d.color, d.size = e, col, 2
        o = bpy.data.objects.new(nombre, d)
        o.location = loc
        o.visible_glossy = False  # sin cuadros de luz reflejados en el piso
        esc.collection.objects.link(o)
        mirar(o, (x_logo, 0.6, 0.8))
    # caja de luz que solo se refleja en el metal
    bpy.ops.mesh.primitive_plane_add(size=1, location=(x_logo, -5, 2.8), rotation=(math.radians(70), 0, 0))
    caja = bpy.context.active_object
    caja.scale = (7, 2.2, 1)
    me = bpy.data.materials.new("caja")
    me.use_nodes = True
    nt = me.node_tree
    nt.nodes.remove(nt.nodes["Principled BSDF"])
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 3.0
    nt.links.new(em.outputs["Emission"], nt.nodes["Material Output"].inputs["Surface"])
    caja.data.materials.append(me)
    caja.visible_camera = False
    caja.visible_diffuse = False

# --- Cámara: se detiene frente a cada panel (deriva lenta) y viaja rápido al siguiente; termina de frente al logo ---
cd = bpy.data.cameras.new("cam")
cd.lens = 28
cd.dof.use_dof = True
cd.dof.aperture_fstop = 2.8
cam = bpy.data.objects.new("cam", cd)
esc.collection.objects.link(cam)
esc.camera = cam
foco = bpy.data.objects.new("foco", None)
esc.collection.objects.link(foco)
cd.dof.focus_object = foco
P, V = args.pausa, args.viaje
claves = [(1, (xs[0] - 3.0, -4.2, 1.0), (xs[0] - 0.5, 0, 1.3))]
tiempos = []
for i, x in enumerate(xs):
    llega = 25 + (P + V) * i
    claves.append((llega, (x - 1.4, -3.3, 1.12), (x + 0.25, 0, 1.32)))
    claves.append((llega + P, (x - 1.1, -3.4, 1.08), (x + 0.35, 0, 1.32)))
    tiempos.append((round(llega / 30, 2), round((llega + P) / 30, 2)))
llega_logo = claves[-1][0] + V + 8
fin = llega_logo + 55
claves.append((llega_logo, (x_logo - 0.4, -3.7, 0.95), (x_logo, 0.6, 0.95)))
claves.append((fin, (x_logo, -3.5, 0.95), (x_logo, 0.6, 0.95)))
for f, p, m in claves:
    cam.location = p
    foco.location = m
    mirar(cam, m)
    cam.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_euler", frame=f)
    foco.keyframe_insert("location", frame=f)
print("paneles de frente (s):", json.dumps(tiempos), "logo desde", round(llega_logo / 30, 2), flush=True)
esc.frame_start, esc.frame_end = 1, fin
for o in (cam, foco):
    for fc in o.animation_data.action.fcurves:
        for k in fc.keyframe_points:
            k.interpolation = "BEZIER"
            k.handle_left_type = k.handle_right_type = "AUTO_CLAMPED"  # sin pasarse de largo en las pausas
print(f"cuadros totales: {fin}", flush=True)

for f in range(args.ini, min(args.fin, fin) + 1):
    esc.frame_set(f)
    esc.render.filepath = f"{args.salida}/{f:04d}.png"
    bpy.ops.render.render(write_still=True)
    print(f"cuadro {f} listo", flush=True)
