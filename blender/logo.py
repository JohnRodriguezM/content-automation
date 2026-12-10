"""
Intro 3D de una marca: su logo en metal, de pie sobre un piso negro que refleja, con una luz que barre las aristas
y la cámara que se acerca. Lo corre .github/workflows/blender.yml (Blender 4.2, Cycles en CPU) por tramos de
cuadros; el logo llega como polígonos (logo-poligonos.json en material/3d del cliente), nunca desde el repo.

  python blender/logo.py -- --insumos insumos/ --salida cuadros/ --ini 1 --fin 150 \
      [--ancho 1080 --alto 1920 --muestras 64 --metal plata|oro|grafito]
"""
import bpy, json, math, sys, argparse
from mathutils import Vector

a = argparse.ArgumentParser()
a.add_argument("--poligonos", default="")
a.add_argument("--insumos", default="")
a.add_argument("--salida", required=True)
a.add_argument("--ini", type=int, default=1)
a.add_argument("--fin", type=int, default=150)
a.add_argument("--ancho", type=int, default=1080)
a.add_argument("--alto", type=int, default=1920)
a.add_argument("--muestras", type=int, default=64)
a.add_argument("--metal", default="plata")
a.add_argument("--blend", default="")
args = a.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])

bpy.ops.wm.read_factory_settings(use_empty=True)
esc = bpy.context.scene
esc.render.engine = "CYCLES"
esc.cycles.device = "CPU"
esc.cycles.samples = args.muestras
esc.cycles.use_denoising = True
esc.cycles.max_bounces = 6
esc.cycles.glossy_bounces = 4
esc.cycles.transmission_bounces = 2
esc.cycles.diffuse_bounces = 2
esc.render.resolution_x, esc.render.resolution_y = args.ancho, args.alto
esc.render.fps = 30
esc.frame_start, esc.frame_end = 1, 150
esc.render.image_settings.file_format = "PNG"
esc.render.image_settings.color_mode = "RGB"
esc.render.film_transparent = False
try:
    esc.view_settings.view_transform = "AgX"
    esc.view_settings.look = "AgX - Punchy"
except Exception:
    pass

# --- Logo: curva 2D con huecos (la A y la O), extruida y biselada ---
datos = json.load(open(args.poligonos or f"{args.insumos}/logo-poligonos.json"))
cur = bpy.data.curves.new("logo", "CURVE")
cur.dimensions = "2D"
cur.fill_mode = "BOTH"
cur.extrude = 0.045
cur.bevel_depth = 0.006
cur.bevel_resolution = 3
for pol in datos["poligonos"]:
    pts = pol["p"]
    s = cur.splines.new("POLY")
    s.points.add(len(pts) - 1)
    for i, (x, y) in enumerate(pts):
        s.points[i].co = (x, y, 0, 1)
    s.use_cyclic_u = True
logo = bpy.data.objects.new("logo", cur)
esc.collection.objects.link(logo)
logo.rotation_euler = (math.radians(90), 0, 0)  # de pie, mirando a -Y
logo.location = (0, 0, 0.5 + 0.004)  # apoyado en el piso (el logo mide 1 de alto)

def metal(nombre, color, rugosidad, aniso=0.0):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = 1.0
    b.inputs["Roughness"].default_value = rugosidad
    if "Anisotropic" in b.inputs:
        b.inputs["Anisotropic"].default_value = aniso
    return m

colores = {"plata": (0.80, 0.80, 0.82), "oro": (0.85, 0.62, 0.34), "grafito": (0.22, 0.22, 0.24)}
logo.data.materials.append(metal("metal", colores.get(args.metal, colores["plata"]), 0.16, 0.4))

# --- Piso negro brillante y fondo casi negro ---
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
piso = bpy.context.active_object
mp = bpy.data.materials.new("piso")
mp.use_nodes = True
bp = mp.node_tree.nodes["Principled BSDF"]
bp.inputs["Base Color"].default_value = (0.006, 0.006, 0.007, 1)
bp.inputs["Roughness"].default_value = 0.14
bp.inputs["Specular IOR Level"].default_value = 0.6
piso.data.materials.append(mp)

mundo = bpy.data.worlds.new("mundo")
esc.world = mundo
mundo.use_nodes = True
mundo.node_tree.nodes["Background"].inputs["Color"].default_value = (0.0015, 0.0015, 0.002, 1)

# --- Luces: barrido principal (franja), contraluces de color y una cenital suave ---
def luz(nombre, tipo, loc, energia, color=(1, 1, 1), tam=(1, 1), rot=(0, 0, 0)):
    d = bpy.data.lights.new(nombre, tipo)
    d.energy = energia
    d.color = color
    if tipo == "AREA":
        d.shape = "RECTANGLE"
        d.size, d.size_y = tam
    o = bpy.data.objects.new(nombre, d)
    o.location = loc
    o.rotation_euler = rot
    esc.collection.objects.link(o)
    return o

def mirar(o, objetivo):
    o.rotation_euler = (Vector(objetivo) - o.location).to_track_quat("-Z", "Y").to_euler()

barrido = luz("barrido", "AREA", (-4, -2.2, 1.6), 900, (1, 0.97, 0.92), (0.25, 4.0))
for f, x in ((1, -4.5), (75, 4.5), (100, -4.5), (150, 4.5)):
    barrido.location.x = x
    mirar(barrido, (0, 0, 0.6))
    barrido.keyframe_insert("location", frame=f)
    barrido.keyframe_insert("rotation_euler", frame=f)
calida = luz("contraluz_calida", "AREA", (-2.2, 2.4, 2.2), 420, (1.0, 0.62, 0.32), (2, 2)); mirar(calida, (0, 0, 0.5))
fria = luz("contraluz_fria", "AREA", (2.4, 2.2, 1.8), 300, (0.55, 0.7, 1.0), (2, 2)); mirar(fria, (0, 0, 0.5))
cenit = luz("cenital", "AREA", (0, -0.5, 4.5), 160, (1, 1, 1), (3, 3)); mirar(cenit, (0, 0, 0))
# Relleno frontal que sube al final para que el logo quede legible
frente = luz("frente", "AREA", (0, -2.6, 3.6), 0, (1, 1, 1), (3, 0.8)); mirar(frente, (0, 0, 0.7))
frente.data.keyframe_insert("energy", frame=60)
frente.data.energy = 70
frente.data.keyframe_insert("energy", frame=110)

# Caja de luz alta detrás de la cámara: solo se ve reflejada en las caras del metal (no en cámara ni en el piso)
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, -6, 2.6), rotation=(math.radians(70), 0, 0))
caja = bpy.context.active_object
caja.scale = (7, 2.2, 1)
me = bpy.data.materials.new("caja")
me.use_nodes = True
nt = me.node_tree
nt.nodes.remove(nt.nodes["Principled BSDF"])
em = nt.nodes.new("ShaderNodeEmission")
em.inputs["Strength"].default_value = 2.2
grad = nt.nodes.new("ShaderNodeTexGradient")
coord = nt.nodes.new("ShaderNodeTexCoord")
ramp = nt.nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].color = (0.02, 0.02, 0.02, 1)
ramp.color_ramp.elements[1].color = (1, 1, 1, 1)
nt.links.new(coord.outputs["UV"], grad.inputs["Vector"])
nt.links.new(grad.outputs["Fac"], ramp.inputs["Fac"])
nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
nt.links.new(em.outputs["Emission"], nt.nodes["Material Output"].inputs["Surface"])
caja.data.materials.append(me)
caja.visible_camera = False
caja.visible_diffuse = False

# --- Cámara: arranca baja y de lado, cerca de la J, y termina de frente ---
cd = bpy.data.cameras.new("cam")
cd.lens = 50
cd.dof.use_dof = True
cd.dof.aperture_fstop = 2.2
cam = bpy.data.objects.new("cam", cd)
esc.collection.objects.link(cam)
esc.camera = cam
foco = bpy.data.objects.new("foco", None)
esc.collection.objects.link(foco)
cd.dof.focus_object = foco
recorrido = [  # cuadro, posición de la cámara, punto al que mira
    (1, (-1.15, -1.25, 0.32), (-0.15, 0, 0.62)),
    (60, (-0.55, -2.3, 0.45), (0.0, 0, 0.58)),
    (110, (0.0, -3.05, 0.55), (0.0, 0, 0.52)),
    (150, (0.0, -2.8, 0.56), (0.0, 0, 0.52)),
]
for f, p, m in recorrido:
    cam.location = p
    foco.location = m
    mirar(cam, m)
    cam.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_euler", frame=f)
    foco.keyframe_insert("location", frame=f)
for o in (cam, foco, barrido):
    if o.animation_data and o.animation_data.action:
        for fc in o.animation_data.action.fcurves:
            for k in fc.keyframe_points:
                k.interpolation = "BEZIER"
                k.easing = "EASE_IN_OUT"

if args.blend:
    bpy.ops.wm.save_as_mainfile(filepath=args.blend)

for f in range(args.ini, args.fin + 1):
    esc.frame_set(f)
    esc.render.filepath = f"{args.salida}/{f:04d}.png"
    bpy.ops.render.render(write_still=True)
    print(f"cuadro {f} listo", flush=True)
