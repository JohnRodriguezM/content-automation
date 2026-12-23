"""Lo que hace el lente y no la escena: resplandor de las luces, dispersión en los bordes y viñeta (compositor de Blender 5)."""
import bpy
def lente(resplandor=0.35, umbral=1.0, tam=0.5, dispersion=0.012, vineta=0.32, tinte=None):
    e = bpy.context.scene
    g = bpy.data.node_groups.new("lente", "CompositorNodeTree"); e.compositing_node_group = g
    g.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    n, L = g.nodes, g.links
    rl = n.new("CompositorNodeRLayers"); out = n.new("NodeGroupOutput"); s = rl.outputs["Image"]
    if resplandor:
        gl = n.new("CompositorNodeGlare")
        try: gl.inputs["Type"].default_value = "Bloom"
        except Exception: gl.glare_type = "BLOOM"
        for k, v in (("Threshold", umbral), ("Highlights Threshold", umbral), ("Strength", resplandor), ("Size", tam), ("Smoothness", 0.6), ("Highlights Smoothness", 0.6), ("Saturation", 1.0)):
            if k in gl.inputs: gl.inputs[k].default_value = v
        L.new(s, gl.inputs["Image"]); s = gl.outputs["Image"]
    if dispersion:
        ld = n.new("CompositorNodeLensdist"); ld.inputs["Dispersion"].default_value = dispersion
        L.new(s, ld.inputs["Image"]); s = ld.outputs[0]
    L.new(s, out.inputs[0])
    e.render.use_compositing = True
    return g
