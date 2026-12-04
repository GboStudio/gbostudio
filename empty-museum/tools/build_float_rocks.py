"""Angular limestone blocks for the desktop skylight. Original geometry.

  blender --background --factory-startup --python empty-museum/tools/build_float_rocks.py -- \\
    --out empty-museum/assets/rocks/blocks.glb
"""
import math
import random
from pathlib import Path

import bmesh
import bpy

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUT = ROOT / "assets" / "rocks" / "blocks.glb"


def option(flag, default):
    argv = __import__("sys").argv
    if "--" in argv and flag in argv[argv.index("--") + 1:]:
        tail = argv[argv.index("--") + 1:]
        return tail[tail.index(flag) + 1]
    return default


def unit(vec):
    length = math.sqrt(sum(c * c for c in vec)) or 1.0
    return tuple(c / length for c in vec)


def chip(bm, rng):
    direction = unit((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1)))
    # Keep the body. Only the tip beyond this plane is cut away.
    farthest = max((v.co.x * direction[0] + v.co.y * direction[1] + v.co.z * direction[2]) for v in bm.verts)
    distance = farthest * rng.uniform(0.68, 0.86)
    co = tuple(c * distance for c in direction)
    geom = list(bm.verts) + list(bm.edges) + list(bm.faces)
    before = len(bm.faces)
    bmesh.ops.bisect_plane(
        bm, geom=geom, plane_co=co, plane_no=direction,
        clear_inner=False, clear_outer=True, dist=0.0,
    )
    if len(bm.faces) < 6:
        return False
    return len(bm.faces) >= before - 8


def make_block(seed):
    rng = random.Random(seed)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(seed * 1.8, 0, 0))
    obj = bpy.context.active_object
    obj.name = f"block-{seed}"
    obj.scale = (rng.uniform(0.75, 1.25), rng.uniform(0.62, 1.15), rng.uniform(0.55, 1.05))
    bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.subdivide(number_cuts=1)
    bm = bmesh.from_edit_mesh(obj.data)
    for _ in range(rng.randint(3, 4)):
        if len(bm.faces) < 8:
            break
        chip(bm, rng)
    for vert in bm.verts:
        vert.co += vert.normal * rng.uniform(-0.012, 0.02)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.update_edit_mesh(obj.data)
    bpy.ops.object.mode_set(mode="OBJECT")
    print("KEEP?", obj.name, len(obj.data.polygons), flush=True)
    if len(obj.data.polygons) < 5:
        bpy.data.objects.remove(obj, do_unlink=True)
        return None
    bpy.ops.object.shade_flat()
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.02)
    bpy.ops.object.mode_set(mode="OBJECT")
    return obj


def bake_albedo(obj, seed):
    image = bpy.data.images.new(f"alb-{seed}", 256, 256, alpha=False)
    image.colorspace_settings.name = "sRGB"
    mat = bpy.data.materials.new(f"limestone-{seed}")
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()
    output = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = image
    bsdf.inputs["Roughness"].default_value = 0.78
    bsdf.inputs["Metallic"].default_value = 0.0
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.18
    links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    links.new(bsdf.outputs["BSDF"], output.inputs["Surface"])
    nodes.active = tex
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.bake(type="AO")
    # Pale gray-white body. The AO darkens only the cracks.
    pixels = list(image.pixels)
    for i in range(0, len(pixels), 4):
        ao = pixels[i]
        body = 0.90 + 0.06 * ((seed % 3) - 1)
        shade = body * (0.72 + 0.28 * ao)
        pixels[i] = shade
        pixels[i + 1] = shade * 1.005
        pixels[i + 2] = shade * 1.02
        pixels[i + 3] = 1.0
    image.pixels[:] = pixels
    image.pack()
    return image


def main():
    out = Path(option("--out", str(DEFAULT_OUT))).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 24
    scene.cycles.bake_type = "AO"
    scene.render.bake.margin = 4
    blocks = []
    seed = 1
    while len(blocks) < 6 and seed < 40:
        obj = make_block(seed)
        seed += 1
        if obj is None:
            continue
        bake_albedo(obj, len(blocks) + 1)
        blocks.append(obj.name)
        print("BLOCK", obj.name, "faces", len(obj.data.polygons), flush=True)
    if len(blocks) < 5:
        raise SystemExit(f"only {len(blocks)} blocks survived the cuts")
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(
        filepath=str(out),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_image_format="JPEG",
        export_jpeg_quality=82,
    )
    print("ROCKS", out, out.stat().st_size, flush=True)


if __name__ == "__main__":
    main()
