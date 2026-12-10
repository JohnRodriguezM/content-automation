"""
Sello 3D de cierre del canal: un "?" de oro que entra girando y "MARCAS DE COLOMBIA" en metal que sube desde un piso
negro que refleja, con una luz que barre las letras. 3 s (90 cuadros) para ocupar el lugar de la tarjeta final;
el @ del narrador lo pone Remotion encima (src/Documental.tsx), así se puede cambiar sin volver a renderizar.

  python blender/sello.py -- --salida cuadros/ --ini 1 --fin 90 [--ancho 1080 --alto 1920 --muestras 48]
"""
import bpy, math, sys, argparse, os
from mathutils import Vector

a = argparse.ArgumentParser()
a.add_argument("--insumos", default="")
a.add_argument("--salida", required=True)
a.add_argument("--ini", type=int, default=1)
a.add_argument("--fin", type=int, default=90)
a.add_argument("--ancho", type=int, default=1080)
a.add_argument("--alto", type=int, default=1920)
a.add_argument("--muestras", type=int, default=48)
a.add_argument("--linea1", default="MARCAS")
a.add_argument("--linea2", default="DE COLOMBIA")
a.add_argument("--simbolo", default="?")
args = a.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])

bpy.ops.wm.read_factory_settings(use_empty=True)
esc = bpy.context.scene
esc.render.engine = "CYCLES"
esc.cycles.device = "CPU"
esc.cycles.samples = args.muestras
esc.cycles.use_denoising = True
esc.cycles.max_bounces = 6
esc.cycles.glossy_bounces = 4
esc.cycles.diffuse_bounces = 2
esc.render.resolution_x, esc.render.resolution_y = args.ancho, args.alto
esc.render.fps = 30
esc.frame_start, esc.frame_end = 1, 90
esc.render.image_settings.file_format = "PNG"
esc.render.image_settings.color_mode = "RGB"
esc.render.use_motion_blur = True
esc.render.motion_blur_shutter = 0.5
try:
    esc.view_settings.view_transform = "AgX"
    esc.view_settings.look = "AgX - Punchy"
except Exception:
    pass

FUENTE = bpy.data.fonts.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), "fuentes", "Anton-Regular.ttf"))

def metal(nombre, color, rugosidad):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = 1.0
    b.inputs["Roughness"].default_value = rugosidad
    return m

PLATA = metal("plata", (0.86, 0.86, 0.88), 0.1)
ORO = metal("oro", (0.95, 0.70, 0.18), 0.18)  # el amarillo de la tarjeta final, en metal

def texto(cuerpo, tam, z, material, extruir=0.09, bisel=0.012):
    c = bpy.data.curves.new(cuerpo, "FONT")
    c.body = cuerpo
    c.font = FUENTE
    c.size = tam
    c.align_x = "CENTER"
    c.extrude = extruir
    c.bevel_depth = bisel
    c.bevel_resolution = 3
    c.space_character = 1.04
    o = bpy.data.objects.new(cuerpo, c)
    esc.collection.objects.link(o)
    o.rotation_euler = (math.radians(90), 0, 0)  # de pie, mirando a -Y
    o.location = (0, 0, z)
    o.data.materials.append(material)
    return o

# Alturas finales (z de la línea base). Compacto: el tercio de abajo queda libre para el @ que pone Remotion
# y para la interfaz de TikTok/Reels, que tapa el borde inferior.
Z_SIM, Z_L1, Z_L2 = 1.86, 0.98, 0.30
sim = texto(args.simbolo, 1.3, Z_SIM, ORO, extruir=0.15, bisel=0.02)
l1 = texto(args.linea1, 1.0, Z_L1, PLATA)
l2 = texto(args.linea2, 0.5, Z_L2, PLATA, extruir=0.06, bisel=0.008)

def suave(o):
    if o.animation_data and o.animation_data.action:
        for fc in o.animation_data.action.fcurves:
            for k in fc.keyframe_points:
                k.interpolation = "BEZIER"
                k.easing = "EASE_OUT"

# "?" entra girando sobre su eje y cae un poco; las dos líneas suben a través del piso
for f, giro, z, s in ((1, -300, Z_SIM + 0.5, 0.55), (26, 0, Z_SIM, 1.0), (90, 6, Z_SIM, 1.0)):
    sim.rotation_euler = (math.radians(90), 0, math.radians(giro))
    sim.location.z = z
    sim.scale = (s, s, s)
    for p in ("rotation_euler", "location", "scale"):
        sim.keyframe_insert(p, frame=f)
for o, z0, z1, f0, f1 in ((l1, -1.1, Z_L1, 10, 34), (l2, -0.7, Z_L2, 16, 40)):
    o.location.z = z0; o.keyframe_insert("location", frame=f0)
    o.location.z = z1; o.keyframe_insert("location", frame=f1)
for o in (sim, l1, l2):
    suave(o)

# --- Piso negro brillante y fondo casi negro (igual que la intro de JJ) ---
bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0))
piso = bpy.context.active_object
mp = bpy.data.materials.new("piso")
mp.use_nodes = True
bp = mp.node_tree.nodes["Principled BSDF"]
bp.inputs["Base Color"].default_value = (0.006, 0.006, 0.007, 1)
bp.inputs["Roughness"].default_value = 0.2  # reflejo más tenue y corto: no compite con el @
bp.inputs["Specular IOR Level"].default_value = 0.45
piso.data.materials.append(mp)
mundo = bpy.data.worlds.new("mundo")
esc.world = mundo
mundo.use_nodes = True
mundo.node_tree.nodes["Background"].inputs["Color"].default_value = (0.0015, 0.0015, 0.002, 1)

def luz(nombre, tipo, loc, energia, color=(1, 1, 1), tam=(1, 1)):
    d = bpy.data.lights.new(nombre, tipo)
    d.energy = energia
    d.color = color
    if tipo == "AREA":
        d.shape = "RECTANGLE"
        d.size, d.size_y = tam
    o = bpy.data.objects.new(nombre, d)
    o.location = loc
    esc.collection.objects.link(o)
    return o

def mirar(o, objetivo):
    o.rotation_euler = (Vector(objetivo) - o.location).to_track_quat("-Z", "Y").to_euler()

barrido = luz("barrido", "AREA", (-6, -3, 2.6), 2200, (1, 0.97, 0.92), (0.3, 6.0))
for f, x in ((20, -6.0), (70, 6.0), (90, 6.0)):
    barrido.location.x = x
    mirar(barrido, (0, 0, 1.4))
    barrido.keyframe_insert("location", frame=f)
    barrido.keyframe_insert("rotation_euler", frame=f)
calida = luz("contraluz_calida", "AREA", (-3.5, 3.0, 3.2), 700, (1.0, 0.62, 0.32), (3, 3)); mirar(calida, (0, 0, 1.4))
fria = luz("contraluz_fria", "AREA", (3.6, 2.8, 2.6), 500, (0.55, 0.7, 1.0), (3, 3)); mirar(fria, (0, 0, 1.3))
frente = luz("frente", "AREA", (0, -5.5, 5.0), 60, (1, 1, 1), (4, 1.2)); mirar(frente, (0, 0, 1.5))
frente.data.keyframe_insert("energy", frame=40)
frente.data.energy = 320
frente.data.keyframe_insert("energy", frame=80)

letras = bpy.data.collections.new("letras")
for o in (sim, l1, l2):
    letras.objects.link(o)
for o in (barrido, calida, fria):
    try:
        o.light_linking.receiver_collection = letras
    except Exception as e:
        print("sin light linking:", e)

# Caja de luz detrás de la cámara: solo se refleja en el metal
# (antes estaba alta y las caras de MARCAS reflejaban negro: quedaban oscuras al final)
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, -12, 1.9), rotation=(math.radians(88), 0, 0))
caja = bpy.context.active_object
caja.scale = (16, 6, 1)
me = bpy.data.materials.new("caja")
me.use_nodes = True
nt = me.node_tree
nt.nodes.remove(nt.nodes["Principled BSDF"])
em = nt.nodes.new("ShaderNodeEmission")
em.inputs["Strength"].default_value = 3.3
# Franjas horizontales suaves (como softboxes de estudio): cada letra refleja bandas claras y oscuras y se lee como metal
onda = nt.nodes.new("ShaderNodeTexWave")
onda.wave_type = "BANDS"
onda.bands_direction = "Y"
onda.inputs["Scale"].default_value = 2.2
onda.inputs["Distortion"].default_value = 0.0
coord = nt.nodes.new("ShaderNodeTexCoord")
ramp = nt.nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].color = (0.02, 0.02, 0.025, 1)
ramp.color_ramp.elements[1].position = 1.0
ramp.color_ramp.elements[1].color = (1, 1, 1, 1)
for pos, v in ((0.45, 0.04), (0.8, 1.0)):
    el = ramp.color_ramp.elements.new(pos); el.color = (v, v, v * 1.02, 1)
nt.links.new(coord.outputs["UV"], onda.inputs["Vector"])
nt.links.new(onda.outputs["Fac"], ramp.inputs["Fac"])
nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
nt.links.new(em.outputs["Emission"], nt.nodes["Material Output"].inputs["Surface"])
caja.data.materials.append(me)
caja.visible_camera = False
caja.visible_diffuse = False

# --- Cámara: un acercamiento lento de frente ---
cd = bpy.data.cameras.new("cam")
cd.lens = 50
cd.dof.use_dof = True
cd.dof.aperture_fstop = 4.0
cam = bpy.data.objects.new("cam", cd)
esc.collection.objects.link(cam)
esc.camera = cam
foco = bpy.data.objects.new("foco", None)
esc.collection.objects.link(foco)
foco.location = (0, 0, 1.2)
cd.dof.focus_object = foco
for f, p in ((1, (0, -7.0, 1.2)), (90, (0, -6.3, 1.3))):
    cam.location = p
    mirar(cam, (0, 0, 0.95))
    cam.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_euler", frame=f)
for o in (cam, barrido):
    if o.animation_data and o.animation_data.action:
        for fc in o.animation_data.action.fcurves:
            for k in fc.keyframe_points:
                k.interpolation = "BEZIER"
                k.easing = "EASE_IN_OUT"

for f in range(args.ini, args.fin + 1):
    esc.frame_set(f)
    esc.render.filepath = f"{args.salida}/{f:04d}.png"
    bpy.ops.render.render(write_still=True)
    print(f"cuadro {f} listo", flush=True)
