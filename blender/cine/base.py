"""Escena vacía con los ajustes de cámara y de render de todas las tomas."""
import bpy, math, platform
def escena(ancho=1080, alto=1920, muestras=64, umbral=0.04, fps=30, desenfoque=True):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    e = bpy.context.scene; c = e.cycles
    e.render.engine = "CYCLES"; c.device = "CPU"; c.samples = muestras; c.use_adaptive_sampling = True; c.adaptive_threshold = umbral; c.adaptive_min_samples = max(8, muestras // 5)
    c.use_denoising = True; c.denoiser = "OPENIMAGEDENOISE"; c.denoising_input_passes = "RGB_ALBEDO_NORMAL"; c.denoising_prefilter = "ACCURATE"
    if platform.system() == "Darwin":  # en Mac hay tarjeta gráfica (Metal)
        try:
            pr = bpy.context.preferences.addons["cycles"].preferences; pr.compute_device_type = "METAL"; pr.get_devices()
            for d in pr.devices: d.use = d.type != "CPU"; print("dispositivo", d.name, d.type, d.use, flush=True)
            if any(d.use for d in pr.devices): c.device = "GPU"
        except Exception as x: print("dispositivo: sin Metal", x, flush=True)
    c.max_bounces = 7; c.diffuse_bounces = 3; c.glossy_bounces = 4; c.transmission_bounces = 6; c.transparent_max_bounces = 8; c.volume_bounces = 0
    c.sample_clamp_indirect = 6.0; c.sample_clamp_direct = 0; c.blur_glossy = 0.6; c.caustics_reflective = False; c.caustics_refractive = False; c.use_light_tree = True
    e.render.resolution_x, e.render.resolution_y = ancho, alto; e.render.resolution_percentage = 100; e.render.fps = fps
    e.render.use_motion_blur = desenfoque; e.render.motion_blur_shutter = 0.5; e.render.use_persistent_data = True
    e.render.image_settings.file_format = "PNG"; e.render.image_settings.color_mode = "RGB"; e.render.image_settings.color_depth = "8"
    e.view_settings.view_transform = "AgX"; e.view_settings.look = "AgX - Medium High Contrast"
    w = bpy.data.worlds.new("mundo"); e.world = w
    try: w.use_nodes = True
    except Exception: pass
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.002, 0.0025, 0.004, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 1.0
    return e
def camara(loc, a, lente=50, f=2.8, foco=None, giro=0.0):
    from mat import mirar
    from mathutils import Vector
    d = bpy.data.cameras.new("cam"); d.lens = lente; d.sensor_fit = "VERTICAL"; d.sensor_height = 36; d.clip_start = 0.01
    o = bpy.data.objects.new("cam", d); bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera = o; o.location = loc; mirar(o, a, giro)
    d.dof.use_dof = True; d.dof.aperture_fstop = f; d.dof.aperture_blades = 9; d.dof.focus_distance = (Vector(foco or a) - Vector(loc)).length
    return o
