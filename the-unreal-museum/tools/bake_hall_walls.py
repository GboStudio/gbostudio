"""Cycles bake of the first-hall walls only: picture-light cones and corner AO.

The live shell has no unique UV2 per place, so the page samples this texture
by world position (Three.js axes: X across, Y up, Z along). The floor, the
mobile mirror and the light shaft are not in this bake.

  blender --background --factory-startup --python empty-museum/tools/bake_hall_walls.py -- \\
    --out empty-museum/assets/hall --size 2048 --samples 24

Writes hall-walls.webp, hall-walls-1k.webp and hall-walls.json.
Marble005 stays the albedo. Nothing here is a paid asset.
"""
import json
import subprocess
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUT = ROOT / "assets" / "hall"

HALL_Z = 18.0
HEIGHT = 6.4
HALF = 4.6
END_Z = 16.5

# side, z, frame centre height, frame height. Matches origin-hall-layout.mjs.
FRAMES = [
    (-1, 6.05, 2.10, 1.60),
    (1, 6.05, 2.10, 2.15),
    (-1, 9.22, 2.05, 1.55),
    (-1, 10.78, 2.05, 1.55),
    (1, 9.22, 2.05, 1.55),
    (1, 10.78, 2.05, 1.55),
    (-1, 13.15, 1.72, 1.15),
    (-1, 14.05, 1.72, 1.15),
    (-1, 14.95, 1.72, 1.15),
    (1, 13.15, 1.72, 1.15),
    (1, 14.05, 1.72, 1.15),
    (1, 14.95, 1.72, 1.15),
]


def args_after_double_dash():
    if "--" not in sys.argv:
        return []
    return sys.argv[sys.argv.index("--") + 1:]


def option(flag, default):
    argv = args_after_double_dash()
    if flag in argv:
        return argv[argv.index(flag) + 1]
    return default


def to_blender(x, y, z):
    return (x, z, y)


def aim_at(obj, target):
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def add_box(name, x, y, z, sx, sy, sz):
    bpy.ops.mesh.primitive_cube_add(size=1, location=to_blender(x, y, z))
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (sx, sz, sy)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return obj


def add_quad(name, corners, material):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    bm = bmesh.new()
    verts = [bm.verts.new(to_blender(*corner)) for corner in corners]
    bm.faces.new(verts)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    mesh.materials.append(material)
    return obj


def three_of(world):
    return world.x, world.z, world.y


def uv_for(kind, tx, ty, tz):
    if kind == "end":
        u = (tx + HALF) / (HALF * 2)
        v = ty / HEIGHT
        return (0.15 + u * 0.70, 0.52 + v * 0.46)
    u = tz / HALL_Z
    v = ty / HEIGHT
    base = 0.02 if kind == "left" else 0.52
    return (base + u * 0.46, 0.02 + v * 0.46)


def assign_uvs(obj, kind):
    mesh = obj.data
    if "UV2" not in mesh.uv_layers:
        mesh.uv_layers.new(name="UV2")
    layer = mesh.uv_layers["UV2"]
    for poly in mesh.polygons:
        for loop_index in poly.loop_indices:
            vert = mesh.vertices[mesh.loops[loop_index].vertex_index]
            tx, ty, tz = three_of(obj.matrix_world @ vert.co)
            layer.data[loop_index].uv = uv_for(kind, tx, ty, tz)
    layer.active = True
    layer.active_render = True


def white_material():
    mat = bpy.data.materials.new("wall-bake")
    mat.use_nodes = True
    node = mat.node_tree.nodes["Principled BSDF"]
    node.inputs["Base Color"].default_value = (0.84, 0.84, 0.84, 1)
    node.inputs["Roughness"].default_value = 0.8
    return mat


def build(material):
    span = HALF - 0.12
    x_left = -(HALF - 0.02)
    x_right = HALF - 0.02
    receivers = [
        add_quad("wall-left", [
            (x_left, 0.0, 0.1), (x_left, 0.0, HALL_Z),
            (x_left, HEIGHT, HALL_Z), (x_left, HEIGHT, 0.1),
        ], material),
        add_quad("wall-right", [
            (x_right, 0.0, HALL_Z), (x_right, 0.0, 0.1),
            (x_right, HEIGHT, 0.1), (x_right, HEIGHT, HALL_Z),
        ], material),
        add_quad("wall-end", [
            (-span, 0.0, END_Z), (span, 0.0, END_Z),
            (span, HEIGHT, END_Z), (-span, HEIGHT, END_Z),
        ], material),
    ]
    assign_uvs(receivers[0], "left")
    assign_uvs(receivers[1], "right")
    assign_uvs(receivers[2], "end")
    # Casters only. They throw the corner shadow and are not written into the texture.
    add_box("floor", 0, -0.06, HALL_Z / 2, HALF * 2, 0.16, HALL_Z)
    # A lip over each wall, so only the top corner goes soft-dark.
    add_box("lip-left", -4.15, HEIGHT - 0.02, HALL_Z / 2, 1.1, 0.22, HALL_Z)
    add_box("lip-right", 4.15, HEIGHT - 0.02, HALL_Z / 2, 1.1, 0.22, HALL_Z)
    add_box("lip-end", 0, HEIGHT - 0.02, END_Z - 0.35, HALF * 2, 0.22, 0.7)
    for side in (-1, 1):
        for z in (3.55, 8.15, 12.2, 15.9):
            add_box(
                f"pier-{side}-{z}",
                side * (HALF - 0.55), HEIGHT * 0.48, z,
                0.42, HEIGHT * 0.96, 0.40,
            )
    return receivers


def add_lights():
    scene = bpy.context.scene
    world = bpy.data.worlds.new("wall-world")
    scene.world = world
    world.use_nodes = True
    background = world.node_tree.nodes["Background"]
    background.inputs[0].default_value = (0.96, 0.96, 0.97, 1)
    background.inputs[1].default_value = 0.18
    for side in (-1, 1):
        bpy.ops.object.light_add(type="AREA", location=to_blender(side * 1.4, 3.0, 8.2))
        fill = bpy.context.active_object
        fill.data.shape = "RECTANGLE"
        fill.data.size = 5.5
        fill.data.size_y = 12.0
        fill.data.energy = 16
        fill.data.color = (1.0, 0.985, 0.96)
        aim_at(fill, to_blender(side * 4.6, 3.0, 8.2))
    bpy.ops.object.light_add(type="AREA", location=to_blender(0, 3.0, 13.2))
    end_fill = bpy.context.active_object
    end_fill.data.shape = "RECTANGLE"
    end_fill.data.size = 4.0
    end_fill.data.size_y = 3.5
    end_fill.data.energy = 9
    end_fill.data.color = (1.0, 0.985, 0.96)
    aim_at(end_fill, to_blender(0, 3.0, END_Z))
    for side, z, y, h in FRAMES:
        target_y = y + h * 0.5 + 0.22
        bpy.ops.object.light_add(type="SPOT", location=to_blender(side * 2.55, target_y + 0.72, z))
        spot = bpy.context.active_object
        spot.data.energy = 13
        spot.data.color = (1.0, 0.62, 0.38)
        spot.data.spot_size = 0.55
        spot.data.spot_blend = 0.85
        aim_at(spot, to_blender(side * 4.55, target_y, z))
    bpy.ops.object.light_add(type="SPOT", location=to_blender(0, 3.55, 14.4))
    end = bpy.context.active_object
    end.data.energy = 18
    end.data.color = (1.0, 0.62, 0.38)
    end.data.spot_size = 0.42
    end.data.spot_blend = 0.8
    aim_at(end, to_blender(0, 2.65, END_Z))


def mark_bake(obj, image):
    tree = obj.data.materials[0].node_tree
    node = tree.nodes.new("ShaderNodeTexImage")
    node.image = image
    node.select = True
    tree.nodes.active = node


def bake(receivers, out, size, samples):
    image = bpy.data.images.new("hall-walls", size, size, alpha=False, float_buffer=False)
    image.colorspace_settings.name = "Non-Color"
    for obj in receivers:
        mark_bake(obj, image)
    add_lights()
    bpy.ops.object.select_all(action="DESELECT")
    for obj in receivers:
        obj.select_set(True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 2
    scene.cycles.bake_type = "COMBINED"
    scene.render.bake.margin = 8
    scene.render.bake.use_clear = True
    scene.render.bake.use_pass_direct = True
    scene.render.bake.use_pass_indirect = True
    scene.render.bake.use_pass_color = False
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.35
    scene.cycles.film_exposure = 1.15
    bpy.context.view_layer.objects.active = receivers[0]
    print(f"BAKE WALLS size={size} samples={samples}", flush=True)
    bpy.ops.object.bake(type="COMBINED")
    png = out / "hall-walls.png"
    image.filepath_raw = str(png)
    image.file_format = "PNG"
    image.save()
    return png


def pack(png, out, size):
    script = r'''
import sys
from PIL import Image, ImageFilter
src, light2k, light1k, hall_z, height = sys.argv[1:]
hall_z, height = float(hall_z), float(height)
image = Image.open(src).convert("RGB")
w, h = image.size
px = image.load()

def lum_of(r, g, b):
    return 0.2126 * r + 0.7152 * g + 0.0722 * b

# Left wall, right wall, end wall. v=0 is the bottom of the file.
cells = [
    (0.02, 0.48, 0.02, 0.48),
    (0.52, 0.98, 0.02, 0.48),
    (0.15, 0.85, 0.52, 0.98),
]
for u0, u1, v0, v1 in cells:
    x0, x1 = int(u0 * w), int(u1 * w)
    y_top, y_bot = int((1 - v1) * h), int((1 - v0) * h)
    # Median of the mid-height band, so cones and corner AO stay relative to the plain wall.
    samples = []
    peak = 1
    for y in range(y_top, y_bot, 2):
        v = 1 - y / max(1, h - 1)
        wall_y = (v - v0) / max(0.01, v1 - v0) * height
        for x in range(x0, x1, 2):
            r, g, b = px[x, y]
            if r + g + b < 12:
                continue
            peak = max(peak, r, g, b)
            if 1.5 <= wall_y <= 2.5:
                samples.append(lum_of(r, g, b))
    samples.sort()
    # High percentile of the body, so a pilaster shadow does not set the anchor
    # and the warm cone, which sits higher, keeps its colour.
    anchor = samples[int(len(samples) * 0.72)] if samples else 140
    gain = min(198 / max(40, anchor), 242 / peak)
    print("CELL", round(u0, 2), "anchor", round(anchor, 1), "peak", peak, "gain", round(gain, 3))
    for y in range(y_top, y_bot):
        for x in range(x0, x1):
            r, g, b = px[x, y]
            if r + g + b < 8:
                continue
            px[x, y] = tuple(max(0, min(255, int(c * gain))) for c in (r, g, b))

image = image.filter(ImageFilter.GaussianBlur(radius=1.5))
image.save(light2k, "WEBP", quality=82, method=4)
image.resize((1024, 1024), Image.Resampling.LANCZOS).save(light1k, "WEBP", quality=80, method=4)
print("PACKED", light2k)
'''
    subprocess.run([
        "python3", "-c", script,
        str(png), str(out / "hall-walls.webp"), str(out / "hall-walls-1k.webp"),
        str(HALL_Z), str(HEIGHT),
    ], check=True)
    meta = {
        "light": "hall-walls.webp",
        "mobile": "hall-walls-1k.webp",
        "neutral": 198,
        "hallZ": HALL_Z,
        "height": HEIGHT,
        "half": HALF,
        "endZ": END_Z,
        "projection": "world-three-axes-walls-only",
        "note": "World projection. The floor, the mirror and the shaft are not baked.",
    }
    (out / "hall-walls.json").write_text(json.dumps(meta, indent=2) + "\n")


def main():
    out = Path(option("--out", str(DEFAULT_OUT))).resolve()
    size = int(option("--size", "1024"))
    samples = int(option("--samples", "16"))
    out.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    material = white_material()
    receivers = build(material)
    png = bake(receivers, out, size, samples)
    pack(png, out, size)
    png.unlink(missing_ok=True)
    print("WALL BAKE DONE", flush=True)


if __name__ == "__main__":
    main()
