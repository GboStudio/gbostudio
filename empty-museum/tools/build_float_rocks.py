"""Nine fractured limestone blocks for the desktop skylight. Original geometry.

Each block is a faceted hull, cut by planes, with a baked ambient occlusion
and a shared crack normal map. They are not smoothed scans and not bare cubes.

  blender --background --factory-startup --python empty-museum/tools/build_float_rocks.py -- \\
    --out empty-museum/assets/rocks/blocks.glb
"""
import math
import random
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUT = ROOT / "assets" / "rocks" / "blocks.glb"

# name, count, radii, exponent, jitter, chips
ARCHETYPES = (
    ("block", 280, (1.12, 0.82, 0.98), 0.55, 0.07, 5),
    ("wedge", 240, (1.26, 0.70, 0.78), 0.62, 0.06, 4),
    ("slab", 220, (1.40, 0.52, 1.02), 0.58, 0.05, 4),
    ("boulder", 360, (1.00, 0.90, 0.96), 0.74, 0.08, 5),
    ("shard", 210, (1.34, 0.58, 0.50), 0.60, 0.06, 4),
    ("chunk", 300, (0.94, 1.06, 0.86), 0.52, 0.07, 6),
    ("loaf", 250, (1.30, 0.64, 0.76), 0.66, 0.06, 4),
    ("quarry", 320, (1.06, 0.78, 1.14), 0.56, 0.06, 5),
    ("knot", 340, (0.92, 0.98, 0.90), 0.64, 0.09, 5),
)


def option(flag, default):
    argv = __import__("sys").argv
    if "--" in argv and flag in argv[argv.index("--") + 1:]:
        tail = argv[argv.index("--") + 1:]
        return tail[tail.index(flag) + 1]
    return default


def signed_pow(value, exponent):
    return math.copysign(abs(value) ** exponent, value)


def cloud(count, radii, exponent, jitter, rng):
    points = []
    rx, ry, rz = radii
    for i in range(count):
        y = 1.0 - (i / (count - 1)) * 2.0
        ring = math.sqrt(max(0.0, 1.0 - y * y))
        theta = math.pi * (3.0 - math.sqrt(5.0)) * i
        x = math.cos(theta) * ring
        z = math.sin(theta) * ring
        points.append(Vector((
            signed_pow(x, exponent) * rx + rng.uniform(-jitter, jitter),
            signed_pow(y, exponent) * ry + rng.uniform(-jitter, jitter),
            signed_pow(z, exponent) * rz + rng.uniform(-jitter, jitter),
        )))
    return points


def chip(bm, rng):
    verts = [v for v in bm.verts if v.is_valid]
    if len(verts) < 8:
        return
    origin = sum((v.co for v in verts), Vector()) / len(verts)
    far = max(verts, key=lambda v: (v.co - origin).length_squared)
    direction = (far.co - origin)
    if direction.length < 1e-5:
        return
    direction.normalize()
    reach = max((v.co - origin).dot(direction) for v in verts)
    distance = reach * rng.uniform(0.84, 0.93)
    plane = origin + direction * distance
    geom = [g for g in list(bm.verts) + list(bm.edges) + list(bm.faces) if g.is_valid]
    bmesh.ops.bisect_plane(
        bm, geom=geom, dist=0.0, plane_co=plane, plane_no=direction,
        clear_inner=False, clear_outer=True,
    )


def pocket(bm, rng):
    faces = [f for f in bm.faces if f.is_valid]
    if len(faces) < 6:
        return
    face = max(faces, key=lambda f: f.calc_area())
    result = bmesh.ops.inset_individual(
        bm, faces=[face], thickness=rng.uniform(0.045, 0.09), depth=0.0, use_even_offset=True,
    )
    inner = [f for f in result.get("faces", []) if f.is_valid]
    if not inner:
        return
    depth = rng.uniform(0.025, 0.06)
    for vert in {v for f in inner for v in f.verts}:
        vert.co -= face.normal * depth


def hull_block(seed, spec):
    name, count, radii, exponent, jitter, chips = spec
    rng = random.Random(seed * 17 + 3)
    bm = bmesh.new()
    for point in cloud(count, radii, exponent, jitter, rng):
        bm.verts.new(point)
    bm.verts.ensure_lookup_table()
    bmesh.ops.convex_hull(bm, input=bm.verts)
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context="VERTS")
    for _ in range(chips):
        chip(bm, rng)
    pocket(bm, rng)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    verts = np.array([v.co[:] for v in obj.data.vertices], np.float64)
    center = verts.mean(axis=0)
    verts -= center
    scale = float(np.abs(verts).max()) or 1.0
    for vert, co in zip(obj.data.vertices, verts / scale):
        vert.co = co.tolist()
    obj.data.update()
    return obj


def box_blur(image, radius):
    acc = np.zeros_like(image)
    for y in range(-radius, radius + 1):
        for x in range(-radius, radius + 1):
            acc += np.roll(np.roll(image, y, axis=0), x, axis=1)
    return acc / float((radius * 2 + 1) ** 2)


def crack_normal(size=512):
    rng = np.random.default_rng(7)
    height = rng.normal(0.0, 1.0, (size, size)).astype(np.float32)
    for radius, weight in ((1, 0.55), (2, 0.3), (4, 0.15)):
        height = height * (1.0 - weight) + box_blur(height, radius) * weight
    ridge = np.clip(0.72 - np.abs(height), 0.0, 1.0)
    gy, gx = np.gradient(ridge)
    strength = 2.4
    nx = -gx * strength
    ny = -gy * strength
    nz = np.ones_like(nx)
    length = np.sqrt(nx * nx + ny * ny + nz * nz)
    rgb = np.stack((nx / length * 0.5 + 0.5, ny / length * 0.5 + 0.5, nz / length * 0.5 + 0.5, np.ones_like(nx)), axis=-1)
    image = bpy.data.images.new("rock-cracks", size, size, alpha=False)
    image.colorspace_settings.name = "Non-Color"
    image.pixels.foreach_set(np.flipud(rgb.astype(np.float32)).ravel())
    image.pack()
    return image


def raster_cavity(obj):
    """Darken UV pixels where neighboring facets meet at a sharp crease.

    Cycles' AO bake returns an empty buffer in this Blender, the same failure
    as an emission bake, so the occlusion is evaluated from the mesh itself.
    """
    mesh = obj.data
    mesh.calc_loop_triangles()
    uv_data = mesh.uv_layers.active.data
    size = 256
    cavity = np.zeros((size, size), np.float32)
    cover = np.zeros((size, size), np.float32)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.verts.ensure_lookup_table()
    crease = np.zeros(len(bm.verts), np.float32)
    for vert in bm.verts:
        if not vert.link_faces:
            continue
        dots = [vert.normal.dot(face.normal) for face in vert.link_faces]
        crease[vert.index] = float(np.clip(1.0 - min(dots), 0.0, 1.0))
    bm.free()
    for tri in mesh.loop_triangles:
        verts = []
        for loop_index in tri.loops:
            uv = uv_data[loop_index].uv
            verts.append((
                uv.x * (size - 1),
                uv.y * (size - 1),
                crease[mesh.loops[loop_index].vertex_index],
            ))
        (x0, y0, s0), (x1, y1, s1), (x2, y2, s2) = verts
        min_x = max(0, int(math.floor(min(x0, x1, x2))))
        max_x = min(size - 1, int(math.ceil(max(x0, x1, x2))))
        min_y = max(0, int(math.floor(min(y0, y1, y2))))
        max_y = min(size - 1, int(math.ceil(max(y0, y1, y2))))
        den = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
        if abs(den) < 1e-6:
            continue
        for y in range(min_y, max_y + 1):
            for x in range(min_x, max_x + 1):
                w0 = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / den
                w1 = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / den
                w2 = 1.0 - w0 - w1
                if w0 < -0.001 or w1 < -0.001 or w2 < -0.001:
                    continue
                cavity[y, x] = w0 * s0 + w1 * s1 + w2 * s2
                cover[y, x] = 1.0
    return cavity, cover


def bake_albedo(obj, seed, normal_image):
    image = bpy.data.images.new(f"alb-{seed}", 256, 256, alpha=False)
    image.colorspace_settings.name = "sRGB"
    mat = bpy.data.materials.new(f"limestone-{seed}")
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()
    output = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    albedo = nodes.new("ShaderNodeTexImage")
    albedo.image = image
    cracks = nodes.new("ShaderNodeTexImage")
    cracks.image = normal_image
    normal = nodes.new("ShaderNodeNormalMap")
    normal.inputs["Strength"].default_value = 0.35
    bsdf.inputs["Roughness"].default_value = 0.78
    bsdf.inputs["Metallic"].default_value = 0.0
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.12
    links.new(albedo.outputs["Color"], bsdf.inputs["Base Color"])
    links.new(cracks.outputs["Color"], normal.inputs["Color"])
    links.new(normal.outputs["Normal"], bsdf.inputs["Normal"])
    links.new(bsdf.outputs["BSDF"], output.inputs["Surface"])
    nodes.active = albedo
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    cavity, cover = raster_cavity(obj)
    body = 0.94 + 0.01 * ((seed % 5) - 2)
    shade = np.where(cover > 0.0, body * (1.0 - 0.42 * np.clip(cavity, 0.0, 1.0)), body)
    pixels = np.zeros((256, 256, 4), np.float32)
    pixels[:, :, 0] = shade
    pixels[:, :, 1] = shade * 1.006
    pixels[:, :, 2] = shade * 1.018
    pixels[:, :, 3] = 1.0
    image.pixels.foreach_set(np.flipud(pixels).ravel())
    image.pack()
    print("AO", obj.name, "mean", float(shade.mean()), "min", float(shade.min()), "faces", len(obj.data.polygons), flush=True)
    return image


def main():
    out = Path(option("--out", str(DEFAULT_OUT))).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    normal_image = crack_normal()
    blocks = []
    for index, spec in enumerate(ARCHETYPES, start=1):
        obj = hull_block(index, spec)
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.shade_flat()
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=1.05, island_margin=0.03)
        bpy.ops.object.mode_set(mode="OBJECT")
        bake_albedo(obj, index, normal_image)
        blocks.append(obj)
        print("BLOCK", obj.name, "verts", len(obj.data.vertices), flush=True)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in blocks:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = blocks[0]
    bpy.ops.export_scene.gltf(
        filepath=str(out),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_image_format="JPEG",
        export_jpeg_quality=84,
        export_materials="EXPORT",
    )
    print("ROCKS", out, out.stat().st_size, flush=True)
    for index, obj in enumerate(blocks):
        obj.location.x = (index - 4) * 2.2
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 1800
    scene.render.resolution_y = 480
    scene.render.film_transparent = False
    world = bpy.data.worlds.new("preview")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.85, 0.88, 0.92, 1)
    sun_data = bpy.data.lights.new("sun", "SUN")
    sun_data.energy = 3.5
    sun = bpy.data.objects.new("sun", sun_data)
    sun.rotation_euler = (0.9, 0.2, 0.6)
    bpy.context.collection.objects.link(sun)
    cam_data = bpy.data.cameras.new("cam")
    cam_data.lens = 28
    cam = bpy.data.objects.new("cam", cam_data)
    cam.location = (0, -11.5, 3.4)
    target = Vector((0.0, 0.0, 0.35))
    cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(cam)
    scene.camera = cam
    scene.render.filepath = "/tmp/rocks-preview.png"
    bpy.ops.render.render(write_still=True)
    print("PREVIEW", scene.render.filepath, flush=True)


if __name__ == "__main__":
    main()
