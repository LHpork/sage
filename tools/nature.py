"""Slims down Poly Haven models for real-time use. Run with Blender's Python:
   python nature.py <folder of downloaded gltf models> <output.glb>"""
import bpy, sys, os
src, out = sys.argv[1:3]
# model, object, new name, triangles, picture size
JOBS = [('fern_02','fern_02_a','fern_a',1000,512), ('fern_02','fern_02_b','fern_b',1300,512),
        ('shrub_03','shrub_03_a','shrub_a',1300,512), ('shrub_03','shrub_03_d','shrub_b',1200,512),
        ('dead_tree_trunk','dead_tree_trunk','log',2600,1024), ('quiver_tree_02','quiver_tree_02','aloe',5200,1024)]
bpy.ops.wm.read_factory_settings(use_empty=True)
done = set(); keep = []
for model, obj, name, tris, px in JOBS:
    if model not in done:
        bpy.ops.import_scene.gltf(filepath=os.path.join(src, model, model + '.gltf')); done.add(model)
    o = bpy.data.objects[obj]; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    o.location = (0, 0, 0); bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    now = sum(len(p.vertices) - 2 for p in o.data.polygons)
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / now); bpy.ops.object.modifier_apply(modifier='d')
    o.name = o.data.name = name; keep.append(o)
    for mat in o.data.materials:
        for l in list(mat.node_tree.links):   # the game does not use the roughness pictures
            if l.to_socket.name in ('Roughness', 'Metallic', 'Occlusion'): mat.node_tree.links.remove(l)
        for n in mat.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image and n.image.size[0] > px: n.image.scale(px, px)
    print(name, sum(len(p.vertices) - 2 for p in o.data.polygons), 'triangles', [round(x, 2) for x in o.dimensions])
bpy.ops.object.select_all(action='DESELECT')
for o in keep: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=out, use_selection=True, export_format='GLB', export_image_format='JPEG', export_image_quality=82, export_yup=True)
